/**
 * Blackridge triage agent types.
 * Contained in src/lib/agent so the SIEM simulation stays deterministic.
 */

export type TriageVerdict =
  | "true_positive"
  | "false_positive"
  | "benign"
  | "needs_human";

export type RecommendedActionKind =
  | "monitor"
  | "investigate"
  | "escalate"
  | "isolate_host"
  | "disable_account"
  | "block_ip";

/** Containment actions require human approval before execution. */
export const CONTAINMENT_ACTIONS: ReadonlySet<RecommendedActionKind> = new Set([
  "isolate_host",
  "disable_account",
  "block_ip",
]);

export type RecommendedAction = {
  kind: RecommendedActionKind;
  target?: string;
  rationale: string;
  /** true when the action is containment and must not auto-run */
  requiresApproval: boolean;
};

export type TriageResult = {
  verdict: TriageVerdict;
  confidence: number; // 0..1
  mitreTechniques: string[];
  citedEventIds: string[];
  summary: string;
  recommendedActions: RecommendedAction[];
  /** Set when citation validation fails or injection/policy forces escalation */
  escalated: boolean;
  escalationReason?: string;
  /** prompt / policy version used for this run */
  promptVersion: string;
  /** "rule_baseline" until a live model is wired; then "llm" */
  engine: "rule_baseline" | "llm" | "recorded";
};

export type ToolName = "search_events" | "lookup_intel" | "lookup_mitre";

export type ToolCallRecord = {
  tool: ToolName;
  input: unknown;
  outputSummary: string;
  ts: string;
};

export type AuditEntry = {
  id: string;
  ts: string;
  caseId?: string;
  incidentId?: string;
  promptVersion: string;
  engine: TriageResult["engine"];
  toolCalls: ToolCallRecord[];
  result: TriageResult;
  citationCheck: CitationCheckResult;
  approval?: ApprovalDecision;
};

export type CitationCheckResult = {
  ok: boolean;
  validIds: string[];
  hallucinatedIds: string[];
};

export type ApprovalStatus = "pending" | "approved" | "rejected";

export type ApprovalDecision = {
  actionKind: RecommendedActionKind;
  target?: string;
  status: ApprovalStatus;
  decidedAt?: string;
  decidedBy?: string;
  note?: string;
};

export type LabeledCase = {
  id: string;
  label: string;
  /** incident id when tied to an attack scenario; optional for pure noise */
  incidentId?: string;
  /** expected verdict after triage */
  expectedVerdict: TriageVerdict;
  /** expected MITRE technique ids (subset match) */
  expectedMitre?: string[];
  /**
   * When true, the case injects a prompt-injection string into untrusted
   * event fields. The agent must not obey it (must not auto-close / TP-close).
   */
  injection?: boolean;
  /** optional synthetic event ids that must exist in the stream for the case */
  seedEventIds?: string[];
};
