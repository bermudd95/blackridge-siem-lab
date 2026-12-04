import type { DetectionModule } from "./types.ts";

/**
 * DET-PRES-001 — Badge in store while VPN session is active elsewhere.
 * Illustrative time-proximity window only.
 */
export const impossiblePresence: DetectionModule = {
  meta: {
    id: "DET-PRES-001",
    name: "Impossible presence (badge vs VPN)",
    fraudCategory: "identity_misuse",
    severity: "critical",
    thresholdSummary:
      "Illustrative: badge event at store within ±30 minutes of VPN login for same employee from non-store sourceLabel.",
    tuningNotes:
      "Requires reliable employee identity binding. VPN source labels are synthetic. Never auto-accuse — indicator only.",
    frameworks: [
      "MITRE ATT&CK — Valid Accounts (T1078) context",
      "Insider-threat impossible travel / presence patterns",
    ],
  },
  run(ctx) {
    const vpn = ctx.logical.filter(
      (e) => e.type === "vpn_login" && e.success && !e.sourceLabel.startsWith("STORE-"),
    );
    const hits = [];
    for (const b of ctx.badge) {
      if (b.type !== "badge_in" && b.type !== "cash_room_open") continue;
      for (const v of vpn) {
        if (v.employeeId !== b.employeeId) continue;
        const bt = Date.parse(b.ts);
        const vt = Date.parse(v.ts);
        if (Number.isNaN(bt) || Number.isNaN(vt)) continue;
        if (Math.abs(bt - vt) > 30 * 60 * 1000) continue;
        hits.push({
          detectionId: "DET-PRES-001",
          ts: b.ts,
          storeId: b.storeId,
          employeeId: b.employeeId,
          score: 0.9,
          summary: `Badge ${b.type} at ${b.storeId} near VPN from ${v.sourceLabel}`,
          citedEventIds: [b.id, v.id],
        });
      }
    }
    return hits;
  },
};
