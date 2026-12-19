"""Sinh skill/monyz/references/schema.md từ MONYZ_SCHEMA (apps_script/library/Setup.gs) + Version.gs.

    python scripts/gen_schema_ref.py           # ghi lại file
    python scripts/gen_schema_ref.py --check   # chỉ kiểm file đang khớp mã (thoát 1 nếu lệch)

Không sửa tay schema.md: sửa MONYZ_SCHEMA rồi chạy lại script này. Cần node trong PATH.
"""

import argparse
import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LIB = ROOT / "apps_script" / "library"
OUT = ROOT / "skill" / "monyz" / "references" / "schema.md"

DUMP_JS = r"""
const fs = require('fs'), vm = require('vm'), path = require('path');
const c = {}; vm.createContext(c);
for (const f of ['Version.gs', 'Setup.gs']) vm.runInContext(fs.readFileSync(path.join(process.argv[1], f), 'utf8'), c);
vm.runInContext(`this.OUT = { schema: MONYZ_SCHEMA, enums: MONYZ_ENUMS, keys: MONYZ_TXN_KEYS, req: MONYZ_TXN_REQUIRED,
  version: MONYZ_SCHEMA_VERSION, prefix: MONYZ_TXN_ID_PREFIX, digits: MONYZ_TXN_ID_DIGITS,
  checkTab: MONYZ_CHECK_TAB, checkRow: MONYZ_CHECK_FIRST_ROW };`, c);
process.stdout.write(JSON.stringify(c.OUT));
"""

TYPE_VI = {
    "text": "chữ", "vnd": "số tiền ≥ 0", "vnd_signed": "số tiền (được âm)", "num": "số", "pct": "tỉ lệ (0,32 = 32%)",
    "date": "ngày", "month": "tháng (ngày mùng 1)", "datetime": "ngày giờ", "bool": "TRUE/FALSE",
}


def load() -> dict:
    out = subprocess.run(["node", "-e", DUMP_JS, str(LIB)], capture_output=True, text=True, encoding="utf-8", check=True)
    return json.loads(out.stdout)


def col_type(col, d, by_key) -> str:
    kind, opt = col[2], (col[3] if len(col) > 3 else {}) or {}
    if kind == "enum":
        return "một trong: " + ", ".join(d["enums"][opt["list"]])
    if kind == "ref":
        extra = " hoặc " + ", ".join(f"`{x}`" for x in opt.get("extra", [])) if opt.get("extra") else ""
        return f"mã ở tab {by_key[opt['ref']]['name']}{extra}"
    if kind == "member":
        return "tên trong Cài đặt → Thành viên"
    return TYPE_VI.get(kind, kind)


def render(d: dict) -> str:
    by_key = {t["key"]: t for t in d["schema"]}
    label = {c[1]: c[0] for c in by_key["transactions"]["columns"]}
    L = []
    w = L.append
    w("# Cấu trúc sổ monyz (để kiểm sổ trước khi ghi)")
    w("")
    w("<!-- Sinh bởi scripts/gen_schema_ref.py từ apps_script/library/Setup.gs. Không sửa tay. -->")
    w("")
    w(f"Skill này hiểu **cấu trúc {d['version']}**. Sổ ghi phiên bản ở tab `Cài đặt`, khoá `Phiên bản cấu trúc`"
      " (sổ cấu trúc 1 không có khoá này).")
    w("")
    w("Tên tab và tên cột phải **đúng từng chữ** (có dấu). Thứ tự cột không quan trọng: luôn ghép theo tên tiêu đề ở dòng 1."
      " Cột thừa (người dùng tự thêm) thì bỏ qua. `*` = bắt buộc có giá trị.")
    w("")
    w("## 1. Tab và cột bắt buộc phải có")
    w("")
    w("| Tab | Dòng 1 (tiêu đề) phải có đủ các cột |")
    w("|---|---|")
    for t in d["schema"]:
        cols = ", ".join(c[0] for c in t["columns"])
        w(f"| {t['name']} | {cols} |")
    w(f"| {d['checkTab']} | (công thức, không ghi) `B1` = số dòng lỗi, bảng lỗi từ dòng {d['checkRow']} |")
    w("")
    w("Tab `Dashboard` và các tab báo cáo do công thức / Apps Script tính: không bắt buộc, không ghi vào.")
    w("")
    w("## 2. Tab Cài đặt (2 cột Khoá | Giá trị)")
    w("")
    w("| Khoá (cột A) | Kiểu | Ghi chú |")
    w("|---|---|---|")
    for r in by_key["settings"]["rows"]:
        opt = (r[3] if len(r) > 3 else {}) or {}
        star = "*" if opt.get("req") else ""
        note = ("**Hệ thống ghi, AI không sửa.** " if opt.get("system") else "") + opt.get("note", "")
        w(f"| {r[0]}{star} | {TYPE_VI.get(r[2], r[2])} | {note} |")
    w("")
    w("## 3. Cột từng tab")
    for t in d["schema"]:
        if t.get("kv"):
            continue
        w("")
        w(f"### {t['name']}")
        w("")
        w("| Cột | Kiểu | Ghi chú |")
        w("|---|---|---|")
        for c in t["columns"]:
            opt = (c[3] if len(c) > 3 else {}) or {}
            star = "*" if opt.get("req") else ""
            w(f"| {c[0]}{star} | {col_type(c, d, by_key)} | {opt.get('note', '')} |")
        defaults = t.get("defaults")
        if defaults and t["key"] == "jars":
            w("")
            w("Hũ mặc định của sổ mới: " + ", ".join(f"`{r[0]}` {r[1]}" for r in defaults) + ".")
    w("")
    w("## 4. Giao dịch: trường bắt buộc thêm theo Loại")
    w("")
    w("| Loại | Bắt buộc thêm (ngoài Mã GD, Ngày, Loại, Số tiền) |")
    w("|---|---|")
    for vi, k in d["keys"].items():
        w(f"| {vi} | {', '.join(label[f] for f in d['req'].get(k, [])) or '-'} |")
    w("")
    w("## 5. Cột hệ thống khi ghi qua connector")
    w("")
    w(f"- `Mã GD` = `{d['prefix']}` + {d['digits']} chữ số. Lấy số lớn nhất trong các mã dạng `{d['prefix']}` + số đang có ở cột"
      f" Mã GD, cộng 1, đệm số 0 bên trái (vd. `{d['prefix']}000085` → `{d['prefix']}000086`; sổ trống → "
      f"`{d['prefix']}{'1'.zfill(d['digits'])}`). Ghi nhiều dòng một lần thì tăng dần.")
    w("- `Tạo lúc` = thời điểm ghi. `Nguồn nhập` = `AI`.")
    w("- Ghi qua connector thì danh sách chọn **không chặn** giá trị sai: tự kiểm mã có thật trước khi ghi,"
      f" rồi đọc lại tab `{d['checkTab']}`.")
    w("")
    return "\n".join(L)


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--check", action="store_true")
    args = ap.parse_args()
    text = render(load())
    if args.check:
        cur = OUT.read_text(encoding="utf-8").replace("\r\n", "\n") if OUT.exists() else ""
        if cur != text:
            print(f"LỆCH: {OUT.relative_to(ROOT)} chưa khớp MONYZ_SCHEMA, chạy: python scripts/gen_schema_ref.py")
            return 1
        print("OK schema.md khớp MONYZ_SCHEMA")
        return 0
    OUT.write_text(text, encoding="utf-8", newline="\n")
    print(f"OK {OUT.relative_to(ROOT)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
