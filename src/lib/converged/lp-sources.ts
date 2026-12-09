/**
 * Converged LP data-source catalog (synthetic Meridian retail).
 * Parallel to SIEM SOURCES — separate plane, not winevent/honeypot/network.
 */
import {
  SEED_BADGE,
  SEED_CAMERA,
  SEED_LOGICAL,
  SEED_POS,
  EMPLOYEES,
  STORES,
} from "./seed-data.ts";

export type LpSourceKind = "pos" | "badge" | "camera" | "logical" | "directory";

export const LP_SOURCE_ORDER: LpSourceKind[] = [
  "pos",
  "badge",
  "camera",
  "logical",
  "directory",
];

export const LP_SOURCES: Record<
  LpSourceKind,
  {
    label: string;
    product: string;
    host: string;
    store: string;
    channel: string;
    description: string;
  }
> = {
  pos: {
    label: "POS transactions",
    product: "Store POS · registers R10–R12",
    host: "POS-BACK-02 / register endpoints",
    store: "ST-BELLEVUE · ST-TACOMA",
    channel: "pos",
    description:
      "Synthetic sale, return, void, and no-sale rows with register, employee, amount, receipt flag, and optional card last-four. Compact seed used by Quiet Refunds, Dark Window, and Legitimate Night.",
  },
  badge: {
    label: "Badge / physical access",
    product: "Access control · door & cash-room",
    host: "ACS-COLLECTOR-01",
    store: "All Meridian stores",
    channel: "physical_badge",
    description:
      "Badge-in, cash-room open/close, and zone events tied to employee badge IDs. Used for off-hours access and presence correlation with logical logins.",
  },
  camera: {
    label: "Camera health",
    product: "NVR / camera status stream",
    host: "NVR-STORE-*",
    store: "ST-TACOMA · ST-BELLEVUE",
    channel: "camera",
    description:
      "Camera online/offline/degraded signals by zone. Not full video — health and gap indicators only for dark-window style correlation.",
  },
  logical: {
    label: "Logical access",
    product: "VPN + POS backend auth",
    host: "VPN-GW · POS-BACK-02",
    store: "Enterprise / store backend",
    channel: "logical",
    description:
      "VPN and POS-backend login success/failure with synthetic source labels. Supports impossible-presence leads when paired with badge events.",
  },
  directory: {
    label: "Employee & store directory",
    product: "HR / store master (reference)",
    host: "LAB-DIR (seed)",
    store: "Bellevue · Tacoma · Everett",
    channel: "reference",
    description:
      "Reference employees (role, home store, badge ID) and store master data. Not an event stream — used to resolve subject associations on cases.",
  },
};

export function lpSourceStats(): Record<LpSourceKind, number> {
  return {
    pos: SEED_POS.length,
    badge: SEED_BADGE.length,
    camera: SEED_CAMERA.length,
    logical: SEED_LOGICAL.length,
    directory: EMPLOYEES.length + STORES.length,
  };
}

export type LpSampleRow = {
  id: string;
  ts?: string;
  primary: string;
  detail: string;
};

export function lpSampleRows(kind: LpSourceKind, limit = 12): LpSampleRow[] {
  if (kind === "pos") {
    return SEED_POS.slice(-limit)
      .reverse()
      .map((p) => ({
        id: p.id,
        ts: p.ts,
        primary: `${p.type} · $${p.amount} · ${p.storeId}`,
        detail: `${p.registerId} · ${p.employeeId}${p.hasReceipt === false ? " · no-receipt" : ""}${p.cardLast4 ? ` · ****${p.cardLast4}` : ""}`,
      }));
  }
  if (kind === "badge") {
    return SEED_BADGE.slice(-limit)
      .reverse()
      .map((b) => ({
        id: b.id,
        ts: b.ts,
        primary: `${b.type} · ${b.zone}`,
        detail: `${b.badgeId} · ${b.employeeId} · ${b.storeId}`,
      }));
  }
  if (kind === "camera") {
    return SEED_CAMERA.slice(-limit)
      .reverse()
      .map((c) => ({
        id: c.id,
        ts: c.ts,
        primary: `${c.cameraId} · ${c.status}`,
        detail: `${c.zone} · ${c.storeId}${c.durationSec ? ` · ${c.durationSec}s` : ""}`,
      }));
  }
  if (kind === "logical") {
    return SEED_LOGICAL.slice(-limit)
      .reverse()
      .map((l) => ({
        id: l.id,
        ts: l.ts,
        primary: `${l.type} · ${l.success ? "success" : "fail"}`,
        detail: `${l.employeeId} · ${l.sourceLabel}${l.host ? ` · ${l.host}` : ""}`,
      }));
  }
  const emp = EMPLOYEES.map((e) => ({
    id: e.id,
    primary: `${e.name} · ${e.role}`,
    detail: `${e.badgeId} · home ${e.homeStore} · ${e.active ? "active" : "inactive"}`,
  }));
  const stores = STORES.map((s) => ({
    id: s.id,
    primary: s.name,
    detail: `${s.city} · ${s.timezone}`,
  }));
  return [...emp, ...stores].slice(0, limit);
}
