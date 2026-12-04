#!/usr/bin/env python3
"""Seeded synthetic generator for Meridian Capital converged-security lab data.

Standard library only. Tune on one seed; evaluate on another.
Usage:
  python3 tools/generate_data.py --seed 42 --out public/data/converged
  python3 tools/generate_data.py --seed 99 --out public/data/converged/eval
"""

from __future__ import annotations

import argparse
import hashlib
import json
import random
from datetime import datetime, timedelta, timezone
from pathlib import Path

STORES = [
    {"id": "ST-BELLEVUE", "name": "Meridian Place Bellevue", "city": "Bellevue", "timezone": "America/Los_Angeles"},
    {"id": "ST-TACOMA", "name": "Meridian Commons Tacoma", "city": "Tacoma", "timezone": "America/Los_Angeles"},
    {"id": "ST-EVERETT", "name": "Meridian Gate Everett", "city": "Everett", "timezone": "America/Los_Angeles"},
]

FIRST = ["Ava", "Noah", "Mia", "Liam", "Olivia", "Ethan", "Sophia", "Mason", "Isabella", "Lucas"]
LAST = ["Tran", "Brooks", "Nguyen", "Patel", "Garcia", "Kim", "Andersen", "Rossi", "Clarke", "Okoye"]


def emp_id(i: int) -> str:
    return f"emp-{i:03d}"


def iso(dt: datetime) -> str:
    return dt.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.000Z")


def build_employees(rng: random.Random) -> list[dict]:
    roles = ["cashier"] * 12 + ["lead"] * 3 + ["supervisor"] * 2 + ["manager"] * 2 + ["loss_prevention"] + ["it_support"]
    out = []
    for i, role in enumerate(roles, start=1):
        store = STORES[(i - 1) % 3]["id"]
        name = f"{rng.choice(FIRST)} {rng.choice(LAST)}"
        out.append({"id": emp_id(i), "name": name, "role": role, "homeStore": store, "badgeId": f"B-{8000 + i}", "active": True})
    out[6]["id"] = "emp-cashier-07"
    out[6]["role"] = "cashier"
    out[6]["homeStore"] = "ST-BELLEVUE"
    out[11]["id"] = "emp-cashier-12"
    out[2]["id"] = "emp-cashier-03"
    out[8]["id"] = "emp-cashier-09"
    out[12]["id"] = "emp-lead-03"
    out[12]["role"] = "lead"
    out[12]["homeStore"] = "ST-TACOMA"
    out[15]["id"] = "emp-supervisor-02"
    out[15]["role"] = "supervisor"
    out[15]["homeStore"] = "ST-EVERETT"
    out[18]["id"] = "emp-manager-01"
    out[18]["role"] = "manager"
    out[18]["homeStore"] = "ST-BELLEVUE"
    out[20]["id"] = "emp-it-01"
    out[20]["role"] = "it_support"
    return out


def gen_baseline_noise(rng: random.Random, employees: list[dict], start: datetime, days: int) -> dict:
    pos, badge, camera, logical, alarm = [], [], [], [], []
    seq = 0

    def nid(prefix: str) -> str:
        nonlocal seq
        seq += 1
        return f"{prefix}-{seq:05d}"

    for day in range(days):
        day0 = start + timedelta(days=day)
        for store in STORES:
            sid = store["id"]
            for _ in range(rng.randint(60, 100)):
                emp = rng.choice([e for e in employees if e["homeStore"] == sid or rng.random() < 0.2])
                hour = rng.randint(16, 27) % 24
                ts = day0 + timedelta(hours=hour, minutes=rng.randint(0, 59), seconds=rng.randint(0, 59))
                typ = rng.choices(["sale", "return", "void", "no_sale", "discount"], weights=[82, 6, 4, 3, 5])[0]
                pos.append({
                    "id": nid("pos"), "ts": iso(ts), "type": typ, "storeId": sid,
                    "registerId": f"R{rng.randint(10, 16)}", "employeeId": emp["id"],
                    "amount": round(rng.uniform(5, 180), 2),
                    "hasReceipt": typ != "return" or rng.random() < 0.85,
                    "loyaltyId": f"LOY-{rng.randint(1000, 9999)}" if rng.random() < 0.3 else None,
                    "cardLast4": f"{rng.randint(0, 9999):04d}" if typ in ("sale", "return") else None,
                    "discountPct": rng.choice([10, 15, 20, 25]) if typ == "discount" else None,
                })
            for _ in range(rng.randint(20, 40)):
                emp = rng.choice(employees)
                ts = day0 + timedelta(hours=rng.randint(15, 28) % 24, minutes=rng.randint(0, 59))
                badge.append({
                    "id": nid("bad"), "ts": iso(ts), "type": rng.choice(["badge_in", "badge_out"]),
                    "employeeId": emp["id"], "badgeId": emp["badgeId"], "storeId": sid,
                    "zone": rng.choice(["salesfloor", "stockroom", "entrance", "pos"]),
                })
            for cam in range(1, 4):
                camera.append({
                    "id": nid("cam"), "ts": iso(day0 + timedelta(hours=12)), "storeId": sid,
                    "cameraId": f"CAM-SF-{cam:02d}", "zone": "salesfloor", "status": "online",
                })
    return {"pos": pos, "badge": badge, "camera": camera, "logical": logical, "alarm": alarm}


def inject_quiet_refunds(rng: random.Random, data: dict, start: datetime) -> None:
    for i, last4 in enumerate(["4242", "4242", "1999", "4242"]):
        ts = start + timedelta(days=3 + i, hours=19, minutes=10 + i * 3)
        data["pos"].append({
            "id": f"pos-qr-{i}", "ts": iso(ts), "type": "return", "storeId": "ST-BELLEVUE",
            "registerId": "R12", "employeeId": "emp-cashier-07", "amount": round(45 + i * 12, 2),
            "hasReceipt": False, "cardLast4": last4,
        })


def inject_dark_window(rng: random.Random, data: dict, start: datetime) -> None:
    center = start + timedelta(days=10, hours=3, minutes=15)
    data["camera"].append({
        "id": "cam-dark-1", "ts": iso(center), "storeId": "ST-TACOMA", "cameraId": "CAM-SF-02",
        "zone": "salesfloor", "status": "offline", "durationSec": 900,
    })
    for i in range(6):
        data["pos"].append({
            "id": f"pos-dark-{i}", "ts": iso(center + timedelta(minutes=i * 2)), "type": "void",
            "storeId": "ST-TACOMA", "registerId": "R11", "employeeId": "emp-cashier-12",
            "amount": round(30 + i * 5, 2), "hasReceipt": True,
        })
    data["badge"].append({
        "id": "bad-dark-1", "ts": iso(center + timedelta(minutes=5)), "type": "cash_room_open",
        "employeeId": "emp-lead-03", "badgeId": "B-8013", "storeId": "ST-TACOMA", "zone": "cash_room",
    })


def inject_borrowed_badge(rng: random.Random, data: dict, start: datetime) -> None:
    ts = start + timedelta(days=18, hours=2, minutes=40)
    data["badge"].append({
        "id": "bad-bb-1", "ts": iso(ts), "type": "badge_in", "employeeId": "emp-supervisor-02",
        "badgeId": "B-8016", "storeId": "ST-EVERETT", "zone": "stockroom",
    })
    data["logical"].append({
        "id": "log-bb-1", "ts": iso(ts - timedelta(minutes=4)), "type": "vpn_login",
        "employeeId": "emp-supervisor-02", "sourceLabel": "RESIDENTIAL-SEA-04", "success": True,
    })
    data["logical"].append({
        "id": "log-bb-2", "ts": iso(ts + timedelta(minutes=12)), "type": "pos_backend_login",
        "employeeId": "emp-it-01", "sourceLabel": "STORE-ST-EVERETT", "storeId": "ST-EVERETT",
        "host": "POS-BACK-02", "success": True,
    })


def inject_legitimate_night(rng: random.Random, data: dict, start: datetime) -> None:
    night = start + timedelta(days=22, hours=4)
    for i, emp in enumerate(["emp-manager-01", "emp-cashier-03", "emp-cashier-09"]):
        data["badge"].append({
            "id": f"bad-ln-{i}", "ts": iso(night + timedelta(minutes=i * 7)), "type": "badge_in",
            "employeeId": emp, "badgeId": f"B-80{i}", "storeId": "ST-BELLEVUE", "zone": "stockroom",
        })
    for i in range(8):
        data["pos"].append({
            "id": f"pos-ln-{i}", "ts": iso(night + timedelta(minutes=20 + i)),
            "type": "void" if i % 2 == 0 else "no_sale", "storeId": "ST-BELLEVUE",
            "registerId": "R10", "employeeId": "emp-cashier-03", "amount": round(10 + i, 2), "hasReceipt": True,
        })
    data["camera"].append({
        "id": "cam-ln-1", "ts": iso(night), "storeId": "ST-BELLEVUE", "cameraId": "CAM-SF-01",
        "zone": "salesfloor", "status": "online",
    })


def main() -> None:
    ap = argparse.ArgumentParser(description="Generate synthetic converged-security lab data")
    ap.add_argument("--seed", type=int, default=42)
    ap.add_argument("--days", type=int, default=30)
    ap.add_argument("--out", type=str, default="public/data/converged")
    args = ap.parse_args()

    rng = random.Random(args.seed)
    start = datetime(2026, 9, 1, tzinfo=timezone.utc)
    employees = build_employees(rng)
    data = gen_baseline_noise(rng, employees, start, args.days)
    inject_quiet_refunds(rng, data, start)
    inject_dark_window(rng, data, start)
    inject_borrowed_badge(rng, data, start)
    inject_legitimate_night(rng, data, start)

    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    bundle = {
        "meta": {
            "seed": args.seed, "days": args.days, "generatedAt": iso(datetime.now(timezone.utc)),
            "company": "Meridian Capital (fictional)",
            "note": "Synthetic training data only. Thresholds in detections are illustrative.",
        },
        "stores": STORES, "employees": employees,
        "pos": data["pos"], "badge": data["badge"], "camera": data["camera"],
        "logical": data["logical"], "alarm": data["alarm"],
        "baselines": {"ST-BELLEVUE:void_rate": 3, "ST-TACOMA:void_rate": 3, "ST-EVERETT:void_rate": 3},
    }
    path = out / f"events_seed{args.seed}.json"
    path.write_text(json.dumps(bundle, indent=2))
    digest = hashlib.sha256(path.read_bytes()).hexdigest()
    (out / f"events_seed{args.seed}.sha256").write_text(digest + "\n")
    print(f"Wrote {path} ({path.stat().st_size} bytes)")
    print(f"SHA-256 {digest}")
    print(f"counts pos={len(data['pos'])} badge={len(data['badge'])} camera={len(data['camera'])} logical={len(data['logical'])}")


if __name__ == "__main__":
    main()
