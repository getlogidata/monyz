"""Số tham chiếu cho tests/test_reports.js: chạy Engine của scripts/monyz_ref.py trên một thư mục CSV, in JSON.

    python tests/reports_ref.py <thư mục CSV> <yyyy-mm-dd>
"""
import datetime as dt
import json
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "scripts"))
from monyz_ref import Engine, load_book  # noqa: E402


def main():
    b = load_book(sys.argv[1])
    E = Engine(b, dt.date.fromisoformat(sys.argv[2]))
    tot = E.total_assets()
    tot.pop("_parts")
    tiers, _ = E.tiers()
    monthly = {f"{m:%Y%m}": {k: x for k, x in r.items()} for m, r in E.monthly().items()}
    out = {
        "totals": tot,
        "monthly": monthly,
        "tiers": dict(tiers),
        "loans": {lid: E.loan_outstanding(lid) for lid in b["loan"]},
        "loan_interest": {lid: E.interest_outstanding(lid) for lid in b["loan"]},
        "status": {aid: a["status"] for aid, a in b["asset"].items()},
        "asset_value": {aid: E.asset_value(aid) for aid in b["asset"]},
        "balances": {a["account_id"]: E.account_balance(a["account_id"]) for a in b["accounts"]},
    }
    sys.stdout.reconfigure(encoding="utf-8")
    print(json.dumps(out, ensure_ascii=False))


if __name__ == "__main__":
    main()
