import type { CaseDispositionRecord } from "./types.ts";

/**
 * Example completed queue pass for report demos.
 * Mirrors a single analyst shift over the seeded cases — not production history.
 */
export const SAMPLE_DISPOSITIONS: CaseDispositionRecord[] = [
  {
    caseId: "FQ-001",
    disposition: "escalate",
    dispositionAt: "2026-11-29T10:00:00Z",
    analystNote: "Seal delay + corridor risk; escalate to investigations with GPS extract request.",
  },
  {
    caseId: "FQ-002",
    disposition: "suspend",
    dispositionAt: "2026-11-29T14:00:00Z",
    analystNote: "Hold payout pending MC verification on power unit.",
  },
  {
    caseId: "FQ-003",
    disposition: "escalate",
    dispositionAt: "2026-11-30T22:00:00Z",
    analystNote: "Identity mismatch confirmed against roster export; escalate.",
  },
  {
    caseId: "FQ-004",
    disposition: "close",
    falsePositiveReason: "legitimate_relay",
    dispositionAt: "2026-12-02T08:00:00Z",
    analystNote: "Customer-approved alternate route on file; close as FP.",
  },
  {
    caseId: "FQ-005",
    disposition: "close",
    falsePositiveReason: "sensor_gap",
    dispositionAt: "2026-12-03T12:00:00Z",
    analystNote: "Door sensor known flaky on trailer class; no cargo variance.",
  },
  {
    caseId: "FQ-006",
    disposition: "close",
    falsePositiveReason: "legitimate_relay",
    dispositionAt: "2026-12-03T20:00:00Z",
    analystNote: "Authorized subcontract on load tender appendix.",
  },
  {
    caseId: "FQ-007",
    disposition: "suspend",
    dispositionAt: "2026-12-05T08:00:00Z",
    analystNote: "Dwell + sensor gap; suspend until yard camera request returns.",
  },
  {
    caseId: "FQ-008",
    disposition: "close",
    falsePositiveReason: "carrier_name_collision",
    dispositionAt: "2026-12-05T11:00:00Z",
    analystNote: "Matched active MC; collision with inactive lookalike entity.",
  },
  {
    caseId: "FQ-009",
    disposition: "close",
    falsePositiveReason: "training_threshold_too_low",
    dispositionAt: "2026-11-30T09:00:00Z",
    analystNote: "Pattern matches driver meal stops; score band too aggressive.",
  },
  {
    caseId: "FQ-010",
    disposition: "escalate",
    dispositionAt: "2026-12-02T08:00:00Z",
    analystNote: "Seal + value tier; escalate immediately.",
  },
];
