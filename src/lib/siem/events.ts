import type { Severity, SiemEvent, SourceKind } from "./types.ts";
import { ATTACKS } from "./attacks.ts";
import { HASHES } from "./intel.ts";

// NOTE: Full event generators live on the lab author's working tree.
// This placeholder will be replaced by the complete synthetic stream.
// Temporary export so imports resolve during partial deploys.

export const EVENTS: SiemEvent[] = [];
export const EVENTS_BY_ID: Record<string, SiemEvent> = {};
export function eventsForAttack(_id: string): SiemEvent[] {
  return [];
}
