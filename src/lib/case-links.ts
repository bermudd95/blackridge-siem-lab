/**
 * Cross-module related-case graph for the training lab.
 * Links are curated seed associations — not automated correlation output.
 */

export type CaseModule = "siem" | "lp" | "freight";

export type RelatedCaseRef = {
  module: CaseModule;
  id: string;
  /** Human label (name or short title). */
  label: string;
  /** Why the cases are associated in the lab narrative. */
  reason: string;
  href: string;
};

type LinkSeed = {
  from: { module: CaseModule; id: string };
  to: { module: CaseModule; id: string; label: string };
  reason: string;
};

function hrefFor(module: CaseModule, id: string): string {
  if (module === "siem") return `/incidents/${id}`;
  if (module === "lp") return `/converged/${id}`;
  return `/freight-queue`;
}

/**
 * Directed seed edges. Resolution is bidirectional at query time.
 */
const SEED_LINKS: LinkSeed[] = [
  {
    from: { module: "lp", id: "borrowed-badge" },
    to: { module: "siem", id: "ticket-forge", label: "Ticket Forge" },
    reason: "Identity / presence theme — badge vs remote session and domain identity risk.",
  },
  {
    from: { module: "lp", id: "borrowed-badge" },
    to: { module: "freight", id: "FQ-003", label: "FQ-003 identity mismatch" },
    reason: "Identity mismatch workstream — same investigation skill family as impossible presence.",
  },
  {
    from: { module: "lp", id: "dark-window" },
    to: { module: "freight", id: "FQ-001", label: "FQ-001 theft / seal delay" },
    reason: "Physical-control gap theme — camera/cash-room window vs freight seal delay.",
  },
  {
    from: { module: "lp", id: "dark-window" },
    to: { module: "freight", id: "FQ-010", label: "FQ-010 high-value seal" },
    reason: "High-value physical risk — correlated training narrative only.",
  },
  {
    from: { module: "lp", id: "quiet-refunds" },
    to: { module: "siem", id: "silent-siphon", label: "Silent Siphon" },
    reason: "Fraud / data-handling theme — transactional abuse vs exfil scenario (separate datasets).",
  },
  {
    from: { module: "siem", id: "ledgerlock" },
    to: { module: "siem", id: "ticket-forge", label: "Ticket Forge" },
    reason: "Story continuity — FIN-WS-14 foothold precedes domain escalation in the SIEM window.",
  },
  {
    from: { module: "siem", id: "night-latch" },
    to: { module: "siem", id: "ticket-forge", label: "Ticket Forge" },
    reason: "Credential-access family — honeypot success vs VPN/identity abuse (separate scenarios).",
  },
  {
    from: { module: "freight", id: "FQ-003" },
    to: { module: "lp", id: "borrowed-badge", label: "Borrowed Badge" },
    reason: "Identity verification before disposition — shared investigative checklist.",
  },
  {
    from: { module: "freight", id: "FQ-001" },
    to: { module: "lp", id: "dark-window", label: "Dark Window" },
    reason: "Physical telemetry gap before escalate — camera/cash-room analogue.",
  },
];

const LABEL: Record<CaseModule, string> = {
  siem: "SIEM incident",
  lp: "Converged LP",
  freight: "Freight queue",
};

export function moduleLabel(module: CaseModule): string {
  return LABEL[module];
}

/** Related cases for a given module entity id. */
export function relatedCasesFor(
  module: CaseModule,
  id: string,
): RelatedCaseRef[] {
  const out: RelatedCaseRef[] = [];
  const seen = new Set<string>();

  for (const edge of SEED_LINKS) {
    let peer: { module: CaseModule; id: string; label: string } | null = null;
    let reason = edge.reason;

    if (edge.from.module === module && edge.from.id === id) {
      peer = edge.to;
    } else if (edge.to.module === module && edge.to.id === id) {
      peer = {
        module: edge.from.module,
        id: edge.from.id,
        label: defaultLabel(edge.from.module, edge.from.id),
      };
    }

    if (!peer) continue;
    const key = `${peer.module}:${peer.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      module: peer.module,
      id: peer.id,
      label: peer.label,
      reason,
      href:
        peer.module === "freight"
          ? `/freight-queue`
          : hrefFor(peer.module, peer.id),
    });
  }

  return out;
}

function defaultLabel(module: CaseModule, id: string): string {
  if (module === "siem") {
    const map: Record<string, string> = {
      "night-latch": "Night Latch",
      ledgerlock: "Ledgerlock",
      "silent-siphon": "Silent Siphon",
      "ticket-forge": "Ticket Forge",
    };
    return map[id] ?? id;
  }
  if (module === "lp") {
    const map: Record<string, string> = {
      "quiet-refunds": "Quiet Refunds",
      "dark-window": "Dark Window",
      "borrowed-badge": "Borrowed Badge",
      "legitimate-night": "Legitimate Night",
    };
    return map[id] ?? id;
  }
  return id;
}
