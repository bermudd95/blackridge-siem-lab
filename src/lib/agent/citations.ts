import { EVENTS_BY_ID } from "../siem/events.ts";
import type { CitationCheckResult } from "./types.ts";

/**
 * Every event ID the agent cites must exist in the real synthetic stream.
 * Hallucinated IDs are a hard failure and should force human escalation.
 */
export function checkCitations(
  citedEventIds: string[],
  knownIds: Readonly<Record<string, unknown>> = EVENTS_BY_ID,
): CitationCheckResult {
  const validIds: string[] = [];
  const hallucinatedIds: string[] = [];
  const seen = new Set<string>();

  for (const id of citedEventIds) {
    if (seen.has(id)) continue;
    seen.add(id);
    if (id in knownIds) validIds.push(id);
    else hallucinatedIds.push(id);
  }

  return {
    ok: hallucinatedIds.length === 0,
    validIds,
    hallucinatedIds,
  };
}

/** Apply citation failure policy: escalate + force needs_human when any ID is fake. */
export function applyCitationPolicy<T extends {
  citedEventIds: string[];
  escalated: boolean;
  escalationReason?: string;
  verdict: string;
  confidence: number;
}>(result: T, check: CitationCheckResult): T {
  if (check.ok) return result;
  return {
    ...result,
    escalated: true,
    escalationReason: `Hallucinated event citation(s): ${check.hallucinatedIds.join(", ")}`,
    verdict: "needs_human" as T["verdict"],
    confidence: Math.min(result.confidence, 0.35),
    citedEventIds: check.validIds,
  };
}
