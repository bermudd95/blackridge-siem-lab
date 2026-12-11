/**
 * Server-side LP triage: build case context, optional LLM, always fall back to rule_baseline.
 */

import { CONVERGED_SCENARIOS } from "../converged/scenarios.ts";
import { runAllDetections } from "../converged/detections/index.ts";
import {
  SEED_BADGE,
  SEED_BASELINES,
  SEED_CAMERA,
  SEED_LOGICAL,
  SEED_POS,
} from "../converged/seed-data.ts";
import type { InvestigationCase } from "../converged/types.ts";
import { llmAvailable } from "./llm.ts";
import { callLpLlmTriage } from "./llm.ts";
import { runLpTriage } from "./triage.ts";
import type { LpTriageResult } from "./types.ts";

export type ServerLpTriageInput = {
  caseId: string;
  /** Optional live case snapshot from client (evidence count, findings). */
  caseSnapshot?: Pick<
    InvestigationCase,
    "id" | "title" | "summary" | "findings" | "citedEventIds" | "evidence" | "scenarioId"
  >;
  preferLlm?: boolean;
};

export type ServerLpTriageOutput = {
  result: LpTriageResult;
  engineUsed: LpTriageResult["engine"];
  llmAttempted: boolean;
  llmError?: string;
  llmConfigured: boolean;
};

function detectionTranscript(scenarioId: string): string {
  const hits = runAllDetections({
    pos: SEED_POS,
    badge: SEED_BADGE,
    logical: SEED_LOGICAL,
    camera: SEED_CAMERA,
    baselines: SEED_BASELINES,
  }).filter((h) => {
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
  return hits
    .map(
      (h) =>
        `${h.detectionId} score=${h.score.toFixed(2)} cited=[${h.citedEventIds.join(",")}] ${h.summary}`,
    )
    .join("\n");
}

export async function runServerLpTriage(
  input: ServerLpTriageInput,
): Promise<ServerLpTriageOutput> {
  const preferLlm = input.preferLlm !== false;
  const scenario = CONVERGED_SCENARIOS.find((s) => s.id === input.caseId);
  const snap = input.caseSnapshot;

  const caseLike = {
    id: input.caseId,
    title: snap?.title ?? scenario?.name ?? input.caseId,
    summary: snap?.summary ?? scenario?.headline ?? "",
    findings: snap?.findings ?? [],
    citedEventIds: snap?.citedEventIds ?? [],
    evidence: snap?.evidence ?? [],
    scenarioId: snap?.scenarioId ?? scenario?.id,
  };

  if (preferLlm && llmAvailable() && scenario) {
    try {
      const result = await callLpLlmTriage({
        caseId: input.caseId,
        title: caseLike.title,
        summary: caseLike.summary,
        findings: caseLike.findings,
        citedEventIds: [
          ...new Set([
            ...caseLike.citedEventIds,
            ...detectionTranscript(input.caseId)
              .match(/\[(.*?)\]/g)
              ?.flatMap((m) => m.slice(1, -1).split(",").map((s) => s.trim()))
              .filter(Boolean) ?? [],
          ]),
        ],
        evidenceCount: caseLike.evidence.length,
        scenarioStory: scenario.story,
        expectedDisposition: scenario.expectedDisposition,
        detectionTranscript: detectionTranscript(input.caseId),
      });

      // Soft policy: empty evidence should not ship a high-confidence refer without note
      if (
        caseLike.evidence.length === 0 &&
        result.verdict === "refer_package" &&
        !result.summary.toLowerCase().includes("preserve")
      ) {
        result.summary +=
          " No hashed evidence package is on file yet — preserve exports before referral.";
      }

      return {
        result: { ...result, engine: "llm" },
        engineUsed: "llm",
        llmAttempted: true,
        llmConfigured: true,
      };
    } catch (err) {
      const llmError = err instanceof Error ? err.message : String(err);
      const fallback = runLpTriage(caseLike);
      return {
        result: {
          ...fallback,
          summary: `${fallback.summary} [LP LLM unavailable: ${llmError.slice(0, 120)}]`,
        },
        engineUsed: "rule_baseline",
        llmAttempted: true,
        llmError,
        llmConfigured: true,
      };
    }
  }

  const fallback = runLpTriage(caseLike);
  return {
    result: fallback,
    engineUsed: "rule_baseline",
    llmAttempted: false,
    llmConfigured: llmAvailable(),
  };
}
