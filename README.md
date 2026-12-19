# monyz

Open-source AI skill for personal & family finance on Google Sheets: log by chat with Claude or ChatGPT, budget jars, track assets & loans.

**[English](#english) · [Tiếng Việt](#tiếng-việt)**

> Status: early (v0.x). The skill works today with Claude + the Google Sheets connector. The public template, the HTML dashboard and the guide site (monyz.logidata.vn) are in progress.

---

## English

monyz turns a Google Sheets file into a personal finance book that you keep by talking to an AI assistant:

- *"Salary came in, 25M, split into jars like last month"* → the assistant shows a preview table, you say "ok", it writes the rows.
- *"How many months does my emergency fund cover?"*, *"Which loan should I pay off first?"*, *"Plan my next 6 months"*.

What it tracks: income and big expenses by **jar** (budget envelopes), bank accounts, investments (savings, funds, stocks, gold, crypto, property), **loans** both ways with repayment schedules, held-for-others money, and an **asset pyramid** with target allocation.

**Your data stays in your own Google Drive.** monyz has no server. The assistant reads and writes your sheet through the Google Sheets/Drive connector you enable.

### Install the skill

Install once on the web or desktop app; it then works on the mobile app too (the mobile app has no upload).

**Claude** (Free works):
1. Connect **Google Drive** and **Google Sheets** (Settings → Connectors). *Code execution and file creation* must be on (default).
2. Sidebar **Plugins** → **Add** → **Upload plugin** → paste this link in the file box (no need to download):
   ```
   https://github.com/getlogidata/monyz/releases/latest/download/monyz-skill.zip
   ```
   → **Upload**.
3. Open a new chat and say *"create a monyz book for my family"*. The assistant copies the public template into your Drive and sets it up. Already have a book? Just say *"spent 45k on breakfast"*: the skill finds it in your Drive.

**ChatGPT** (needs a paid plan: the Free plan cannot use Google Drive/Sheets): Plugins → Add → **Upload plugin archive** → the same `monyz-skill.zip`, then connect Google Drive.

Pasting the GitHub link into the chat ("install this skill: …") does not work on Claude Free. To update, upload the same link again and choose **Replace**.

The skill's language is Vietnamese (Vietnamese money formats, banks and habits); it answers in the language you use.

### Repository layout

| Folder | Contents |
|---|---|
| `skill/monyz/` | The AI skill: `SKILL.md` + references (transaction mapping, formulas, playbooks) |
| `apps_script/` | Apps Script library + per-sheet shim (reports, dashboard, schema setup and migrations), pushed with clasp |
| `samples/` | Fully fictional sample book (CSV) + generator and checker |
| `scripts/` | `monyz.py` (read/write a book from Claude Code), `monyz_ref.py` (Python reference of the report formulas), `gen_dev_loader.py` |
| `tests/` | `node tests/test_reports.js`, `node tests/test_parse_money.js`, `node tests/test_formulas.js` |
| `docs/` | Data model (`data_model.md`), release process, AI evaluation questions |

### Develop

```bash
node tests/test_reports.js        # Reports.gs vs Python reference on samples/ (+ data/<book>/ if present)
node tests/test_parse_money.js
node tests/test_formulas.js       # formula generators for the Kiểm tra tab and Dashboard key numbers
python samples/check_samples.py   # sample data rules
python scripts/gen_schema_ref.py  # regenerate skill/monyz/references/schema.md after editing MONYZ_SCHEMA
bash apps_script/push.sh library  # push the library (maintainers, clasp)
```

Never commit real financial data: `data/`, `input/` and `*.local.txt` are git-ignored.

License: source code is [MIT](LICENSE). The monyz name, logo and character are trademarks of Logidata, not covered by MIT: see [TRADEMARKS.md](TRADEMARKS.md). The website content in `site/` is © Logidata, all rights reserved ([site/LICENSE.md](site/LICENSE.md)).

---

## Tiếng Việt

monyz biến một file Google Sheets thành sổ tài chính cá nhân/gia đình, ghi chép bằng cách **nói chuyện với trợ lý AI**:

- *"Lương về 25tr, chia hũ như tháng trước"* → AI đưa bảng xem trước, bạn nói "ok", AI ghi vào sổ.
- *"Quỹ dự phòng đủ mấy tháng?"*, *"Nợ nào nên trả trước?"*, *"Lập kế hoạch 6 tháng tới"*.

Sổ theo dõi: thu và các khoản chi lớn theo **hũ**, tài khoản ngân hàng, đầu tư (tiền gửi, chứng chỉ quỹ, cổ phiếu, vàng, crypto, bất động sản), **khoản vay** (đi vay và cho vay) kèm lịch trả, tiền giữ hộ, và **tháp tài sản** so với tỉ lệ mong muốn.

**Dữ liệu nằm trong Google Drive của bạn.** monyz không có máy chủ. AI đọc và ghi sổ qua connector Google Sheets/Drive do bạn bật.

### Cài skill

Cài một lần trên web hoặc ứng dụng máy tính; xong dùng được cả trên app điện thoại (app điện thoại không có chỗ tải lên).

**Claude** (gói Free dùng được):
1. Kết nối **Google Drive** và **Google Sheets** (Settings → Connectors). *Code execution and file creation* cần bật (mặc định đã bật).
2. Thanh bên **Plugin** → **Thêm** → **Tải lên plugin** → dán link này vào ô tệp (không cần tải về máy):
   ```
   https://github.com/getlogidata/monyz/releases/latest/download/monyz-skill.zip
   ```
   → **Tải lên**.
3. Mở chat mới, nói *"tạo sổ monyz cho nhà mình"*. AI sao chép template công khai vào Drive của bạn và cài đặt sổ. Đã có sổ thì cứ nói *"ghi chi 45k ăn sáng"*: skill tự tìm sổ trong Drive.

**ChatGPT** (cần gói trả phí: gói Free không dùng được Google Drive/Sheets): Plugin → Thêm → **Tải lên tệp nén plugin** → cùng file `monyz-skill.zip`, rồi kết nối Google Drive.

Dán link GitHub vào chat ("cài skill này: …") không cài được trên Claude Free. Cập nhật bản mới: tải lên lại đúng link đó, chọn **Thay thế**.

### Cấu trúc thư mục

| Thư mục | Nội dung |
|---|---|
| `skill/monyz/` | Skill AI: `SKILL.md` + tài liệu tham chiếu (ghi giao dịch bằng lời, công thức, kế hoạch 6 tháng, phân bổ tháp) |
| `apps_script/` | Thư viện Apps Script + shim của file Sheets (báo cáo, dashboard, cài đặt và nâng cấp cấu trúc), đẩy bằng clasp |
| `samples/` | Sổ mẫu hư cấu hoàn toàn (CSV) + script sinh và kiểm |
| `scripts/` | `monyz.py` (đọc/ghi sổ từ Claude Code), `monyz_ref.py` (bản tham chiếu Python của công thức báo cáo), `gen_dev_loader.py` |
| `tests/` | `node tests/test_reports.js`, `node tests/test_parse_money.js`, `node tests/test_formulas.js` |
| `docs/` | Cấu trúc dữ liệu (`data_model.md`), quy trình phát hành, bộ câu hỏi thử AI |

### Phát triển

Lệnh như phần tiếng Anh ở trên. **Không bao giờ commit dữ liệu tài chính thật**: `data/`, `input/`, `*.local.txt` đã nằm trong `.gitignore`. Muốn so báo cáo trên sổ thật của mình, đặt CSV vào `data/<tên sổ>/`, `tests/test_reports.js` sẽ tự chạy thêm.

Giấy phép: mã nguồn theo [MIT](LICENSE). Tên, logo và hình nhân vật monyz là thương hiệu của Logidata, không thuộc giấy phép MIT: xem [TRADEMARKS.md](TRADEMARKS.md). Nội dung trang web trong `site/` © Logidata, giữ mọi quyền ([site/LICENSE.md](site/LICENSE.md)).
