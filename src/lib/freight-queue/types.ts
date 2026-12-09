/**
 * Freight case queue lab — synthetic carriers, loads, and model-flagged cases.
 * Portfolio training data only. Not real carriers, loads, or production model scores.
 */

export type Workstream =
  | "theft"
  | "subcontracting"
  | "identity_mismatch"
  | "anomaly";

export type Disposition = "suspend" | "escalate" | "close";

/** Structured reason when disposition is close as false positive. */
export type FalsePositiveReason =
  | "stale_geofence"
  | "legitimate_relay"
  | "carrier_name_collision"
  | "sensor_gap"
  | "training_threshold_too_low"
  | "missing_context_docs"
  | "other";

export type Carrier = {
  id: string;
  name: string;
  mcNumber: string;
  active: boolean;
};

/** Power unit / tractor registry (synthetic). */
export type Truck = {
  id: string;
  /** Fleet unit / truck number shown on the door. */
  unitNumber: string;
  carrierId: string;
  plateState: string;
  plateNumber: string;
};

/** Driver roster row (synthetic). */
export type Driver = {
  id: string;
  displayName: string;
  carrierId: string;
  /** Last four of license — identity checks only; not a full PII dump. */
  licenseLast4: string;
  active: boolean;
};

export type Load = {
  id: string;
  /** Load / shipment reference (lab stand-in for VRID / PRO / BOL key). */
  vrid: string;
  carrierId: string;
  truckId: string;
  driverId: string;
  origin: string;
  destination: string;
  pickupAt: string;
  deliveryAt: string;
  valueUsd: number;
};

export type ModelFlaggedCase = {
  id: string;
  loadId: string;
  carrierId: string;
  workstream: Workstream;
  /** Model score 0–1; synthetic. */
  modelScore: number;
  flaggedAt: string;
  /** SLA target hours from flag to first disposition. */
  slaHours: number;
  summary: string;
  /** Ground truth for lab metrics only — not shown as investigator fact. */
  isTruePositive: boolean;
};

export type CaseDispositionRecord = {
  caseId: string;
  disposition: Disposition;
  /** Required when disposition is close and case is treated as FP. */
  falsePositiveReason?: FalsePositiveReason;
  dispositionAt: string;
  analystNote: string;
};

export type QueueMetrics = {
  casesPerDay: { day: string; count: number }[];
  openBacklog: number;
  slaAdherencePct: number;
  precisionByWorkstream: {
    workstream: Workstream;
    truePositives: number;
    closedAsFp: number;
    precision: number | null;
  }[];
  topFalsePositiveReasons: { reason: FalsePositiveReason; count: number }[];
};
