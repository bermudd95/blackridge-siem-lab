import type { DetectionHit, DetectionMeta, PosTransaction, BadgeEvent, LogicalEvent, CameraEvent } from "../types.ts";

export type DetectionContext = {
  pos: PosTransaction[];
  badge: BadgeEvent[];
  logical: LogicalEvent[];
  camera: CameraEvent[];
  /** Peer baselines keyed by storeId or storeId:role — illustrative. */
  baselines: Record<string, number>;
};

export type DetectionModule = {
  meta: DetectionMeta;
  run: (ctx: DetectionContext) => DetectionHit[];
};
