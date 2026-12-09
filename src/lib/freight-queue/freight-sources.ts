/**
 * Freight data-source catalog for the lab (carriers, loads/VRID, drivers, trucks, model flags).
 */
import { CARRIERS, DRIVERS, LOADS, SEEDED_CASES, TRUCKS } from "./seed.ts";

export type FreightSourceKind =
  | "carriers"
  | "loads"
  | "drivers"
  | "trucks"
  | "model_flags";

export const FREIGHT_SOURCE_ORDER: FreightSourceKind[] = [
  "carriers",
  "loads",
  "drivers",
  "trucks",
  "model_flags",
];

export const FREIGHT_SOURCES: Record<
  FreightSourceKind,
  {
    label: string;
    product: string;
    host: string;
    scope: string;
    channel: string;
    description: string;
  }
> = {
  carriers: {
    label: "Carrier master",
    product: "TMS carrier directory",
    host: "LAB-TMS",
    scope: "MC / legal name",
    channel: "reference",
    description:
      "Synthetic motor carriers with MC numbers and active flags. Used to resolve booked carrier vs observed power unit on subcontracting leads.",
  },
  loads: {
    label: "Loads / VRID",
    product: "Shipment / load tender",
    host: "LAB-TMS",
    scope: "Lane · value · schedule",
    channel: "shipment",
    description:
      "Booked loads with VRID (lab shipment key), origin/destination, pickup/delivery windows, and links to carrier, truck, and driver.",
  },
  drivers: {
    label: "Driver roster",
    product: "Carrier driver list",
    host: "LAB-TMS / carrier portal",
    scope: "License last-four only",
    channel: "identity",
    description:
      "Drivers assigned to loads. Only license last-four is stored for identity-mismatch practice — not a full DL or PII warehouse.",
  },
  trucks: {
    label: "Power units / trucks",
    product: "Tractor registry",
    host: "LAB-TMS / ELD mirror",
    scope: "Unit number · plate",
    channel: "asset",
    description:
      "Truck unit numbers and plates tied to carriers. Supports MC / power-unit mismatch narratives on the queue.",
  },
  model_flags: {
    label: "Model-flagged cases",
    product: "Risk model output (synthetic)",
    host: "LAB-MODEL",
    scope: "Workstream scores",
    channel: "detection",
    description:
      "Model-scored cases that enter the freight queue. Scores and ground-truth labels are lab constructs for precision/SLA practice — not production risk output.",
  },
};

export function freightSourceStats(): Record<FreightSourceKind, number> {
  return {
    carriers: CARRIERS.length,
    loads: LOADS.length,
    drivers: DRIVERS.length,
    trucks: TRUCKS.length,
    model_flags: SEEDED_CASES.length,
  };
}

export type FreightSampleRow = {
  id: string;
  primary: string;
  detail: string;
};

export function freightSampleRows(kind: FreightSourceKind, limit = 12): FreightSampleRow[] {
  if (kind === "carriers") {
    return CARRIERS.slice(0, limit).map((c) => ({
      id: c.id,
      primary: `${c.name} · ${c.mcNumber}`,
      detail: `${c.id} · ${c.active ? "active" : "inactive"}`,
    }));
  }
  if (kind === "loads") {
    return LOADS.slice(0, limit).map((l) => ({
      id: l.id,
      primary: `${l.vrid} · ${l.origin} → ${l.destination}`,
      detail: `${l.id} · truck ${l.truckId} · driver ${l.driverId} · $${l.valueUsd.toLocaleString()}`,
    }));
  }
  if (kind === "drivers") {
    return DRIVERS.slice(0, limit).map((d) => ({
      id: d.id,
      primary: `${d.displayName} · ****${d.licenseLast4}`,
      detail: `${d.id} · carrier ${d.carrierId} · ${d.active ? "active" : "inactive"}`,
    }));
  }
  if (kind === "trucks") {
    return TRUCKS.slice(0, limit).map((t) => ({
      id: t.id,
      primary: `Unit ${t.unitNumber} · ${t.plateState} ${t.plateNumber}`,
      detail: `${t.id} · carrier ${t.carrierId}`,
    }));
  }
  return SEEDED_CASES.slice(0, limit).map((c) => ({
    id: c.id,
    primary: `${c.id} · ${c.workstream} · score ${(c.modelScore * 100).toFixed(0)}%`,
    detail: `load ${c.loadId} · ${c.summary.slice(0, 72)}${c.summary.length > 72 ? "…" : ""}`,
  }));
}
