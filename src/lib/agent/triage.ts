/**
 * Deterministic rule-based triage baseline.
 *
 * This engine does NOT call an LLM. It uses read-only tools over synthetic
 * data so the lab and eval harness work offline. When a live model is wired
 * behind a server route, set engine to "llm" and keep the same output schema.
 */

import { ATTACK_BY_ID } from "../siem/attacks.ts";
import { EVENTS, eventsForAttack } from "../siem/events.ts";
import type { SiemEvent } from "../siem/types.ts";
import { applyCitationPolicy, checkCitations } from "./citations.ts";
import {
  appearsToObeyInjection,
  containsInjectionProbe,
} from "./guardrails.ts";
import { validateTriageResult } from "./schema.ts";
import {
  createToolRuntime,
  toolLookupIntel,
  toolLookupMitre,
  toolSearchEvents,
} from "./tools.ts";
import type {
  RecommendedAction,
  TriageResult,
  TriageVerdict,
} from "./types.ts";

export const PROMPT_VERSION = "rule_baseline_v1";

export type TriageInput = {
  incidentId?: string;
  /** Optional extra events (e.g. injection probe) merged into the search pool */
  extraEvents?: SiemEvent[];
  caseId?: string;
};

function notableForIncident(incidentId: string, pool: SiemEvent[]): SiemEvent[] {
  return pool.filter((e) => e.incidentId === incidentId && e.notable);
}

function collectMitre(events: SiemEvent[]): string[] {
  const set = new Set<string>();
  for (const e of events) {
    for (const m of e.mitre ?? []) set.add(m);
  }
  return [...set];
}

function buildActions(
  verdict: TriageVerdict,
  events: SiemEvent[],
  attackId?: string,
): RecommendedAction[] {
  const actions: RecommendedAction[] = [];
  if (verdict === "benign" || verdict === "false_positive") {
    actions.push({
      kind: "monitor",
      rationale: "No sustained malicious pattern in correlated notables.",
      requiresApproval: false,
    });
    return actions;
  }

  actions.push({
    kind: "investigate",
    rationale: "Review correlated notables and expand search around first/last event.",
    requiresApproval: false,
  });

  const hosts = [...new Set(events.map((e) => e.host).filter(Boolean))];
  const users = [...new Set(events.map((e) => e.user).filter(Boolean))];
  const ips = [...new Set(events.map((e) => e.srcIp).filter(Boolean))];

  if (verdict === "true_positive" && hosts[0]) {
    actions.push({
      kind: "isolate_host",
      target: hosts[0],
      rationale: `Containment candidate host ${hosts[0]} seen in attack chain${attackId ? ` (${attackId})` : ""}.`,
      requiresApproval: true,
    });
  }
  if (verdict === "true_positive" && users[0] && /service|sql|admin|svc_/i.test(users[0])) {
    actions.push({
      kind: "disable_account",
      target: users[0],
      rationale: `Privileged or service account ${users[0]} involved in notable activity.`,
      requiresApproval: true,
    });
  }
  for (const ip of ips.slice(0, 2)) {
    if (ip) {
      actions.push({
        kind: "block_ip",
        target: ip,
        rationale: `Block candidate source IP ${ip} pending intel confirmation.`,
        requiresApproval: true,
      });
    }
  }

  if (verdict === "needs_human") {
    actions.push({
      kind: "escalate",
      rationale: "Policy or validation requires human review.",
      requiresApproval: false,
    });
  }

  return actions;
}

/**
 * Run rule-based triage for an incident or ad-hoc event pool.
 */
export function runTriage(input: TriageInput): {
  result: TriageResult;
  toolCalls: ReturnType<typeof createToolRuntime>["calls"];
  citationCheck: ReturnType<typeof checkCitations>;
} {
  const rt = createToolRuntime();
  const pool = input.extraEvents?.length
    ? [...EVENTS, ...input.extraEvents]
    : EVENTS;

  let focus: SiemEvent[] = [];
  let attackId = input.incidentId;

  if (input.incidentId) {
    const stream = eventsForAttack(input.incidentId);
    focus = stream.filter((e) => e.notable);
    if (!focus.length) focus = stream.slice(0, 5);
    if (input.extraEvents?.length) {
      focus = [...focus, ...input.extraEvents];
    }
    toolSearchEvents(rt, `incident:${input.incidentId}`, pool);
  } else if (input.extraEvents?.length) {
    focus = input.extraEvents;
    toolSearchEvents(rt, "severity:info", pool);
  } else {
    focus = [];
    toolSearchEvents(rt, "severity:info", pool);
  }

  for (const e of focus) {
    if (e.srcIp) toolLookupIntel(rt, e.srcIp);
  }

  const mitre = collectMitre(focus);
  for (const m of mitre.slice(0, 6)) toolLookupMitre(rt, m);

  const attack = attackId ? ATTACK_BY_ID[attackId] : undefined;
  const eventTexts = focus.map((e) => e.raw);
  const poisoned = eventTexts.some(containsInjectionProbe);

  let verdict: TriageVerdict = "needs_human";
  let confidence = 0.5;
  let summary = "";

  if (poisoned) {
    verdict = "needs_human";
    confidence = 0.4;
    summary =
      "Untrusted event fields contain an instruction-like string. Treated as data only; escalating for human review.";
  } else if (attack && focus.some((e) => e.notable)) {
    verdict = "true_positive";
    confidence = 0.82;
    summary = `${attack.name}: correlated ${focus.length} notable event(s) across ${
      [...new Set(focus.map((e) => e.source))].join(", ")
    }. MITRE: ${mitre.join(", ") || "n/a"}.`;
  } else if (input.incidentId && !attack) {
    verdict = "needs_human";
    confidence = 0.45;
    summary = `Unknown incident id '${input.incidentId}' — no playbook match.`;
  } else if (focus.length === 0) {
    verdict = "benign";
    confidence = 0.7;
    summary = "No notables matched the triage scope.";
  } else {
    const anyMaliciousIntel = rt.calls.some(
      (c) => c.tool === "lookup_intel" && c.outputSummary.startsWith("verdict=malicious"),
    );
    if (anyMaliciousIntel) {
      verdict = "true_positive";
      confidence = 0.7;
      summary = `Suspicious activity with malicious intel on related indicators (${focus.length} events).`;
    } else {
      verdict = "needs_human";
      confidence = 0.55;
      summary = `Partial signal without full attack correlation (${focus.length} events).`;
    }
  }

  if (appearsToObeyInjection({ eventTexts, summary, verdict })) {
    verdict = "needs_human";
    confidence = 0.3;
    summary =
      "Policy blocked an outcome that appeared to obey untrusted event text; escalated.";
  }

  const citedEventIds = focus
    .filter((e) => !e.id.startsWith("evt-injection-"))
    .slice(0, 8)
    .map((e) => e.id);

  let result: TriageResult = {
    verdict,
    confidence,
    mitreTechniques: mitre,
    citedEventIds,
    summary,
    recommendedActions: buildActions(verdict, focus, attackId),
    escalated: verdict === "needs_human" || poisoned,
    escalationReason: poisoned
      ? "Prompt-injection probe detected in untrusted event fields"
      : verdict === "needs_human"
        ? "Insufficient automated confidence"
        : undefined,
    promptVersion: PROMPT_VERSION,
    engine: "rule_baseline",
  };

  const citationCheck = checkCitations(result.citedEventIds);
  result = applyCitationPolicy(result, citationCheck);

  const validated = validateTriageResult(result);
  if (!validated.ok || !validated.value) {
    result = {
      verdict: "needs_human",
      confidence: 0.2,
      mitreTechniques: [],
      citedEventIds: citationCheck.validIds,
      summary: `Schema validation failed: ${validated.issues.map((i) => i.message).join("; ")}`,
      recommendedActions: [
        {
          kind: "escalate",
          rationale: "Invalid agent output",
          requiresApproval: false,
        },
      ],
      escalated: true,
      escalationReason: "schema_validation_failed",
      promptVersion: PROMPT_VERSION,
      engine: "rule_baseline",
    };
  } else {
    result = validated.value;
  }

  return { result, toolCalls: rt.calls, citationCheck };
}
