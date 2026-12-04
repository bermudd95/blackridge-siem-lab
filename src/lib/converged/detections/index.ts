import type { DetectionModule } from "./types.ts";
import { refundWithoutReceipt } from "./refund-without-receipt.ts";
import { voidAfterTender } from "./void-after-tender.ts";
import { repeatedDiscount } from "./repeated-discount.ts";
import { offHoursAccess } from "./off-hours-access.ts";
import { impossiblePresence } from "./impossible-presence.ts";
import { cameraOfflineOverlap } from "./camera-offline-overlap.ts";
import type { DetectionHit } from "../types.ts";
import type { DetectionContext as Ctx } from "./types.ts";

export const DETECTION_MODULES: DetectionModule[] = [
  refundWithoutReceipt,
  voidAfterTender,
  repeatedDiscount,
  offHoursAccess,
  impossiblePresence,
  cameraOfflineOverlap,
];

export function runAllDetections(ctx: Ctx): DetectionHit[] {
  return DETECTION_MODULES.flatMap((m) => m.run(ctx));
}

export function detectionMetaList() {
  return DETECTION_MODULES.map((m) => m.meta);
}

export type { DetectionModule, DetectionContext } from "./types.ts";
export {
  refundWithoutReceipt,
  voidAfterTender,
  repeatedDiscount,
  offHoursAccess,
  impossiblePresence,
  cameraOfflineOverlap,
};
