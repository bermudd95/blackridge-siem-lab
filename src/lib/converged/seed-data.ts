/**
 * Compact in-browser seed for the converged UI demo.
 * Full multi-MB corpora are produced by tools/generate_data.py (gitignored).
 */
import type {
  BadgeEvent,
  CameraEvent,
  LogicalEvent,
  PosTransaction,
  Store,
  Employee,
} from "./types.ts";

export const STORES: Store[] = [
  { id: "ST-BELLEVUE", name: "Meridian Place Bellevue", city: "Bellevue", timezone: "America/Los_Angeles" },
  { id: "ST-TACOMA", name: "Meridian Commons Tacoma", city: "Tacoma", timezone: "America/Los_Angeles" },
  { id: "ST-EVERETT", name: "Meridian Gate Everett", city: "Everett", timezone: "America/Los_Angeles" },
];

export const EMPLOYEES: Employee[] = [
  { id: "emp-cashier-07", name: "Mia Tran", role: "cashier", homeStore: "ST-BELLEVUE", badgeId: "B-8007", active: true },
  { id: "emp-cashier-12", name: "Noah Brooks", role: "cashier", homeStore: "ST-TACOMA", badgeId: "B-8012", active: true },
  { id: "emp-cashier-03", name: "Ava Nguyen", role: "cashier", homeStore: "ST-BELLEVUE", badgeId: "B-8003", active: true },
  { id: "emp-cashier-09", name: "Liam Patel", role: "cashier", homeStore: "ST-BELLEVUE", badgeId: "B-8009", active: true },
  { id: "emp-lead-03", name: "Sophia Kim", role: "lead", homeStore: "ST-TACOMA", badgeId: "B-8013", active: true },
  { id: "emp-supervisor-02", name: "Ethan Garcia", role: "supervisor", homeStore: "ST-EVERETT", badgeId: "B-8016", active: true },
  { id: "emp-manager-01", name: "Olivia Clarke", role: "manager", homeStore: "ST-BELLEVUE", badgeId: "B-8019", active: true },
  { id: "emp-it-01", name: "Lucas Okoye", role: "it_support", homeStore: "ST-EVERETT", badgeId: "B-8021", active: true },
];

/** Scenario-relevant POS rows (plus light noise omitted for UI size). */
export const SEED_POS: PosTransaction[] = [
  { id: "pos-qr-0", ts: "2026-09-04T19:10:00.000Z", type: "return", storeId: "ST-BELLEVUE", registerId: "R12", employeeId: "emp-cashier-07", amount: 45, hasReceipt: false, cardLast4: "4242" },
  { id: "pos-qr-1", ts: "2026-09-05T19:13:00.000Z", type: "return", storeId: "ST-BELLEVUE", registerId: "R12", employeeId: "emp-cashier-07", amount: 57, hasReceipt: false, cardLast4: "4242" },
  { id: "pos-qr-2", ts: "2026-09-06T19:16:00.000Z", type: "return", storeId: "ST-BELLEVUE", registerId: "R12", employeeId: "emp-cashier-07", amount: 69, hasReceipt: false, cardLast4: "1999" },
  { id: "pos-qr-3", ts: "2026-09-07T19:19:00.000Z", type: "return", storeId: "ST-BELLEVUE", registerId: "R12", employeeId: "emp-cashier-07", amount: 81, hasReceipt: false, cardLast4: "4242" },
  { id: "pos-dark-0", ts: "2026-09-11T03:15:00.000Z", type: "void", storeId: "ST-TACOMA", registerId: "R11", employeeId: "emp-cashier-12", amount: 30, hasReceipt: true },
  { id: "pos-dark-1", ts: "2026-09-11T03:17:00.000Z", type: "void", storeId: "ST-TACOMA", registerId: "R11", employeeId: "emp-cashier-12", amount: 35, hasReceipt: true },
  { id: "pos-dark-2", ts: "2026-09-11T03:19:00.000Z", type: "void", storeId: "ST-TACOMA", registerId: "R11", employeeId: "emp-cashier-12", amount: 40, hasReceipt: true },
  { id: "pos-dark-3", ts: "2026-09-11T03:21:00.000Z", type: "void", storeId: "ST-TACOMA", registerId: "R11", employeeId: "emp-cashier-12", amount: 45, hasReceipt: true },
  { id: "pos-dark-4", ts: "2026-09-11T03:23:00.000Z", type: "void", storeId: "ST-TACOMA", registerId: "R11", employeeId: "emp-cashier-12", amount: 50, hasReceipt: true },
  { id: "pos-dark-5", ts: "2026-09-11T03:25:00.000Z", type: "void", storeId: "ST-TACOMA", registerId: "R11", employeeId: "emp-cashier-12", amount: 55, hasReceipt: true },
  { id: "pos-ln-0", ts: "2026-09-23T04:20:00.000Z", type: "void", storeId: "ST-BELLEVUE", registerId: "R10", employeeId: "emp-cashier-03", amount: 10, hasReceipt: true },
  { id: "pos-ln-1", ts: "2026-09-23T04:21:00.000Z", type: "no_sale", storeId: "ST-BELLEVUE", registerId: "R10", employeeId: "emp-cashier-03", amount: 0, hasReceipt: true },
  { id: "pos-ln-2", ts: "2026-09-23T04:22:00.000Z", type: "void", storeId: "ST-BELLEVUE", registerId: "R10", employeeId: "emp-cashier-03", amount: 12, hasReceipt: true },
];

export const SEED_BADGE: BadgeEvent[] = [
  { id: "bad-dark-1", ts: "2026-09-11T03:20:00.000Z", type: "cash_room_open", employeeId: "emp-lead-03", badgeId: "B-8013", storeId: "ST-TACOMA", zone: "cash_room" },
  { id: "bad-bb-1", ts: "2026-09-19T02:40:00.000Z", type: "badge_in", employeeId: "emp-supervisor-02", badgeId: "B-8016", storeId: "ST-EVERETT", zone: "stockroom" },
  { id: "bad-ln-0", ts: "2026-09-23T04:00:00.000Z", type: "badge_in", employeeId: "emp-manager-01", badgeId: "B-8019", storeId: "ST-BELLEVUE", zone: "stockroom" },
  { id: "bad-ln-1", ts: "2026-09-23T04:07:00.000Z", type: "badge_in", employeeId: "emp-cashier-03", badgeId: "B-8003", storeId: "ST-BELLEVUE", zone: "stockroom" },
  { id: "bad-ln-2", ts: "2026-09-23T04:14:00.000Z", type: "badge_in", employeeId: "emp-cashier-09", badgeId: "B-8009", storeId: "ST-BELLEVUE", zone: "stockroom" },
];

export const SEED_CAMERA: CameraEvent[] = [
  { id: "cam-dark-1", ts: "2026-09-11T03:15:00.000Z", storeId: "ST-TACOMA", cameraId: "CAM-SF-02", zone: "salesfloor", status: "offline", durationSec: 900 },
  { id: "cam-ln-1", ts: "2026-09-23T04:00:00.000Z", storeId: "ST-BELLEVUE", cameraId: "CAM-SF-01", zone: "salesfloor", status: "online" },
];

export const SEED_LOGICAL: LogicalEvent[] = [
  { id: "log-bb-1", ts: "2026-09-19T02:36:00.000Z", type: "vpn_login", employeeId: "emp-supervisor-02", sourceLabel: "RESIDENTIAL-SEA-04", success: true },
  { id: "log-bb-2", ts: "2026-09-19T02:52:00.000Z", type: "pos_backend_login", employeeId: "emp-it-01", sourceLabel: "STORE-ST-EVERETT", storeId: "ST-EVERETT", host: "POS-BACK-02", success: true },
];

export const SEED_BASELINES: Record<string, number> = {
  "ST-BELLEVUE:void_rate": 3,
  "ST-TACOMA:void_rate": 3,
  "ST-EVERETT:void_rate": 3,
};
