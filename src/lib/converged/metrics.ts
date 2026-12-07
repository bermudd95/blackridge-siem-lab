/**
 * Converged LP dashboard metrics from synthetic seed + case state.
 * Separate from SIEM overview metrics (Windows/Cowrie/PA).
 */
import type { InvestigationCase } from "./types.ts";
import {
  SEED_BADGE,
  SEED_CAMERA,
  SEED_LOGICAL,
  SEED_POS,
} from "./seed-data.ts";

export type ChannelKey = "pos" | "badge" | "camera" | "logical";

export function channelCounts(): Record<ChannelKey, number> {
  return {
    pos: SEED_POS.length,
    badge: SEED_BADGE.length,
    camera: SEED_CAMERA.length,
    logical: SEED_LOGICAL.length,
  };
}

export function totalSeedEvents(): number {
  const c = channelCounts();
  return c.pos + c.badge + c.camera + c.logical;
}

/** Events bucketed by UTC calendar day for stacked area chart. */
export function channelVolumeByDay(): {
  day: string;
  label: string;
  pos: number;
  badge: number;
  camera: number;
  logical: number;
}[] {
  const map = new Map<
    string,
    { pos: number; badge: number; camera: number; logical: number }
  >();

  const bump = (ts: string, channel: ChannelKey) => {
    const day = ts.slice(0, 10);
    const row = map.get(day) ?? { pos: 0, badge: 0, camera: 0, logical: 0 };
    row[channel] += 1;
    map.set(day, row);
  };

  for (const e of SEED_POS) bump(e.ts, "pos");
  for (const e of SEED_BADGE) bump(e.ts, "badge");
  for (const e of SEED_CAMERA) bump(e.ts, "camera");
  for (const e of SEED_LOGICAL) bump(e.ts, "logical");

  return [...map.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([day, counts]) => ({
      day,
      // MM-DD for compact axis
      label: day.slice(5),
      ...counts,
    }));
}

export function posTypeMix(): { type: string; count: number }[] {
  const map = new Map<string, number>();
  for (const e of SEED_POS) {
    map.set(e.type, (map.get(e.type) ?? 0) + 1);
  }
  return [...map.entries()]
    .map(([type, count]) => ({ type, count }))
    .sort((a, b) => b.count - a.count);
}

export function storeEventMix(): { storeId: string; count: number }[] {
  const map = new Map<string, number>();
  const add = (storeId?: string) => {
    if (!storeId) return;
    map.set(storeId, (map.get(storeId) ?? 0) + 1);
  };
  for (const e of SEED_POS) add(e.storeId);
  for (const e of SEED_BADGE) add(e.storeId);
  for (const e of SEED_CAMERA) add(e.storeId);
  for (const e of SEED_LOGICAL) add(e.storeId);
  return [...map.entries()]
    .map(([storeId, count]) => ({ storeId, count }))
    .sort((a, b) => b.count - a.count);
}

export type CaseStatusKey =
  | "open"
  | "triage"
  | "investigate"
  | "refer"
  | "closed_benign"
  | "closed_other";

export function caseStatusMix(
  cases: InvestigationCase[],
): { status: CaseStatusKey; count: number }[] {
  const order: CaseStatusKey[] = [
    "open",
    "triage",
    "investigate",
    "refer",
    "closed_benign",
    "closed_other",
  ];
  const map = new Map<string, number>();
  for (const c of cases) {
    map.set(c.status, (map.get(c.status) ?? 0) + 1);
  }
  return order
    .filter((s) => (map.get(s) ?? 0) > 0)
    .map((status) => ({ status, count: map.get(status) ?? 0 }));
}

export function openCaseCount(cases: InvestigationCase[]): number {
  return cases.filter(
    (c) => c.status !== "closed_benign" && c.status !== "closed_other",
  ).length;
}
