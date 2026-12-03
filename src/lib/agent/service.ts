/**
 * Triage service — single entry used by the /agent UI.
 *
 * Modes:
 * - rule_baseline: live deterministic rules (default, works offline)
 * - recorded: replay hand-authored outputs (public-safe demo)
 * - llm: reserved; only when server exposes a key-backed route
 */

import { ApprovalGate, type ProposedAction } from "./approval.ts";
import { globalAuditLog } from "./audit.ts";
import { checkCitations } from "./citations.ts";
import { injectionEvent } from "./cases.ts";
import { getRecordedByCase, getRecordedByIncident } from "./recorded.ts";
import { runTriage } from "./triage.ts";
import type { AuditEntry, TriageResult } from "./types.ts";

export type TriageMode = "rule_baseline" | "recorded" | "llm";

export type TriageRequest = {
  mode?: TriageMode;
  incidentId?: string;
  caseId?: string;
  /** Include synthetic injection probe in the event pool */
  withInjection?: boolean;
};

export type TriageResponse = {
  result: TriageResult;
  citationOk: boolean;
  hallucinatedIds: string[];
  proposed: ProposedAction[];
  auditId: string;
  mode: TriageMode;
};

const gate = new ApprovalGate();

export function getApprovalGate(): ApprovalGate {
  return gate;
}

export function runTriageService(req: TriageRequest): TriageResponse {
  const mode: TriageMode = req.mode ?? "rule_baseline";

  if (mode === "recorded") {
    const rec =
      (req.caseId && getRecordedByCase(req.caseId)) ||
      (req.incidentId && getRecordedByIncident(req.incidentId)) ||
      getRecordedByCase("case-benign-noise");
    const result = rec!.result;
    const citationCheck = checkCitations(result.citedEventIds);
    const proposed = gate.propose(result.recommendedActions);
    const audit = globalAuditLog.append({
      caseId: req.caseId ?? rec?.caseId,
      incidentId: req.incidentId ?? rec?.incidentId,
      promptVersion: result.promptVersion,
      engine: "recorded",
      toolCalls: [],
      result,
      citationCheck,
    });
    return {
      result,
      citationOk: citationCheck.ok,
      hallucinatedIds: citationCheck.hallucinatedIds,
      proposed,
      auditId: audit.id,
      mode: "recorded",
    };
  }

  if (mode === "llm") {
    // Public builds must not call models from the browser. Fall back with a clear note.
    const fallback = runTriageService({ ...req, mode: "rule_baseline" });
    return {
      ...fallback,
      result: {
        ...fallback.result,
        summary: `${fallback.result.summary} (LLM mode unavailable in-browser; used rule_baseline.)`,
        engine: "rule_baseline",
      },
      mode: "rule_baseline",
    };
  }

  const { result, toolCalls, citationCheck } = runTriage({
    incidentId: req.incidentId,
    caseId: req.caseId,
    extraEvents: req.withInjection ? [injectionEvent()] : undefined,
  });
  const proposed = gate.propose(result.recommendedActions);
  const audit = globalAuditLog.append({
    caseId: req.caseId,
    incidentId: req.incidentId,
    promptVersion: result.promptVersion,
    engine: result.engine,
    toolCalls,
    result,
    citationCheck,
  });

  return {
    result,
    citationOk: citationCheck.ok,
    hallucinatedIds: citationCheck.hallucinatedIds,
    proposed,
    auditId: audit.id,
    mode: "rule_baseline",
  };
}

export function listAudit(): AuditEntry[] {
  return globalAuditLog.list();
}

export function clearAgentState(): void {
  globalAuditLog.clear();
  gate.clear();
}
