"""monyz.py: đọc/ghi sổ monyz (Google Sheets) cho Claude Code và xuất snapshot JSON cho AI (task T218).

Nguồn dữ liệu (chọn một):
    --sheet <ID hoặc link Sheets>      hoặc biến môi trường MONYZ_SHEET, hoặc "sheet" trong ~/.config/monyz/config.json
    --csv <thư mục>                    bộ CSV theo key cột (samples/, data/<sổ>), để thử không cần Google

Lệnh:
    python scripts/monyz.py auth                                   # cấp quyền Google lần đầu (OAuth trình duyệt)
    python scripts/monyz.py snapshot [--date 2026-12-15] [--out snapshot.json] [--no-raw]
    python scripts/monyz.py list transactions [--last 20] [--where type=Chi] [--month 2026-12]
    python scripts/monyz.py add-txn --json '{"date": "2026-12-15", "type": "Trả nợ", ...}' [--dry-run]
    python scripts/monyz.py add-valuation --json '{"asset_id": "VANG_01", "value": 28000000}' [--dry-run]

Cấu trúc tab/cột đọc thẳng từ apps_script/library/Setup.gs (MONYZ_SCHEMA), báo cáo tính bằng
apps_script/library/Reports.gs + Dashboard.gs chạy qua node: cùng một bộ tính với menu "Cập nhật báo cáo" trên Sheets.
Cần: Python 3.10+, node, `pip install gspread` (chỉ khi dùng --sheet).

Xác thực Google (--sheet), theo thứ tự:
    1. Service account: biến MONYZ_SERVICE_ACCOUNT hoặc ~/.config/monyz/service_account.json
       (chia sẻ file Sheets cho email của service account, quyền Người chỉnh sửa).
    2. OAuth người dùng: ~/.config/monyz/client_secret.json (OAuth client loại "Desktop app" của một
       Google Cloud project đã bật Google Sheets API); token lưu ở ~/.config/monyz/token.json sau lệnh `auth`.

Quy tắc ghi (spec §3.4, skill monyz §2): chỉ THÊM dòng, không sửa/xoá; Mã GD kế tiếp, Nguồn nhập = AI, Tạo lúc = bây giờ;
kiểm như checkData() của Setup.gs trước khi ghi; ghi xong đọc lại dòng vừa ghi.
"""
from __future__ import annotations

import argparse
import csv
import datetime as dt
import json
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LIB = os.path.join(ROOT, "apps_script", "library")
CONF_DIR = os.path.join(os.path.expanduser("~"), ".config", "monyz")
SCOPES = ["https://www.googleapis.com/auth/spreadsheets"]
TABS = ("settings", "jars", "accounts", "transactions", "assets", "valuations", "loans", "loan_periods",
        "jar_plans", "targets")
SHEETS_EPOCH = dt.date(1899, 12, 30)

# ============================================================================ schema (từ Setup.gs)

_SCHEMA_JS = r"""
const fs = require('fs'), vm = require('vm');
const c = {}; vm.createContext(c);
vm.runInContext(fs.readFileSync(process.argv[1], 'utf8') +
  ';this.OUT={schema:MONYZ_SCHEMA,enums:MONYZ_ENUMS,txnKeys:MONYZ_TXN_KEYS,required:MONYZ_TXN_REQUIRED,' +
  'prefix:MONYZ_TXN_ID_PREFIX,digits:MONYZ_TXN_ID_DIGITS};', c);
process.stdout.write(JSON.stringify(c.OUT));
"""


def load_schema():
    out = _node(["-e", _SCHEMA_JS, os.path.join(LIB, "Setup.gs")])
    s = json.loads(out)
    tabs = {}
    for t in s["schema"]:
        cols = [{"label": c[0], "key": c[1], "type": c[2], **(c[3] if len(c) > 3 else {})} for c in t["columns"]]
        rows = [{"label": r[0], "key": r[1], "type": r[2]} for r in t.get("rows", [])]
        tabs[t["key"]] = {"key": t["key"], "name": t["name"], "kv": bool(t.get("kv")), "columns": cols, "rows": rows}
    s["tabs"] = tabs
    return s


def _node(args, stdin=None):
    try:
        p = subprocess.run(["node", *args], input=stdin, capture_output=True, text=True, encoding="utf-8")
    except FileNotFoundError:
        sys.exit("monyz: cần cài node (https://nodejs.org) để đọc cấu trúc sổ và tính báo cáo.")
    if p.returncode:
        sys.exit("monyz: lỗi node:\n" + p.stderr)
    return p.stdout


# ============================================================================ chuẩn hoá giá trị theo kiểu cột

NUM_TYPES = ("vnd", "vnd_signed", "num", "pct")


def _serial_to_date(x):
    return SHEETS_EPOCH + dt.timedelta(days=float(x))


def norm_value(v, typ):
    """Giá trị đọc từ Sheets (UNFORMATTED/SERIAL) hoặc CSV -> JSON: ngày ISO, số, bool, None khi trống."""
    if v is None or v == "":
        return None
    if typ in ("date", "month"):
        if isinstance(v, (int, float)):
            d = _serial_to_date(v)
        else:
            d = _parse_date(str(v))
            if d is None:
                return str(v)  # để checkData/AI thấy giá trị lạ, không đoán
        return (d.replace(day=1) if typ == "month" else d).isoformat()
    if typ == "datetime":
        if isinstance(v, (int, float)):
            return (dt.datetime.combine(SHEETS_EPOCH, dt.time()) + dt.timedelta(days=float(v))).isoformat(timespec="seconds")
        return str(v)
    if typ == "bool":
        if isinstance(v, bool):
            return v
        s = str(v).strip().upper()
        return True if s in ("TRUE", "1", "X") else False if s in ("FALSE", "0") else str(v)
    if typ in NUM_TYPES:
        if isinstance(v, (int, float)):
            return _intify(v)
        try:
            return _intify(float(str(v).replace(",", "")))
        except ValueError:
            return str(v)
    return str(v) if not isinstance(v, str) else v.strip()


def _intify(x):
    return int(x) if float(x).is_integer() else x


def _parse_date(s):
    s = s.strip()
    m = re.match(r"^(\d{4})-(\d{1,2})-(\d{1,2})", s)
    if m:
        return dt.date(int(m[1]), int(m[2]), int(m[3]))
    m = re.match(r"^(\d{1,2})/(\d{1,2})/(\d{4})", s)  # dd/mm/yyyy (locale vi_VN)
    if m:
        return dt.date(int(m[3]), int(m[2]), int(m[1]))
    m = re.match(r"^(\d{1,2})/(\d{4})$", s)  # mm/yyyy
    if m:
        return dt.date(int(m[2]), int(m[1]), 1)
    return None


def _blank(x):
    """Ô coi như trống: rỗng, hoặc checkbox chưa tick (FALSE) — tab có cột checkbox kéo dài tới dòng 1000."""
    return x in ("", None) or x is False or (isinstance(x, str) and x.strip().upper() == "FALSE")


def rows_from_grid(tab, grid):
    """grid = [[tiêu đề...], [dòng...]...] -> list object theo key cột (ghép theo TÊN tiêu đề) + _row."""
    if not grid:
        return []
    head = [str(h).strip() for h in grid[0]]
    idx = {h: i for i, h in enumerate(head) if h}
    out = []
    for n, r in enumerate(grid[1:], start=2):
        if all(_blank(x) for x in r):
            continue
        if tab["kv"]:
            out.append({"_row": n, "label": str(r[0]).strip() if r else "", "value": r[1] if len(r) > 1 else ""})
            continue
        o = {}
        for c in tab["columns"]:
            i = idx.get(c["label"])
            o[c["key"]] = norm_value(r[i] if i is not None and i < len(r) else None, c["type"])
        o["_row"] = n
        out.append(o)
    return out


def settings_list(tab, kv_rows):
    by_label = {r["label"]: r for r in tab["rows"]}
    out = []
    for r in kv_rows:
        spec = by_label.get(r["label"])
        if spec:
            out.append({"key": spec["key"], "label": r["label"], "value": norm_value(r["value"], spec["type"])})
        elif r["label"]:
            out.append({"key": None, "label": r["label"], "value": norm_value(r["value"], "text")})
    return out


# ============================================================================ nguồn dữ liệu


class CsvBook:
    """Thư mục CSV theo key cột (samples/, data/<sổ>). Ghi = nối dòng vào CSV (chỉ để thử)."""

    def __init__(self, path, schema):
        self.path, self.schema = path, schema
        self.title = os.path.basename(os.path.normpath(path))
        self.id = os.path.abspath(path)

    def _file(self, key):
        return os.path.join(self.path, key + ".csv")

    def read_all(self):
        out = {}
        for key in TABS:
            tab = self.schema["tabs"][key]
            f = self._file(key)
            rows = list(csv.DictReader(open(f, encoding="utf-8-sig"))) if os.path.exists(f) else []
            if tab["kv"]:
                labels = {r["key"]: r["label"] for r in tab["rows"]}
                out[key] = [{"_row": i + 2, "label": labels.get(r["key"], r["key"]), "value": r["value"]}
                            for i, r in enumerate(rows)]
            else:
                out[key] = [{**{c["key"]: norm_value(r.get(c["key"]), c["type"]) for c in tab["columns"]}, "_row": i + 2}
                            for i, r in enumerate(rows)]
        return out

    def append(self, key, objs):
        f = self._file(key)
        with open(f, encoding="utf-8-sig") as fh:
            head = next(csv.reader(fh))
            n = sum(1 for _ in fh) + 1
        with open(f, "a", encoding="utf-8", newline="") as fh:
            w = csv.writer(fh)
            for o in objs:
                w.writerow(["" if o.get(h) is None else ("TRUE" if o[h] is True else "FALSE" if o[h] is False else o[h])
                            for h in head])
        return list(range(n + 1, n + 1 + len(objs)))

    def read_rows(self, key, rows):
        return [r for r in self.read_all()[key] if r["_row"] in rows]


class SheetsBook:
    def __init__(self, ref, schema):
        import gspread  # noqa: F401  (báo lỗi sớm nếu chưa cài)

        self.schema = schema
        self.gc = _gspread_client()
        self.sh = self.gc.open_by_key(_sheet_id(ref))
        self.title, self.id = self.sh.title, self.sh.id

    def _tab_name(self, key):
        return self.schema["tabs"][key]["name"]

    def _grids(self, keys):
        names = [self._tab_name(k) for k in keys]
        have = {ws.title for ws in self.sh.worksheets()}
        missing = [n for n in names if n not in have]
        if missing:
            sys.exit(f"monyz: file '{self.title}' thiếu tab {missing}. Mở file, chạy menu monyz → Cài đặt.")
        res = self.sh.values_batch_get([f"'{n}'" for n in names], params={
            "valueRenderOption": "UNFORMATTED_VALUE", "dateTimeRenderOption": "SERIAL_NUMBER"})
        return {k: vr.get("values", []) for k, vr in zip(keys, res["valueRanges"])}

    def read_all(self):
        grids = self._grids(TABS)
        return {k: rows_from_grid(self.schema["tabs"][k], grids[k]) for k in TABS}

    def append(self, key, objs):
        tab = self.schema["tabs"][key]
        ws = self.sh.worksheet(tab["name"])
        grid = self._grids([key])[key]
        head = [str(h).strip() for h in grid[0]]
        by_label = {c["label"]: c for c in tab["columns"]}
        last = max([i + 1 for i, r in enumerate(grid) if not all(_blank(x) for x in r)] or [1])
        rows = [[_cell(o.get(by_label[h]["key"]), by_label[h]["type"]) if h in by_label else "" for h in head]
                for o in objs]
        start = last + 1
        need = start + len(rows) - 1
        if ws.row_count < need:
            ws.add_rows(need - ws.row_count)
        end_col = _col_letter(len(head))
        ws.update(range_name=f"A{start}:{end_col}{need}", values=rows, value_input_option="USER_ENTERED")
        return list(range(start, need + 1))

    def read_rows(self, key, rows):
        grid = self._grids([key])[key]
        return [r for r in rows_from_grid(self.schema["tabs"][key], grid) if r["_row"] in rows]


def _cell(v, typ):
    """Giá trị ghi (USER_ENTERED): ngày ISO để Sheets nhận là ngày; chuỗi bắt đầu bằng = + - @ thêm ' để không thành công thức."""
    if v is None:
        return ""
    if isinstance(v, bool) or isinstance(v, (int, float)):
        return v
    s = str(v)
    if typ in ("date", "month", "datetime"):
        return s.replace("T", " ")
    if s[:1] in ("=", "+", "-", "@"):
        return "'" + s
    return s


def _col_letter(n):
    s = ""
    while n:
        n, r = divmod(n - 1, 26)
        s = chr(65 + r) + s
    return s


def _sheet_id(ref):
    m = re.search(r"/spreadsheets/d/([a-zA-Z0-9_-]+)", ref)
    return m[1] if m else ref.strip()


def _gspread_client(interactive=False):
    import gspread

    sa = os.environ.get("MONYZ_SERVICE_ACCOUNT") or os.path.join(CONF_DIR, "service_account.json")
    if os.path.exists(sa):
        return gspread.service_account(filename=sa, scopes=SCOPES)
    secret = os.path.join(CONF_DIR, "client_secret.json")
    token = os.path.join(CONF_DIR, "token.json")
    if not os.path.exists(token) and not interactive:
        sys.exit("monyz: chưa cấp quyền Google. Chạy `python scripts/monyz.py auth` (xem đầu file monyz.py).")
    if not os.path.exists(secret) and not os.path.exists(token):
        sys.exit(f"monyz: thiếu {secret} (OAuth client Desktop app, đã bật Google Sheets API) "
                 f"hoặc {sa} (service account).")
    return gspread.oauth(scopes=SCOPES, credentials_filename=secret, authorized_user_filename=token)


def open_book(args, schema):
    if args.csv:
        return CsvBook(args.csv, schema)
    ref = args.sheet or os.environ.get("MONYZ_SHEET")
    if not ref:
        conf = os.path.join(CONF_DIR, "config.json")
        if os.path.exists(conf):
            ref = json.load(open(conf, encoding="utf-8")).get("sheet")
    if not ref:
        sys.exit("monyz: chưa chọn sổ. Dùng --sheet <link>, biến MONYZ_SHEET, hoặc --csv <thư mục>.")
    return SheetsBook(ref, schema)


# ============================================================================ báo cáo (Reports.gs qua node)

_REPORT_JS = r"""
const fs = require('fs'), vm = require('vm'), path = require('path');
const lib = process.argv[1];
const ctx = {}; vm.createContext(ctx);
for (const f of ['Reports.gs', 'Dashboard.gs']) vm.runInContext(fs.readFileSync(path.join(lib, f), 'utf8'), ctx);
const inp = JSON.parse(fs.readFileSync(0, 'utf8'));
const DATE_KEYS = ['date', 'period', 'open_date', 'maturity_date', 'start_date', 'due_date', 'month', 'invest_start'];
const toDate = s => { const [y, m, d] = s.slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d); };
const raw = {};
for (const [k, rows] of Object.entries(inp.tabs)) {
  raw[k] = rows.map(r => { const o = {};
    for (const [f, v] of Object.entries(r)) o[f] = v === null ? '' : (DATE_KEYS.includes(f) && /^\d{4}-\d\d-\d\d/.test(v) ? toDate(v) : v);
    return o; });
}
raw.settings = {};
for (const s of inp.settings) if (s.key) raw.settings[s.key] = s.value === null ? '' : (s.key === 'invest_start' && /^\d{4}-/.test(s.value) ? toDate(s.value) : s.value);
const day = toDate(inp.date);
const r = ctx.computeReports(raw, day);
const db = ctx.dbModel_(r);
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const mon = m => typeof m === 'number' && m > 190000 && m < 300000 ? `${String(m).slice(0, 4)}-${String(m).slice(4)}` : m;
const dnum = n => typeof n === 'number' && n > 19000000 && n < 30000000 ? `${String(n).slice(0, 4)}-${String(n).slice(4, 6)}-${String(n).slice(6)}` : n;
const R = v => typeof v === 'number' ? Math.round(v * 100) / 100 : v;
const field = (k, x) => k === 'month' ? mon(x) : /(^|_)day$/.test(k) ? dnum(x) : clean(x);
const clean = v => v instanceof Date ? iso(v) : Array.isArray(v) ? v.map(clean)
  : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([k]) => !k.startsWith('_')).map(([k, x]) => [k, field(k, x)]))
  : R(v);
const b = r.book;
const t = Object.assign({}, r.totals); delete t._states;
const months = r.monthly.months.filter(m => m <= Number(inp.date.slice(0, 4) + inp.date.slice(5, 7))).slice(-12);
const out = {
  as_of: inp.date,
  totals: clean(t),
  balances: b.accounts.filter(a => a.track_balance).map(a => ({ account_id: a.account_id, name: a.name, jar_id: a.jar_id || null,
    held_for: a.held_for || null, balance: R(ctx.rpAccountBalance_(b, a.account_id, r.day)) })),
  debt: clean(r.debt),
  monthly_12: months.map(m => Object.assign({ month: mon(m) }, clean(r.monthly.rows[m]))),
  jar_plan_vs_actual: clean(r.plan.filter(p => months.includes(p.month))),
  allocation: clean(r.allocation),
  holdings: clean(r.holdings),
  goals: {
    saving_rate_target: raw.settings.saving_rate_target === '' ? null : Number(raw.settings.saving_rate_target),
    emergency_months_target: raw.settings.emergency_months_target === '' ? null : Number(raw.settings.emergency_months_target),
    targets: (raw.targets || []).map(x => ({ dimension: x.dimension, key: x.key, target_pct: x.target_pct }))
  },
  dashboard: { month: mon(db.month), kpi: db.kpi1.concat(db.kpi2).map(k => ({ label: k[0], value: R(k[1]), unit: k[2] })) },
  alerts: clean(r.alerts)
};
process.stdout.write(JSON.stringify(out));
"""


def compute_reports(data, date):
    payload = {"date": date.isoformat(), "settings": data["settings"],
               "tabs": {k: [{f: v for f, v in r.items() if f != "_row"} for r in data[k]] for k in TABS if k != "settings"}}
    return json.loads(_node(["-e", _REPORT_JS, LIB], stdin=json.dumps(payload, ensure_ascii=False)))


# ============================================================================ snapshot


def read_book(book, schema):
    raw = book.read_all()
    data = {k: raw[k] for k in TABS if k != "settings"}
    data["settings"] = settings_list(schema["tabs"]["settings"], raw["settings"])
    return data


def snapshot(book, schema, date, raw=True):
    data = read_book(book, schema)
    st = {s["key"]: s["value"] for s in data["settings"] if s["key"]}
    out = {"meta": {"book_name": st.get("book_name") or book.title, "file_title": book.title, "file_id": book.id,
                    "as_of": date.isoformat(), "generated_by": "scripts/monyz.py snapshot",
                    "generated_at": dt.datetime.now().isoformat(timespec="seconds"),
                    "note": "Số tiền VND, luôn dương. reports do Reports.gs tính (cùng bộ tính với menu Cập nhật báo cáo). "
                            "Tiền giữ hộ không phải tài sản của sổ; nợ nội bộ không tính vào Tổng dư nợ."}}
    if raw:
        out["settings"] = data["settings"]
        for k in TABS:
            if k != "settings":
                out[k] = [{f: v for f, v in r.items() if f != "_row"} for r in data[k]]
    out["reports"] = compute_reports(data, date)
    return out


# ============================================================================ ghi: kiểm tra + chuẩn bị dòng


def _aliases(tab):
    a = {}
    for c in tab["columns"]:
        a[c["key"]] = c["key"]
        a[c["label"]] = c["key"]
        a[c["label"].lower()] = c["key"]
    return a


def coerce_input(tab, obj):
    """Chấp nhận key cột hoặc tên tiêu đề tiếng Việt. Trường lạ -> lỗi (không đoán)."""
    al = _aliases(tab)
    out, errs = {}, []
    for k, v in obj.items():
        key = al.get(k) or al.get(str(k).lower())
        if not key:
            errs.append(f"trường lạ '{k}'")
            continue
        col = next(c for c in tab["columns"] if c["key"] == key)
        if col["type"] in NUM_TYPES and isinstance(v, str) and v.strip():
            try:
                v = parse_money(v)
            except ValueError as e:
                errs.append(f"{col['label']}: {e}")
                continue
        out[key] = norm_value(v, col["type"])
    return out, errs


def parse_money(s):
    """'45k', '1.2tr', '1tr2', '2 tỷ', '1.500.000' -> số. Không rõ nghĩa (vd. '1,5' không đơn vị) -> lỗi."""
    t = str(s).strip().lower().replace(" ", "").replace("đ", "").replace("vnd", "")
    m = re.fullmatch(r"(\d+)(tr|triệu|k|nghìn|ngàn|tỷ|ty)(\d+)", t)
    if m:
        unit = {"tr": 1e6, "triệu": 1e6, "k": 1e3, "nghìn": 1e3, "ngàn": 1e3, "tỷ": 1e9, "ty": 1e9}[m[2]]
        return _intify(round((int(m[1]) + float("0." + m[3])) * unit))
    m = re.fullmatch(r"(\d+(?:[.,]\d+)?)(tr|triệu|k|nghìn|ngàn|tỷ|ty)", t)
    if m:
        unit = {"tr": 1e6, "triệu": 1e6, "k": 1e3, "nghìn": 1e3, "ngàn": 1e3, "tỷ": 1e9, "ty": 1e9}[m[2]]
        return _intify(round(float(m[1].replace(",", ".")) * unit))
    if re.fullmatch(r"-?\d{1,3}(\.\d{3})+", t):
        return int(t.replace(".", ""))
    if re.fullmatch(r"-?\d+(\.\d+)?", t) and not re.fullmatch(r"\d+\.\d{1,2}", t):
        return _intify(float(t))
    raise ValueError(f"không đọc chắc được số tiền '{s}' (ghi rõ 1500000, 1.500.000, 1,5tr...)")


def next_txn_id(schema, txns):
    pre, dig = schema["prefix"], schema["digits"]
    nums = [int(m[1]) for t in txns if (m := re.fullmatch(re.escape(pre) + r"(\d+)", str(t.get("txn_id") or "")))]
    return lambda i: f"{pre}{(max(nums or [0]) + 1 + i):0{dig}d}"


def validate_txn(schema, data, t):
    errs = []
    labels = {c["key"]: c["label"] for c in schema["tabs"]["transactions"]["columns"]}
    typ = t.get("type")
    key_by_type = schema["txnKeys"]
    if typ in key_by_type.values():  # cho phép key tiếng Anh (repay) -> tên hiển thị
        typ = t["type"] = next(n for n, k in key_by_type.items() if k == typ)
    k = key_by_type.get(typ)
    if not k:
        return [f"Loại '{typ}' không hợp lệ (một trong: {', '.join(key_by_type)})"]
    if not t.get("date") or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", str(t["date"])):
        errs.append("Ngày trống hoặc không phải ngày (yyyy-mm-dd)")
    amt = t.get("amount")
    if not isinstance(amt, (int, float)) or isinstance(amt, bool) or not amt > 0:
        errs.append("Số tiền phải là số > 0")
    for f in schema["required"].get(k, []):
        if t.get(f) in (None, ""):
            errs.append(f"{typ} cần {labels[f]}")
    refs = {"from_account": ("accounts", "account_id"), "to_account": ("accounts", "account_id"),
            "jar_id": ("jars", "jar_id"), "asset_id": ("assets", "asset_id"), "loan_id": ("loans", "loan_id")}
    for f, (tab, idf) in refs.items():
        if t.get(f) not in (None, "") and str(t[f]) not in {str(r[idf]) for r in data[tab]}:
            errs.append(f"{labels[f]} '{t[f]}' chưa khai ở tab {schema['tabs'][tab]['name']}")
    for f in ("quantity", "unit_price", "principal"):
        if isinstance(t.get(f), (int, float)) and t[f] < 0:
            errs.append(f"{labels[f]} không được âm")
    p, i = t.get("principal"), t.get("interest")
    if isinstance(i, (int, float)) and i < 0 and k != "sell":
        errs.append("Phần lãi chỉ được âm với Bán tài sản")
    if isinstance(amt, (int, float)):
        if k in ("repay", "collect") and (p is not None or i is not None) and abs((p or 0) + (i or 0) - amt) > 0.5:
            errs.append(f"Phần gốc + Phần lãi ({(p or 0) + (i or 0)}) khác Số tiền ({amt})")
        if k == "sell" and abs((p or 0) + (i or 0) - amt) > 0.5:
            errs.append("Bán: Phần gốc + Phần lãi khác Số tiền")
    return errs


def validate_valuation(data, v):
    errs = []
    if not v.get("date") or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", str(v["date"])):
        errs.append("Ngày trống hoặc không phải ngày (yyyy-mm-dd)")
    if v.get("asset_id") not in {r["asset_id"] for r in data["assets"]}:
        errs.append(f"Mã TS '{v.get('asset_id')}' chưa khai ở tab Tài sản")
    if not isinstance(v.get("value"), (int, float)) or not v["value"] > 0:
        errs.append("Giá trị phải là số > 0 (hoặc cho Số lượng + Đơn giá)")
    if v.get("source") not in (None, "Tay", "zaca", "Tự tính"):
        errs.append("Nguồn phải là Tay, zaca hoặc Tự tính")
    return errs


def _load_items(s):
    v = json.loads(open(s[1:], encoding="utf-8").read() if s.startswith("@") else s)
    return v if isinstance(v, list) else [v]


def prepare_txns(schema, data, items):
    tab = schema["tabs"]["transactions"]
    nid = next_txn_id(schema, data["transactions"])
    now = dt.datetime.now().isoformat(timespec="seconds")
    out, errs = [], []
    for n, it in enumerate(items):
        t, e = coerce_input(tab, it)
        t.setdefault("txn_id", nid(n))
        t["source"] = t.get("source") or "AI"
        t["created_at"] = now
        e += validate_txn(schema, data, t)
        if t["txn_id"] in {r["txn_id"] for r in data["transactions"]}:
            e.append(f"Mã GD {t['txn_id']} đã có")
        errs += [f"dòng {n + 1}: {x}" for x in e]
        out.append(t)
    return out, errs


def prepare_valuations(schema, data, items):
    tab = schema["tabs"]["valuations"]
    out, errs = [], []
    for n, it in enumerate(items):
        v, e = coerce_input(tab, it)
        v.setdefault("date", dt.date.today().isoformat())
        if v.get("value") is None and isinstance(v.get("quantity"), (int, float)) and isinstance(v.get("unit_price"), (int, float)):
            v["value"] = _intify(round(v["quantity"] * v["unit_price"]))
        v["source"] = v.get("source") or "Tay"
        v["note"] = v.get("note") or "qua AI"
        e += validate_valuation(data, v)
        errs += [f"dòng {n + 1}: {x}" for x in e]
        out.append(v)
    return out, errs


# ============================================================================ lệnh


def _print(obj, out=None):
    s = json.dumps(obj, ensure_ascii=False, indent=1)
    if out:
        with open(out, "w", encoding="utf-8") as f:
            f.write(s)
        print(f"đã ghi {out} ({len(s):,} ký tự)")
    else:
        print(s)


def cmd_snapshot(args, schema):
    book = open_book(args, schema)
    d = dt.date.fromisoformat(args.date) if args.date else dt.date.today()
    _print(snapshot(book, schema, d, raw=not args.no_raw), args.out)


def cmd_list(args, schema):
    if args.tab not in TABS:
        sys.exit(f"monyz: tab phải là một trong {', '.join(TABS)}")
    book = open_book(args, schema)
    rows = read_book(book, schema)[args.tab]
    for w in args.where or []:
        k, _, v = w.partition("=")
        rows = [r for r in rows if str(r.get(k) if r.get(k) is not None else "") == v]
    if args.month:
        f = "date" if args.tab in ("transactions", "valuations") else "month"
        rows = [r for r in rows if str(r.get(f) or "").startswith(args.month)]
    if args.last:
        rows = rows[-args.last:]
    _print(rows)


def _do_add(args, schema, key, prepare):
    book = open_book(args, schema)
    data = read_book(book, schema)
    rows, errs = prepare(schema, data, _load_items(args.json))
    if errs:
        _print({"ok": False, "errors": errs, "preview": rows})
        sys.exit(2)
    if args.dry_run:
        _print({"ok": True, "dry_run": True, "tab": schema["tabs"][key]["name"], "preview": rows})
        return
    written = book.append(key, rows)
    back = book.read_rows(key, written)
    _print({"ok": True, "tab": schema["tabs"][key]["name"], "rows": written, "read_back": back})


def cmd_auth(args, schema):
    gc = _gspread_client(interactive=True)
    print("monyz: đã cấp quyền Google." + (f" Token: {os.path.join(CONF_DIR, 'token.json')}" if gc else ""))
    if args.sheet:
        os.makedirs(CONF_DIR, exist_ok=True)
        with open(os.path.join(CONF_DIR, "config.json"), "w", encoding="utf-8") as f:
            json.dump({"sheet": _sheet_id(args.sheet)}, f)
        print(f"monyz: sổ mặc định = {gc.open_by_key(_sheet_id(args.sheet)).title}")


def main(argv=None):
    for s in (sys.stdout, sys.stderr):
        s.reconfigure(encoding="utf-8")
    ap = argparse.ArgumentParser(description="Đọc/ghi sổ monyz trên Google Sheets (xem đầu file).")
    src = argparse.ArgumentParser(add_help=False)
    src.add_argument("--sheet", help="ID hoặc link file Sheets (mặc định MONYZ_SHEET / ~/.config/monyz/config.json)")
    src.add_argument("--csv", help="thư mục CSV thay cho Sheets (samples/, data/<sổ>)")
    sub = ap.add_subparsers(dest="cmd", required=True)

    p = sub.add_parser("auth", parents=[src], help="cấp quyền Google; --sheet để lưu sổ mặc định")
    p.set_defaults(fn=cmd_auth)
    p = sub.add_parser("snapshot", parents=[src], help="xuất toàn bộ sổ + báo cáo thành JSON cho AI")
    p.add_argument("--date", help="ngày báo cáo yyyy-mm-dd (mặc định hôm nay)")
    p.add_argument("--out", help="ghi ra file thay vì in")
    p.add_argument("--no-raw", action="store_true", help="chỉ meta + reports, bỏ dữ liệu thô các tab")
    p.set_defaults(fn=cmd_snapshot)
    p = sub.add_parser("list", parents=[src], help="liệt kê dòng của một tab (JSON)")
    p.add_argument("tab", nargs="?", default="transactions", help=f"một trong {', '.join(TABS)}")
    p.add_argument("--last", type=int, default=20, help="chỉ N dòng cuối (0 = tất cả)")
    p.add_argument("--where", action="append", help="lọc key=giá trị, lặp được (vd. --where type=Chi)")
    p.add_argument("--month", help="lọc theo tháng yyyy-mm (Giao dịch/Định giá theo Ngày; Kế hoạch hũ theo Tháng)")
    p.set_defaults(fn=cmd_list)
    for name, key, prep, hlp in (("add-txn", "transactions", prepare_txns, "thêm giao dịch"),
                                 ("add-valuation", "valuations", prepare_valuations, "thêm dòng Định giá")):
        p = sub.add_parser(name, parents=[src], help=hlp + " (kiểm trước, chỉ thêm dòng)")
        p.add_argument("--json", required=True, help="object hoặc mảng object; key cột hoặc tên tiêu đề; @file.json để đọc file")
        p.add_argument("--dry-run", action="store_true", help="chỉ kiểm + xem trước, không ghi")
        p.set_defaults(fn=lambda a, s, k=key, pr=prep: _do_add(a, s, k, pr))
    args = ap.parse_args(argv)
    args.fn(args, load_schema())


if __name__ == "__main__":
    main()
