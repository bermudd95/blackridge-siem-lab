/**
 * Deterministic LP case triage baseline (no LLM required).
 * Uses seed case + scenario expected disposition. Language stays lead-only.
 */

import { INDICATOR_DISCLAIMER } from "../converged/evidence.ts";
import { CONVERGED_SCENARIOS } from "../converged/scenarios.ts";
import { runAllDetections } from "../converged/detections/index.ts";
import {
  SEED_BADGE,
  SEED_BASELINES,
  SEED_CAMERA,
  SEED_LOGICAL,
  SEED_POS,
} from "../converged/seed-data.ts";
import type { InvestigationCase, ScenarioId } from "../converged/types.ts";
import type {
  LpRecommendedAction,
  LpTriageResult,
  LpVerdict,
} from "./types.ts";
import { REFERRAL_ACTIONS } from "./types.ts";

export const LP_PROMPT_VERSION = "lp_rule_baseline_v1";

function detectionsForScenario(scenarioId: ScenarioId) {
  const hits = runAllDetections({
    pos: SEED_POS,
    badge: SEED_BADGE,
    logical: SEED_LOGICAL,
    camera: SEED_CAMERA,
    baselines: SEED_BASELINES,
  });
  return hits.filter((h) => {
    if (scenarioId === "quiet-refunds") return h.detectionId === "DET-REFUND-001";
    if (scenarioId === "dark-window")
      return (
        h.detectionId === "DET-CAM-001" ||
        h.detectionId === "DET-VOID-001" ||
        h.detectionId === "DET-BADGE-001"
      );
    if (scenarioId === "borrowed-badge") return h.detectionId === "DET-PRES-001";
    if (scenarioId === "legitimate-night")
      return h.detectionId === "DET-BADGE-001" || h.detectionId === "DET-VOID-001";
    return false;
  });
}

function actionsFor(
  verdict: LpVerdict,
  scenarioId: ScenarioId,
): LpRecommendedAction[] {
  const actions: LpRecommendedAction[] = [];

  if (verdict === "close_benign") {
    actions.push({
      kind: "investigate",
      rationale:
        "Confirm scheduled inventory / published work orders against the off-hours window before closing.",
      requiresApproval: false,
    });
    actions.push({
      kind: "close_benign",
      rationale:
        "Scenario and signals align with documented operations. Close as benign only after that check — not because the model is quiet.",
      requiresApproval: false,
    });
    actions.push({
      kind: "monitor",
      rationale: "Tune off-hours baselines for known inventory nights to reduce repeat false leads.",
      requiresApproval: false,
    });
    return actions;
  }

  actions.push({
    kind: "investigate",
    rationale:
      "Review cited POS, badge, camera, and logical rows as leads. Do not treat detection output as a finding of fact.",
    requiresApproval: false,
  });
  actions.push({
    kind: "preserve_evidence",
    rationale:
      "Hash-export the case timeline before any status change that implies referral or closure.",
    requiresApproval: false,
  });

  if (scenarioId === "dark-window" || scenarioId === "borrowed-badge") {
    actions.push({
      kind: "request_camera_context",
      rationale:
        "Request NVR context or adjacent camera health for the cited window if policy allows — health gaps are not video proof.",
      requiresApproval: false,
    });
  }

  if (verdict === "refer_package") {
    actions.push({
      kind: "refer_to_hr_legal",
      rationale:
        "If leads remain after validation, refer the indicator package per policy. Referral is a process step, not a determination of misconduct.",
      requiresApproval: true,
    });
  }

  if (verdict === "needs_human") {
    actions.push({
      kind: "monitor",
      rationale: "Hold automated disposition; escalate for human case review.",
      requiresApproval: false,
    });
  }

  return actions.map((a) => ({
    ...a,
    requiresApproval: REFERRAL_ACTIONS.has(a.kind) ? true : a.requiresApproval,
  }));
}

/**
 * Run rule-based LP triage for a seed case id (scenario id).
 */
export function runLpTriage(caseLike: Pick<
  InvestigationCase,
  "id" | "title" | "summary" | "findings" | "citedEventIds" | "evidence" | "scenarioId"
>): LpTriageResult {
  const scenario = CONVERGED_SCENARIOS.find((s) => s.id === caseLike.id);
  const scenarioId = (caseLike.scenarioId ?? caseLike.id) as ScenarioId;
  const hits = detectionsForScenario(scenarioId);
  const cited = [
    ...new Set([
      ...caseLike.citedEventIds,
      ...hits.flatMap((h) => h.citedEventIds),
    ]),
  ].slice(0, 12);

  let verdict: LpVerdict = "needs_human";
  let confidence = 0.5;
  let summary = "";

  if (!scenario) {
    verdict = "needs_human";
    confidence = 0.35;
    summary = `Unknown LP case '${caseLike.id}'. No scenario playbook matched.`
  } else if (scenario.expectedDisposition === "closed_benign") {
    verdict = "close_benign";
    confidence = 0.78;
    summary = `${scenario.name}: off-hours access and transactional noise align with the published inventory-night storyline. Recommend validate calendar/work orders, then close as benign operations. Camera online and no cash-room access support that path — still confirm before closing.`;
  } else if (scenario.expectedDisposition === "refer") {
    verdict = "refer_package";
    confidence = 0.72;
    summary = `${scenario.name}: ${hits.length || caseLike.findings.length} detection lead(s) on cited channels. Preserve exports before any referral. Referral language is process-only — not a finding of policy violation or intent.`;
  } else if (scenario.expectedDisposition === "investigate") {
    verdict = "investigate";
    confidence = 0.7;
    summary = `${scenario.name}: multi-channel overlap (e.g. camera gap with transactional/physical activity) justifies continued investigation. Treat rows as leads until hashed evidence exists (${caseLike.evidence.length} package(s) on file in this browser session).`;
  } else {
    verdict = "needs_human";
    confidence = 0.45;
    summary = `${scenario.name}: disposition not automated; human review required.`;
  }

  if (caseLike.evidence.length === 0 && verdict === "refer_package") {
    summary +=
      " No verified evidence package is on the case yet — preserve before refer.";
  }

  const result: LpTriageResult = {
    caseId: caseLike.id,
    verdict,
    confidence,
    summary,
    citedEventIds: cited,
    recommendedActions: actionsFor(verdict, scenarioId),
    limitations: [
      INDICATOR_DISCLAIMER,
      "Rule baseline uses scenario design and seed detections — not a production LP model.",
      "Empty evidence inventory means timeline leads are not verified exports.",
    ],
    escalated: verdict === "needs_human",
    escalationReason:
      verdict === "needs_human" ? "Insufficient automated confidence for LP disposition" : undefined,
    promptVersion: LP_PROMPT_VERSION,
    engine: "rule_baseline",
  };

  return result;
}

/** Fixed recorded outputs for demo stability (same shape as live baseline). */
export function recordedLpTriage(caseId: string): LpTriageResult | null {
  const scenario = CONVERGED_SCENARIOS.find((s) => s.id === caseId);
  if (!scenario) return null;
  const base = runLpTriage({
    id: caseId,
    title: scenario.name,
    summary: scenario.headline,
    findings: [],
    citedEventIds: [],
    evidence: [],
    scenarioId: scenario.id,
  });
  return {
    ...base,
    engine: "recorded",
    promptVersion: "lp_recorded_v1",
    summary: `[recorded] ${base.summary}`,
  };
}
