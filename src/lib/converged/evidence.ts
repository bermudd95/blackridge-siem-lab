import type { CustodyEntry, EvidenceItem } from "./types.ts";

/** SHA-256 hex via Web Crypto (browser) or Node crypto. */
export async function sha256Hex(payload: string): Promise<string> {
  if (typeof globalThis.crypto?.subtle?.digest === "function") {
    const data = new TextEncoder().encode(payload);
    const digest = await globalThis.crypto.subtle.digest("SHA-256", data);
    return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
  }
  // Node fallback for tests
  const { createHash } = await import("node:crypto");
  return createHash("sha256").update(payload, "utf8").digest("hex");
}

export async function makeEvidence(input: {
  label: string;
  kind: EvidenceItem["kind"];
  payload: string;
  capturedBy: string;
  eventIds: string[];
}): Promise<EvidenceItem> {
  const sha256 = await sha256Hex(input.payload);
  return {
    id: `ev-${sha256.slice(0, 12)}`,
    label: input.label,
    kind: input.kind,
    sha256,
    capturedAt: new Date().toISOString(),
    capturedBy: input.capturedBy,
    eventIds: input.eventIds,
  };
}

export function custodyLine(
  actor: string,
  action: CustodyEntry["action"],
  note: string,
  evidenceId?: string,
): CustodyEntry {
  return {
    ts: new Date().toISOString(),
    actor,
    action,
    note,
    evidenceId,
  };
}

/** Fairness language — leads/indicators are not determinations of guilt. */
export const INDICATOR_DISCLAIMER =
  "Items in this lab are investigative indicators and training leads only. They are not accusations, determinations of policy violations, or findings of fact. Unexported timeline rows are not verified evidence. Referral to HR or legal is a process step, not a conclusion.";
