import {
  CONTAINMENT_ACTIONS,
  type ApprovalDecision,
  type RecommendedAction,
  type RecommendedActionKind,
} from "./types.ts";

export type ProposedAction = {
  id: string;
  action: RecommendedAction;
  status: ApprovalDecision["status"];
  createdAt: string;
  decision?: ApprovalDecision;
};

/**
 * In-memory approval queue for containment actions.
 * Non-containment actions can be auto-acknowledged; containment stays pending.
 */
export class ApprovalGate {
  private queue = new Map<string, ProposedAction>();
  private seq = 0;

  propose(actions: RecommendedAction[]): ProposedAction[] {
    const out: ProposedAction[] = [];
    const now = new Date().toISOString();
    for (const action of actions) {
      const id = `appr-${++this.seq}`;
      const status = action.requiresApproval || CONTAINMENT_ACTIONS.has(action.kind)
        ? "pending"
        : "approved";
      const item: ProposedAction = {
        id,
        action: {
          ...action,
          requiresApproval: CONTAINMENT_ACTIONS.has(action.kind) ? true : action.requiresApproval,
        },
        status,
        createdAt: now,
        decision:
          status === "approved"
            ? {
                actionKind: action.kind,
                target: action.target,
                status: "approved",
                decidedAt: now,
                decidedBy: "system",
                note: "non-containment action auto-acknowledged",
              }
            : undefined,
      };
      this.queue.set(id, item);
      out.push(item);
    }
    return out;
  }

  list(status?: ApprovalDecision["status"]): ProposedAction[] {
    const all = [...this.queue.values()];
    return status ? all.filter((a) => a.status === status) : all;
  }

  decide(
    id: string,
    status: "approved" | "rejected",
    decidedBy = "analyst",
    note?: string,
  ): ProposedAction | null {
    const item = this.queue.get(id);
    if (!item || item.status !== "pending") return null;
    const decidedAt = new Date().toISOString();
    const updated: ProposedAction = {
      ...item,
      status,
      decision: {
        actionKind: item.action.kind,
        target: item.action.target,
        status,
        decidedAt,
        decidedBy,
        note,
      },
    };
    this.queue.set(id, updated);
    return updated;
  }

  /** Only approved containment actions are "executable" in the lab sense. */
  executable(): ProposedAction[] {
    return this.list("approved").filter((a) =>
      CONTAINMENT_ACTIONS.has(a.action.kind),
    );
  }

  clear(): void {
    this.queue.clear();
    this.seq = 0;
  }
}

export function isContainment(kind: RecommendedActionKind): boolean {
  return CONTAINMENT_ACTIONS.has(kind);
}
