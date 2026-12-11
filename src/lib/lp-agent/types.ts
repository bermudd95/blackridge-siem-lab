/**
 * LP / converged case triage agent types.
 * Parallel to SIEM agent — investigative leads only, not determinations.
 */

export type LpVerdict =
  | "investigate"
  | "refer_package"
  | "close_benign"
  | "needs_human";

export type LpActionKind =
  | "investigate"
  | "preserve_evidence"
  | "request_camera_context"
  | "refer_to_hr_legal"
  | "close_benign"
  | "monitor";

export type LpRecommendedAction = {
  kind: LpActionKind;
  rationale: string;
  /** Referral and similar process steps need analyst confirmation. */
  requiresApproval: boolean;
};

export type LpTriageResult = {
  caseId: string;
  verdict: LpVerdict;
  confidence: number;
  summary: string;
  citedEventIds: string[];
  recommendedActions: LpRecommendedAction[];
  /** Non-accusatory limitations always echoed in UI. */
  limitations: string[];
  escalated: boolean;
  escalationReason?: string;
  promptVersion: string;
  engine: "rule_baseline" | "recorded" | "llm";
};

export type LpProposedAction = {
  id: string;
  action: LpRecommendedAction;
  status: "pending" | "approved" | "rejected";
  decidedBy?: string;
};

export const REFERRAL_ACTIONS = new Set<LpActionKind>(["refer_to_hr_legal"]);
