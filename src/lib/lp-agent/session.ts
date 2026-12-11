/**
 * In-memory LP agent session: proposed referral actions + audit lines.
 */

import type { LpProposedAction, LpRecommendedAction, LpTriageResult } from "./types.ts";

let seq = 0;
const proposed: LpProposedAction[] = [];
const audit: {
  id: string;
  at: string;
  caseId: string;
  engine: string;
  verdict: string;
  summary: string;
}[] = [];

export function proposeLpActions(actions: LpRecommendedAction[]): LpProposedAction[] {
  const created: LpProposedAction[] = [];
  for (const action of actions) {
    if (!action.requiresApproval) continue;
    const item: LpProposedAction = {
      id: `lp-ap-${++seq}`,
      action,
      status: "pending",
    };
    proposed.push(item);
    created.push(item);
  }
  return created;
}

export function listLpProposed(): LpProposedAction[] {
  return [...proposed];
}

export function decideLpProposal(
  id: string,
  status: "approved" | "rejected",
  actor = "lab.analyst",
): LpProposedAction | null {
  const item = proposed.find((p) => p.id === id && p.status === "pending");
  if (!item) return null;
  item.status = status;
  item.decidedBy = actor;
  return item;
}

export function appendLpAudit(result: LpTriageResult) {
  const entry = {
    id: `lp-au-${++seq}`,
    at: new Date().toISOString(),
    caseId: result.caseId,
    engine: result.engine,
    verdict: result.verdict,
    summary: result.summary.slice(0, 160),
  };
  audit.push(entry);
  return entry;
}

export function listLpAudit() {
  return [...audit];
}

export function clearLpAgentSession() {
  proposed.length = 0;
  audit.length = 0;
  seq = 0;
}
