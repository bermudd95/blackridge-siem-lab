import type { AuditEntry } from "./types.ts";

/** Append-only in-memory audit log for triage runs. */
export class AuditLog {
  private entries: AuditEntry[] = [];
  private seq = 0;

  append(entry: Omit<AuditEntry, "id" | "ts"> & { ts?: string; id?: string }): AuditEntry {
    const full: AuditEntry = {
      id: entry.id ?? `audit-${++this.seq}`,
      ts: entry.ts ?? new Date().toISOString(),
      caseId: entry.caseId,
      incidentId: entry.incidentId,
      promptVersion: entry.promptVersion,
      engine: entry.engine,
      toolCalls: entry.toolCalls,
      result: entry.result,
      citationCheck: entry.citationCheck,
      approval: entry.approval,
    };
    this.entries.push(full);
    return full;
  }

  list(): AuditEntry[] {
    return [...this.entries];
  }

  byCase(caseId: string): AuditEntry[] {
    return this.entries.filter((e) => e.caseId === caseId);
  }

  clear(): void {
    this.entries = [];
    this.seq = 0;
  }
}

export const globalAuditLog = new AuditLog();
