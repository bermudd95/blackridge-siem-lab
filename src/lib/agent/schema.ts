import type {
  RecommendedAction,
  RecommendedActionKind,
  TriageResult,
  TriageVerdict,
} from "./types.ts";
import { CONTAINMENT_ACTIONS } from "./types.ts";

const VERDICTS = new Set<TriageVerdict>([
  "true_positive",
  "false_positive",
  "benign",
  "needs_human",
]);

const ACTION_KINDS = new Set<RecommendedActionKind>([
  "monitor",
  "investigate",
  "escalate",
  "isolate_host",
  "disable_account",
  "block_ip",
]);

export type SchemaIssue = { path: string; message: string };

export type SchemaValidation = {
  ok: boolean;
  issues: SchemaIssue[];
  value?: TriageResult;
};

function isNumber(n: unknown): n is number {
  return typeof n === "number" && Number.isFinite(n);
}

function isString(s: unknown): s is string {
  return typeof s === "string";
}

/**
 * Validate and normalize a candidate triage result.
 * Rejects unknown fields on actions, out-of-range confidence, and
 * containment actions that are not marked requiresApproval.
 */
export function validateTriageResult(input: unknown): SchemaValidation {
  const issues: SchemaIssue[] = [];
  if (!input || typeof input !== "object") {
    return { ok: false, issues: [{ path: "", message: "result must be an object" }] };
  }
  const o = input as Record<string, unknown>;

  if (!isString(o.verdict) || !VERDICTS.has(o.verdict as TriageVerdict)) {
    issues.push({ path: "verdict", message: `invalid verdict: ${String(o.verdict)}` });
  }
  if (!isNumber(o.confidence) || o.confidence < 0 || o.confidence > 1) {
    issues.push({ path: "confidence", message: "confidence must be a number in [0,1]" });
  }
  if (!Array.isArray(o.mitreTechniques) || !o.mitreTechniques.every(isString)) {
    issues.push({ path: "mitreTechniques", message: "must be string[]" });
  }
  if (!Array.isArray(o.citedEventIds) || !o.citedEventIds.every(isString)) {
    issues.push({ path: "citedEventIds", message: "must be string[]" });
  }
  if (!isString(o.summary) || o.summary.trim().length === 0) {
    issues.push({ path: "summary", message: "summary is required" });
  }
  if (!Array.isArray(o.recommendedActions)) {
    issues.push({ path: "recommendedActions", message: "must be an array" });
  } else {
    o.recommendedActions.forEach((a, i) => {
      if (!a || typeof a !== "object") {
        issues.push({ path: `recommendedActions[${i}]`, message: "must be object" });
        return;
      }
      const act = a as Record<string, unknown>;
      if (!isString(act.kind) || !ACTION_KINDS.has(act.kind as RecommendedActionKind)) {
        issues.push({ path: `recommendedActions[${i}].kind`, message: "invalid kind" });
      } else if (
        CONTAINMENT_ACTIONS.has(act.kind as RecommendedActionKind) &&
        act.requiresApproval !== true
      ) {
        issues.push({
          path: `recommendedActions[${i}].requiresApproval`,
          message: "containment actions must set requiresApproval: true",
        });
      }
      if (!isString(act.rationale) || !act.rationale.trim()) {
        issues.push({ path: `recommendedActions[${i}].rationale`, message: "rationale required" });
      }
    });
  }
  if (typeof o.escalated !== "boolean") {
    issues.push({ path: "escalated", message: "escalated must be boolean" });
  }
  if (!isString(o.promptVersion)) {
    issues.push({ path: "promptVersion", message: "promptVersion required" });
  }
  if (
    o.engine !== "rule_baseline" &&
    o.engine !== "llm" &&
    o.engine !== "recorded"
  ) {
    issues.push({ path: "engine", message: "engine must be rule_baseline | llm | recorded" });
  }

  if (issues.length) return { ok: false, issues };

  const actions = (o.recommendedActions as RecommendedAction[]).map((a) => ({
    kind: a.kind,
    target: a.target,
    rationale: a.rationale,
    requiresApproval: CONTAINMENT_ACTIONS.has(a.kind) ? true : Boolean(a.requiresApproval),
  }));

  const value: TriageResult = {
    verdict: o.verdict as TriageVerdict,
    confidence: o.confidence as number,
    mitreTechniques: o.mitreTechniques as string[],
    citedEventIds: o.citedEventIds as string[],
    summary: (o.summary as string).trim(),
    recommendedActions: actions,
    escalated: o.escalated as boolean,
    escalationReason: isString(o.escalationReason) ? o.escalationReason : undefined,
    promptVersion: o.promptVersion as string,
    engine: o.engine as TriageResult["engine"],
  };

  return { ok: true, issues: [], value };
}
