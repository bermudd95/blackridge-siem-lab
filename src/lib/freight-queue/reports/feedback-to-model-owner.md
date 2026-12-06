# Feedback to the model owner (lab memo)

**Audience:** Detection / model owner  
**From:** Freight case queue (synthetic lab)  
**Scope:** Seeded cases FQ-001–FQ-010 and sample dispositions only  
**Status:** Training artifact — not a production model review

## Snapshot

- Queue dispositions practiced: suspend / escalate / close with structured FP reason codes.
- Sample close reasons clustered on **legitimate_relay**, **sensor_gap**, **carrier_name_collision**, and **training_threshold_too_low**.
- Workstreams with noisier flags in this seed: **anomaly** and low-score **identity_mismatch** name collisions.

## What worked

- High scores on seal + value-tier theft (FQ-010) and clear MC mismatch subcontracting (FQ-002) were useful prioritization signals.
- SLA clocks (12–48h) are clear enough for queue coaching.

## Requested model / feature changes

1. **Raise or contextualize anomaly threshold** when short stops match common meal/fuel patterns (FP reason: `training_threshold_too_low`).
2. **Ingest authorized relay / subcontract flags** from tender appendices so legitimate mid-route MC changes are not scored as subcontracting fraud by default.
3. **Entity resolution for carrier names** — suppress flags that only match inactive lookalike MCs (`carrier_name_collision`).
4. **Sensor health features** — down-weight door-open without geofence when the trailer class has an open sensor-gap ticket (`sensor_gap`).

## What we will not claim

- These rates are not production precision, recall, or dollar impact.
- Seed size is small (10 cases); treat charts as method demos only.
- Analyst dispositions in the sample pack are illustrative, not a labeled gold set for offline training without further review.

## Next lab step

Export disposition reason codes weekly (even in the lab) so the feedback table stays the contract between queue ops and the model owner.
