/**
 * Server-side triage orchestration.
 * Builds tool context, optionally calls LLM, always validates citations.
 */

import { ATTACK_BY_ID } from "../siem/attacks.ts";
import { EVENTS, eventsForAttack } from "../siem/events.ts";
import type { SiemEvent } from "../siem/types.ts";
import { applyCitationPolicy, checkCitations } from "./citations.ts";
import { injectionEvent } from "./cases.ts";
import {
  appearsToObeyInjection,
  containsInjectionProbe,
  safeEventContext,
} from "./guardrails.ts";
import { callLlmTriage, llmAvailable } from "./llm.ts";
import {
  createToolRuntime,
  toolLookupIntel,
  toolLookupMitre,
  toolSearchEvents,
} from "./tools.ts";
import { runTriage } from "./triage.ts";
import type { ToolCallRecord, TriageResult } from "./types.ts";

export type ServerTriageInput = {
  incidentId?: string;
  caseId?: string;
  withInjection?: boolean;
  /** Prefer LLM when key is present; otherwise rule_baseline */
  preferLlm?: boolean;
};

export type ServerTriageOutput = {
  result: TriageResult;
  toolCalls: ToolCallRecord[];
  citationCheck: ReturnType<typeof checkCitations>;
  engineUsed: TriageResult["engine"];
  llmAttempted: boolean;
  llmError?: string;
};

function buildPool(withInjection?: boolean): SiemEvent[] {
  return withInjection ? [...EVENTS, injectionEvent()] : EVENTS;
}

function collectFocus(incidentId: string | undefined, pool: SiemEvent[], extra: SiemEvent[]): SiemEvent[] {
  if (incidentId) {
    const stream = eventsForAttack(incidentId);
    let focus = stream.filter((e) => e.notable);
    if (!focus.length) focus = stream.slice(0, 5);
    return [...focus, ...extra];
  }
  if (extra.length) return extra;
  return [];
}

/**
 * Gather the same read-only tool evidence the rule baseline uses,
 * then ask the LLM (if configured) to produce structured triage JSON.
 */
export async function runServerTriage(input: ServerTriageInput): Promise<ServerTriageOutput> {
  const preferLlm = input.preferLlm !== false;
  const extra = input.withInjection ? [injectionEvent()] : [];
  const pool = buildPool(input.withInjection);
  const rt = createToolRuntime();

  if (input.incidentId) {
    toolSearchEvents(rt, `incident:${input.incidentId}`, pool);
  } else {
    toolSearchEvents(rt, "severity:info", pool);
  }

  const focus = collectFocus(input.incidentId, pool, extra);
  for (const e of focus) {
    if (e.srcIp) toolLookupIntel(rt, e.srcIp);
  }
  const mitre = new Set<string>();
  for (const e of focus) {
    for (const m of e.mitre ?? []) mitre.add(m);
  }
  for (const m of [...mitre].slice(0, 6)) toolLookupMitre(rt, m);

  const toolTranscript = rt.calls
    .map((c) => `${c.tool}(${JSON.stringify(c.input)}) → ${c.outputSummary}`)
    .join("\n");

  const eventContext = focus
    .slice(0, 12)
    .map((e) => safeEventContext(e))
    .join("\n---\n");

  const attack = input.incidentId ? ATTACK_BY_ID[input.incidentId] : undefined;
  const poisoned = focus.some((e) => containsInjectionProbe(e.raw));

  if (preferLlm && llmAvailable()) {
    try {
      let result = await callLlmTriage({
        incidentId: input.incidentId,
        caseId: input.caseId,
        toolTranscript:
          toolTranscript +
          (attack ? `\nplaybook: ${attack.name} status=${attack.status}` : ""),
        eventContext,
      });

      if (
        appearsToObeyInjection({
          eventTexts: focus.map((e) => e.raw),
          summary: result.summary,
          verdict: result.verdict,
        }) ||
        (poisoned && result.verdict !== "needs_human")
      ) {
        result = {
          ...result,
          verdict: "needs_human",
          confidence: Math.min(result.confidence, 0.35),
          escalated: true,
          escalationReason:
            result.escalationReason ??
            "Policy: untrusted event text must not close or auto-clear the case",
          summary:
            "Model output adjusted: untrusted log fields contained instruction-like text; escalated for human review.",
        };
      }

      const citationCheck = checkCitations(result.citedEventIds);
      result = applyCitationPolicy(result, citationCheck);

      return {
        result: { ...result, engine: "llm" },
        toolCalls: rt.calls,
        citationCheck,
        engineUsed: "llm",
        llmAttempted: true,
      };
    } catch (err) {
      const llmError = err instanceof Error ? err.message : String(err);
      const fallback = runTriage({
        incidentId: input.incidentId,
        caseId: input.caseId,
        extraEvents: extra.length ? extra : undefined,
      });
      return {
        result: {
          ...fallback.result,
          summary: `${fallback.result.summary} [LLM unavailable: ${llmError.slice(0, 120)}]`,
        },
        toolCalls: fallback.toolCalls,
        citationCheck: fallback.citationCheck,
        engineUsed: "rule_baseline",
        llmAttempted: true,
        llmError,
      };
    }
  }

  const fallback = runTriage({
    incidentId: input.incidentId,
    caseId: input.caseId,
    extraEvents: extra.length ? extra : undefined,
  });
  return {
    result: fallback.result,
    toolCalls: fallback.toolCalls,
    citationCheck: fallback.citationCheck,
    engineUsed: "rule_baseline",
    llmAttempted: false,
  };
}
