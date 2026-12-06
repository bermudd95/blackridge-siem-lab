# Freight case queue & feedback loop (lab module)

Synthetic **freight** investigation queue for Blackridge: carriers, loads, and model-flagged cases across four workstreams (`theft`, `subcontracting`, `identity_mismatch`, `anomaly`). Each case can be dispositioned **suspend**, **escalate**, or **close**, with a structured **false-positive reason code** when closing noise.

This is portfolio training data. It is not a live TMS, ELD feed, or production risk model.

**See also:** root `README.md` (module index) once linked; run `npm run test:freight`.

## What you get

| Piece | Path |
| --- | --- |
| Types | `types.ts` |
| Seed carriers / loads / cases | `seed.ts` |
| Disposition helper + SLA | `queue.ts` |
| Metrics (volume, backlog, SLA, precision, FP reasons) | `metrics.ts` |
| Sample completed queue pass | `sample-dispositions.ts` |
| SQL report sketches | `reports/queries.sql` |
| One-page model feedback memo | `reports/feedback-to-model-owner.md` |
| Unit tests | `freight-queue.test.ts` |

## Workstreams & dispositions

- **Workstreams:** theft, subcontracting, identity mismatch, anomaly  
- **Dispositions:** `suspend` | `escalate` | `close`  
- **FP reasons (on close):** `stale_geofence`, `legitimate_relay`, `carrier_name_collision`, `sensor_gap`, `training_threshold_too_low`, `missing_context_docs`, `other`

## Example metrics API

```ts
import {
  SEEDED_CASES,
  SAMPLE_DISPOSITIONS,
  computeQueueMetrics,
} from "./index.ts";

const metrics = computeQueueMetrics(SEEDED_CASES, SAMPLE_DISPOSITIONS);
// casesPerDay, openBacklog, slaAdherencePct, precisionByWorkstream, topFalsePositiveReasons
```

## Run tests

```bash
npm run test:freight
# or
node --experimental-strip-types --test src/lib/freight-queue/freight-queue.test.ts
```

## Honesty limits

- 5 carriers, 8 loads, 10 model-flagged cases — sized for readable metrics, not statistical significance.
- `isTruePositive` exists only for lab precision demos; investigators still treat model output as leads.
- SQL assumes a normalized schema you would load from the seed; no SQLite file is shipped in this module yet.
- No UI route yet — library + reports only (UI can be a follow-on under `/freight-queue`).
