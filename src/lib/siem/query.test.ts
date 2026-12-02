import test from "node:test";
import assert from "node:assert/strict";
import {
  MAX_QUERY_LENGTH,
  SearchQueryError,
  parseQuery,
  searchEvents,
} from "./query.ts";
import type { SiemEvent } from "./types.ts";

const sample: SiemEvent[] = [
  {
    id: "evt-1",
    ts: "2026-10-01T09:00:00.000Z",
    source: "system",
    sourcetype: "WinEventLog:Security",
    index: "winevent",
    host: "FIN-WS-14",
    severity: "high",
    raw: "EventCode=4688 powershell.exe process created",
    eventCode: "4688",
    process: "powershell.exe",
    user: "MERIDIAN\\j.chen",
  },
  {
    id: "evt-2",
    ts: "2026-10-01T09:05:00.000Z",
    source: "firewall",
    sourcetype: "pan:traffic",
    index: "network",
    host: "FW-EDGE-01",
    severity: "low",
    raw: "src=10.0.0.1 dst=8.8.8.8 dport=53 action=allow DNS TXT",
    destPort: 53,
    action: "allow",
  },
];

test("parses field filters, quoted phrases, and exclusions", () => {
  assert.deepEqual(parseQuery('source=system host="FIN-WS-14" -failed'), {
    fields: { source: "system", host: "fin-ws-14" },
    terms: [],
    excluded: ["failed"],
  });
});

test("searches event fields and free-text content", () => {
  assert.deepEqual(searchEvents(sample, "EventCode=4688 powershell").map((event) => event.id), ["evt-1"]);
  assert.deepEqual(searchEvents(sample, "dest_port=53 TXT").map((event) => event.id), ["evt-2"]);
});

test("rejects unsupported fields rather than silently returning empty results", () => {
  assert.throws(() => parseQuery("password=secret"), SearchQueryError);
});

test("enforces query length and control-character limits", () => {
  assert.throws(() => parseQuery("a".repeat(MAX_QUERY_LENGTH + 1)), SearchQueryError);
  assert.throws(() => parseQuery("source=system\nseverity=high"), SearchQueryError);
});

test("rejects unmatched quotation marks", () => {
  assert.throws(() => parseQuery('host="FIN-WS-14'), SearchQueryError);
});

test("returns the full event set for an empty or wildcard query", () => {
  assert.equal(searchEvents(sample, "index=*").length, 2);
  assert.equal(searchEvents(sample, "").length, 2);
});
