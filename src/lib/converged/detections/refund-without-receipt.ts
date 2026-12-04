import type { DetectionModule } from "./types.ts";

/**
 * DET-REFUND-001 — Refund / return without receipt.
 * Thresholds are illustrative lab values, not production policy.
 */
export const refundWithoutReceipt: DetectionModule = {
  meta: {
    id: "DET-REFUND-001",
    name: "Refund without receipt",
    fraudCategory: "asset_misappropriation_refund",
    severity: "medium",
    thresholdSummary:
      "Illustrative: ≥3 no-receipt returns by one employee in 7 days totaling ≥$150, or ≥2 to the same cardLast4.",
    tuningNotes:
      "Tune amount and count by store volume. Suppress during documented customer-service recovery events. Evaluate on a held-out seed.",
    frameworks: [
      "ACFE Fraud Tree — Asset Misappropriation (fraudulent disbursements / cash)",
    ],
  },
  run(ctx) {
    const returns = ctx.pos.filter((t) => t.type === "return" && !t.hasReceipt);
    const byEmp = new Map<string, typeof returns>();
    for (const t of returns) {
      const list = byEmp.get(t.employeeId) ?? [];
      list.push(t);
      byEmp.set(t.employeeId, list);
    }

    const hits = [];
    for (const [employeeId, list] of byEmp) {
      const total = list.reduce((s, t) => s + Math.abs(t.amount), 0);
      const byCard = new Map<string, number>();
      for (const t of list) {
        if (!t.cardLast4) continue;
        byCard.set(t.cardLast4, (byCard.get(t.cardLast4) ?? 0) + 1);
      }
      const maxSameCard = Math.max(0, ...byCard.values());
      if ((list.length >= 3 && total >= 150) || maxSameCard >= 2) {
        hits.push({
          detectionId: "DET-REFUND-001",
          ts: list[list.length - 1]!.ts,
          storeId: list[0]!.storeId,
          employeeId,
          score: Math.min(1, 0.4 + list.length * 0.1 + (maxSameCard >= 2 ? 0.2 : 0)),
          summary: `No-receipt returns: n=${list.length}, sum=$${total.toFixed(2)}, maxSameCard=${maxSameCard}`,
          citedEventIds: list.map((t) => t.id),
        });
      }
    }
    return hits;
  },
};
