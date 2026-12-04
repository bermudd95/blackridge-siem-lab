import type { DetectionModule } from "./types.ts";

/** DET-DISC-001 — Repeated discounts for one loyalty ID by one employee. */
export const repeatedDiscount: DetectionModule = {
  meta: {
    id: "DET-DISC-001",
    name: "Repeated discounts for one customer",
    fraudCategory: "collusion_indicator",
    severity: "low",
    thresholdSummary:
      "Illustrative: same employee + loyaltyId with ≥4 discount txns in 14 days.",
    tuningNotes:
      "Loyalty ID is synthetic. Exclude published promo codes when those feeds exist.",
    frameworks: ["ACFE Fraud Tree — Asset Misappropriation / policy exception"],
  },
  run(ctx) {
    const discounts = ctx.pos.filter((t) => t.type === "discount" && t.loyaltyId);
    const keyCount = new Map<string, typeof discounts>();
    for (const t of discounts) {
      const key = `${t.employeeId}|${t.loyaltyId}`;
      const list = keyCount.get(key) ?? [];
      list.push(t);
      keyCount.set(key, list);
    }
    const hits = [];
    for (const [key, list] of keyCount) {
      if (list.length < 4) continue;
      const [employeeId] = key.split("|");
      hits.push({
        detectionId: "DET-DISC-001",
        ts: list[list.length - 1]!.ts,
        storeId: list[0]!.storeId,
        employeeId,
        score: Math.min(1, list.length / 8),
        summary: `Discount cluster n=${list.length} for one loyalty ID`,
        citedEventIds: list.map((t) => t.id),
      });
    }
    return hits;
  },
};
