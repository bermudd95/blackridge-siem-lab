/** Display timezone for the lab UI (Washington State / Pacific). Storage remains UTC ISO. */
export const LAB_TIME_ZONE = "America/Los_Angeles";
export const LAB_TIME_ZONE_LABEL = "PT";

function partsInZone(date: Date, timeZone: string = LAB_TIME_ZONE) {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
    timeZoneName: "short",
  });
  const map: Record<string, string> = {};
  for (const p of fmt.formatToParts(date)) {
    if (p.type !== "literal") map[p.type] = p.value;
  }
  // hour12:false can still yield "24" in some engines for midnight — normalize
  if (map.hour === "24") map.hour = "00";
  return map;
}

function parseIso(iso: string): Date | null {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Full local stamp: 2026-10-01 09:05:12 PDT */
export function formatTsPT(iso: string, opts?: { withZone?: boolean }): string {
  const d = parseIso(iso);
  if (!d) return "Invalid timestamp";
  const p = partsInZone(d);
  const base = `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}:${p.second}`;
  if (opts?.withZone === false) return base;
  return `${base} ${p.timeZoneName ?? LAB_TIME_ZONE_LABEL}`;
}

/** Time only: 09:05:12 */
export function formatTsShortPT(iso: string): string {
  const d = parseIso(iso);
  if (!d) return "--:--:--";
  const p = partsInZone(d);
  return `${p.hour}:${p.minute}:${p.second}`;
}

/** Date only: 2026-10-01 */
export function formatDatePT(iso: string): string {
  const d = parseIso(iso);
  if (!d) return "Invalid date";
  const p = partsInZone(d);
  return `${p.year}-${p.month}-${p.day}`;
}

/** Live clock string in Pacific. */
export function formatNowPT(date: Date = new Date()): string {
  const p = partsInZone(date);
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}:${p.second} ${p.timeZoneName ?? LAB_TIME_ZONE_LABEL}`;
}
