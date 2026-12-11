/**
 * Lab workspace selection — not authentication.
 * Persists the active module so nav stays scoped after the directory pick.
 */

export type WorkspaceModule = "siem" | "lp" | "freight";

const STORAGE_KEY = "blackridge.workspace";

export const MODULE_HOME: Record<WorkspaceModule, string> = {
  siem: "/overview",
  lp: "/converged",
  freight: "/freight-queue",
};

export const MODULE_META: Record<
  WorkspaceModule,
  { title: string; short: string; description: string }
> = {
  siem: {
    title: "SIEM",
    short: "Security operations",
    description:
      "Synthetic Windows/Sysmon, Cowrie, and firewall telemetry. Search events, work incidents, run the triage agent, and open the executive briefing.",
  },
  lp: {
    title: "Loss prevention",
    short: "Converged LP",
    description:
      "Retail physical, POS, camera, and logical feeds. Open converged cases, run the LP triage agent (lead-only), preserve evidence packages, and review LP sources.",
  },
  freight: {
    title: "Freight / risk",
    short: "Case queue",
    description:
      "Carrier, VRID, driver, and truck tables with model-flagged cases. Disposition the queue, track SLA/FP reasons, and inspect freight sources.",
  },
};

export function readWorkspace(): WorkspaceModule | null {
  if (typeof window === "undefined") return null;
  try {
    const v = window.localStorage.getItem(STORAGE_KEY);
    if (v === "siem" || v === "lp" || v === "freight") return v;
  } catch {
    /* ignore */
  }
  return null;
}

export function writeWorkspace(module: WorkspaceModule) {
  try {
    window.localStorage.setItem(STORAGE_KEY, module);
  } catch {
    /* ignore */
  }
}

export function clearWorkspace() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

/** Infer module from URL when storage is empty (deep links). */
export function moduleFromPath(pathname: string): WorkspaceModule | null {
  if (
    pathname.startsWith("/converged") ||
    pathname.startsWith("/lp-sources") ||
    pathname.startsWith("/lp-agent")
  ) {
    return "lp";
  }
  if (
    pathname.startsWith("/freight-queue") ||
    pathname.startsWith("/freight-sources")
  ) {
    return "freight";
  }
  if (
    pathname.startsWith("/overview") ||
    pathname.startsWith("/search") ||
    pathname.startsWith("/sources") ||
    pathname.startsWith("/incidents") ||
    pathname.startsWith("/agent") ||
    pathname.startsWith("/report")
  ) {
    return "siem";
  }
  return null;
}
