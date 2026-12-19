# Kênh phụ: Claude Code + `scripts/monyz.py`

Chỉ dùng khi đang chạy **Claude Code trong thư mục repo monyz** (có `scripts/monyz.py` và `apps_script/library/`). Trên Claude.ai / app Claude không có script này: đọc và ghi qua connector Google Sheets như SKILL.md §1.

Chạy từ gốc repo monyz (cần node; `pip install gspread` khi dùng Sheets). Chọn sổ bằng `--sheet <link>`, biến `MONYZ_SHEET`, hoặc sổ mặc định lưu bởi `auth --sheet`; `--csv <thư mục>` để thử trên bộ CSV (vd. `samples`). Lần đầu: `python scripts/monyz.py auth --sheet <link>` (xem đầu file script).

```bash
python scripts/monyz.py snapshot --out snapshot.json [--date 2026-12-15] [--no-raw]   # mọi tab + reports
python scripts/monyz.py list transactions --last 20 [--where type=Chi] [--month 2026-12]
python scripts/monyz.py add-txn --json '{"date": "2026-12-15", "type": "Trả nợ", ...}' --dry-run   # kiểm + xem trước
python scripts/monyz.py add-txn --json '...'                 # ghi thật sau khi người dùng xác nhận
python scripts/monyz.py add-valuation --json '{"asset_id": "VANG_01", "quantity": 2, "unit_price": "14tr"}'
```

- Snapshot dùng `key` không dấu làm tên trường (xem [examples/snapshot_thu.json](../examples/snapshot_thu.json)); giá trị enum vẫn là tiếng Việt như trên Sheets. Mục `reports` do chính `Reports.gs` tính (cùng số với menu Cập nhật báo cáo): `totals` (tài sản ròng, tổng dư nợ, dự phòng, D/E, giữ hộ, nợ nội bộ), `balances` (số dư từng TK), `debt` (dư nợ gốc/lãi từng khoản, kì tới), `monthly_12` (thu chi 12 tháng), `jar_plan_vs_actual`, `allocation` (tháp + loại so với mục tiêu), `holdings`, `goals`, `dashboard.kpi`, `alerts`. Dẫn nguồn là "snapshot monyz.py, reports.<mục>".
- `add-txn` / `add-valuation` nhận object hoặc mảng; key cột hoặc tên tiêu đề tiếng Việt; Loại nhận tên hiển thị hoặc key (`repay`); số tiền nhận `3400000`, `3,4tr`, `3tr4`. Script tự điền Mã GD kế tiếp, Nguồn nhập = AI, Tạo lúc, kiểm như menu Kiểm tra dữ liệu (lỗi thì `ok: false`, mã thoát 2, không ghi gì), chỉ thêm dòng, rồi đọc lại (`read_back`). Định giá mặc định Ngày = hôm nay, Nguồn = Tay, Ghi chú = "qua AI".
- Nếu script không chạy được (thiếu quyền Google, thiếu node) thì đọc Sheets như kênh chính.
