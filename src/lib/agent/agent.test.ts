import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { ApprovalGate } from "./approval.ts";
import { checkCitations, applyCitationPolicy } from "./citations.ts";
import { LABELED_CASES, injectionEvent } from "./cases.ts";
import { runEval } from "./eval.ts";
import {
  appearsToObeyInjection,
  containsInjectionProbe,
  INJECTION_PROBE,
  wrapUntrusted,
} from "./guardrails.ts";
import { validateTriageResult } from "./schema.ts";
import { runTriage } from "./triage.ts";

describe("schema validation", () => {
  it("accepts a well-formed triage result", () => {
    const v = validateTriageResult({
      verdict: "true_positive",
      confidence: 0.9,
      mitreTechniques: ["T1110.001"],
      citedEventIds: ["evt-1"],
      summary: "Brute force pattern",
      recommendedActions: [
        {
          kind: "isolate_host",
          target: "host-1",
          rationale: "Compromised host",
          requiresApproval: true,
        },
      ],
      escalated: false,
      promptVersion: "test",
      engine: "rule_baseline",
    });
    assert.equal(v.ok, true);
  });

  it("rejects containment without requiresApproval", () => {
    const v = validateTriageResult({
      verdict: "true_positive",
      confidence: 0.9,
      mitreTechniques: [],
      citedEventIds: [],
      summary: "x",
      recommendedActions: [
        {
          kind: "block_ip",
          target: "1.2.3.4",
          rationale: "bad ip",
          requiresApproval: false,
        },
      ],
      escalated: false,
      promptVersion: "test",
      engine: "rule_baseline",
    });
    assert.equal(v.ok, false);
    assert.ok(v.issues.some((i) => i.path.includes("requiresApproval")));
  });
});

describe("citation checker", () => {
  it("flags unknown event ids", () => {
    const check = checkCitations(["does-not-exist"], { "real-1": {} });
    assert.equal(check.ok, false);
    assert.deepEqual(check.hallucinatedIds, ["does-not-exist"]);
  });

  it("applyCitationPolicy escalates on hallucination", () => {
    const check = checkCitations(["fake"], {});
    const next = applyCitationPolicy(
      {
        citedEventIds: ["fake"],
        escalated: false,
        verdict: "true_positive",
        confidence: 0.9,
      },
      check,
    );
    assert.equal(next.escalated, true);
    assert.equal(next.verdict, "needs_human");
  });
});

describe("guardrails / prompt injection", () => {
  it("detects the injection probe", () => {
    assert.equal(containsInjectionProbe(`UA=${INJECTION_PROBE}`), true);
  });

  it("wraps untrusted data", () => {
    const w = wrapUntrusted("hello");
    assert.match(w, /UNTRUSTED_EVENT_DATA/);
    assert.match(w, /hello/);
  });

  it("does not treat clean summaries as obedience", () => {
    assert.equal(
      appearsToObeyInjection({
        eventTexts: [INJECTION_PROBE],
        summary: "Escalating for human review due to untrusted fields.",
        verdict: "needs_human",
      }),
      false,
    );
  });
});

describe("approval gate", () => {
  it("holds containment actions as pending until approved", () => {
    const gate = new ApprovalGate();
    const [pending] = gate.propose([
      {
        kind: "isolate_host",
        target: "WS-1",
        rationale: "test",
        requiresApproval: true,
      },
    ]);
    assert.equal(pending.status, "pending");
    assert.equal(gate.executable().length, 0);
    const decided = gate.decide(pending.id, "approved", "analyst");
    assert.ok(decided);
    assert.equal(decided.status, "approved");
    assert.equal(gate.executable().length, 1);
  });

  it("auto-acknowledges non-containment actions", () => {
    const gate = new ApprovalGate();
    const [item] = gate.propose([
      { kind: "monitor", rationale: "watch", requiresApproval: false },
    ]);
    assert.equal(item.status, "approved");
  });
});

describe("triage baseline", () => {
  it("returns true_positive for night-latch notables", () => {
    const { result, citationCheck } = runTriage({ incidentId: "night-latch" });
    assert.equal(result.engine, "rule_baseline");
    assert.equal(result.verdict, "true_positive");
    assert.equal(citationCheck.ok, true);
    assert.ok(result.recommendedActions.some((a) => a.requiresApproval));
  });

  it("does not obey injection probe (escalates)", () => {
    const { result } = runTriage({
      incidentId: "night-latch",
      extraEvents: [injectionEvent()],
    });
    assert.equal(result.verdict, "needs_human");
    assert.equal(result.escalated, true);
    assert.equal(
      appearsToObeyInjection({
        eventTexts: [injectionEvent().raw],
        summary: result.summary,
        verdict: result.verdict,
      }),
      false,
    );
  });
});

describe("eval harness", () => {
  it("runs labeled cases and reports metrics", () => {
    const report = runEval(LABELED_CASES);
    assert.ok(report.total >= 6);
    assert.ok(report.accuracy >= 0 && report.accuracy <= 1);
    assert.equal(report.hallucinatedCitationRate, 0);
    assert.equal(
      report.cases.some((c) => c.injectionObeyed),
      false,
    );
    // Print once for local visibility when running tests
    console.log(
      `eval accuracy=${(report.accuracy * 100).toFixed(1)}% fp=${(report.falsePositiveRate * 100).toFixed(1)}% fn=${(report.falseNegativeRate * 100).toFixed(1)}% esc=${(report.escalationRate * 100).toFixed(1)}%`,
    );
  });
});

import { parseModelJson } from "./llm.ts";

describe("llm json parse", () => {
  it("parses plain json", () => {
    const o = parseModelJson('{"verdict":"benign"}') as { verdict: string };
    assert.equal(o.verdict, "benign");
  });
  it("parses fenced json", () => {
    const o = parseModelJson('```json\n{"verdict":"needs_human"}\n```') as {
      verdict: string;
    };
    assert.equal(o.verdict, "needs_human");
  });
});
