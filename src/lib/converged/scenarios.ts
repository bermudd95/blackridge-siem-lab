import type { ConvergedScenario } from "./types.ts";

/**
 * Four converged scenarios — parallel to Blackridge's four SIEM campaigns.
 * All names, stores, and thresholds are synthetic / illustrative.
 */
export const CONVERGED_SCENARIOS: ConvergedScenario[] = [
  {
    id: "quiet-refunds",
    code: "MC-LP-2026-01",
    name: "Quiet Refunds",
    headline:
      "One cashier issues repeated no-receipt refunds to the same card last-fours on a single shift pattern.",
    severity: "medium",
    expectedDisposition: "refer",
    primaryEmployeeIds: ["emp-cashier-07"],
    storeIds: ["ST-BELLEVUE"],
    frameworks: [
      "ACFE Fraud Tree — Asset Misappropriation (cash / fraudulent disbursements)",
      "NIST SP 800-61 — Detection & Analysis",
    ],
    story: [
      "Over several weeks, register R12 at Bellevue shows an elevated rate of returns without a linked original receipt.",
      "Amounts cluster below a supervisory review band. The same four card last-fours recur with one employee ID.",
      "Peer cashiers on the same registers do not show a comparable no-receipt rate (illustrative baseline).",
      "Finding is an indicator set for LP referral — not a determination of intent or policy violation.",
    ],
  },
  {
    id: "dark-window",
    code: "MC-LP-2026-02",
    name: "Dark Window",
    headline:
      "A sales-floor camera goes offline while voids spike and the cash room is accessed.",
    severity: "high",
    expectedDisposition: "investigate",
    primaryEmployeeIds: ["emp-lead-03", "emp-cashier-12"],
    storeIds: ["ST-TACOMA"],
    frameworks: [
      "ACFE Fraud Tree — Asset Misappropriation",
      "Converged physical + transactional correlation",
      "NIST SP 800-61 — Detection & Analysis",
    ],
    story: [
      "Camera CAM-SF-02 (sales floor / register line) reports offline for a bounded window.",
      "During the same window, void volume on two registers exceeds the store's illustrative peer baseline.",
      "Cash-room badge activity occurs once inside the camera gap.",
      "The investigation value is the overlap — camera gap alone is insufficient; combined signals justify triage.",
    ],
  },
  {
    id: "borrowed-badge",
    code: "MC-LP-2026-03",
    name: "Borrowed Badge",
    headline:
      "A badge is presented at a store while the badge owner holds an active VPN session elsewhere, then POS backend admin login after hours.",
    severity: "critical",
    expectedDisposition: "refer",
    primaryEmployeeIds: ["emp-supervisor-02", "emp-it-01"],
    storeIds: ["ST-EVERETT"],
    frameworks: [
      "MITRE ATT&CK — Valid Accounts (T1078) / contextual insider patterns",
      "Impossible presence (physical vs logical)",
      "NIST SP 800-61 — Containment, Eradication & Recovery (referral path)",
    ],
    story: [
      "Badge B-8841 opens the stockroom at Everett while the assigned employee has an active VPN session from a residential network label.",
      "Minutes later, the POS backend records an admin-level login outside the published maintenance window.",
      "This is an identity and access integrity indicator. Disposition language stays non-accusatory pending HR/legal process.",
    ],
  },
  {
    id: "legitimate-night",
    code: "MC-LP-2026-04",
    name: "Legitimate Night",
    headline:
      "Overnight inventory produces off-hours badge access and elevated voids that must close as benign.",
    severity: "low",
    expectedDisposition: "closed_benign",
    primaryEmployeeIds: ["emp-manager-01", "emp-cashier-03", "emp-cashier-09"],
    storeIds: ["ST-BELLEVUE"],
    frameworks: [
      "False-positive discipline",
      "NIST SP 800-61 — Post-Incident activity (lessons: tune baselines for scheduled events)",
    ],
    story: [
      "Corporate inventory night is on the store calendar. Multiple employees badge into stockroom and sales floor after posted hours.",
      "Voids and no-sales rise while counts are corrected at the register.",
      "Camera coverage remains online. No cash-room access. VPN activity is absent for floor staff.",
      "A tuned process should close this as benign operations — a deliberate false-positive test for the lab.",
    ],
  },
];

export const SCENARIO_BY_ID = Object.fromEntries(
  CONVERGED_SCENARIOS.map((s) => [s.id, s]),
) as Record<string, ConvergedScenario>;
