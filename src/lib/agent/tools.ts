/**
 * Read-only tools the triage agent may call.
 * These wrap existing SIEM helpers — no mutation of the simulation.
 */

import { EVENTS, EVENTS_BY_ID } from "../siem/events.ts";
import { INTEL, MITRE } from "../siem/intel.ts";
import { searchEvents } from "../siem/query.ts";
import type { SiemEvent } from "../siem/types.ts";
import type { ToolCallRecord, ToolName } from "./types.ts";
import { safeEventContext } from "./guardrails.ts";

export type ToolRuntime = {
  calls: ToolCallRecord[];
};

function record(
  rt: ToolRuntime,
  tool: ToolName,
  input: unknown,
  outputSummary: string,
): void {
  rt.calls.push({
    tool,
    input,
    outputSummary,
    ts: new Date().toISOString(),
  });
}

export function createToolRuntime(): ToolRuntime {
  return { calls: [] };
}

/** Search the synthetic event stream (read-only). */
export function toolSearchEvents(
  rt: ToolRuntime,
  query: string,
  pool: SiemEvent[] = EVENTS,
): SiemEvent[] {
  const hits = searchEvents(pool, query).slice(0, 25);
  record(
    rt,
    "search_events",
    { query, poolSize: pool.length },
    `hits=${hits.length} ids=[${hits
      .slice(0, 8)
      .map((e) => e.id)
      .join(",")}]`,
  );
  return hits;
}

/** Look up an IP or domain in the lab intel table. */
export function toolLookupIntel(rt: ToolRuntime, indicator: string) {
  const hit = INTEL[indicator];
  record(
    rt,
    "lookup_intel",
    { indicator },
    hit
      ? `verdict=${hit.verdict} note=${hit.note.slice(0, 80)}`
      : "not_found",
  );
  return hit ?? null;
}

/** Resolve a MITRE technique id to name/tactic. */
export function toolLookupMitre(rt: ToolRuntime, techniqueId: string) {
  const hit = MITRE[techniqueId];
  record(
    rt,
    "lookup_mitre",
    { techniqueId },
    hit ? `${hit.id} ${hit.name} (${hit.tactic})` : "not_found",
  );
  return hit ?? null;
}

/** Fetch a single event by id (read-only); returns safe context string. */
export function toolGetEventContext(rt: ToolRuntime, eventId: string): string | null {
  const e = EVENTS_BY_ID[eventId];
  if (!e) {
    record(rt, "search_events", { eventId }, "not_found");
    return null;
  }
  const ctx = safeEventContext(e);
  record(rt, "search_events", { eventId }, `context_chars=${ctx.length}`);
  return ctx;
}
