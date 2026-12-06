import type {
  CaseDispositionRecord,
  Disposition,
  FalsePositiveReason,
  ModelFlaggedCase,
} from "./types.ts";

export type DispositionInput = {
  caseId: string;
  disposition: Disposition;
  dispositionAt: string;
  analystNote: string;
  falsePositiveReason?: FalsePositiveReason;
};

/**
 * Record a queue disposition. Close + non-TP practice path should carry an FP reason.
 * Does not mutate seed cases; returns a new disposition record.
 */
export function disposeCase(
  cases: ModelFlaggedCase[],
  input: DispositionInput,
): CaseDispositionRecord {
  const found = cases.find((c) => c.id === input.caseId);
  if (!found) {
    throw new Error(`Unknown case id: ${input.caseId}`);
  }

  if (input.disposition === "close" && !input.falsePositiveReason) {
    // Close without FP reason is allowed for true-positive confirmations (e.g. confirmed,
    // then closed after handoff). Callers document that in analystNote.
  }

  if (
    input.disposition === "close" &&
    input.falsePositiveReason &&
    found.isTruePositive
  ) {
    // Lab allows this for training mistakes; metrics treat it as analyst error signal.
  }

  return {
    caseId: input.caseId,
    disposition: input.disposition,
    falsePositiveReason: input.falsePositiveReason,
    dispositionAt: input.dispositionAt,
    analystNote: input.analystNote.trim(),
  };
}

/** Hours from flag to disposition; null if still open. */
export function hoursToDisposition(
  flaggedCase: ModelFlaggedCase,
  disposition?: CaseDispositionRecord,
): number | null {
  if (!disposition) return null;
  const start = Date.parse(flaggedCase.flaggedAt);
  const end = Date.parse(disposition.dispositionAt);
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return null;
  return (end - start) / (1000 * 60 * 60);
}

export function metSla(
  flaggedCase: ModelFlaggedCase,
  disposition?: CaseDispositionRecord,
): boolean | null {
  const hours = hoursToDisposition(flaggedCase, disposition);
  if (hours === null) return null;
  return hours <= flaggedCase.slaHours;
}
