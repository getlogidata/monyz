"""F1 (T237): sinh bộ dữ liệu mẫu GIẢ cho template gốc và file dev.

Gia đình hư cấu An – Bình (con Cốm), sổ 12 tháng 2025-01..2025-12. Mọi tên người, đối tác, nơi gửi và số
tiền đều bịa, số tròn. Không đọc gì từ data/ hay input/.

Định dạng CSV y hệt scripts/monyz_ref.py (cùng COLUMNS, nhãn loại giao dịch TYPE_LABEL, utf-8-sig,
bool TRUE/FALSE, ngày ISO) để T217/T213 nạp chung một code.

Chạy:
    python samples/make_samples.py          # ghi samples/<bảng>.csv
Deterministic: không dùng random, chạy lại ra đúng cùng file.
"""
from __future__ import annotations

import csv
import datetime as dt
import os
import sys
from collections import defaultdict

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, os.path.join(ROOT, "scripts"))
from monyz_ref import COLUMNS, DEFAULT_JARS, TYPE_LABEL, fmt  # noqa: E402

D = dt.date
TR = 1_000_000  # 1 triệu
YEAR = 2025
MONTHS = [D(YEAR, m, 1) for m in range(1, 13)]


def month_end(m: dt.date) -> dt.date:
    nxt = D(m.year + (m.month == 12), m.month % 12 + 1, 1)
    return nxt - dt.timedelta(days=1)


def add_months(d: dt.date, n: int) -> dt.date:
    y, mo = divmod(d.month - 1 + n, 12)
    return D(d.year + y, mo + 1, d.day)


# =========================================================================== danh mục

SETTINGS = [
    ("book_name", "Gia đình An Bình (mẫu)"),
    ("members", "An, Bình"),
    ("invest_start", D(2024, 1, 1)),
    ("saving_rate_target", 0.3),
    ("emergency_months_target", 6),
    ("planned_financial_assets", 400 * TR),
    ("due_alert_days", 30),
    ("currency", "VND"),
]

DEFAULT_ACCOUNT = {"THIET_YEU": "VI_CHI", "DU_PHONG": "TK_DP", "DAU_TU": "QUY_DT"}
DEFAULT_PCT = {"THIET_YEU": 0.20, "CON_CAI": 0.07, "NHA_CUA": 0.03, "SUC_KHOE": 0.03, "HUONG_THU": 0.05,
               "DAO_TAO": 0.02, "CHO_DI": 0.02, "DU_PHONG": 0.07, "DAU_TU": 0.13}  # 62% thu; còn lại trả nợ

ACCOUNTS = [  # account_id, name, type, jar_id, track_balance, held_for
    ("NH_LUONG", "Ngân hàng Hoa Mai (nhận lương)", "Ngân hàng", None, True, None),
    ("VI_CHI", "Ví Mây (chi thiết yếu)", "Ví điện tử", "THIET_YEU", False, None),
    ("TIEN_MAT", "Tiền mặt", "Tiền mặt", None, True, None),
    ("QUY_DT", "Nền tảng quỹ Sen Vàng", "Tài khoản đầu tư", "DAU_TU", True, None),
    ("TK_DP", "Tiết kiệm online Hoa Mai", "Ngân hàng", "DU_PHONG", True, None),
    ("GIU_HO", "Tài khoản giữ hộ bà Tư", "Ngân hàng", None, True, "Bà Tư"),
]

ASSETS = [
    dict(asset_id="CCQ_SEN_CP", name="Quỹ cổ phiếu Sen Vàng", asset_type="CCQ", tier="Tăng trưởng",
         jar_id="DAU_TU", custodian="Sen Vàng", unit="ccq", open_date=D(YEAR, 1, 10), price_code="SENCP",
         note="Mua định kì mỗi tháng"),
    dict(asset_id="CCQ_SEN_TP", name="Quỹ trái phiếu Sen Vàng", asset_type="CCQ", tier="Thu nhập",
         jar_id="DAU_TU", custodian="Sen Vàng", unit="ccq", open_date=D(YEAR, 2, 12), price_code="SENTP",
         note="Bán hết tháng 9 -> Đã đóng"),
    dict(asset_id="TG_HOAMAI_2503", name="Tiền gửi Hoa Mai 6 tháng", asset_type="Tiền gửi", tier="Bảo vệ",
         jar_id="DU_PHONG", custodian="Hoa Mai", open_date=D(YEAR, 3, 1), term_months=6, rate=0.05,
         maturity_date=D(YEAR, 9, 1), note="Đáo hạn, tất toán -> Đã đóng"),
    dict(asset_id="TG_HOAMAI_2509", name="Tiền gửi Hoa Mai 12 tháng", asset_type="Tiền gửi", tier="Bảo vệ",
         jar_id="DU_PHONG", custodian="Hoa Mai", open_date=D(YEAR, 9, 1), term_months=12, rate=0.055,
         maturity_date=D(YEAR + 1, 9, 1), note="Không định giá tay: giá trị tự tính theo lãi suất"),
    dict(asset_id="VANG_NHAN_01", name="Vàng nhẫn tròn", asset_type="Vàng/bạc", tier="Bảo vệ",
         jar_id="DU_PHONG", custodian="Tiệm vàng Kim Lan", unit="chỉ", open_date=D(YEAR, 4, 20),
         price_code="VANG_NHAN"),
    dict(asset_id="KD_CAFE_GOC", name="Góp vốn quán cà phê Góc Phố", asset_type="Kinh doanh", tier="Thu nhập",
         jar_id="DAU_TU", custodian="Quán Góc Phố", open_date=D(YEAR, 2, 15), valuation_every_days=90,
         note="Quán đóng cửa tháng 11, mất vốn -> write_off"),
    dict(asset_id="CAN_HO_HOA_SUA", name="Căn hộ Hoa Sữa", asset_type="Bất động sản", tier="Tăng trưởng",
         jar_id="DAU_TU", custodian="Chung cư Hoa Sữa", open_date=D(2022, 7, 15),
         note="Căn hộ đang ở, mua 2022 bằng vốn tự có + vay V004; chỉ định giá đầu kì -> cảnh báo định giá cũ"),
    dict(asset_id="CRYPTO_MEO", name="Đồng MEO (thử nghiệm)", asset_type="Crypto", tier="Rủi ro",
         jar_id="DAU_TU", custodian="Sàn Mèo", unit="coin", open_date=D(YEAR, 1, 20), price_code="MEO"),
]

LOANS = [
    dict(loan_id="V004", direction="Đi vay", counterparty="Ngân hàng Bằng Lăng", internal=False,
         start_date=D(YEAR, 1, 1), principal=600 * TR, rate=0.085, term_months=120,
         repayment="Gốc lãi hằng tháng", purpose="Đầu tư", maturity_date=D(YEAR + 10, 1, 1),
         note="Vay mua căn hộ Hoa Sữa (giải ngân 2022); dư nợ 600tr chuyển vào sổ ngày 2025-01-01, lịch 120 kì từ đó"),
    dict(loan_id="V005", direction="Đi vay", counterparty="Cậu Hai", internal=False,
         start_date=D(YEAR, 2, 1), principal=40 * TR, rate=0, repayment="Linh hoạt", purpose="Đầu tư",
         note="Mượn người nhà, không lãi, góp vốn quán cà phê"),
    dict(loan_id="V001", direction="Đi vay", counterparty="Ngân hàng Hoa Mai", internal=False,
         start_date=D(YEAR, 3, 10), principal=240 * TR, rate=0.08, term_months=24,
         repayment="Gốc lãi hằng tháng", purpose="Chi tiêu", maturity_date=D(YEAR + 2, 3, 10),
         note="Vay sửa nhà; năm đầu ưu đãi 6 kì 8%, sau thả nổi 10%"),
    dict(loan_id="V002", direction="Cho vay", counterparty="Chú Tám", internal=False,
         start_date=D(YEAR, 5, 1), principal=20 * TR, rate=0.06, term_months=6,
         repayment="Gốc lãi cuối kì", purpose="Khác", jar_id="DU_PHONG", tier="Thu nhập",
         maturity_date=D(YEAR, 11, 1), note="Chú trả trước một nửa gốc + toàn bộ lãi"),
    dict(loan_id="V003", direction="Đi vay", counterparty="Hũ Dự phòng", internal=True,
         start_date=D(YEAR, 7, 1), principal=10 * TR, rate=0, repayment="Linh hoạt", purpose="Chi tiêu",
         jar_id="DU_PHONG", note="Hũ Hưởng thụ mượn hũ Dự phòng đi du lịch hè"),
]

TARGETS = [
    ("Lớp tài sản", "Bảo vệ", 0.40), ("Lớp tài sản", "Thu nhập", 0.25),
    ("Lớp tài sản", "Tăng trưởng", 0.30), ("Lớp tài sản", "Rủi ro", 0.05),
    ("Loại tài sản", "CCQ", 0.45), ("Loại tài sản", "Tiền gửi", 0.25), ("Loại tài sản", "Vàng/bạc", 0.15),
    ("Loại tài sản", "Kinh doanh", 0.10), ("Loại tài sản", "Crypto", 0.05),
]

# giá mẫu (bịa) theo tháng
CCQ_CP_PRICE = [20_000, 20_400, 20_100, 20_800, 21_200, 21_000, 21_600, 22_000, 21_500, 22_300, 22_800, 23_000]
CCQ_TP_PRICE = {2: 10_000, 3: 10_050, 4: 10_100, 5: 10_150, 6: 10_250, 7: 10_350, 8: 10_450, 9: 10_600}
GOLD_PRICE = {4: 9_000_000, 5: 9_100_000, 6: 9_200_000, 7: 9_150_000, 8: 9_400_000, 9: 9_600_000,
              10: 10_000_000, 11: 10_200_000, 12: 10_500_000}  # đồng/chỉ
MEO_PRICE = [50_000, 45_000, 60_000, 55_000, 40_000, 42_000, 70_000, 65_000, 52_000, 48_000, 58_000, 61_000]


# =========================================================================== sinh giao dịch


class Book:
    def __init__(self):
        self.txns = []
        self.valuations = []
        self.loan_periods = []
        self.jar_plans = []

    def tx(self, type_, date, amount, **kw):
        assert type_ in TYPE_LABEL, type_
        t = {c: None for c in COLUMNS["transactions"]}
        t.update(kw)
        t.update(type=type_, date=date, amount=amount, source=kw.get("source", "Tay"))
        self.txns.append(t)
        return t

    def val(self, date, asset_id, value, quantity=None, unit_price=None, note=None, source="Tay"):
        self.valuations.append(dict(date=date, asset_id=asset_id, quantity=quantity, unit_price=unit_price,
                                    value=value, source=source, note=note))


def build() -> Book:
    b = Book()

    # ---- số dư đầu kì (adjust)
    for acc, amt in (("NH_LUONG", 30 * TR), ("TIEN_MAT", 2 * TR), ("QUY_DT", 25 * TR), ("TK_DP", 60 * TR)):
        b.tx("adjust", D(YEAR, 1, 1), amt, to_account=acc, note="Số dư đầu kì khi bắt đầu dùng sổ")

    # ---- kế hoạch hũ + lương + phân bổ theo kế hoạch
    for m in MONTHS:
        bonus = 20 * TR if m.month == 12 else 0
        expected = 70 * TR + bonus
        b.jar_plans.append(dict(month=m, jar_id="_THU", expected_income=expected,
                                note="Lương 2 người" + (" + thưởng cuối năm" if bonus else "")))
        b.tx("income", D(YEAR, m.month, 5), 40 * TR, to_account="NH_LUONG", category="Lương", member="An")
        b.tx("income", D(YEAR, m.month, 5), 30 * TR, to_account="NH_LUONG", category="Lương", member="Bình")
        if bonus:
            b.tx("income", D(YEAR, 12, 20), bonus, to_account="NH_LUONG", category="Lương", member="An",
                 note="Thưởng cuối năm")
        for jar, _, _, _ in DEFAULT_JARS:
            pct = DEFAULT_PCT[jar]
            if m.month == 6 and jar == "CON_CAI":  # tháng 6 ghi số tiền cụ thể thay vì tỉ lệ
                plan = dict(month=m, jar_id=jar, planned_amount=5 * TR, note="Thêm tiền đồ dùng vào lớp 1 cho Cốm")
                amt = 5 * TR
            else:
                plan = dict(month=m, jar_id=jar, planned_pct=pct)
                amt = round(pct * expected)
            b.jar_plans.append(plan)
            b.tx("allocate", D(YEAR, m.month, 6), amt, from_account="NH_LUONG",
                 to_account=DEFAULT_ACCOUNT.get(jar), jar_id=jar)

    # thu kinh doanh online của Bình (vài tháng) + một khoản thu nhận tháng sau (period khác tháng)
    for mo, amt in ((3, 3 * TR), (7, 4 * TR), (10, 2 * TR)):
        b.tx("income", D(YEAR, mo, 25), amt, to_account="NH_LUONG", category="Kinh doanh", member="Bình",
             note="Bán đồ handmade online")
    b.tx("income", D(YEAR, 12, 2), 5 * TR, period=D(YEAR, 11, 1), to_account="NH_LUONG", category="Khác",
         member="Bình", note="Hoa hồng tháng 11, nhận tháng 12")

    # ---- rút tiền mặt (transfer) + điều chỉnh lệch tiền mặt
    for mo in (1, 4, 7, 10):
        b.tx("transfer", D(YEAR, mo, 8), 2 * TR, from_account="NH_LUONG", to_account="TIEN_MAT", note="Rút tiền mặt")
    b.tx("adjust", D(YEAR, 12, 31), 300_000, from_account="TIEN_MAT", note="Kiểm két: tiền mặt thiếu so với sổ")

    # ---- CCQ cổ phiếu mua định kì 6tr/tháng
    qty_cp = 0.0
    for i, m in enumerate(MONTHS):
        p = CCQ_CP_PRICE[i]
        q = round(6 * TR / p, 2)
        qty_cp += q
        b.tx("buy", D(YEAR, m.month, 10), 6 * TR, from_account="QUY_DT", asset_id="CCQ_SEN_CP",
             quantity=q, unit_price=p, note="Mua định kì")
        b.val(month_end(m), "CCQ_SEN_CP", round(qty_cp * p), quantity=round(qty_cp, 2), unit_price=p)

    # ---- CCQ trái phiếu: mua 20tr tháng 2, bán hết tháng 9 (Đã đóng)
    b.tx("buy", D(YEAR, 2, 12), 20 * TR, from_account="QUY_DT", asset_id="CCQ_SEN_TP", quantity=2000,
         unit_price=10_000)
    for mo in range(2, 9):
        p = CCQ_TP_PRICE[mo]
        b.val(month_end(D(YEAR, mo, 1)), "CCQ_SEN_TP", 2000 * p, quantity=2000, unit_price=p)
    b.tx("sell", D(YEAR, 9, 15), 21_200_000, to_account="QUY_DT", asset_id="CCQ_SEN_TP", quantity=2000,
         unit_price=10_600, principal=20 * TR, interest=1_200_000, note="Bán hết")
    b.tx("invest_fee", D(YEAR, 9, 15), 100_000, from_account="QUY_DT", asset_id="CCQ_SEN_TP", note="Phí bán CCQ")

    # ---- crypto thử nghiệm
    b.tx("buy", D(YEAR, 1, 20), 5 * TR, from_account="QUY_DT", asset_id="CRYPTO_MEO", quantity=100,
         unit_price=50_000)
    for i, m in enumerate(MONTHS):
        b.val(month_end(m), "CRYPTO_MEO", 100 * MEO_PRICE[i], quantity=100, unit_price=MEO_PRICE[i])

    # ---- góp vốn quán cà phê: góp, chi phí, chia lãi, rồi mất vốn (write_off)
    b.tx("buy", D(YEAR, 2, 15), 30 * TR, from_account="NH_LUONG", asset_id="KD_CAFE_GOC",
         note="Góp vốn cùng bạn mở quán")
    b.tx("invest_fee", D(YEAR, 3, 5), 1 * TR, from_account="NH_LUONG", asset_id="KD_CAFE_GOC",
         note="Phí đăng kí hộ kinh doanh")
    b.tx("yield", D(YEAR, 6, 30), 2 * TR, to_account="NH_LUONG", asset_id="KD_CAFE_GOC", note="Chia lãi 6 tháng đầu năm")
    for mo, v in ((3, 30 * TR), (6, 28 * TR), (9, 25 * TR)):
        b.val(month_end(D(YEAR, mo, 1)), "KD_CAFE_GOC", v, note="Ước tính phần vốn góp")
    b.tx("write_off", D(YEAR, 11, 30), 30 * TR, asset_id="KD_CAFE_GOC", note="Quán đóng cửa, không thu hồi được vốn")

    # ---- góp vốn chủ vào hũ Đầu tư ngoài kế hoạch
    b.tx("capital_in", D(YEAR, 8, 15), 15 * TR, from_account="NH_LUONG", to_account="QUY_DT", jar_id="DAU_TU",
         note="Bơm thêm vốn từ tiền tích được")

    # ---- tiền gửi: 6 tháng đáo hạn (Đã đóng), mở sổ 12 tháng mới
    b.tx("buy", D(YEAR, 3, 1), 30 * TR, from_account="TK_DP", asset_id="TG_HOAMAI_2503")
    b.tx("yield", D(YEAR, 9, 1), 750_000, to_account="TK_DP", asset_id="TG_HOAMAI_2503", note="Lãi 6 tháng 5%/năm")
    b.tx("sell", D(YEAR, 9, 1), 30 * TR, to_account="TK_DP", asset_id="TG_HOAMAI_2503", principal=30 * TR,
         interest=0, note="Tất toán gốc")
    b.tx("buy", D(YEAR, 9, 1), 40 * TR, from_account="TK_DP", asset_id="TG_HOAMAI_2509")

    # ---- vàng nhẫn theo chỉ
    b.tx("buy", D(YEAR, 4, 20), 18 * TR, from_account="TK_DP", asset_id="VANG_NHAN_01", quantity=2,
         unit_price=9 * TR)
    b.tx("buy", D(YEAR, 10, 20), 10 * TR, from_account="TK_DP", asset_id="VANG_NHAN_01", quantity=1,
         unit_price=10 * TR)
    for mo in range(4, 13):
        q = 2 if mo < 10 else 3
        b.val(month_end(D(YEAR, mo, 1)), "VANG_NHAN_01", q * GOLD_PRICE[mo], quantity=q, unit_price=GOLD_PRICE[mo])

    # ---- khoản vay ngân hàng V001: 24 kì gốc đều, kì 1-6 lãi 8%, từ kì 7 lãi 10%
    L = next(x for x in LOANS if x["loan_id"] == "V001")
    b.tx("borrow", L["start_date"], L["principal"], to_account="NH_LUONG", loan_id="V001", note="Giải ngân")
    b.tx("expense", D(YEAR, 3, 15), 220 * TR, from_account="NH_LUONG", jar_id="NHA_CUA", category="Sửa nhà",
         note="Trả thợ sửa nhà bằng tiền vay")
    outstanding = L["principal"]
    principal_due = L["principal"] // L["term_months"]
    for k in range(1, L["term_months"] + 1):
        rate = 0.08 if k <= 6 else 0.10
        interest_due = round(outstanding * rate / 12, -3)
        due = add_months(L["start_date"], k)
        b.loan_periods.append(dict(loan_id="V001", period_no=k, due_date=due, rate=rate,
                                   principal_due=principal_due, interest_due=interest_due,
                                   note="Ưu đãi" if k <= 6 else "Thả nổi"))
        if due <= D(YEAR, 12, 31):
            b.tx("repay", due, principal_due + interest_due, from_account="NH_LUONG", loan_id="V001",
                 principal=principal_due, interest=interest_due, note=f"Kì {k}")
        outstanding -= principal_due

    # ---- căn hộ + vay mua căn hộ V004 (số đầu kì, mua từ trước khi dùng sổ)
    b.tx("buy", D(YEAR, 1, 1), 2_000 * TR, asset_id="CAN_HO_HOA_SUA",
         note="Vốn đầu kì: căn hộ mua 2022 (không ghi Từ TK)")
    b.val(D(YEAR, 1, 1), "CAN_HO_HOA_SUA", 2_400 * TR, note="Giá ước tính khi bắt đầu dùng sổ")
    b.tx("borrow", D(YEAR, 1, 1), 600 * TR, loan_id="V004", note="Dư nợ gốc đầu kì của khoản vay mua căn hộ")
    L4 = LOANS[0]
    out4, p4 = L4["principal"], L4["principal"] // L4["term_months"]
    for k in range(1, L4["term_months"] + 1):
        i4 = round(out4 * L4["rate"] / 12, -3)
        due = add_months(D(YEAR, 1, 15), k - 1)
        b.loan_periods.append(dict(loan_id="V004", period_no=k, due_date=due, principal_due=p4, interest_due=i4))
        if due <= D(YEAR, 12, 31):
            b.tx("repay", due, p4 + i4, from_account="NH_LUONG", loan_id="V004", principal=p4, interest=i4,
                 note=f"Kì {k}")
        out4 -= p4

    # ---- vay người thân V005 0%: mượn góp vốn quán, trả bớt một phần
    b.tx("borrow", D(YEAR, 2, 1), 40 * TR, to_account="NH_LUONG", loan_id="V005")
    b.tx("repay", D(YEAR, 8, 1), 10 * TR, from_account="NH_LUONG", loan_id="V005", principal=10 * TR, interest=0)

    # ---- cho vay V002 (hũ Dự phòng), thu một phần gốc + lãi
    b.loan_periods.append(dict(loan_id="V002", period_no=1, due_date=D(YEAR, 11, 1), rate=0.06,
                               principal_due=20 * TR, interest_due=600_000))
    b.tx("lend", D(YEAR, 5, 1), 20 * TR, from_account="TK_DP", loan_id="V002")
    b.tx("collect", D(YEAR, 11, 1), 10_600_000, to_account="TK_DP", loan_id="V002", principal=10 * TR,
         interest=600_000, note="Thu một nửa gốc + toàn bộ lãi; nửa còn lại hẹn sang năm")

    # ---- vay nội bộ V003: Hưởng thụ mượn Dự phòng đi du lịch, trả dần 2 lần
    b.tx("borrow", D(YEAR, 7, 1), 10 * TR, from_account="TK_DP", to_account="NH_LUONG", loan_id="V003",
         jar_id="HUONG_THU", note="Hũ Hưởng thụ mượn hũ Dự phòng")
    b.tx("expense", D(YEAR, 7, 3), 18 * TR, from_account="NH_LUONG", jar_id="HUONG_THU", category="Du lịch",
         note="Du lịch hè cả nhà")
    for mo in (9,):  # còn nợ nội bộ 5tr
        b.tx("repay", D(YEAR, mo, 7), 5 * TR, from_account="NH_LUONG", to_account="TK_DP", loan_id="V003",
             principal=5 * TR, interest=0, note="Trả lại hũ Dự phòng")

    # ---- chi lớn khác
    b.tx("expense", D(YEAR, 6, 20), 15 * TR, from_account="NH_LUONG", jar_id="CON_CAI", category="Học phí",
         note="Học phí lớp 1 của Cốm")
    b.tx("expense", D(YEAR, 12, 22), 12 * TR, from_account="NH_LUONG", jar_id="NHA_CUA", category="Mua tủ lạnh")

    # ---- tiền giữ hộ bà Tư
    b.tx("hold_in", D(YEAR, 4, 15), 50 * TR, to_account="GIU_HO", note="Bà Tư gửi giữ hộ tiền bán vườn")
    b.tx("hold_out", D(YEAR, 10, 20), 20 * TR, from_account="GIU_HO", note="Chuyển trả bà Tư một phần")

    # ---- sắp xếp + mã GD
    order = list(TYPE_LABEL)
    b.txns.sort(key=lambda t: (t["date"], order.index(t["type"])))
    for i, t in enumerate(b.txns, 1):
        t["txn_id"] = f"G{i:06d}"
        t["created_at"] = dt.datetime.combine(t["date"], dt.time(20, 0))
    return b


def asset_status(b: Book):
    """§3.5.1: Đã đóng khi số lượng (có đơn vị) hoặc vốn (không đơn vị) = 0 sau ít nhất một sell/write_off."""
    qty, cost, closed_evt = defaultdict(float), defaultdict(float), set()
    for t in b.txns:
        a = t["asset_id"]
        if t["type"] == "buy":
            qty[a] += t["quantity"] or 0
            cost[a] += t["amount"]
        elif t["type"] == "sell":
            qty[a] -= t["quantity"] or 0
            cost[a] -= t["principal"] or 0
            closed_evt.add(a)
        elif t["type"] == "write_off":
            cost[a] -= t["amount"]
            closed_evt.add(a)
    out = {}
    for a in ASSETS:
        aid = a["asset_id"]
        empty = abs(qty[aid]) < 1e-9 if a.get("unit") else abs(cost[aid]) < 0.5
        out[aid] = "Đã đóng" if aid in closed_evt and empty else "Đang giữ"
    return out


def write(b: Book, out_dir=HERE):
    status = asset_status(b)
    tables = {
        "settings": [{"key": k, "value": v} for k, v in SETTINGS],
        "jars": [dict(jar_id=j, name=n, group=g, nature=nat, default_account=DEFAULT_ACCOUNT.get(j),
                      default_pct=DEFAULT_PCT[j], active=True) for j, n, g, nat in DEFAULT_JARS],
        "accounts": [dict(account_id=a, name=n, type=t, jar_id=j, track_balance=tr, held_for=h, active=True)
                     for a, n, t, j, tr, h in ACCOUNTS],
        "transactions": [{**t, "type": TYPE_LABEL[t["type"]]} for t in b.txns],
        "assets": [{**a, "status": status[a["asset_id"]]} for a in ASSETS],
        "valuations": sorted(b.valuations, key=lambda v: (v["date"], v["asset_id"])),
        "loans": LOANS,
        "loan_periods": b.loan_periods,
        "jar_plans": b.jar_plans,
        "targets": [dict(dimension=d, key=k, target_pct=p) for d, k, p in TARGETS],
    }
    counts = {}
    for name, rows in tables.items():
        with open(os.path.join(out_dir, f"{name}.csv"), "w", newline="", encoding="utf-8-sig") as f:
            w = csv.writer(f)
            w.writerow(COLUMNS[name])
            for r in rows:
                w.writerow([fmt(r.get(c)) for c in COLUMNS[name]])
        counts[name] = len(rows)
    return counts


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    counts = write(build())
    for k, n in counts.items():
        print(f"samples/{k}.csv: {n} dòng")


if __name__ == "__main__":
    main()
