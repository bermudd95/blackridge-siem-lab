# Converged Security Module (Loss Prevention + Cyber)

Meridian Capital retail/branch side: correlate **physical** (badge, cash room, camera, alarm), **transactional** (POS refunds/voids/discounts), and **logical** (VPN / POS backend) events into one investigation workspace.

## Scenarios

| ID | Name | Expected disposition |
| --- | --- | --- |
| quiet-refunds | Quiet Refunds | refer |
| dark-window | Dark Window | investigate |
| borrowed-badge | Borrowed Badge | refer |
| legitimate-night | Legitimate Night | closed_benign |

## Detections (code)

| ID | Signal |
| --- | --- |
| DET-REFUND-001 | Refund without receipt |
| DET-VOID-001 | Void rate vs peer baseline |
| DET-DISC-001 | Repeated discounts one loyalty ID |
| DET-BADGE-001 | Off-hours / cash-room access |
| DET-PRES-001 | Impossible presence (badge vs VPN) |
| DET-CAM-001 | Camera offline overlapping other signals |

All thresholds are **illustrative** lab values — not Meridian policy and not copied from any real retailer.

## Data generation

```bash
python3 tools/generate_data.py --seed 42 --out public/data/converged
python3 tools/generate_data.py --seed 99 --out public/data/converged/eval
```

Tune on seed 42; evaluate on seed 99. Do not claim 100% on a tiny hand-built set.

## Case management (planned UI)

- Workflow: open → triage → investigate → refer | close
- Evidence: SHA-256 (Web Crypto) + chain-of-custody log
- Report language: **indicators**, not accusations; next step is HR/legal referral when warranted

## Agent extension (planned)

Read-only tools: badge lookup, POS lookup, camera status, peer baseline. Approval gate remains for preserve-video / refer actions. Guardrail: no accusatory conclusions.

## Frameworks

- ACFE Fraud Tree — occupational fraud categories (asset misappropriation focus here)
- MITRE ATT&CK / insider-oriented presence patterns for logical identity
- NIST SP 800-61 — incident handling phases for case workflow mapping
