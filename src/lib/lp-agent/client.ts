/** Browser-safe client for POST /api/lp-triage */

import type { InvestigationCase } from "../converged/types.ts";
import type { LpTriageResult } from "./types.ts";

export type LpLiveTriageResponse = {
  result: LpTriageResult;
  engineUsed: LpTriageResult["engine"];
  llmAttempted: boolean;
  llmError?: string;
  llmConfigured: boolean;
};

export async function fetchLiveLpTriage(input: {
  caseId: string;
  caseSnapshot?: Pick<
    InvestigationCase,
    "id" | "title" | "summary" | "findings" | "citedEventIds" | "evidence" | "scenarioId"
  >;
}): Promise<LpLiveTriageResponse> {
  const res = await fetch("/api/lp-triage", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      caseId: input.caseId,
      caseSnapshot: input.caseSnapshot
        ? {
            id: input.caseSnapshot.id,
            title: input.caseSnapshot.title,
            summary: input.caseSnapshot.summary,
            findings: input.caseSnapshot.findings,
            citedEventIds: input.caseSnapshot.citedEventIds,
            evidence: input.caseSnapshot.evidence,
            scenarioId: input.caseSnapshot.scenarioId,
          }
        : undefined,
      preferLlm: true,
    }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(
      (err as { message?: string }).message || `lp-triage HTTP ${res.status}`,
    );
  }
  return (await res.json()) as LpLiveTriageResponse;
}
