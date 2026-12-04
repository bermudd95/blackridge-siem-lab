import type { DetectionModule } from "./types.ts";

/**
 * DET-CAM-001 — Camera offline overlapping other flagged activity.
 */
export const cameraOfflineOverlap: DetectionModule = {
  meta: {
    id: "DET-CAM-001",
    name: "Camera offline during flagged window",
    fraudCategory: "collusion_indicator",
    severity: "high",
    thresholdSummary:
      "Illustrative: camera offline/recording_gap overlapping voids or cash-room access within 15 minutes.",
    tuningNotes:
      "Camera flaps are noisy — require a second signal. Maintenance tickets should suppress.",
    frameworks: ["Converged physical + transactional correlation"],
  },
  run(ctx) {
    const gaps = ctx.camera.filter(
      (c) => c.status === "offline" || c.status === "recording_gap",
    );
    const hits = [];
    for (const g of gaps) {
      const gt = Date.parse(g.ts);
      const relatedPos = ctx.pos.filter((p) => {
        if (p.storeId !== g.storeId) return false;
        if (p.type !== "void" && p.type !== "no_sale") return false;
        const pt = Date.parse(p.ts);
        return Math.abs(pt - gt) <= 15 * 60 * 1000;
      });
      const relatedBadge = ctx.badge.filter((b) => {
        if (b.storeId !== g.storeId) return false;
        if (b.zone !== "cash_room" && b.type !== "cash_room_open") return false;
        const bt = Date.parse(b.ts);
        return Math.abs(bt - gt) <= 15 * 60 * 1000;
      });
      if (relatedPos.length === 0 && relatedBadge.length === 0) continue;
      hits.push({
        detectionId: "DET-CAM-001",
        ts: g.ts,
        storeId: g.storeId,
        employeeId: relatedBadge[0]?.employeeId ?? relatedPos[0]?.employeeId,
        score: 0.75 + (relatedBadge.length ? 0.1 : 0),
        summary: `Camera ${g.cameraId} gap overlaps voids=${relatedPos.length} cashRoom=${relatedBadge.length}`,
        citedEventIds: [
          g.id,
          ...relatedPos.slice(0, 5).map((p) => p.id),
          ...relatedBadge.map((b) => b.id),
        ],
      });
    }
    return hits;
  },
};
