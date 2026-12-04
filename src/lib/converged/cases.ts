import { create } from "zustand";
import type { CaseStatus, InvestigationCase, ScenarioId } from "./types.ts";
import { CONVERGED_SCENARIOS } from "./scenarios.ts";
import { custodyLine, INDICATOR_DISCLAIMER } from "./evidence.ts";
import { runAllDetections } from "./detections/index.ts";
import {
  SEED_BADGE,
  SEED_BASELINES,
  SEED_CAMERA,
  SEED_LOGICAL,
  SEED_POS,
} from "./seed-data.ts";

function buildSeedCases(): InvestigationCase[] {
  const hits = runAllDetections({
    pos: SEED_POS,
    badge: SEED_BADGE,
    logical: SEED_LOGICAL,
    camera: SEED_CAMERA,
    baselines: SEED_BASELINES,
  });

  return CONVERGED_SCENARIOS.map((s) => {
    const relatedHits = hits.filter((h) => {
      if (s.id === "quiet-refunds") return h.detectionId === "DET-REFUND-001";
      if (s.id === "dark-window")
        return (
          h.detectionId === "DET-CAM-001" ||
          h.detectionId === "DET-VOID-001" ||
          h.detectionId === "DET-BADGE-001"
        );
      if (s.id === "borrowed-badge") return h.detectionId === "DET-PRES-001";
      if (s.id === "legitimate-night")
        return h.detectionId === "DET-BADGE-001" || h.detectionId === "DET-VOID-001";
      return false;
    });
    const cited = [...new Set(relatedHits.flatMap((h) => h.citedEventIds))];
    const status: CaseStatus = s.id === "legitimate-night" ? "closed_benign" : "open";
    return {
      id: s.id,
      title: s.name,
      status,
      scenarioId: s.id as ScenarioId,
      openedAt: "2026-09-24T15:00:00.000Z",
      updatedAt: "2026-09-24T15:00:00.000Z",
      assignee: "lab.analyst",
      storeIds: s.storeIds,
      subjectEmployeeIds: s.primaryEmployeeIds,
      summary: s.headline,
      findings: relatedHits.slice(0, 4).map((h) => `Lead: ${h.summary}`),
      confidence: relatedHits.length ? Math.min(0.92, 0.45 + relatedHits.length * 0.1) : 0.3,
      recommendations:
        s.expectedDisposition === "closed_benign"
          ? [
              "Validate published inventory / overnight work orders before closing.",
              "If corroborated, close as benign operations and tune off-hours rules for inventory nights.",
            ]
          : [
              "Export and hash POS, badge, and VPN/system logs for the cited window before any referral.",
              "Treat current detection outputs as leads only until source extracts are in the evidence inventory.",
              "If indicators remain after validation, refer the indicator package to HR/Legal per policy — not as a determination of misconduct.",
            ],
      limitations: [
        INDICATOR_DISCLAIMER,
        "Thresholds are illustrative lab values only.",
        "Dataset is fabricated for training; no real employees, stores, or production systems of record.",
        "UI timeline rows are not a substitute for exported, hashed evidence.",
      ],
      evidence: [],
      custody: [
        {
          ts: "2026-09-24T15:00:00.000Z",
          actor: "lab.system",
          action: "created" as const,
          note: `Case opened from scenario ${s.code}`,
        },
      ],
      citedEventIds: cited,
      detectionHitIds: relatedHits.map((h) => `${h.detectionId}:${h.ts}`),
    };
  });
}

type CaseState = {
  cases: InvestigationCase[];
  setStatus: (id: string, status: CaseStatus) => void;
  addEvidence: (id: string, evidence: InvestigationCase["evidence"][number], actor: string) => void;
  appendCustody: (id: string, entry: InvestigationCase["custody"][number]) => void;
};

export const useCases = create<CaseState>((set) => ({
  cases: buildSeedCases(),
  setStatus: (id, status) =>
    set((s) => ({
      cases: s.cases.map((c) =>
        c.id === id
          ? {
              ...c,
              status,
              updatedAt: new Date().toISOString(),
              custody: [...c.custody, custodyLine("lab.analyst", "viewed", `Status → ${status}`)],
            }
          : c,
      ),
    })),
  addEvidence: (id, evidence, actor) =>
    set((s) => ({
      cases: s.cases.map((c) =>
        c.id === id
          ? {
              ...c,
              evidence: [...c.evidence, evidence],
              updatedAt: new Date().toISOString(),
              custody: [
                ...c.custody,
                custodyLine(actor, "created", `Evidence ${evidence.label}`, evidence.id),
              ],
            }
          : c,
      ),
    })),
  appendCustody: (id, entry) =>
    set((s) => ({
      cases: s.cases.map((c) => (c.id === id ? { ...c, custody: [...c.custody, entry] } : c)),
    })),
}));

export function getCase(id: string, cases: InvestigationCase[]) {
  return cases.find((c) => c.id === id);
}
