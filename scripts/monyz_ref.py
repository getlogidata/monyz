"""Bản tham chiếu bằng Python cho bộ tính báo cáo monyz (apps_script/library/Reports.gs).

Cùng công thức thì phải ra cùng số: tests/test_reports.js so từng chỉ số của Reports.gs với Engine ở đây.
Gồm: cấu trúc cột CSV (COLUMNS), nhãn 17 loại giao dịch (TYPE_LABEL), hũ mặc định (DEFAULT_JARS),
load_book() đọc một thư mục CSV (vd. samples/) và Engine tính số dư, tài sản ròng, dư nợ, thu chi, tháp tài sản.
"""
from __future__ import annotations

import csv
import datetime as dt
import os
from collections import defaultdict

TOL = 1.0  # VND

COLUMNS = {
    "settings": ["key", "value"],
    "jars": ["jar_id", "name", "group", "nature", "default_account", "default_pct", "active"],
    "accounts": ["account_id", "name", "type", "jar_id", "track_balance", "held_for", "active"],
    "transactions": ["txn_id", "date", "period", "type", "amount", "from_account", "to_account",
                     "jar_id", "category", "member", "asset_id", "quantity", "unit_price", "loan_id",
                     "principal", "interest", "note", "source", "created_at"],
    "assets": ["asset_id", "name", "asset_type", "tier", "jar_id", "custodian", "unit", "open_date",
               "term_months", "rate", "maturity_date", "status", "price_code",
               "valuation_every_days", "target_price", "stop_price", "sector", "note"],
    "valuations": ["date", "asset_id", "quantity", "unit_price", "value", "source", "note"],
    "loans": ["loan_id", "direction", "counterparty", "internal", "start_date", "principal", "rate",
              "term_months", "repayment", "purpose", "jar_id", "tier", "maturity_date", "note"],
    "loan_periods": ["loan_id", "period_no", "due_date", "rate", "principal_due", "interest_due", "note"],
    "jar_plans": ["month", "jar_id", "planned_amount", "planned_pct", "expected_income", "note"],
    "targets": ["dimension", "key", "target_pct"],
}

TYPE_LABEL = {  # §4: key -> nhãn hiển thị
    "income": "Thu", "allocate": "Phân bổ", "expense": "Chi", "transfer": "Chuyển",
    "buy": "Mua tài sản", "sell": "Bán tài sản", "yield": "Thu lãi tài sản",
    "write_off": "Ghi nhận mất vốn", "capital_in": "Góp vốn chủ", "invest_fee": "Chi phí đầu tư",
    "borrow": "Đi vay", "repay": "Trả nợ", "lend": "Cho vay", "collect": "Thu nợ",
    "hold_in": "Nhận giữ hộ", "hold_out": "Trả giữ hộ", "adjust": "Điều chỉnh",
}

DEFAULT_JARS = [  # §3.2
    ("THIET_YEU", "Thiết yếu", "Chi tiêu", "Tiêu dùng"),
    ("CON_CAI", "Con cái", "Chi tiêu", "Tiêu dùng"),
    ("NHA_CUA", "Nhà cửa", "Chi tiêu", "Tiêu dùng"),
    ("SUC_KHOE", "Sức khỏe", "Chi tiêu", "Tiêu dùng"),
    ("HUONG_THU", "Hưởng thụ", "Hưởng thụ", "Tiêu dùng"),
    ("DAO_TAO", "Đào tạo", "Phát triển", "Tiêu dùng"),
    ("CHO_DI", "Cho đi", "Cho đi", "Tiêu dùng"),
    ("DU_PHONG", "Dự phòng", "Dự phòng", "Tích luỹ"),
    ("DAU_TU", "Đầu tư", "Đầu tư", "Tích luỹ"),
]


def fmt(v):
    if v is None:
        return ""
    if isinstance(v, bool):
        return "TRUE" if v else "FALSE"
    if isinstance(v, (dt.date, dt.datetime)):
        return v.isoformat()
    if isinstance(v, float):
        if abs(v - round(v)) < 1e-9:
            return str(int(round(v)))
        return f"{v:.6f}".rstrip("0").rstrip(".")
    return str(v)


def load_book(path):
    def rd(name):
        with open(os.path.join(path, name), encoding="utf-8-sig") as f:
            return list(csv.DictReader(f))

    def n(v):
        return float(v) if v not in (None, "") else None

    b = {k: rd(f"{k}.csv") for k in ("settings", "jars", "accounts", "transactions", "assets", "valuations",
                                      "loans", "loan_periods", "targets")}
    for t in b["transactions"]:
        t["date"] = dt.date.fromisoformat(t["date"])
        t["period"] = dt.date.fromisoformat(t["period"]) if t["period"] else t["date"].replace(day=1)
        for k in ("amount", "quantity", "unit_price", "principal", "interest"):
            t[k] = n(t[k])
    for v in b["valuations"]:
        v["date"] = dt.date.fromisoformat(v["date"])
        v["value"] = n(v["value"])
    for L in b["loans"]:
        L["internal"] = L["internal"] == "TRUE"
        L["start_date"] = dt.date.fromisoformat(L["start_date"]) if L["start_date"] else None
    for p in b["loan_periods"]:
        p["due_date"] = dt.date.fromisoformat(p["due_date"]) if p["due_date"] else None
        p["interest_due"] = n(p["interest_due"])
    for a in b["accounts"]:
        a["track_balance"] = a["track_balance"] == "TRUE"
    b["jar"] = {j["jar_id"]: j for j in b["jars"]}
    b["asset"] = {a["asset_id"]: a for a in b["assets"]}
    b["loan"] = {L["loan_id"]: L for L in b["loans"]}
    b["setting"] = {s["key"]: s["value"] for s in b["settings"]}
    return b


# =========================================================================== công thức §5


class Engine:
    def __init__(self, b, d):
        self.b, self.d = b, d
        self.tx = [t for t in b["transactions"] if t["date"] <= d]

    def account_balance(self, acc):
        return (sum(t["amount"] for t in self.tx if t["to_account"] == acc)
                - sum(t["amount"] for t in self.tx if t["from_account"] == acc))

    def remaining_cost(self, aid):
        s = 0.0
        for t in self.tx:
            if t["asset_id"] != aid:
                continue
            if t["type"] == "Mua tài sản":
                s += t["amount"]
            elif t["type"] == "Bán tài sản":
                s -= t["principal"] or 0
            elif t["type"] == "Ghi nhận mất vốn":
                s -= t["amount"]
        return s

    def is_closed(self, aid):
        return self.b["asset"][aid]["status"] == "Đã đóng"

    def latest_valuation(self, aid):
        vs = [v for v in self.b["valuations"] if v["asset_id"] == aid and v["date"] <= self.d]
        if not vs:
            return None
        return max(vs, key=lambda v: (v["date"], v["source"] == "Tay"))

    def asset_value(self, aid):
        """§5: định giá mới nhất ≤ d; không có thì tiền gửi tính lãi, loại khác = vốn còn lại; Đã đóng = 0."""
        if self.is_closed(aid):
            return 0.0
        v = self.latest_valuation(aid)
        if v:
            return v["value"]
        a = self.b["asset"][aid]
        cost = self.remaining_cost(aid)
        if a["asset_type"] == "Tiền gửi" and a["rate"] and a["open_date"]:
            days = (self.d - dt.date.fromisoformat(a["open_date"])).days
            return cost * (1 + float(a["rate"]) * days / 365)
        return cost

    def loan_outstanding(self, lid):
        s = 0.0
        for t in self.tx:
            if t["loan_id"] != lid:
                continue
            if t["type"] in ("Đi vay", "Cho vay"):
                s += t["amount"]
            elif t["type"] in ("Trả nợ", "Thu nợ"):
                s -= t["principal"] or 0
        return s

    def interest_outstanding(self, lid):
        """§5 Dư nợ lãi = Lãi đến hạn (kì có due_date ≤ d) − Lãi đã trả/thu."""
        L = self.b["loan"][lid]
        periods = [p for p in self.b["loan_periods"] if p["loan_id"] == lid]
        if periods:
            due = sum(p["interest_due"] or 0 for p in periods if p["due_date"] and p["due_date"] <= self.d)
        else:
            due = 0.0  # không có lịch: lãi chỉ đến hạn ở ngày đáo hạn (chưa có dữ liệu) -> 0
        paid = sum(t["interest"] or 0 for t in self.tx if t["loan_id"] == lid and t["type"] in ("Trả nợ", "Thu nợ"))
        return due - paid

    def loans(self, direction, internal=False, purpose=None, jar=None, tier=None):
        out = []
        for L in self.b["loans"]:
            if L["direction"] != direction or L["internal"] != internal:
                continue
            if purpose and L["purpose"] != purpose:
                continue
            if jar and L["jar_id"] != jar:
                continue
            if tier and L["tier"] != tier:
                continue
            out.append(L["loan_id"])
        return out

    def held_assets(self, jar=None):
        return [aid for aid, a in self.b["asset"].items()
                if not self.is_closed(aid) and (jar is None or a["jar_id"] == jar)]

    def jar_accounts(self, jar):
        return [a["account_id"] for a in self.b["accounts"]
                if a["jar_id"] == jar and a["track_balance"] and not a["held_for"]]

    # ---- §6.1
    def total_assets(self):
        r = {}
        inv_assets = self.held_assets("DAU_TU")
        lend_inv = sum(self.loan_outstanding(l) for l in self.loans("Cho vay", jar="DAU_TU"))
        lend_dp = sum(self.loan_outstanding(l) for l in self.loans("Cho vay", jar="DU_PHONG"))
        acc_inv = {a: self.account_balance(a) for a in self.jar_accounts("DAU_TU")}
        acc_dp = {a: self.account_balance(a) for a in self.jar_accounts("DU_PHONG")}
        r["Vốn đầu tư"] = sum(self.remaining_cost(a) for a in inv_assets) + lend_inv
        r["Tài sản đầu tư"] = sum(self.asset_value(a) for a in inv_assets) + lend_inv + sum(acc_inv.values())
        r["Dư nợ đầu tư"] = sum(self.loan_outstanding(l) for l in self.loans("Đi vay", purpose="Đầu tư"))
        r["Vốn đầu tư (trừ nợ)"] = r["Vốn đầu tư"] - r["Dư nợ đầu tư"]
        r["Vốn chủ đầu tư"] = r["Tài sản đầu tư"] - r["Dư nợ đầu tư"]
        r["Dự phòng"] = (sum(self.asset_value(a) for a in self.held_assets("DU_PHONG")) + lend_dp
                         + sum(acc_dp.values()))
        other = {a["account_id"]: self.account_balance(a["account_id"]) for a in self.b["accounts"]
                 if a["track_balance"] and not a["held_for"] and a["jar_id"] not in ("DAU_TU", "DU_PHONG")}
        r["Tổng tài sản"] = r["Tài sản đầu tư"] + r["Dự phòng"] + sum(other.values())
        r["Tổng dư nợ"] = sum(self.loan_outstanding(l) for l in self.loans("Đi vay"))
        r["Tài sản ròng"] = r["Tổng tài sản"] - r["Tổng dư nợ"]
        r["_parts"] = {"TK hũ Đầu tư": acc_inv, "TK hũ Dự phòng": acc_dp, "TK khác": other,
                       "Cho vay hũ Đầu tư": lend_inv, "Cho vay hũ Dự phòng": lend_dp}
        return r

    # ---- §6.2
    def monthly(self):
        jar = self.b["jar"]
        rows = defaultdict(lambda: defaultdict(float))
        allocated = defaultdict(float)  # (period, jar) đã phân bổ, để biết chi lớn có trừ lần nữa không
        for t in sorted(self.tx, key=lambda t: t["date"]):
            m = t["period"]
            if t["type"] == "Thu":
                rows[m]["Thu"] += t["amount"]
            elif t["type"] == "Phân bổ":
                rows[m][jar[t["jar_id"]]["group"]] += t["amount"]
                allocated[(m, t["jar_id"])] += t["amount"]
            elif t["type"] == "Chi":
                if allocated[(m, t["jar_id"])] < t["amount"] - TOL:  # chi thẳng, chưa phân bổ
                    rows[m][jar[t["jar_id"]]["group"]] += t["amount"]
            elif t["type"] == "Trả nợ" and not self.b["loan"][t["loan_id"]]["internal"]:
                rows[m]["Trả nợ"] += t["amount"]
                rows[m]["_Trả nợ gốc"] += t["principal"] or 0
        return rows

    # ---- §6.7
    def tiers(self):
        by_tier = defaultdict(float)
        detail = defaultdict(list)
        for aid in self.held_assets():
            a = self.b["asset"][aid]
            if a["jar_id"] not in ("DAU_TU", "DU_PHONG"):
                continue
            v = self.asset_value(aid)
            by_tier[a["tier"]] += v
            detail[a["tier"]].append((aid, a["jar_id"], v))
        for lid in self.loans("Cho vay"):
            L = self.b["loan"][lid]
            v = self.loan_outstanding(lid)
            if L["tier"] and abs(v) > TOL:
                by_tier[L["tier"]] += v
                detail[L["tier"]].append((lid, L["jar_id"], v))
        return by_tier, detail


# =========================================================================== số cũ (Lark)
