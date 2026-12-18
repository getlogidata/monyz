"""Sinh DevLoader.gs: nạp một bộ CSV (samples/ hoặc data/<sổ>) vào file Sheets monyz qua trình Apps Script.

    python scripts/gen_dev_loader.py samples apps_script/dev/src/DevLoader.gs
    (cd apps_script/dev && clasp push -f)   # rồi mở trình Apps Script của DEV, chạy devLoadSamples, devCheckReports

push.sh dev xoá dev/src mỗi lần build, nên chạy lại script này sau push.sh dev.
Dữ liệu được nhúng vào file .gs: KHÔNG dùng với dữ liệu thật trên file người khác sửa được; xoá file sau khi nạp.
devLoadSamples XOÁ dữ liệu cũ của 10 tab rồi ghi lại, gỡ dropdown khi ghi rồi chạy monyz.setup() để áp lại.
"""
import csv
import json
import os
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TABS = ("settings", "jars", "accounts", "transactions", "assets", "valuations", "loans", "loan_periods", "jar_plans", "targets")
SCHEMA_JS = """const fs=require('fs'),vm=require('vm');const c={};vm.createContext(c);
vm.runInContext(fs.readFileSync(process.argv[1],'utf8')+';this.S=MONYZ_SCHEMA;',c);const m={};
for(const t of c.S){m[t.key]={name:t.name,cols:Object.fromEntries(t.columns.map(x=>[x[1],x[0]])),rows:t.rows?Object.fromEntries(t.rows.map(x=>[x[1],x[0]])):null}}
process.stdout.write(JSON.stringify(m));"""

HEAD = '/** CHỈ dùng cho file DEV (do push tay, không thuộc shim): nạp dữ liệu mẫu giả và kiểm báo cáo. */\n'
BODY = "var DEV_DATE_KEYS = ['date','period','open_date','maturity_date','start_date','due_date','month','invest_start','created_at'];\nfunction devVal_(k, v) {\n  if (v === '') return '';\n  if (DEV_DATE_KEYS.indexOf(k) >= 0 && /^\\d{4}-\\d{2}-\\d{2}/.test(v)) { var p = v.split(/[-T :]/); return new Date(+p[0], +p[1]-1, +p[2]); }\n  if (v === 'TRUE') return true; if (v === 'FALSE') return false;\n  if (/^-?\\d+(\\.\\d+)?$/.test(v) && k !== 'account_id' && k !== 'key' && k !== 'loan_id') return Number(v);\n  return v;\n}\nfunction devLoadSamples() {\n  var ss = SpreadsheetApp.getActiveSpreadsheet();\n    Object.keys(DEV_DATA).forEach(function (key) {\n    var sh = ss.getSheetByName(DEV_SCHEMA[key].name);\n    if (key === 'settings') {\n      var labels = DEV_SCHEMA.settings.rows;\n      var rows = DEV_DATA.settings.map(function (r) { return [labels[r.key] || r.key, devVal_(r.key === 'invest_start' ? 'invest_start' : 'v', r.value)]; });\n      if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 2).clearContent();\n      sh.getRange(2, 1, rows.length, 2).setValues(rows);\n      return;\n    }\n    if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, sh.getLastColumn()).clearContent();\n    sh.getRange(2, 1, sh.getMaxRows() - 1, sh.getLastColumn()).clearDataValidations();\n    var rows = DEV_DATA[key].map(function (r) { var o = {}; Object.keys(r).forEach(function (k) { o[k] = devVal_(k, r[k]); }); return o; });\n    if (!rows.length) return;\n    var head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];\n    var cols = DEV_SCHEMA[key].cols;\n    var out = rows.map(function (o) { return head.map(function (h) { var k = Object.keys(cols).filter(function (x) { return cols[x] === h; })[0]; return k && o[k] !== undefined ? o[k] : ''; }); });\n    if (sh.getMaxRows() < out.length + 1) sh.insertRowsAfter(sh.getMaxRows(), out.length + 1 - sh.getMaxRows());\n    sh.getRange(2, 1, out.length, head.length).setValues(out);\n  });\n  monyz.setup();\n  Logger.log('nạp xong');\n}\nfunction devCheckReports() {\n  var s = monyz.refreshReports(SpreadsheetApp.getActiveSpreadsheet(), new Date(%s));\n  Logger.log(JSON.stringify(s));\n}\n"


def main(src, out):
    data = {}
    for k in TABS:
        p = os.path.join(src, k + ".csv")
        data[k] = list(csv.DictReader(open(p, encoding="utf-8-sig"))) if os.path.exists(p) else []
    schema = subprocess.run(["node", "-e", SCHEMA_JS, os.path.join(ROOT, "apps_script/library/Setup.gs")],
                            capture_output=True, text=True, encoding="utf-8", check=True).stdout
    d = max([r["date"] for r in data["transactions"]] + [r["date"] for r in data["valuations"]])
    y, m, dd = map(int, d.split("-"))
    js = (HEAD + "var DEV_DATA = " + json.dumps(data, ensure_ascii=False) + ";\nvar DEV_SCHEMA = " + schema + ";\n"
          + BODY % f"{y}, {m - 1}, {dd}")
    with open(out, "w", encoding="utf-8") as f:
        f.write(js)
    print(f"{out}: {sum(len(v) for v in data.values())} dòng, devCheckReports tại {d}")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
