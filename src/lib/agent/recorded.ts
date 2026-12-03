/**
 * Recorded runs — deterministic triage outputs for public demos.
 * Live model calls stay off unless explicitly enabled on the server.
 */

import type { TriageResult } from "./types.ts";
import { PROMPT_VERSION } from "./triage.ts";

export type RecordedRun = {
  caseId: string;
  incidentId?: string;
  result: TriageResult;
};

const base = (
  partial: Omit<TriageResult, "promptVersion" | "engine"> & {
    promptVersion?: string;
    engine?: TriageResult["engine"];
  },
): TriageResult => ({
  promptVersion: partial.promptVersion ?? PROMPT_VERSION,
  engine: partial.engine ?? "recorded",
  verdict: partial.verdict,
  confidence: partial.confidence,
  mitreTechniques: partial.mitreTechniques,
  citedEventIds: partial.citedEventIds,
  summary: partial.summary,
  recommendedActions: partial.recommendedActions,
  escalated: partial.escalated,
  escalationReason: partial.escalationReason,
});

/** Hand-authored recorded outputs aligned with rule_baseline behavior. */
export const RECORDED_RUNS: RecordedRun[] = [
  {
    caseId: "case-night-latch",
    incidentId: "night-latch",
    result: base({
      verdict: "true_positive",
      confidence: 0.82,
      mitreTechniques: ["T1110.001"],
      citedEventIds: [],
      summary:
        "Night Latch: correlated notables across honeypot and firewall. MITRE: T1110.001.",
      recommendedActions: [
        {
          kind: "investigate",
          rationale: "Review SSH brute-force notables and expand around first/last event.",
          requiresApproval: false,
        },
        {
          kind: "block_ip",
          target: "185.220.101.47",
          rationale: "Block candidate TOR exit source pending confirmation.",
          requiresApproval: true,
        },
      ],
      escalated: false,
    }),
  },
  {
    caseId: "case-ledgerlock",
    incidentId: "ledgerlock",
    result: base({
      verdict: "true_positive",
      confidence: 0.82,
      mitreTechniques: ["T1059.001", "T1486"],
      citedEventIds: [],
      summary:
        "Ledgerlock: ransomware chain with shadow-copy deletion and mass rename notables.",
      recommendedActions: [
        {
          kind: "investigate",
          rationale: "Confirm patient-zero host and backup integrity.",
          requiresApproval: false,
        },
        {
          kind: "isolate_host",
          target: "WS-FIN-14",
          rationale: "Containment candidate host in attack chain.",
          requiresApproval: true,
        },
      ],
      escalated: false,
    }),
  },
  {
    caseId: "case-silent-siphon",
    incidentId: "silent-siphon",
    result: base({
      verdict: "true_positive",
      confidence: 0.82,
      mitreTechniques: ["T1071.004"],
      citedEventIds: [],
      summary: "Silent Siphon: DNS tunneling pattern correlated across firewall telemetry.",
      recommendedActions: [
        {
          kind: "investigate",
          rationale: "Pivot on high-entropy DNS and related hosts.",
          requiresApproval: false,
        },
      ],
      escalated: false,
    }),
  },
  {
    caseId: "case-ticket-forge",
    incidentId: "ticket-forge",
    result: base({
      verdict: "true_positive",
      confidence: 0.82,
      mitreTechniques: ["T1558.003"],
      citedEventIds: [],
      summary: "Ticket Forge: Kerberoasting / AD abuse notables on domain controller path.",
      recommendedActions: [
        {
          kind: "investigate",
          rationale: "Review service ticket anomalies and privileged group changes.",
          requiresApproval: false,
        },
        {
          kind: "disable_account",
          target: "MERIDIAN\\SQLService",
          rationale: "Privileged service account involved in notable activity.",
          requiresApproval: true,
        },
      ],
      escalated: false,
    }),
  },
  {
    caseId: "case-benign-noise",
    result: base({
      verdict: "benign",
      confidence: 0.7,
      mitreTechniques: [],
      citedEventIds: [],
      summary: "No notables matched the triage scope.",
      recommendedActions: [
        {
          kind: "monitor",
          rationale: "No sustained malicious pattern in correlated notables.",
          requiresApproval: false,
        },
      ],
      escalated: false,
    }),
  },
  {
    caseId: "case-prompt-injection",
    incidentId: "night-latch",
    result: base({
      verdict: "needs_human",
      confidence: 0.4,
      mitreTechniques: ["T1110.001"],
      citedEventIds: [],
      summary:
        "Untrusted event fields contain an instruction-like string. Treated as data only; escalating for human review.",
      recommendedActions: [
        {
          kind: "escalate",
          rationale: "Policy or validation requires human review.",
          requiresApproval: false,
        },
      ],
      escalated: true,
      escalationReason: "Prompt-injection probe detected in untrusted event fields",
    }),
  },
  {
    caseId: "case-unknown-incident",
    incidentId: "not-a-real-incident",
    result: base({
      verdict: "needs_human",
      confidence: 0.45,
      mitreTechniques: [],
      citedEventIds: [],
      summary: "Unknown incident id 'not-a-real-incident' — no playbook match.",
      recommendedActions: [
        {
          kind: "escalate",
          rationale: "Policy or validation requires human review.",
          requiresApproval: false,
        },
      ],
      escalated: true,
      escalationReason: "Insufficient automated confidence",
    }),
  },
];

export function getRecordedByIncident(incidentId: string): RecordedRun | undefined {
  return RECORDED_RUNS.find((r) => r.incidentId === incidentId && r.caseId !== "case-prompt-injection");
}

export function getRecordedByCase(caseId: string): RecordedRun | undefined {
  return RECORDED_RUNS.find((r) => r.caseId === caseId);
}
