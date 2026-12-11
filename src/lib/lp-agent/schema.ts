import type {
  LpActionKind,
  LpRecommendedAction,
  LpTriageResult,
  LpVerdict,
} from "./types.ts";
import { REFERRAL_ACTIONS } from "./types.ts";

const VERDICTS = new Set<LpVerdict>([
  "investigate",
  "refer_package",
  "close_benign",
  "needs_human",
]);

const ACTION_KINDS = new Set<LpActionKind>([
  "investigate",
  "preserve_evidence",
  "request_camera_context",
  "refer_to_hr_legal",
  "close_benign",
  "monitor",
]);

export type LpSchemaIssue = { path: string; message: string };

export function validateLpTriageResult(input: unknown): {
  ok: boolean;
  issues: LpSchemaIssue[];
  value?: LpTriageResult;
} {
  const issues: LpSchemaIssue[] = [];
  if (!input || typeof input !== "object") {
    return { ok: false, issues: [{ path: "", message: "result must be an object" }] };
  }
  const o = input as Record<string, unknown>;

  if (typeof o.caseId !== "string" || !o.caseId.trim()) {
    issues.push({ path: "caseId", message: "caseId required" });
  }
  if (typeof o.verdict !== "string" || !VERDICTS.has(o.verdict as LpVerdict)) {
    issues.push({ path: "verdict", message: `invalid verdict: ${String(o.verdict)}` });
  }
  if (typeof o.confidence !== "number" || o.confidence < 0 || o.confidence > 1) {
    issues.push({ path: "confidence", message: "confidence must be in [0,1]" });
  }
  if (typeof o.summary !== "string" || !o.summary.trim()) {
    issues.push({ path: "summary", message: "summary required" });
  }
  if (!Array.isArray(o.citedEventIds) || !o.citedEventIds.every((x) => typeof x === "string")) {
    issues.push({ path: "citedEventIds", message: "must be string[]" });
  }
  if (!Array.isArray(o.recommendedActions)) {
    issues.push({ path: "recommendedActions", message: "must be array" });
  } else {
    o.recommendedActions.forEach((a, i) => {
      if (!a || typeof a !== "object") {
        issues.push({ path: `recommendedActions[${i}]`, message: "must be object" });
        return;
      }
      const act = a as Record<string, unknown>;
      if (typeof act.kind !== "string" || !ACTION_KINDS.has(act.kind as LpActionKind)) {
        issues.push({ path: `recommendedActions[${i}].kind`, message: "invalid kind" });
      } else if (
        REFERRAL_ACTIONS.has(act.kind as LpActionKind) &&
        act.requiresApproval !== true
      ) {
        issues.push({
          path: `recommendedActions[${i}].requiresApproval`,
          message: "refer_to_hr_legal must set requiresApproval: true",
        });
      }
      if (typeof act.rationale !== "string" || !act.rationale.trim()) {
        issues.push({ path: `recommendedActions[${i}].rationale`, message: "rationale required" });
      }
    });
  }
  if (typeof o.escalated !== "boolean") {
    issues.push({ path: "escalated", message: "escalated must be boolean" });
  }

  if (issues.length) return { ok: false, issues };

  const actions = (o.recommendedActions as LpRecommendedAction[]).map((a) => ({
    kind: a.kind,
    rationale: a.rationale,
    requiresApproval: REFERRAL_ACTIONS.has(a.kind) ? true : Boolean(a.requiresApproval),
  }));

  const limitations = Array.isArray(o.limitations)
    ? (o.limitations as unknown[]).filter((x): x is string => typeof x === "string")
    : [];

  const value: LpTriageResult = {
    caseId: (o.caseId as string).trim(),
    verdict: o.verdict as LpVerdict,
    confidence: o.confidence as number,
    summary: (o.summary as string).trim(),
    citedEventIds: o.citedEventIds as string[],
    recommendedActions: actions,
    limitations,
    escalated: o.escalated as boolean,
    escalationReason:
      typeof o.escalationReason === "string" ? o.escalationReason : undefined,
    promptVersion:
      typeof o.promptVersion === "string" ? o.promptVersion : "lp_llm_unknown",
    engine: o.engine === "llm" || o.engine === "recorded" ? o.engine : "llm",
  };

  return { ok: true, issues: [], value };
}
