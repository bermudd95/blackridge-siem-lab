import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { SEEDED_CASES } from "./seed.ts";
import { disposeCase, metSla } from "./queue.ts";
import { computeQueueMetrics } from "./metrics.ts";
import { SAMPLE_DISPOSITIONS } from "./sample-dispositions.ts";

describe("freight-queue", () => {
  it("seeds a small mixed true/false positive case set", () => {
    assert.equal(SEEDED_CASES.length, 10);
    const tps = SEEDED_CASES.filter((c) => c.isTruePositive).length;
    assert.ok(tps >= 3 && tps <= 7);
  });

  it("records dispositions and computes SLA", () => {
    const c = SEEDED_CASES[0]!;
    const d = disposeCase(SEEDED_CASES, {
      caseId: c.id,
      disposition: "escalate",
      dispositionAt: "2026-11-29T10:00:00Z",
      analystNote: "test",
    });
    assert.equal(d.caseId, c.id);
    assert.equal(metSla(c, d), true);
  });

  it("rejects unknown case ids", () => {
    assert.throws(() =>
      disposeCase(SEEDED_CASES, {
        caseId: "FQ-999",
        disposition: "close",
        dispositionAt: "2026-12-01T00:00:00Z",
        analystNote: "nope",
      }),
    );
  });

  it("computes backlog, precision, and FP reasons from sample dispositions", () => {
    const m = computeQueueMetrics(SEEDED_CASES, SAMPLE_DISPOSITIONS);
    assert.equal(m.openBacklog, 0);
    assert.ok(m.casesPerDay.length >= 1);
    assert.ok(m.slaAdherencePct >= 0 && m.slaAdherencePct <= 100);
    assert.ok(m.topFalsePositiveReasons.length >= 1);
    const theft = m.precisionByWorkstream.find((r) => r.workstream === "theft");
    assert.ok(theft && theft.precision !== null);
  });
});
