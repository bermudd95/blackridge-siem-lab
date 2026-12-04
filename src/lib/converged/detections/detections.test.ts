import test from "node:test";
import assert from "node:assert/strict";
import { refundWithoutReceipt } from "./refund-without-receipt.ts";
import { voidAfterTender } from "./void-after-tender.ts";
import { repeatedDiscount } from "./repeated-discount.ts";
import { impossiblePresence } from "./impossible-presence.ts";
import { cameraOfflineOverlap } from "./camera-offline-overlap.ts";
import { runAllDetections, DETECTION_MODULES } from "./index.ts";
import type { DetectionContext } from "./types.ts";
import type { PosTransaction, BadgeEvent, LogicalEvent, CameraEvent } from "../types.ts";

function pos(partial: Partial<PosTransaction> & Pick<PosTransaction, "id" | "type" | "employeeId">): PosTransaction {
  return {
    ts: partial.ts ?? "2026-09-15T18:00:00.000Z",
    storeId: partial.storeId ?? "ST-BELLEVUE",
    registerId: partial.registerId ?? "R12",
    amount: partial.amount ?? 40,
    hasReceipt: partial.hasReceipt ?? true,
    loyaltyId: partial.loyaltyId,
    cardLast4: partial.cardLast4,
    ...partial,
  } as PosTransaction;
}

test("detection modules expose metadata", () => {
  assert.equal(DETECTION_MODULES.length, 6);
  for (const m of DETECTION_MODULES) {
    assert.ok(m.meta.id.startsWith("DET-"));
    assert.ok(m.meta.thresholdSummary.toLowerCase().includes("illustrative"));
  }
});

test("refund without receipt fires on repeated no-receipt same card", () => {
  const ctx: DetectionContext = {
    pos: [
      pos({ id: "p1", type: "return", employeeId: "e1", hasReceipt: false, amount: 60, cardLast4: "4242" }),
      pos({ id: "p2", type: "return", employeeId: "e1", hasReceipt: false, amount: 55, cardLast4: "4242", ts: "2026-09-16T18:00:00.000Z" }),
      pos({ id: "p3", type: "return", employeeId: "e1", hasReceipt: false, amount: 50, cardLast4: "1111", ts: "2026-09-17T18:00:00.000Z" }),
    ],
    badge: [],
    logical: [],
    camera: [],
    baselines: {},
  };
  const hits = refundWithoutReceipt.run(ctx);
  assert.ok(hits.length >= 1);
  assert.ok(hits[0]!.citedEventIds.includes("p1"));
});

test("void rate above baseline", () => {
  const voids = Array.from({ length: 10 }, (_, i) =>
    pos({ id: `v${i}`, type: "void", employeeId: "e2", amount: 20, ts: `2026-09-15T1${i}:00:00.000Z` }),
  );
  const ctx: DetectionContext = {
    pos: voids,
    badge: [],
    logical: [],
    camera: [],
    baselines: { "ST-BELLEVUE:void_rate": 3 },
  };
  const hits = voidAfterTender.run(ctx);
  assert.ok(hits.length >= 1);
});

test("repeated discount same loyalty", () => {
  const list = Array.from({ length: 4 }, (_, i) =>
    pos({
      id: `d${i}`,
      type: "discount",
      employeeId: "e3",
      loyaltyId: "LOY-99",
      discountPct: 25,
      ts: `2026-09-${10 + i}T16:00:00.000Z`,
    }),
  );
  const hits = repeatedDiscount.run({
    pos: list,
    badge: [],
    logical: [],
    camera: [],
    baselines: {},
  });
  assert.equal(hits.length, 1);
});

test("impossible presence badge vs VPN", () => {
  const badge: BadgeEvent = {
    id: "b1",
    ts: "2026-09-20T22:10:00.000Z",
    type: "badge_in",
    employeeId: "e9",
    badgeId: "B-1",
    storeId: "ST-EVERETT",
    zone: "stockroom",
  };
  const logical: LogicalEvent = {
    id: "l1",
    ts: "2026-09-20T22:05:00.000Z",
    type: "vpn_login",
    employeeId: "e9",
    sourceLabel: "RESIDENTIAL-SEA-04",
    success: true,
  };
  const hits = impossiblePresence.run({
    pos: [],
    badge: [badge],
    logical: [logical],
    camera: [],
    baselines: {},
  });
  assert.equal(hits.length, 1);
  assert.equal(hits[0]!.detectionId, "DET-PRES-001");
});

test("camera offline overlaps voids", () => {
  const camera: CameraEvent = {
    id: "c1",
    ts: "2026-09-18T03:00:00.000Z",
    storeId: "ST-TACOMA",
    cameraId: "CAM-SF-02",
    zone: "salesfloor",
    status: "offline",
  };
  const hits = cameraOfflineOverlap.run({
    pos: [
      pos({
        id: "pv1",
        type: "void",
        employeeId: "e5",
        storeId: "ST-TACOMA",
        ts: "2026-09-18T03:05:00.000Z",
      }),
    ],
    badge: [],
    logical: [],
    camera: [camera],
    baselines: {},
  });
  assert.equal(hits.length, 1);
});

test("runAllDetections returns array", () => {
  const all = runAllDetections({
    pos: [],
    badge: [],
    logical: [],
    camera: [],
    baselines: {},
  });
  assert.ok(Array.isArray(all));
});
