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

1. In Claude (web, desktop or mobile), turn on **Settings → Capabilities → Code execution and file creation**, and connect **Google Drive** / **Google Sheets**.
2. Open a new chat and paste:
   ```
   Install this skill: https://github.com/getlogidata/monyz/tree/main/skill/monyz
   ```
3. *(Coming soon)* Say *"create a monyz book for my family"*. The assistant copies the template into your Drive and sets it up. Until the public template is released, give the assistant the link of an existing monyz sheet.

Fallback: download `monyz-skill.zip` from [Releases](https://github.com/getlogidata/monyz/releases) and upload it under **Customize → Skills**.

The skill's language is Vietnamese (Vietnamese money formats, banks and habits); it answers in the language you use.

### Repository layout

| Folder | Contents |
|---|---|
| `skill/monyz/` | The AI skill: `SKILL.md` + references (transaction mapping, formulas, playbooks) |
| `apps_script/` | Apps Script library + per-sheet shim (reports, dashboard, schema setup and migrations), pushed with clasp |
| `samples/` | Fully fictional sample book (CSV) + generator and checker |
| `scripts/` | `monyz.py` (read/write a book from Claude Code), `monyz_ref.py` (Python reference of the report formulas), `gen_dev_loader.py` |
| `tests/` | `node tests/test_reports.js`, `node tests/test_quick_entry.js`, `node tests/test_formulas.js` |
| `docs/` | Data model (`data_model.md`), release process, AI evaluation questions |

### Develop

```bash
node tests/test_reports.js        # Reports.gs vs Python reference on samples/ (+ data/<book>/ if present)
node tests/test_quick_entry.js
node tests/test_formulas.js       # formula generators for the Kiểm tra tab and Dashboard key numbers
python samples/check_samples.py   # sample data rules
python scripts/gen_schema_ref.py  # regenerate skill/monyz/references/schema.md after editing MONYZ_SCHEMA
bash apps_script/push.sh library  # push the library (maintainers, clasp)
```

Never commit real financial data: `data/`, `input/` and `*.local.txt` are git-ignored.

License: [MIT](LICENSE).

---

## Tiếng Việt

monyz biến một file Google Sheets thành sổ tài chính cá nhân/gia đình, ghi chép bằng cách **nói chuyện với trợ lý AI**:

- *"Lương về 25tr, chia hũ như tháng trước"* → AI đưa bảng xem trước, bạn nói "ok", AI ghi vào sổ.
- *"Quỹ dự phòng đủ mấy tháng?"*, *"Nợ nào nên trả trước?"*, *"Lập kế hoạch 6 tháng tới"*.

Sổ theo dõi: thu và các khoản chi lớn theo **hũ**, tài khoản ngân hàng, đầu tư (tiền gửi, chứng chỉ quỹ, cổ phiếu, vàng, crypto, bất động sản), **khoản vay** (đi vay và cho vay) kèm lịch trả, tiền giữ hộ, và **tháp tài sản** so với tỉ lệ mong muốn.

**Dữ liệu nằm trong Google Drive của bạn.** monyz không có máy chủ. AI đọc và ghi sổ qua connector Google Sheets/Drive do bạn bật.

### Cài skill

1. Trong Claude (web, máy tính hoặc điện thoại): bật **Settings → Capabilities → Code execution and file creation**, kết nối **Google Drive** / **Google Sheets**.
2. Mở chat mới, dán:
   ```
   Cài skill này: https://github.com/getlogidata/monyz/tree/main/skill/monyz
   ```
3. *(Sắp có)* Nói *"tạo sổ monyz cho nhà mình"*. AI sao chép template vào Drive của bạn và cài đặt sổ. Trong lúc chờ template công khai, đưa AI link một sổ monyz có sẵn.

Dự phòng: tải `monyz-skill.zip` ở mục [Releases](https://github.com/getlogidata/monyz/releases), rồi tải lên ở **Customize → Skills**.

### Cấu trúc thư mục

| Thư mục | Nội dung |
|---|---|
| `skill/monyz/` | Skill AI: `SKILL.md` + tài liệu tham chiếu (ghi giao dịch bằng lời, công thức, kế hoạch 6 tháng, phân bổ tháp) |
| `apps_script/` | Thư viện Apps Script + shim của file Sheets (báo cáo, dashboard, cài đặt và nâng cấp cấu trúc), đẩy bằng clasp |
| `samples/` | Sổ mẫu hư cấu hoàn toàn (CSV) + script sinh và kiểm |
| `scripts/` | `monyz.py` (đọc/ghi sổ từ Claude Code), `monyz_ref.py` (bản tham chiếu Python của công thức báo cáo), `gen_dev_loader.py` |
| `tests/` | `node tests/test_reports.js`, `node tests/test_quick_entry.js`, `node tests/test_formulas.js` |
| `docs/` | Cấu trúc dữ liệu (`data_model.md`), quy trình phát hành, bộ câu hỏi thử AI |

### Phát triển

Lệnh như phần tiếng Anh ở trên. **Không bao giờ commit dữ liệu tài chính thật**: `data/`, `input/`, `*.local.txt` đã nằm trong `.gitignore`. Muốn so báo cáo trên sổ thật của mình, đặt CSV vào `data/<tên sổ>/`, `tests/test_reports.js` sẽ tự chạy thêm.

Giấy phép: [MIT](LICENSE).
