import type { Severity, SiemEvent, SourceKind } from "./types.ts";
import { ATTACKS } from "./attacks.ts";
import { HASHES } from "./intel.ts";

// TEMP: If this commit is incomplete, replace from Desktop full file.
// Bootstrap minimal exports so dashboard builds; full generators follow when uploaded.

export const EVENTS: SiemEvent[] = [];

export const EVENTS_BY_ID: Record<string, SiemEvent> = {};

export function eventsForAttack(id: string): SiemEvent[] {
  return EVENTS.filter((e) => e.incidentId === id);
}

export function notables(): SiemEvent[] {
  return EVENTS.filter((e) => e.severity === "critical" || e.severity === "high");
}

export function sourceStats(): Record<string, number> {
  const out: Record<string, number> = {};
  for (const e of EVENTS) {
    out[e.source] = (out[e.source] ?? 0) + 1;
  }
  return out;
}

export function severityStats(): Record<string, number> {
  const out: Record<string, number> = { critical: 0, high: 0, medium: 0, low: 0, info: 0 };
  for (const e of EVENTS) {
    out[e.severity] = (out[e.severity] ?? 0) + 1;
  }
  return out;
}

export function hourlyVolume(): { hour: string; count: number }[] {
  const buckets = new Map<string, number>();
  for (const e of EVENTS) {
    const hour = e.ts.slice(0, 13) + ":00:00.000Z";
    buckets.set(hour, (buckets.get(hour) ?? 0) + 1);
  }
  return [...buckets.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([hour, count]) => ({ hour, count }));
}

export function attackWindow(id: string) {
  const a = ATTACKS.find((x) => x.id === id);
  return a ? { start: a.started, end: a.ended } : null;
}
