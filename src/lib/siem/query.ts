import type { SiemEvent, SourceKind } from "./types.ts";

export type ParsedQuery = {
  fields: Record<string, string>;
  terms: string[];
  excluded: string[];
};

export const MAX_QUERY_LENGTH = 256;
const MAX_QUERY_TOKENS = 20;

const FIELD_ALIASES: Record<string, keyof SiemEvent | "source"> = {
  source: "source",
  sourcetype: "sourcetype",
  host: "host",
  index: "index",
  user: "user",
  src_ip: "srcIp",
  src: "srcIp",
  dest_ip: "destIp",
  dest: "destIp",
  dest_port: "destPort",
  dport: "destPort",
  action: "action",
  severity: "severity",
  eventcode: "eventCode",
  process: "process",
  incident: "incidentId",
  app: "app",
};

export class SearchQueryError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SearchQueryError";
  }
}

/** Parse the deliberately small, in-memory SPL-style search grammar. */
export function parseQuery(input: string): ParsedQuery {
  if (input.length > MAX_QUERY_LENGTH) {
    throw new SearchQueryError(`Search queries are limited to ${MAX_QUERY_LENGTH} characters.`);
  }
  if (/[\u0000-\u001f\u007f]/.test(input)) {
    throw new SearchQueryError("Search queries cannot contain control characters.");
  }

  const fields: Record<string, string> = {};
  const terms: string[] = [];
  const excluded: string[] = [];
  const tokens = input.match(/(?:\w+="[^"]*"|\w+=\S+|"[^"]*"|\S+)/g) ?? [];

  if (tokens.length > MAX_QUERY_TOKENS) {
    throw new SearchQueryError(`Search queries are limited to ${MAX_QUERY_TOKENS} terms.`);
  }

  for (const token of tokens) {
    const fieldMatch = token.match(/^(\w+)=(?:"([^"]*)"|(\S+))$/);
    if (fieldMatch) {
      const key = fieldMatch[1].toLowerCase();
      if (!Object.hasOwn(FIELD_ALIASES, key)) {
        throw new SearchQueryError(`Unsupported search field: ${key}`);
      }
      const value = (fieldMatch[2] ?? fieldMatch[3] ?? "").trim().toLowerCase();
      if (!value) throw new SearchQueryError(`A value is required for ${key}.`);
      fields[key] = value;
      continue;
    }

    const quoted = token.startsWith('"') && token.endsWith('"');
    const value = (quoted ? token.slice(1, -1) : token).trim().toLowerCase();
    if (!value) continue;
    if (value.startsWith("-") && value.length > 1) excluded.push(value.slice(1));
    else terms.push(value);
  }

  if (input.includes('"') && (input.match(/"/g)?.length ?? 0) % 2 !== 0) {
    throw new SearchQueryError("Quoted phrases must have matching quotation marks.");
  }

  return { fields, terms, excluded };
}

function fieldValue(e: SiemEvent, key: string): string {
  const mapped = FIELD_ALIASES[key];
  if (!mapped) return "";
  const v = e[mapped as keyof SiemEvent];
  if (v == null) return "";
  return String(v).toLowerCase();
}

export function matchEvent(e: SiemEvent, q: ParsedQuery): boolean {
  for (const [k, v] of Object.entries(q.fields)) {
    if (k === "index" && v === "*") continue;
    const got = fieldValue(e, k);
    if (!got.includes(v)) return false;
  }
  const hay = [
    e.raw, e.host, e.user, e.srcIp, e.destIp, e.process, e.action,
    e.incidentId, e.sourcetype, e.eventCode,
  ].filter(Boolean).join(" ").toLowerCase();

  return q.terms.every((term) => hay.includes(term)) &&
    q.excluded.every((term) => !hay.includes(term));
}

export function searchEvents(events: SiemEvent[], query: string): SiemEvent[] {
  const trimmed = query.trim();
  if (!trimmed || trimmed === "*" || trimmed === "index=*") return events;
  const parsed = parseQuery(trimmed);
  return events.filter((event) => matchEvent(event, parsed));
}

export function fieldTop(
  events: SiemEvent[],
  field: "source" | "sourcetype" | "host" | "user" | "srcIp" | "severity" | "action",
  limit = 6,
) {
  const counts = new Map<string, number>();
  for (const event of events) {
    const value = event[field];
    if (value == null || value === "") continue;
    const key = String(value);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, Math.max(0, limit))
    .map(([value, count]) => ({ value, count }));
}

export const SAVED_SEARCHES = [
  { label: "All indexed", query: "index=*" },
  { label: "Honeypot success", query: "source=honeypot action=success" },
  { label: "Encoded PowerShell", query: "EventCode=4688 powershell" },
  { label: "DNS TXT activity", query: "dest_port=53 TXT" },
  { label: "Kerberoast RC4", query: "EventCode=4769 0x17" },
  { label: "Notables", query: "severity=critical" },
];

export function formatTs(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Invalid timestamp";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
}

export function formatTsShort(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "--:--:--";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
}

export const SOURCE_LABEL: Record<SourceKind, string> = {
  system: "system",
  honeypot: "honeypot",
  firewall: "firewall",
};
