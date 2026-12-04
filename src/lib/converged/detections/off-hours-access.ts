import type { DetectionModule } from "./types.ts";

/** DET-BADGE-001 — Off-hours badge or cash-room access (illustrative schedule). */
export const offHoursAccess: DetectionModule = {
  meta: {
    id: "DET-BADGE-001",
    name: "Off-hours badge or cash-room access",
    fraudCategory: "policy_exception",
    severity: "medium",
    thresholdSummary:
      "Illustrative: badge_in / cash_room_open outside 09:00–21:00 local store window, or cash room any time flagged for correlation.",
    tuningNotes:
      "Replace fixed hours with per-employee schedules when available. Inventory calendar should suppress or annotate.",
    frameworks: ["Physical security policy (illustrative)", "NIST SP 800-61"],
  },
  run(ctx) {
    const hits = [];
    for (const e of ctx.badge) {
      const hour = new Date(e.ts).getUTCHours();
      const cash = e.type === "cash_room_open" || e.zone === "cash_room";
      if (cash || (hour >= 2 && hour <= 8)) {
        hits.push({
          detectionId: "DET-BADGE-001",
          ts: e.ts,
          storeId: e.storeId,
          employeeId: e.employeeId,
          score: cash ? 0.7 : 0.45,
          summary: `${e.type} at ${e.zone} (off-hours/cash illustrative flag)`,
          citedEventIds: [e.id],
        });
      }
    }
    return hits;
  },
};
