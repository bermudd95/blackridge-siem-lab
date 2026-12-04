/**
 * Converged Security Lab — data model (synthetic Meridian Capital retail).
 * Physical + transactional + logical events for LP / insider-risk investigation.
 */

export type StoreId = "ST-BELLEVUE" | "ST-TACOMA" | "ST-EVERETT";
export type ZoneId =
  | "salesfloor"
  | "pos"
  | "cash_room"
  | "stockroom"
  | "manager_office"
  | "loading_dock"
  | "entrance";

export type EmployeeRole =
  | "cashier"
  | "lead"
  | "supervisor"
  | "manager"
  | "loss_prevention"
  | "it_support";

export type BadgeEventType =
  | "badge_in"
  | "badge_out"
  | "door_forced"
  | "door_held"
  | "cash_room_open"
  | "cash_room_close";

export type PosTxnType =
  | "sale"
  | "return"
  | "void"
  | "no_sale"
  | "discount"
  | "tender_override";

export type CameraStatus = "online" | "offline" | "degraded" | "recording_gap";
export type AlarmType = "eas" | "panic" | "door" | "motion";
export type LogicalEventType =
  | "vpn_login"
  | "vpn_logout"
  | "pos_backend_login"
  | "pos_backend_logout"
  | "workstation_login";

export type CaseStatus =
  | "open"
  | "triage"
  | "investigate"
  | "refer"
  | "closed_benign"
  | "closed_other";

export type FraudCategory =
  | "asset_misappropriation_cash"
  | "asset_misappropriation_refund"
  | "collusion_indicator"
  | "policy_exception"
  | "benign_operations"
  | "identity_misuse";

/** Illustrative only — not real Meridian or competitor thresholds. */
export type DetectionMeta = {
  id: string;
  name: string;
  fraudCategory: FraudCategory;
  severity: "low" | "medium" | "high" | "critical";
  /** Human-readable threshold; labeled illustrative in UI/docs. */
  thresholdSummary: string;
  tuningNotes: string;
  frameworks: string[];
};

export type Employee = {
  id: string;
  name: string;
  role: EmployeeRole;
  homeStore: StoreId;
  badgeId: string;
  active: boolean;
};

export type Store = {
  id: StoreId;
  name: string;
  city: string;
  timezone: string;
};

export type BadgeEvent = {
  id: string;
  ts: string;
  type: BadgeEventType;
  employeeId: string;
  badgeId: string;
  storeId: StoreId;
  zone: ZoneId;
  raw?: string;
};

export type PosTransaction = {
  id: string;
  ts: string;
  type: PosTxnType;
  storeId: StoreId;
  registerId: string;
  employeeId: string;
  amount: number;
  /** True when return/void lacks a matching original receipt reference. */
  hasReceipt: boolean;
  loyaltyId?: string;
  cardLast4?: string;
  relatedTxnId?: string;
  discountPct?: number;
  raw?: string;
};

export type CameraEvent = {
  id: string;
  ts: string;
  storeId: StoreId;
  cameraId: string;
  zone: ZoneId;
  status: CameraStatus;
  durationSec?: number;
  raw?: string;
};

export type AlarmEvent = {
  id: string;
  ts: string;
  storeId: StoreId;
  zone: ZoneId;
  type: AlarmType;
  clearedTs?: string;
  raw?: string;
};

export type LogicalEvent = {
  id: string;
  ts: string;
  type: LogicalEventType;
  employeeId: string;
  /** Approximate geo or network label (synthetic). */
  sourceLabel: string;
  storeId?: StoreId;
  host?: string;
  success: boolean;
  raw?: string;
};

export type ConvergedEvent =
  | ({ channel: "physical_badge" } & BadgeEvent)
  | ({ channel: "pos" } & PosTransaction)
  | ({ channel: "camera" } & CameraEvent)
  | ({ channel: "alarm" } & AlarmEvent)
  | ({ channel: "logical" } & LogicalEvent);

export type DetectionHit = {
  detectionId: string;
  ts: string;
  storeId: StoreId;
  employeeId?: string;
  score: number;
  summary: string;
  /** Event IDs that support the hit — must exist in the stream. */
  citedEventIds: string[];
  scenarioId?: string;
};

export type ScenarioId =
  | "quiet-refunds"
  | "dark-window"
  | "borrowed-badge"
  | "legitimate-night";

export type ConvergedScenario = {
  id: ScenarioId;
  code: string;
  name: string;
  headline: string;
  severity: "low" | "medium" | "high" | "critical";
  expectedDisposition: CaseStatus;
  story: string[];
  primaryEmployeeIds: string[];
  storeIds: StoreId[];
  frameworks: string[];
};

export type EvidenceItem = {
  id: string;
  label: string;
  kind: "export" | "screenshot" | "note" | "video_preserve_request";
  /** SHA-256 hex of payload at capture time. */
  sha256: string;
  capturedAt: string;
  capturedBy: string;
  eventIds: string[];
};

export type CustodyEntry = {
  ts: string;
  actor: string;
  action: "created" | "viewed" | "exported" | "transferred" | "sealed";
  note: string;
  evidenceId?: string;
};

export type InvestigationCase = {
  id: string;
  title: string;
  status: CaseStatus;
  scenarioId?: ScenarioId;
  openedAt: string;
  updatedAt: string;
  assignee: string;
  storeIds: StoreId[];
  subjectEmployeeIds: string[];
  summary: string;
  /** Findings use indicator language — not accusations. */
  findings: string[];
  confidence: number;
  recommendations: string[];
  limitations: string[];
  evidence: EvidenceItem[];
  custody: CustodyEntry[];
  citedEventIds: string[];
  detectionHitIds: string[];
};
