/**
 * Downloadable evidence package for converged LP cases.
 * JSON + SHA-256; browser download only — lab training artifact.
 */
import { sha256Hex } from "./evidence.ts";
import type { EvidenceItem, InvestigationCase } from "./types.ts";

export type TimelineRow = {
  ts: string;
  channel: string;
  label: string;
  id: string;
};

export type EvidencePackage = {
  schema: "blackridge.evidence_package.v1";
  classification: "Internal — Training / Lab Use Only";
  disclaimer: string;
  caseId: string;
  title: string;
  status: string;
  exportedAt: string;
  exportedBy: string;
  storeIds: string[];
  subjectEmployeeIds: string[];
  citedEventIds: string[];
  timeline: TimelineRow[];
  findings: string[];
  /** Existing inventory at export time (metadata only). */
  priorEvidence: {
    id: string;
    label: string;
    kind: string;
    sha256: string;
    capturedAt: string;
  }[];
};

const PACKAGE_DISCLAIMER =
  "Synthetic lab export. Timeline rows are investigative leads until matched to hashed packages. Not a production chain-of-custody system of record.";

export function buildEvidencePackage(
  c: InvestigationCase,
  timeline: TimelineRow[],
  exportedBy = "lab.analyst",
): EvidencePackage {
  return {
    schema: "blackridge.evidence_package.v1",
    classification: "Internal — Training / Lab Use Only",
    disclaimer: PACKAGE_DISCLAIMER,
    caseId: c.id,
    title: c.title,
    status: c.status,
    exportedAt: new Date().toISOString(),
    exportedBy,
    storeIds: [...c.storeIds],
    subjectEmployeeIds: [...c.subjectEmployeeIds],
    citedEventIds: [...c.citedEventIds],
    timeline: timeline.map((r) => ({ ...r })),
    findings: [...c.findings],
    priorEvidence: c.evidence.map((e) => ({
      id: e.id,
      label: e.label,
      kind: e.kind,
      sha256: e.sha256,
      capturedAt: e.capturedAt,
    })),
  };
}

export async function packageToPayload(pkg: EvidencePackage): Promise<{
  json: string;
  sha256: string;
}> {
  const json = `${JSON.stringify(pkg, null, 2)}\n`;
  const sha256 = await sha256Hex(json);
  return { json, sha256 };
}

/** Trigger a browser download of the package JSON. */
export function downloadJsonFile(filename: string, content: string) {
  const blob = new Blob([content], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function evidencePackageFilename(caseId: string, exportedAt: string): string {
  const day = exportedAt.slice(0, 10);
  return `blackridge-evidence-${caseId}-${day}.json`;
}

/** Rebuild a minimal package body from a stored EvidenceItem for re-download. */
export function downloadStoredEvidenceMeta(item: EvidenceItem, caseId: string) {
  const body = {
    schema: "blackridge.evidence_item.v1",
    caseId,
    evidenceId: item.id,
    label: item.label,
    kind: item.kind,
    sha256: item.sha256,
    capturedAt: item.capturedAt,
    capturedBy: item.capturedBy,
    eventIds: item.eventIds,
    note: "Payload bytes are not retained in the browser store after capture; SHA-256 was computed at preserve time.",
  };
  downloadJsonFile(
    `blackridge-evidence-item-${item.id}.json`,
    `${JSON.stringify(body, null, 2)}\n`,
  );
}
