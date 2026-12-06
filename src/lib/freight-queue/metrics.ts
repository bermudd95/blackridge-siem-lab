import { metSla } from "./queue.ts";
import type {
  CaseDispositionRecord,
  FalsePositiveReason,
  ModelFlaggedCase,
  QueueMetrics,
  Workstream,
} from "./types.ts";

const WORKSTREAMS: Workstream[] = [
  "theft",
  "subcontracting",
  "identity_mismatch",
  "anomaly",
];

export function computeQueueMetrics(
  cases: ModelFlaggedCase[],
  dispositions: CaseDispositionRecord[],
): QueueMetrics {
  const byCase = new Map(dispositions.map((d) => [d.caseId, d]));

  // Cases per calendar day (UTC date of flaggedAt)
  const dayCounts = new Map<string, number>();
  for (const c of cases) {
    const day = c.flaggedAt.slice(0, 10);
    dayCounts.set(day, (dayCounts.get(day) ?? 0) + 1);
  }
  const casesPerDay = [...dayCounts.entries()]
    .map(([day, count]) => ({ day, count }))
    .sort((a, b) => a.day.localeCompare(b.day));

  const openBacklog = cases.filter((c) => !byCase.has(c.id)).length;

  let slaEvaluated = 0;
  let slaMet = 0;
  for (const c of cases) {
    const d = byCase.get(c.id);
    const ok = metSla(c, d);
    if (ok === null) continue;
    slaEvaluated += 1;
    if (ok) slaMet += 1;
  }
  const slaAdherencePct =
    slaEvaluated === 0 ? 0 : Math.round((slaMet / slaEvaluated) * 1000) / 10;

  const precisionByWorkstream = WORKSTREAMS.map((workstream) => {
    const wsCases = cases.filter((c) => c.workstream === workstream);
    let truePositives = 0;
    let closedAsFp = 0;
    for (const c of wsCases) {
      if (c.isTruePositive) truePositives += 1;
      const d = byCase.get(c.id);
      if (d?.disposition === "close" && d.falsePositiveReason) {
        closedAsFp += 1;
      }
    }
    // Precision among model flags: TP / (TP + closed-as-FP that were labeled TP in seed is separate).
    // Lab definition: of cases the model flagged in this workstream, share that are seed TPs.
    const flagged = wsCases.length;
    const precision =
      flagged === 0 ? null : Math.round((truePositives / flagged) * 1000) / 10;
    return { workstream, truePositives, closedAsFp, precision };
  });

  const reasonCounts = new Map<FalsePositiveReason, number>();
  for (const d of dispositions) {
    if (d.disposition !== "close" || !d.falsePositiveReason) continue;
    reasonCounts.set(
      d.falsePositiveReason,
      (reasonCounts.get(d.falsePositiveReason) ?? 0) + 1,
    );
  }
  const topFalsePositiveReasons = [...reasonCounts.entries()]
    .map(([reason, count]) => ({ reason, count }))
    .sort((a, b) => b.count - a.count || a.reason.localeCompare(b.reason));

  return {
    casesPerDay,
    openBacklog,
    slaAdherencePct,
    precisionByWorkstream,
    topFalsePositiveReasons,
  };
}
