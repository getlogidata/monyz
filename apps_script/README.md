# apps_script: mã Apps Script của monyz

Mọi dự án đứng tên tài khoản Google của người bảo trì, đẩy bằng [clasp](https://github.com/google/clasp) 3.x.
File này chỉ chứa ID dự án, không chứa dữ liệu tài chính.

## Các dự án

| Vai trò | Tên trên Drive | Script ID | File Sheets (parentId) |
|---|---|---|---|
| Thư viện | monyz - thư viện | `1yjcu5O7ygGH8tV73REM2idyW6Gwj4Qr1qvaCFF8XJaMKOQi5wQmEPrM7` | (standalone) |
| File dev | monyz - DEV | `1La3gd5WkRTVHAa9hhNYgS1FDIsk3pufp6zf5QXt7BQCMAHtKbZbBfjWS` | `1IZqIriqouOPvmIN4gmmETVrLmElf-MSH9m75calxLu8` |
| Template gốc | monyz - Sổ mới | `1Ffag8kPTR2f9ADyj0kBwhp-fd02nicZqgyQMLe00ZwcOlUp8VhMs4WtI` | `1zK1tosIIZ6wZqA_LLifjUekGRk73VG21WfHveEmiRTk` |

Liên kết:
- Thư viện: https://script.google.com/d/1yjcu5O7ygGH8tV73REM2idyW6Gwj4Qr1qvaCFF8XJaMKOQi5wQmEPrM7/edit
- File dev: https://docs.google.com/spreadsheets/d/1IZqIriqouOPvmIN4gmmETVrLmElf-MSH9m75calxLu8/edit
- Template gốc: https://docs.google.com/spreadsheets/d/1zK1tosIIZ6wZqA_LLifjUekGRk73VG21WfHveEmiRTk/edit
- Link chia sẻ cho người dùng (tự tạo bản sao): https://docs.google.com/spreadsheets/d/1zK1tosIIZ6wZqA_LLifjUekGRk73VG21WfHveEmiRTk/copy
- Sổ demo `monyz - Sổ demo` (dữ liệu `samples/`, chỉ để xem): https://docs.google.com/spreadsheets/d/1kM3-wJnmc8kRz0NgVrInSOEUfzkYvKx_a1KruUado9A/edit ·
  dashboard: `MONYZ_WEBAPP_URL?id=1kM3-wJnmc8kRz0NgVrInSOEUfzkYvKx_a1KruUado9A`

## Cấu trúc thư mục

```
apps_script/
  library/     mã thư viện: toàn bộ logic (.clasp.json -> thư viện)
  shim/        mã shim của file Sheets: chỉ chuyển tiếp sang thư viện (nguồn duy nhất)
  dev/         .clasp.json của file DEV; src/ do push.sh sinh ra (gitignore)
  template/    .clasp.json của Template gốc; src/ do push.sh sinh ra (gitignore)
  copies/      bản sao đăng ký để đẩy bản mới (gitignore, tạo bằng push.sh register)
  push.sh      đẩy mã + gắn thư viện đúng phiên bản
```

File DEV gọi thư viện bản HEAD (`developmentMode: true`): sửa thư viện rồi push là thấy ngay ở DEV.
Template gốc và mọi bản sao gọi thư viện ở **version cố định**. Chỉ khi chạy `release` thì bản mới mới đến tay người dùng.

## Lệnh

```bash
clasp show-authorized-user                  # phải là tài khoản sở hữu thư viện
bash apps_script/push.sh library            # đẩy thư viện (HEAD)
bash apps_script/push.sh dev                # đẩy shim vào DEV (HEAD)
bash apps_script/push.sh template 2         # ghim Template gốc vào version 2
bash apps_script/push.sh release "mô tả"    # push thư viện + tạo version + ghim template
bash apps_script/push.sh register <tên> <scriptId>  # đăng ký bản sao bạn có quyền sửa
bash apps_script/push.sh copies <version>   # đẩy shim + ghim version cho mọi bản sao đã đăng ký
```

## Phiên bản thư viện

| Version | Mã (`MONYZ_VERSION`) | Cấu trúc (`MONYZ_SCHEMA_VERSION`) | Ghi chú |
|---|---|---|---|
| 1 | 0.1.0 | 1 | Khung T212 (múi giờ sai America/New_York, không dùng) |
| 2 | 0.1.0 | 1 | Khung T212: menu "monyz > Thông tin phiên bản" |
| 3 | 0.3.0 | 1 | Setup (T213) + Nâng cấp cấu trúc dữ liệu (T236) |
| 4 | 0.3.1-test | 2 (giả) | Chỉ để nghiệm thu T236 (thêm "Cột thử T236"). **Không dùng**; mã đã gỡ |
| 5 | 0.4.0 | 1 | Báo cáo (T214) + Web App nhập nhanh (T216) + `_THU` trong dropdown Kế hoạch hũ |
| 6, 7 | 0.4.0+ | 1 | Do `clasp deploy` tạo khi dựng Web App chung (T262). Không ghim cho template |
| 8 | 0.5.0 | 1 | Web App nhập nhanh chung (`?id=`) + menu mở tab mới (T262). Bản cuối còn nhập nhanh |
| 9 | 0.6.0 | 2 | Dashboard HTML (T310), bỏ nhập nhanh (T292), tab Kiểm tra + số chính Dashboard bằng công thức (T290/T291), `schema_version` ở Cài đặt (T293) |
| 10 | 0.6.1 | 2 | Sắp xếp tab theo mức hay dùng; sửa `#ERROR!` công thức ở sổ vi_VN (`setFormulasEn_`). |
| 11 | 0.6.2 | 2 | Đi vay không bắt buộc Đến TK (dư nợ đầu kì, vay trả thẳng bên bán) |
| 12 | 0.6.3 | 2 | Dashboard: khung 12 tháng kết thúc ở tháng cuối có số liệu (sổ ngừng ghi vẫn xem được) |
| 13 | 0.6.4 | 2 | Công thức Dashboard + Kiểm tra không bị dời khi AI append vào tab trống (`colRange_`, T330). |
| 14 | 0.7.0 | 2 | Mascot monyz: tab Dashboard (ảnh trong ô, tư thế theo cảnh báo), hộp thoại sau Cài đặt / Cập nhật báo cáo, đầu trang Dashboard HTML; màu thương hiệu, menu 🌱, nút Chép link (P29). |
| 15 | 0.7.1 | 2 | Nâng cấp / Cài đặt sổ bố cục Dashboard cũ: dọn phần dưới dòng 24 + biểu đồ cũ còn sót, tự Cập nhật báo cáo để vẽ lại (T343). **Template gốc + Web App chung + 4 bản sao đang ở bản này** |

Quy trình phát hành đầy đủ: [docs/release.md](../docs/release.md).

## Menu monyz

- **Cài đặt / cập nhật cấu trúc sổ** (`Setup.gs`, T213): tạo 10 tab theo spec v1.2, cột, định dạng, dropdown, danh mục mặc định, khoá dòng tiêu đề (chế độ cảnh báo), ghi `monyz_schema_version` vào developer metadata và khoá `schema_version` ở tab Cài đặt (T293). Dựng lại tab **Kiểm tra** (T291): một công thức mảng đánh dấu dòng Giao dịch sai (thiếu ngày/mã, số tiền ≤ 0, loại sai, thiếu trường bắt buộc theo loại, mã TK/hũ/tài sản/khoản vay chưa khai, gốc + lãi ≠ số tiền, trùng Mã GD) và Mục tiêu phân bổ tổng ≠ 100%; `B1` = số dòng lỗi. Cùng quy tắc với `checkData()` nhưng không cần Apps Script, nên bắt được cả dòng AI ghi qua API. Dựng **vùng số chính** dòng 1–24 tab Dashboard (T290, `dbEnsureFormulaZone_`): tài sản ròng, tổng tài sản, dư nợ, D/E, vốn chủ đầu tư, dự phòng đủ mấy tháng, số dòng lỗi + bảng Số dư tài khoản / Dư nợ đang vay, toàn bằng công thức (cùng logic `rpTotals_`/`dbModel_`, bảng tính phụ cột T trở đi). "Cập nhật báo cáo" chỉ ghi thẻ tháng + biểu đồ từ dòng 25. Kiểm cú pháp: `node tests/test_formulas.js`. Chạy lại được: chỉ thêm tab/cột thiếu, không điền mặc định lần hai. File mới được đặt locale `vi_VN`, múi giờ Asia/Ho_Chi_Minh. Mất khoảng 30-40 giây.
- **Xem dashboard** (`Dashboard.gs` + `DashboardPage.html`, T310): trang HTML tính lúc mở từ dữ liệu mới nhất (`computeReports` → `dbPageModel_`), không ghi gì vào sổ: KPI, chọn tháng, hũ so với kế hoạch (bấm hũ xem chi tiết), tài sản ròng 12 tháng, tháp tài sản, dư nợ, kì vay / đáo hạn 60 ngày tới, cảnh báo + số dòng lỗi tab Kiểm tra. Menu mở hộp thoại trong Sheets; Web App chung `MONYZ_WEBAPP_URL?id=<mã sổ>` mở cùng trang trên điện thoại.
- **Kiểm tra dữ liệu**: `checkData()` theo spec §3.4, §4, §3.10.
- **Nâng cấp cấu trúc dữ liệu** (`Migrate.gs`, T236): chạy các bước trong `MONYZ_MIGRATIONS` từ phiên bản của file lên `MONYZ_SCHEMA_VERSION`, rồi `setup()`. Mở file cũ hơn thư viện thì có toast nhắc.
- `onEdit`: dòng Giao dịch gõ tay tự có Mã GD kế tiếp, Tạo lúc, Nguồn nhập = Tay; sửa Thành viên ở Cài đặt thì dropdown cột Người cập nhật theo.
- Lần đầu chạy menu trên một file, chủ file phải tự cấp quyền OAuth.

## Web App chung: dashboard chỉ xem (T262, T310, T292)

- Mã: `library/WebApp.gs` (`doGet`, mở sổ theo `?id=`, tiện ích dùng chung) + `library/Dashboard.gs` + `library/DashboardPage.html`.
- Chính thư viện được triển khai một lần (`library/appsscript.json` có `webapp: executeAs USER_ACCESSING, access ANYONE`).
  Link một sổ = `MONYZ_WEBAPP_URL` (Version.gs) + `?id=<mã file>`; server `SpreadsheetApp.openById`. Ai mở link chạy bằng
  quyền Google của chính họ: chỉ xem được file họ có quyền. Lần đầu mở phải cấp quyền (màn "Google chưa xác minh";
  app chưa xác minh tối đa 100 người dùng). Đây là bước **tuỳ chọn**: không cấp quyền vẫn ghi sổ qua AI và xem số chính
  bằng công thức ở tab Dashboard.
- Deployment cố định `AKfycbydaP1I...`. `push.sh release` tự trỏ nó sang version mới; ID/link giữ nguyên.
- **Nhập nhanh đã bỏ (T292):** nhập liệu chỉ qua AI. `QuickEntry.gs` / `QuickEntryPage.html` gỡ khỏi thư viện (còn trong
  lịch sử git, bản phát hành cuối có nhập nhanh là version 8). Hàm cũ `quickEntryPage`, `quickEntryFromMenu` trỏ sang
  dashboard; `qeBootstrap`, `qeSubmit`, `qeUndo` báo lỗi "đã bỏ", để shim đời cũ không vỡ khi bản sao lên thư viện mới.
- **Quyền chỉ đọc (xét ở T292, chưa làm):** màn cấp quyền vẫn ghi "xem, sửa, xoá" bảng tính, vì Web App chung chính là
  project thư viện và Apps Script tự suy phạm vi từ toàn bộ mã (có Setup, Migrate, Cập nhật báo cáo ghi vào sổ). Muốn
  màn cấp quyền chỉ ghi "xem": tạo một project standalone riêng "monyz - xem" chỉ gọi thư viện, `appsscript.json` khai
  `oauthScopes: ["https://www.googleapis.com/auth/spreadsheets.readonly"]` (khai rõ thì Apps Script không tự suy thêm),
  triển khai Web App từ project đó rồi đổi `MONYZ_WEBAPP_URL`. Đổi link nghĩa là người đã thêm ra màn hình chính phải
  thêm lại, nên nên làm trước khi có nhiều người dùng.
- Kiểm: `node tests/test_reports.js` (phần trang dashboard), `node tests/test_parse_money.js` (ô "Giá trị mới").

## Báo cáo (T214, chưa phát hành: chỉ ở thư viện HEAD + file DEV)

- Mã: `library/Reports.gs` (bộ tính thuần theo spec §5–§6, không gọi SpreadsheetApp) + `library/ReportsSheet.gs` (đọc 10 tab, ghi tab báo cáo, onEdit).
- Menu **monyz → Cập nhật báo cáo** tính lại tại hôm nay và ghi đè 8 tab: BC Tổng quan (tài sản ròng, D/E, số dư TK, giữ hộ, nợ nội bộ), BC Thu chi tháng, BC Kế hoạch hũ, BC Tăng trưởng (dòng tiền đầu tư + vốn chủ theo tháng, CAGR), BC Vay nợ, BC Phân bổ (tháp + loại so với mục tiêu, hiệu quả theo loại), BC Danh mục, BC Cảnh báo (gồm cả lỗi của Kiểm tra dữ liệu). Ghi kèm cột Trạng thái của tab Tài sản.
- Cùng lần cập nhật dựng lại tab **Dashboard** (`library/Dashboard.gs`, T215), đặt đầu file: 6 thẻ tài sản/nợ (tài sản ròng, tổng tài sản, dư nợ, D/E, vốn chủ đầu tư, dự phòng đủ mấy tháng chi), 6 thẻ của tháng (thu, chi tiêu, tích luỹ, trả nợ, tỉ lệ tiết kiệm thực tô xanh/đỏ theo mục tiêu, số cảnh báo) và 4 biểu đồ: tháp hiện tại so với mong muốn, thu chi 12 tháng, vốn gốc/vốn chủ/giá trị danh mục 24 tháng, phân bổ theo loại. Bảng số nguồn của biểu đồ nằm ở cột J trở đi.
- Tab báo cáo là số tĩnh, khoá chế độ cảnh báo. Riêng cột **Giá trị mới** của BC Danh mục cho nhập: gõ `350tr`, `1,1 tỷ`... thì onEdit thêm dòng Định giá (hôm nay, Nguồn = Tay, ghi chú "nhập ở BC Danh mục") rồi xoá ô.
- Thời gian: ~38 giây với dữ liệu mẫu (phần lớn là ghi định dạng). Chưa có tự cập nhật theo giờ (trigger cần mỗi file tự cấp quyền).
- Kiểm: `node tests/test_reports.js` so từng chỉ số với Engine của `scripts/monyz_ref.py` trên samples/ và data/ (nếu có).
- Nạp dữ liệu CSV vào DEV để thử: `python scripts/gen_dev_loader.py samples apps_script/dev/src/DevLoader.gs`, `(cd apps_script/dev && clasp push -f)`, mở trình Apps Script của DEV chạy `devLoadSamples` rồi `devCheckReports`.

## Lưu ý

- Ngày đọc từ Sheets trong thư viện không phải `instanceof Date` của thư viện (khác realm): dùng `isDate_()` (Setup.gs), không dùng `instanceof Date`.

- Bản sao do người khác tạo từ template phải **đọc được thư viện**. Trước khi chia sẻ (T222), chia sẻ thư viện ở quyền "Người xem" cho "Bất kỳ ai có đường liên kết".
- Menu chỉ gọi được hàm của file chứa, nên mỗi mục menu do thư viện tạo cần một hàm cùng tên trong `shim/Shim.gs`.
- Ghi dữ liệu qua API (connector Google Sheets, `scripts/monyz.py`) **không** kích hoạt `onEdit`. Mã GD và Tạo lúc phải do bên ghi tự điền (skill monyz đã làm vậy), còn Setup (T213) phải chấp nhận các dòng như thế.
