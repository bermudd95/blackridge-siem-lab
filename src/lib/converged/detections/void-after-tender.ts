import type { DetectionModule } from "./types.ts";

/**
 * DET-VOID-001 — Elevated void rate vs peer baseline (illustrative).
 */
export const voidAfterTender: DetectionModule = {
  meta: {
    id: "DET-VOID-001",
    name: "Void rate above peer baseline",
    fraudCategory: "asset_misappropriation_cash",
    severity: "medium",
    thresholdSummary:
      "Illustrative: employee void rate ≥ 2.5× store peer baseline and ≥5 voids in window.",
    tuningNotes:
      "Baseline from peer cashiers same store/week. Inventory nights need a calendar suppress. Train/eval on different seeds.",
    frameworks: ["ACFE Fraud Tree — Asset Misappropriation"],
  },
  run(ctx) {
    const voids = ctx.pos.filter((t) => t.type === "void");
    const byEmp = new Map<string, typeof voids>();
    for (const t of voids) {
      const list = byEmp.get(t.employeeId) ?? [];
      list.push(t);
      byEmp.set(t.employeeId, list);
    }

    const hits = [];
    for (const [employeeId, list] of byEmp) {
      if (list.length < 5) continue;
      const storeId = list[0]!.storeId;
      const baseline = ctx.baselines[`${storeId}:void_rate`] ?? 3;
      if (list.length >= baseline * 2.5) {
        hits.push({
          detectionId: "DET-VOID-001",
          ts: list[list.length - 1]!.ts,
          storeId,
          employeeId,
          score: Math.min(1, list.length / (baseline * 4)),
          summary: `Voids n=${list.length} vs illustrative baseline ${baseline}`,
          citedEventIds: list.slice(0, 12).map((t) => t.id),
        });
      }
    }
    return hits;
  },
};
