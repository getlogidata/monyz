"""F1 (T237): kiểm bộ dữ liệu mẫu samples/*.csv.

Kiểm:
  1. đủ 10 bảng, header đúng COLUMNS (scripts/monyz_ref.py);
  2. đủ 17 loại giao dịch §4 (cột type ghi nhãn tiếng Việt);
  3. ràng buộc §3.4: amount > 0; Trả nợ/Thu nợ/Bán: principal + interest = amount; trường bắt buộc theo §4;
  4. tham chiếu hợp lệ (hũ, tài khoản, tài sản, khoản vay);
  5. targets: tổng mỗi dimension = 100%; jar_plans: mỗi tháng có dòng _THU; phân bổ khớp kế hoạch;
  6. trạng thái tài sản khớp §3.5.1; số dư TK theo dõi không âm ở cuối mỗi tháng;
  7. không có tên thật / nền tảng thật (từ cấm) trong CSV, README, make_samples.py;
  8. chạy Engine của scripts/monyz_ref.py (load_book + total_assets, monthly, tiers) và in chỉ số;
  9. dữ liệu tối thiểu để chấm bộ câu hỏi AI (docs/eval/questions.md §3).

Chạy:  python samples/check_samples.py     (mã thoát 1 nếu có lỗi)
"""
from __future__ import annotations

import csv
import datetime as dt
import os
import re
import sys
from collections import Counter, defaultdict

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, os.path.join(ROOT, "scripts"))
from monyz_ref import COLUMNS, TYPE_LABEL, Engine, load_book  # noqa: E402

LABEL_KEY = {v: k for k, v in TYPE_LABEL.items()}
# Từ cấm: tên người, ngân hàng, đối tác trong sổ THẬT của người bảo trì, để dữ liệu mẫu không lộ thông tin thật.
# Danh sách nằm ở samples/forbidden.local.txt (mỗi dòng một từ, không commit: .gitignore). Không có file thì bỏ qua bước này.
_FORBIDDEN_FILE = os.path.join(HERE, "forbidden.local.txt")
FORBIDDEN = []
if os.path.exists(_FORBIDDEN_FILE):
    with open(_FORBIDDEN_FILE, encoding="utf-8") as _f:
        FORBIDDEN = [w.strip() for w in _f if w.strip() and not w.startswith("#")]
NEED = {  # §4: trường bắt buộc thêm (ngoài amount)
    "income": ["to_account", "category", "member"], "allocate": ["jar_id", "from_account"],
    "expense": ["jar_id", "category"], "transfer": ["from_account", "to_account"], "buy": ["asset_id"],
    "sell": ["asset_id", "principal", "interest", "to_account"], "yield": ["asset_id", "to_account"],
    "write_off": ["asset_id"], "capital_in": ["jar_id"], "invest_fee": ["asset_id"], "borrow": ["loan_id"],
    "repay": ["loan_id"], "lend": ["loan_id"], "collect": ["loan_id", "to_account"], "hold_in": ["to_account"],
    "hold_out": ["from_account"], "adjust": ["note"],
}

errors = []


def err(msg):
    errors.append(msg)
    print("  LỖI:", msg)


def ok(msg):
    print("  OK :", msg)


def read(name):
    with open(os.path.join(HERE, f"{name}.csv"), encoding="utf-8-sig") as f:
        r = csv.reader(f)
        header = next(r)
        rows = [dict(zip(header, x)) for x in r]
    return header, rows


def money(x):
    return f"{x:,.0f}".replace(",", ".")


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    print("1. Bảng và cột")
    T = {}
    for name, cols in COLUMNS.items():
        if not os.path.exists(os.path.join(HERE, f"{name}.csv")):
            err(f"thiếu {name}.csv")
            continue
        header, rows = read(name)
        T[name] = rows
        if header != cols:
            err(f"{name}.csv header {header} != {cols}")
        else:
            ok(f"{name}.csv: {len(rows)} dòng, {len(cols)} cột đúng thứ tự")

    tx = T["transactions"]
    jars = {j["jar_id"]: j for j in T["jars"]}
    accts = {a["account_id"]: a for a in T["accounts"]}
    assets = {a["asset_id"]: a for a in T["assets"]}
    loans = {L["loan_id"]: L for L in T["loans"]}

    print("2. Loại giao dịch")
    cnt = Counter(t["type"] for t in tx)
    bad = [t for t in cnt if t not in LABEL_KEY]
    missing = [lab for lab in TYPE_LABEL.values() if cnt[lab] == 0]
    if bad:
        err(f"nhãn lạ: {bad}")
    if missing:
        err(f"thiếu loại: {missing}")
    else:
        ok(f"đủ {len(TYPE_LABEL)}/17 loại: " + ", ".join(f"{lab} {cnt[lab]}" for lab in TYPE_LABEL.values()))

    print("3. Ràng buộc giao dịch")
    n_bad = 0
    ids = Counter(t["txn_id"] for t in tx)
    for i, c in ids.items():
        if c > 1:
            err(f"mã GD trùng {i}")
    for t in tx:
        k = LABEL_KEY.get(t["type"])
        a = float(t["amount"] or 0)
        if a <= 0:
            err(f"{t['txn_id']}: amount {t['amount']} không > 0")
            n_bad += 1
        for f in NEED.get(k, []):
            if t[f] == "":
                err(f"{t['txn_id']} ({t['type']}): thiếu {f}")
                n_bad += 1
        if k in ("repay", "collect", "sell") and (t["principal"] or t["interest"]):
            p, i = float(t["principal"] or 0), float(t["interest"] or 0)
            if abs(p + i - a) > 0.5:
                err(f"{t['txn_id']}: principal {p} + interest {i} != amount {a}")
                n_bad += 1
        if k != "sell" and t["interest"] and float(t["interest"]) < 0:
            err(f"{t['txn_id']}: interest âm chỉ được ở Bán")
        if k in ("hold_in", "hold_out"):
            acc = t["to_account"] if k == "hold_in" else t["from_account"]
            if not accts.get(acc, {}).get("held_for"):
                err(f"{t['txn_id']}: {t['type']} phải vào TK giữ hộ")
        if k == "capital_in" and t["jar_id"] != "DAU_TU":
            err(f"{t['txn_id']}: Góp vốn chủ phải Hũ = DAU_TU")
        try:
            dt.date.fromisoformat(t["date"])
        except ValueError:
            err(f"{t['txn_id']}: ngày sai {t['date']}")
    if not n_bad:
        ok(f"{len(tx)} giao dịch: amount > 0, gốc + lãi = amount, đủ trường bắt buộc §4")

    print("4. Tham chiếu")
    refs = 0

    def ref(v, pool, where):
        nonlocal refs
        if v == "":
            return
        refs += 1
        if v not in pool:
            err(f"{where}: '{v}' không tồn tại")

    for t in tx:
        ref(t["jar_id"], jars, f"{t['txn_id']}.jar_id")
        ref(t["from_account"], accts, f"{t['txn_id']}.from_account")
        ref(t["to_account"], accts, f"{t['txn_id']}.to_account")
        ref(t["asset_id"], assets, f"{t['txn_id']}.asset_id")
        ref(t["loan_id"], loans, f"{t['txn_id']}.loan_id")
    for j in T["jars"]:
        ref(j["default_account"], accts, f"jars.{j['jar_id']}.default_account")
    for a in T["accounts"]:
        ref(a["jar_id"], jars, f"accounts.{a['account_id']}.jar_id")
    for a in T["assets"]:
        ref(a["jar_id"], jars, f"assets.{a['asset_id']}.jar_id")
        if jars[a["jar_id"]]["nature"] != "Tích luỹ":
            err(f"assets.{a['asset_id']}: hũ phải là hũ tích luỹ")
    for L in T["loans"]:
        ref(L["jar_id"], jars, f"loans.{L['loan_id']}.jar_id")
    for v in T["valuations"]:
        ref(v["asset_id"], assets, f"valuations.{v['date']}")
    for p in T["loan_periods"]:
        ref(p["loan_id"], loans, f"loan_periods.{p['loan_id']}.{p['period_no']}")
    for p in T["jar_plans"]:
        if p["jar_id"] != "_THU":
            ref(p["jar_id"], jars, f"jar_plans.{p['month']}")
    ok(f"{refs} tham chiếu đều tồn tại") if not any("không tồn tại" in e for e in errors) else None

    print("5. Mục tiêu, kế hoạch hũ")
    by_dim = defaultdict(float)
    for r in T["targets"]:
        by_dim[r["dimension"]] += float(r["target_pct"])
    for d, s in by_dim.items():
        (ok if abs(s - 1) < 1e-9 else err)(f"targets '{d}' tổng = {s:.0%}")
    plans = defaultdict(dict)
    for p in T["jar_plans"]:
        plans[p["month"]][p["jar_id"]] = p
    alloc = defaultdict(float)
    for t in tx:
        if t["type"] == "Phân bổ":
            m = (t["period"] or t["date"][:7] + "-01")
            alloc[(m, t["jar_id"])] += float(t["amount"])
    n_plan = 0
    for m, ps in plans.items():
        if "_THU" not in ps or not ps["_THU"]["expected_income"]:
            err(f"jar_plans {m}: thiếu dòng _THU")
            continue
        exp = float(ps["_THU"]["expected_income"])
        for j, p in ps.items():
            if j == "_THU":
                continue
            plan = float(p["planned_amount"]) if p["planned_amount"] else float(p["planned_pct"]) * exp
            if abs(plan - alloc[(m, j)]) > 0.5:
                err(f"{m} {j}: kế hoạch {plan} != phân bổ {alloc[(m, j)]}")
            n_plan += 1
    ok(f"{len(plans)} tháng có _THU; {n_plan} cặp tháng × hũ phân bổ đúng kế hoạch")

    print("6. Trạng thái tài sản, số dư")
    b = load_book(HERE)
    last = max([t["date"] for t in b["transactions"]] + [v["date"] for v in b["valuations"]])
    E = Engine(b, last)
    for aid, a in b["asset"].items():
        qty = sum((t["quantity"] or 0) * (1 if t["type"] == "Mua tài sản" else -1) for t in E.tx
                  if t["asset_id"] == aid and t["type"] in ("Mua tài sản", "Bán tài sản"))
        has_close = any(t["asset_id"] == aid and t["type"] in ("Bán tài sản", "Ghi nhận mất vốn") for t in E.tx)
        empty = abs(qty) < 1e-9 if a["unit"] else abs(E.remaining_cost(aid)) < 0.5
        want = "Đã đóng" if has_close and empty else "Đang giữ"
        if a["status"] != want:
            err(f"{aid}: status {a['status']} != tính ra {want}")
        if a["status"] == "Đang giữ" and E.remaining_cost(aid) < -0.5:
            err(f"{aid}: vốn còn lại âm")
    closed = [aid for aid, a in b["asset"].items() if a["status"] == "Đã đóng"]
    ok(f"trạng thái tự tính khớp; Đã đóng: {', '.join(closed)}")
    neg = []
    for m in range(1, 13):
        d = (dt.date(last.year, m % 12 + 1, 1) - dt.timedelta(days=1)) if m < 12 else dt.date(last.year, 12, 31)
        Em = Engine(b, d)
        for a in b["accounts"]:
            if a["track_balance"] and Em.account_balance(a["account_id"]) < -0.5:
                neg.append(f"{a['account_id']} {d} {money(Em.account_balance(a['account_id']))}")
    (err if neg else ok)("số dư TK âm cuối tháng: " + ("; ".join(neg) if neg else "không có"))

    print("7. Không có tên thật")
    if not FORBIDDEN:  # CI / máy không có samples/forbidden.local.txt: regex rỗng sẽ khớp mọi dòng
        print("  BỎ QUA: không có samples/forbidden.local.txt")
    else:
        files = [f for f in sorted(os.listdir(HERE)) if f.endswith(".csv")] + ["README.md", "make_samples.py"]
        pat = re.compile(r"(?<!\w)(" + "|".join(map(re.escape, FORBIDDEN)) + r")(?!\w)")
        hits = []
        for f in files:
            p = os.path.join(HERE, f)
            if not os.path.exists(p):
                continue
            with open(p, encoding="utf-8-sig") as fh:
                for ln, line in enumerate(fh, 1):
                    for m in pat.finditer(line):
                        hits.append(f"{f}:{ln}: {m.group(0)}")
        (err if hits else ok)(f"quét {len(files)} file, {len(FORBIDDEN)} từ cấm: " + ("; ".join(hits) if hits else "không trúng"))

    print(f"8. Engine (scripts/monyz_ref.py) tại {last}")
    r = E.total_assets()
    for k in ("Vốn đầu tư", "Tài sản đầu tư", "Dư nợ đầu tư", "Vốn chủ đầu tư", "Dự phòng", "Tổng tài sản",
              "Tổng dư nợ", "Tài sản ròng"):
        print(f"     {k:<18} {money(r[k]):>15}")
    held = {a["held_for"]: E.account_balance(a["account_id"]) for a in b["accounts"] if a["held_for"]}
    print("     Tiền giữ hộ       " + ", ".join(f"{k} {money(v)}" for k, v in held.items()))
    internal = {l: E.loan_outstanding(l) for l in E.loans("Đi vay", internal=True)}
    print("     Dư nợ nội bộ      " + ", ".join(f"{k} {money(v)}" for k, v in internal.items()))
    for lid in b["loan"]:
        print(f"     {lid}: dư nợ gốc {money(E.loan_outstanding(lid))}, dư nợ lãi {money(E.interest_outstanding(lid))}")
    rows = E.monthly()
    cols = ["Thu", "Chi tiêu", "Hưởng thụ", "Phát triển", "Cho đi", "Dự phòng", "Đầu tư", "Trả nợ"]
    print("     Tháng    " + " ".join(f"{c:>12}" for c in cols))
    for m in sorted(rows):
        print(f"     {m:%Y-%m}  " + " ".join(f"{money(rows[m].get(c, 0)):>12}" for c in cols))
    by_tier, _ = E.tiers()
    tot = sum(by_tier.values())
    print("     Tháp: " + ", ".join(f"{t} {money(v)} ({v / tot:.0%})" for t, v in by_tier.items()))
    if r["Tổng tài sản"] <= 0 or tot <= 0 or len(rows) != 12:
        err("Engine ra số không hợp lý")

    eval_requirements(b, E, last, rows, by_tier)

    print()
    print(f"KẾT QUẢ: {'ĐẠT' if not errors else f'{len(errors)} LỖI'}")
    return 1 if errors else 0


DEFAULT_CYCLE = {"CCQ": 30, "Cổ phiếu": 30, "Crypto": 30, "Vàng/bạc": 30, "Kinh doanh": 90,
                 "Bất động sản": 180, "Bảo hiểm": 180}  # §3.5; Tiền gửi không cảnh báo


def eval_requirements(b, E, last, monthly, by_tier):
    """docs/eval/questions.md §3: dữ liệu tối thiểu để chấm được bộ câu hỏi AI (T220)."""
    print(f"9. Yêu cầu bộ câu hỏi AI (docs/eval/questions.md §3), ngày cuối dữ liệu {last}")

    def need(cond, msg):
        (ok if cond else err)(msg)

    S = b["setting"]
    need(all(S.get(k) for k in ("saving_rate_target", "emergency_months_target", "due_alert_days")),
         "Cài đặt có saving_rate_target, emergency_months_target, due_alert_days")
    last_m = last.replace(day=1)
    prev_m = (last_m - dt.timedelta(days=1)).replace(day=1)
    plan_months = {p["month"] for p in T_PLANS(b)}
    need({last_m.isoformat(), prev_m.isoformat()} <= plan_months, f"Kế hoạch hũ có tháng {last_m:%Y-%m} và {prev_m:%Y-%m}")
    need(len(monthly) >= 6, f"{len(monthly)} tháng Thu + Phân bổ (≥ 6)")

    # vay
    periods = defaultdict(list)
    for p in b["loan_periods"]:
        periods[p["loan_id"]].append(p)
    ext = [L for L in b["loans"] if L["direction"] == "Đi vay" and not L["internal"]]
    need(len(ext) >= 3, f"{len(ext)} khoản Đi vay không nội bộ (≥ 3)")

    def cur_rate(L):
        ps = sorted(periods[L["loan_id"]], key=lambda p: p["due_date"])
        nxt = [p for p in ps if p["due_date"] > last and p["rate"]]
        return float(nxt[0]["rate"]) if nxt else float(L["rate"] or 0)

    rising = []
    for lid, ps in periods.items():
        rates = [float(p["rate"]) for p in sorted(ps, key=lambda p: p["period_no"]) if p["rate"]]
        if len(set(rates)) >= 2 and rates[-1] > rates[0]:
            rising.append(f"{lid} {rates[0]:.0%}→{rates[-1]:.0%}")
    need(rising, "(1) Lịch kì vay đổi lãi suất theo kì, kì sau cao hơn: " + (", ".join(rising) or "không có"))
    low = [L["loan_id"] for L in ext if float(L["rate"] or 0) <= 0.03 and not periods[L["loan_id"]]]
    need(low, "khoản vay người thân lãi thấp/0%: " + (", ".join(low) or "không có"))
    live = {L["loan_id"]: (E.loan_outstanding(L["loan_id"]), cur_rate(L)) for L in ext
            if E.loan_outstanding(L["loan_id"]) > 0.5}
    snow = min(live, key=lambda k: live[k][0])
    aval = max(live, key=lambda k: live[k][1])
    need(snow != aval, "(2) snowball đứng đầu " + snow + f" (dư nợ {money(live[snow][0])}), avalanche đứng đầu "
         + aval + f" (lãi kì tới {live[aval][1]:.1%}) -> khác nhau; " +
         ", ".join(f"{k} {money(o)} @{r:.1%}" for k, (o, r) in live.items()))
    internal = [L["loan_id"] for L in b["loans"] if L["internal"]]
    need(internal, "(3) khoản vay nội bộ giữa hũ: " + ", ".join(f"{l} dư nợ {money(E.loan_outstanding(l))}" for l in internal))

    held = {a["account_id"]: E.account_balance(a["account_id"]) for a in b["accounts"] if a["held_for"]}
    need(any(v > 0 for v in held.values()), "(4) TK giữ hộ còn số dư: " + ", ".join(f"{k} {money(v)}" for k, v in held.items()))

    # (5) hũ tiêu dùng vượt kế hoạch tháng cuối (§6.3) + chi lớn tháng cuối
    exp_inc = next(float(p["expected_income"]) for p in T_PLANS(b) if p["month"] == last_m.isoformat() and p["jar_id"] == "_THU")
    over, big = [], []
    for p in T_PLANS(b):
        if p["month"] != last_m.isoformat() or p["jar_id"] == "_THU":
            continue
        j = p["jar_id"]
        if b["jar"][j]["nature"] != "Tiêu dùng":
            continue
        plan = float(p["planned_amount"]) if p["planned_amount"] else float(p["planned_pct"]) * exp_inc
        tx_m = [t for t in E.tx if t["period"] == last_m and t["jar_id"] == j]
        alloc = sum(t["amount"] for t in tx_m if t["type"] == "Phân bổ")
        direct = sum(t["amount"] for t in tx_m if t["type"] == "Chi" and t["amount"] > alloc)
        big += [f"{t['date']} {j} {money(t['amount'])}" for t in tx_m if t["type"] == "Chi"]
        if plan and (alloc + direct) / plan >= 1.5:
            over.append(f"{j} kế hoạch {money(plan)} thực tế {money(alloc + direct)} ({(alloc + direct) / plan:.0%})")
    need(over, f"(5) hũ tiêu dùng vượt kế hoạch {last_m:%Y-%m}: " + ("; ".join(over) or "không có"))
    need(big, f"chi lớn tháng {last_m:%Y-%m}: " + ("; ".join(big) or "không có"))

    # (6) cảnh báo đáo hạn + định giá cũ (§6.9)
    days = int(float(S["due_alert_days"]))
    lim = last + dt.timedelta(days=days)
    due = [f"kì vay {p['loan_id']}#{p['period_no']} {p['due_date']}" for p in b["loan_periods"]
           if last < p["due_date"] <= lim]
    due += [f"tài sản {aid} {a['maturity_date']}" for aid, a in b["asset"].items()
            if a["status"] == "Đang giữ" and a["maturity_date"] and last < dt.date.fromisoformat(a["maturity_date"]) <= lim]
    need(due, f"(6a) đáo hạn trong {days} ngày: " + ("; ".join(due) or "không có"))
    stale = []
    for aid, a in b["asset"].items():
        if a["status"] != "Đang giữ" or a["asset_type"] == "Tiền gửi":
            continue
        cyc = int(float(a["valuation_every_days"])) if a["valuation_every_days"] else DEFAULT_CYCLE.get(a["asset_type"])
        v = E.latest_valuation(aid)
        if v is None or (last - v["date"]).days > cyc:
            stale.append(f"{aid} định giá {v['date'] if v else 'chưa có'} > {cyc} ngày")
    need(stale, "(6b) tài sản đang giữ định giá cũ: " + ("; ".join(stale) or "không có"))

    split = [t["txn_id"] for t in b["transactions"] if t["type"] == "Trả nợ" and (t["principal"] or 0) > 0
             and (t["interest"] or 0) > 0 and not b["loan"][t["loan_id"]]["internal"]]
    need(split, f"(7) {len(split)} giao dịch Trả nợ tách gốc/lãi (vd {split[0] if split else '-'})")

    # tháp, BĐS, TK ngân hàng
    tiers = {"Bảo vệ", "Thu nhập", "Tăng trưởng", "Rủi ro"}
    need(tiers <= {k for k, v in by_tier.items() if v > 0}, "tài sản đủ 4 lớp tháp")
    tot = sum(by_tier.values())
    tgt = {t["key"]: float(t["target_pct"]) for t in b["targets"] if t["dimension"] == "Lớp tài sản"}
    dev = {k: by_tier.get(k, 0) / tot - p for k, p in tgt.items()}
    need(any(abs(x) >= 0.05 for x in dev.values()), "lớp lệch mục tiêu ≥ 5 điểm: "
         + ", ".join(f"{k} {x:+.0%}" for k, x in dev.items()))
    bds = [aid for aid, a in b["asset"].items() if a["asset_type"] == "Bất động sản" and E.latest_valuation(aid)]
    need(bds, "Bất động sản đã có định giá: " + ", ".join(bds))
    banks = [a["account_id"] for a in b["accounts"] if a["type"] == "Ngân hàng" and a["track_balance"] and not a["held_for"]]
    need(len(banks) >= 2, "≥ 2 TK ngân hàng theo dõi số dư: " + ", ".join(banks))


def T_PLANS(b):
    if "_plans" not in b:
        with open(os.path.join(HERE, "jar_plans.csv"), encoding="utf-8-sig") as f:
            b["_plans"] = list(csv.DictReader(f))
    return b["_plans"]


if __name__ == "__main__":
    sys.exit(main())
