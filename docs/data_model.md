# Cấu trúc dữ liệu sổ monyz

Phiên bản cấu trúc **2** (`MONYZ_SCHEMA_VERSION`) · nội dung spec 1.2 · 2026-12-19

Tài liệu này mô tả một **sổ monyz**: một file Google Sheets gồm các tab, cột và quy tắc mà skill AI, thư viện Apps Script
(`apps_script/library/`) và script `scripts/monyz.py` cùng tuân theo. Mọi ví dụ trong tài liệu là hư cấu.

Nguồn sự thật của tên tab, tên cột và danh sách giá trị là `MONYZ_SCHEMA` / `MONYZ_ENUMS` trong
[`apps_script/library/Setup.gs`](../apps_script/library/Setup.gs). Sửa cấu trúc thì sửa ở đó, tăng `MONYZ_SCHEMA_VERSION`,
thêm bước nâng cấp vào `MONYZ_MIGRATIONS` (`Migrate.gs`) và cập nhật tài liệu này.

## 1. Nguyên tắc

1. **Mỗi file là một sổ.** Sổ của một hộ gia đình, hoặc sổ ghi hộ cho một người thân, là các file riêng. Không có cột `Sổ`.
2. **Một bảng Giao dịch cho mọi dòng tiền.** Loại giao dịch quyết định chiều tiền.
3. **Số tiền luôn dương.** Không ghi âm để biểu thị chiều (ngoại lệ duy nhất: Phần lãi của Bán tài sản, §3.4).
4. **Không nhập tay số dư.** Số dư, dư nợ và giá trị đều tính ra từ Giao dịch + Định giá + Lịch kì vay. Muốn sửa lệch thì
   thêm giao dịch `Điều chỉnh`.
5. **Chia hũ trước, chi tiết sau.**
   - Tiền phân bổ vào **hũ tiêu dùng** coi như đã chi; không cần ghi từng khoản chi nhỏ.
   - Chỉ ghi khoản chi lớn, gắn vào hũ.
   - **Hũ tích luỹ** (Dự phòng, Đầu tư) là tài sản và được theo dõi số dư.
6. **Định giá tay là cách chính.** Cột `Nguồn` của Định giá để sẵn chỗ cho giá tự động về sau.
7. **Tiền giữ hộ không phải tài sản của chủ sổ.** Tiền này nằm ở tài khoản đánh dấu giữ hộ và báo cáo riêng.
8. **Người không biết kỹ thuật đọc được.**
   - Tên tab và tên cột trên Sheets bằng tiếng Việt có dấu.
   - Code và file JSON/CSV cho máy dùng `key` không dấu như cột "key" trong các bảng dưới.
   - Giá trị enum hiển thị tiếng Việt.

## 2. Danh sách tab

| # | Tab | key | Người dùng sửa? | Nội dung |
|---|---|---|---|---|
| 1 | Cài đặt | `settings` | Có (ít khi) | Tên sổ, thành viên, các mục tiêu, phiên bản cấu trúc |
| 2 | Hũ | `jars` | Có (khi lập) | Các hũ chia tiền |
| 3 | Tài khoản | `accounts` | Có (khi lập) | Nơi tiền thật sự nằm: ngân hàng, ví, tiền mặt, tài khoản đầu tư |
| 4 | Giao dịch | `transactions` | **Ghi hằng ngày** | Mọi dòng tiền |
| 5 | Tài sản | `assets` | Có | Danh mục tài sản (chỉ mô tả, không có cột tiền) |
| 6 | Định giá | `valuations` | Có (định kì) | Giá trị thị trường của tài sản theo ngày |
| 7 | Khoản vay | `loans` | Có | Đi vay và cho vay |
| 8 | Lịch kì vay | `loan_periods` | Có | Kì trả, lãi suất từng kì |
| 9 | Kế hoạch hũ | `jar_plans` | Có (đầu tháng) | Tháng này chia bao nhiêu vào mỗi hũ |
| 10 | Mục tiêu phân bổ | `targets` | Có (ít khi) | Tỉ lệ mong muốn theo lớp / loại tài sản |
| – | Kiểm tra | – | Không (công thức) | Danh sách dòng sai (§7.1) |
| – | Dashboard | – | Không (công thức + Apps Script) | Số chính và biểu đồ (§7.2) |
| – | Các tab Báo cáo (§6) | `reports.*` | Không (Apps Script tính) | Báo cáo chi tiết dạng bảng |

Thứ tự tab trong file (`MONYZ_TAB_ORDER`, áp lại mỗi lần Cài đặt / Cập nhật báo cáo): hay xem, hay sửa đứng trước.
Dashboard → Giao dịch → Kiểm tra → Kế hoạch hũ → Định giá → Khoản vay → Lịch kì vay → Tài sản → các tab BC → Tài khoản →
Hũ → Mục tiêu phân bổ → Cài đặt. Tab người dùng tự thêm giữ thứ tự, xếp cuối.

Mỗi tab dữ liệu có dòng 1 là tiêu đề, dữ liệu từ dòng 2, cột đầu tiên là mã (ID). Thứ tự cột không quan trọng: mọi bên
đọc/ghi đều tìm cột theo **tên tiêu đề**. Không đổi tên tab hoặc tên cột.

## 3. Định nghĩa bảng

Kiểu dữ liệu:

- `text`: chuỗi.
- `vnd`: số nguyên ≥ 0.
- `num`: số thực.
- `pct`: tỉ lệ 0–1, hiển thị dạng %.
- `date`: ngày.
- `month`: ngày mùng 1 của tháng.
- `datetime`: ngày giờ.
- `enum(...)`: danh sách chọn.
- `ref(Tab)`: danh sách chọn lấy mã từ tab khác.
- `bool`: ô đánh dấu (TRUE/FALSE).

Cột có `*` là bắt buộc.

### 3.1 Cài đặt (`settings`): dạng 2 cột Khoá | Giá trị

| Khoá | key | Kiểu | Ví dụ | Dùng cho |
|---|---|---|---|---|
| Tên sổ* | `book_name` | text | Gia đình An | Tiêu đề; AI dùng để nhận ra sổ khi người dùng có nhiều sổ |
| Thành viên | `members` | text, phân cách dấu phẩy | An, Bình | Danh sách chọn cột Người |
| Ngày bắt đầu đầu tư | `invest_start` | date | 2022-01-01 | Số tháng trong báo cáo Tăng trưởng |
| Tỉ lệ tiết kiệm mục tiêu | `saving_rate_target` | pct | 32% | "Cần tiết kiệm" = Thu × tỉ lệ |
| Số tháng quỹ dự phòng mục tiêu | `emergency_months_target` | num | 6 | Cảnh báo quỹ dự phòng |
| Tổng tài sản tài chính dự kiến | `planned_financial_assets` | vnd | | Báo cáo Cân đối phân bổ (cột "dự kiến") |
| Số ngày cảnh báo đáo hạn | `due_alert_days` | num | 30 | Cảnh báo đáo hạn |
| Tiền tệ | `currency` | text | VND | Hiển thị |
| Phiên bản cấu trúc | `schema_version` | num | 2 | **Hệ thống ghi, không sửa tay.** Từ cấu trúc 2. AI đọc khoá này để biết sổ ở cấu trúc nào (§8) |

### 3.2 Hũ (`jars`)

| Cột | key | Kiểu | Ghi chú |
|---|---|---|---|
| Mã hũ* | `jar_id` | text | Viết hoa không dấu, vd. `THIET_YEU`, `DU_PHONG` |
| Tên hũ* | `name` | text | |
| Nhóm* | `group` | enum(Chi tiêu, Hưởng thụ, Phát triển, Cho đi, Dự phòng, Đầu tư) | Nhóm dùng cho báo cáo Thu chi tháng |
| Tính chất* | `nature` | enum(Tiêu dùng, Tích luỹ) | Tiêu dùng: tiền vào là đã chi. Tích luỹ: là tài sản, có số dư |
| Tài khoản mặc định | `default_account` | ref(Tài khoản) | |
| Tỉ lệ thu nhập mặc định | `default_pct` | pct | Gợi ý khi lập Kế hoạch hũ |
| Đang dùng | `active` | bool | |

Hũ mặc định của sổ mới:

| Mã hũ | Hũ | Nhóm | Tính chất |
|---|---|---|---|
| `THIET_YEU` | Thiết yếu | Chi tiêu | Tiêu dùng |
| `CON_CAI` | Con cái | Chi tiêu | Tiêu dùng |
| `NHA_CUA` | Nhà cửa | Chi tiêu | Tiêu dùng |
| `SUC_KHOE` | Sức khỏe | Chi tiêu | Tiêu dùng |
| `HUONG_THU` | Hưởng thụ | Hưởng thụ | Tiêu dùng |
| `DAO_TAO` | Đào tạo | Phát triển | Tiêu dùng |
| `CHO_DI` | Cho đi | Cho đi | Tiêu dùng |
| `DU_PHONG` | Dự phòng | Dự phòng | Tích luỹ |
| `DAU_TU` | Đầu tư | Đầu tư | Tích luỹ |

### 3.3 Tài khoản (`accounts`): nơi tiền thật sự nằm

| Cột | key | Kiểu | Ghi chú |
|---|---|---|---|
| Mã TK* | `account_id` | text | Viết hoa không dấu, vd. `NGAN_HANG_A`, `VI_B`, `TIEN_MAT` |
| Tên* | `name` | text | |
| Loại* | `type` | enum(Ngân hàng, Ví điện tử, Tiền mặt, Tài khoản đầu tư) | "Tài khoản đầu tư": tiền chờ mua tại nền tảng đầu tư, sàn chứng khoán |
| Hũ | `jar_id` | ref(Hũ) | Gắn hũ tích luỹ để số dư được tính vào hũ đó |
| Theo dõi số dư | `track_balance` | bool | Mặc định TRUE. Tài khoản chỉ dùng để chi hũ tiêu dùng đặt FALSE (không ghi chi nhỏ nên số dư vô nghĩa) |
| Giữ hộ cho | `held_for` | text | Có giá trị = tiền giữ hộ người khác; **không tính vào tài sản của sổ** |
| Đang dùng | `active` | bool | |

Sổ mới có sẵn một tài khoản `TIEN_MAT` (Tiền mặt).

### 3.4 Giao dịch (`transactions`)

| Cột | key | Kiểu | Ghi chú |
|---|---|---|---|
| Mã GD* | `txn_id` | text | `G` + 6 chữ số, vd. `G000123`. Gõ tay để trống thì Apps Script tự sinh; ghi qua API/AI thì bên ghi tự điền mã kế tiếp (§3.4.1) |
| Ngày* | `date` | date | Ngày tiền thực sự đi hoặc đến |
| Tháng tính | `period` | month | Để trống thì lấy tháng của Ngày. Dùng khi khoản thuộc tháng khác, vd. lương tháng 13 nhận vào tháng 1 |
| Loại* | `type` | enum (§4) | |
| Số tiền* | `amount` | vnd | Luôn > 0. Với Trả nợ / Thu nợ / Bán: tổng tiền thực chuyển |
| Từ TK | `from_account` | ref(Tài khoản) | Theo bảng quy tắc §4 |
| Đến TK | `to_account` | ref(Tài khoản) | Theo §4 |
| Hũ | `jar_id` | ref(Hũ) | Bắt buộc với Phân bổ và Chi |
| Danh mục | `category` | text | Thu: Lương, Kinh doanh, Khác. Chi lớn: tự do (Mua xe, Học phí...) |
| Người | `member` | enum(Cài đặt → Thành viên) | Ai tạo ra khoản thu; tuỳ chọn với các loại khác |
| Mã tài sản | `asset_id` | ref(Tài sản) | Mua, Bán, Thu lãi tài sản, Ghi nhận mất vốn, Chi phí đầu tư |
| Số lượng | `quantity` | num | Số chứng chỉ quỹ, chỉ vàng, cổ phiếu... (Mua/Bán) |
| Đơn giá | `unit_price` | vnd | Tuỳ chọn |
| Mã khoản vay | `loan_id` | ref(Khoản vay) | Đi vay, Cho vay, Trả nợ, Thu nợ |
| Phần gốc | `principal` | vnd | Trả nợ/Thu nợ: phần gốc. Bán: giá vốn phần bán ra |
| Phần lãi | `interest` | vnd, **được phép âm** | Trả nợ/Thu nợ: phần lãi. Bán: lãi/lỗ thực hiện |
| Ghi chú | `note` | text | |
| Nguồn nhập | `source` | enum(Tay, Web App, AI, Chuyển đổi) | Để kiểm tra lại dữ liệu |
| Tạo lúc | `created_at` | datetime | Thời điểm ghi |

Ràng buộc:

- `amount > 0`.
- Trả nợ / Thu nợ: `principal + interest = amount`; nếu để trống cả hai thì coi toàn bộ là gốc.
- Bán tài sản: `principal + interest = amount`.
- Các trường bắt buộc thêm theo Loại: cột "Bắt buộc thêm" của §4.

#### 3.4.1 Ghi qua API / AI

Dòng ghi qua API (connector Google Sheets, `scripts/monyz.py`) **không** chạy `onEdit` và **không** bị danh sách chọn
chặn. Vì vậy bên ghi phải tự:

- sinh `Mã GD` kế tiếp: lấy số lớn nhất trong các mã dạng `G\d+` của cột Mã GD, cộng 1, đệm đủ 6 chữ số;
- điền `Tạo lúc` (thời điểm ghi) và `Nguồn nhập` = `AI`;
- ghi theo tên cột, không theo vị trí;
- đọc lại tab **Kiểm tra** (§7.1) sau khi ghi.

### 3.5 Tài sản (`assets`)

| Cột | key | Kiểu | Ghi chú |
|---|---|---|---|
| Mã TS* | `asset_id` | text | Viết hoa không dấu, vd. `CCQ_A`, `VANG_01`, `TG_2501` |
| Tên* | `name` | text | |
| Loại tài sản* | `asset_type` | enum(Tiền gửi, CCQ, Cổ phiếu, Vàng/bạc, Crypto, Bất động sản, Kinh doanh, Bảo hiểm) | Cho vay không phải loại tài sản: nằm ở Khoản vay |
| Lớp tài sản* | `tier` | enum(Bảo vệ, Thu nhập, Tăng trưởng, Rủi ro) | Tháp tài sản |
| Hũ* | `jar_id` | ref(Hũ, chỉ hũ tích luỹ) | Đầu tư hoặc Dự phòng |
| Nơi gửi | `custodian` | text | Ngân hàng, nền tảng, tiệm vàng... |
| Đơn vị | `unit` | text | ccq, chỉ, lượng, cp, coin |
| Ngày mở | `open_date` | date | |
| Kì hạn (tháng) | `term_months` | num | Tiền gửi, bảo hiểm |
| Lãi suất/năm | `rate` | pct | Tiền gửi |
| Ngày đáo hạn | `maturity_date` | date | |
| Trạng thái | `status` | enum(Đang giữ, Đã đóng) | **Tự tính, không nhập tay** (§3.5.1) |
| Mã giá | `price_code` | text | Mã để lấy giá tự động sau này. Trống thì chỉ định giá tay |
| Chu kì định giá (ngày) | `valuation_every_days` | num | Định giá cũ hơn số ngày này thì cảnh báo. Trống: CCQ, Cổ phiếu, Crypto, Vàng/bạc 30; Kinh doanh 90; Bất động sản, Bảo hiểm 180; Tiền gửi không cảnh báo (tự tính lãi) |
| Giá mục tiêu | `target_price` | vnd | Cổ phiếu |
| Giá cắt lỗ | `stop_price` | vnd | Cổ phiếu |
| Ngành | `sector` | text | Cổ phiếu |
| Ghi chú | `note` | text | |

#### 3.5.1 Tài sản chỉ là danh mục mô tả; mọi con số tính ra từ Giao dịch

- Tab Tài sản **không có cột tiền** nào. Vốn còn lại, số lượng, giá trị, lãi/lỗ và trạng thái đều tính theo §5.
- **Trạng thái = Đã đóng** khi và chỉ khi Số lượng còn lại = 0 (tài sản có đơn vị) hoặc Vốn còn lại = 0 (tài sản không có
  đơn vị), sau ít nhất một giao dịch Bán tài sản hoặc Ghi nhận mất vốn. Ngược lại là Đang giữ.
- Muốn "đóng" một tài sản thì ghi giao dịch: bán thu tiền về → Bán tài sản; mất trắng hoặc mất một phần → Ghi nhận mất vốn.
- Báo cáo Cảnh báo (§6.9) đưa lên các mâu thuẫn: định giá = 0 nhưng vẫn Đang giữ; bán nhiều hơn mua; tài sản có giao dịch
  nhưng chưa khai trong tab Tài sản.

### 3.6 Định giá (`valuations`)

| Cột | key | Kiểu | Ghi chú |
|---|---|---|---|
| Ngày* | `date` | date | |
| Mã TS* | `asset_id` | ref(Tài sản) | |
| Số lượng | `quantity` | num | Tuỳ chọn, để đối chiếu |
| Đơn giá | `unit_price` | vnd | |
| Giá trị* | `value` | vnd | Tổng giá trị thị trường tại Ngày |
| Nguồn* | `source` | enum(Tay, zaca, Tự tính) | `zaca` để dành cho giá tự động |
| Ghi chú | `note` | text | |

- Định giá tay áp dụng cho mọi loại tài sản. Bất động sản, kinh doanh, bảo hiểm chỉ cần nhập tay.
- Một tài sản có nhiều dòng; báo cáo lấy dòng mới nhất có Ngày ≤ ngày báo cáo. Cùng ngày có cả dòng Tay và dòng tự động thì
  **dòng Tay được ưu tiên**. Tài sản chưa có dòng nào thì giá trị = vốn còn lại (§5).
- Luôn **thêm dòng mới**, không sửa dòng cũ, để giữ lịch sử. Ví dụ "căn hộ giờ khoảng 3,2 tỷ" → AI thêm một dòng
  Nguồn = Tay, ghi chú "qua AI".

### 3.7 Khoản vay (`loans`)

| Cột | key | Kiểu | Ghi chú |
|---|---|---|---|
| Mã khoản vay* | `loan_id` | text | V001... |
| Chiều* | `direction` | enum(Đi vay, Cho vay) | |
| Đối tác* | `counterparty` | text | Người thân, ngân hàng, công ty tài chính... |
| Nội bộ | `internal` | bool | TRUE khi hũ này vay hũ kia, vd. hũ Đầu tư cho hũ Hưởng thụ vay mua xe. Không tính vào Tổng dư nợ (tự triệt tiêu), báo cáo riêng |
| Ngày vay* | `start_date` | date | |
| Số tiền gốc* | `principal` | vnd | Theo hợp đồng; số giải ngân thực lấy từ Giao dịch |
| Lãi suất/năm | `rate` | pct | Mặc định. Lịch kì vay ghi đè theo từng kì |
| Kì hạn (tháng) | `term_months` | num | Trống = không kì hạn |
| Hình thức trả* | `repayment` | enum(Gốc lãi cuối kì, Gốc lãi hằng tháng, Lãi hằng tháng gốc cuối kì, Linh hoạt) | |
| Mục đích | `purpose` | enum(Đầu tư, Chi tiêu, Kinh doanh, Khác) | Dư nợ đầu tư = khoản đi vay có mục đích Đầu tư |
| Hũ | `jar_id` | ref(Hũ) | Cho vay: hũ bỏ tiền ra. Đi vay nội bộ: hũ cho vay |
| Lớp tài sản | `tier` | enum(Bảo vệ, Thu nhập, Tăng trưởng, Rủi ro) | Chỉ với Cho vay: khoản phải thu được tính vào tháp |
| Ngày đáo hạn | `maturity_date` | date | Trống thì = Ngày vay + Kì hạn |
| Ghi chú | `note` | text | |

### 3.8 Lịch kì vay (`loan_periods`)

| Cột | key | Kiểu | Ghi chú |
|---|---|---|---|
| Mã khoản vay* | `loan_id` | ref(Khoản vay) | |
| Kì* | `period_no` | num | 1, 2... |
| Ngày đến hạn* | `due_date` | date | |
| Lãi suất | `rate` | pct | Ghi đè lãi suất mặc định |
| Gốc phải trả | `principal_due` | vnd | |
| Lãi phải trả | `interest_due` | vnd | Trống thì = dư nợ gốc đầu kì × lãi suất × số tháng của kì / 12 |
| Ghi chú | `note` | text | |

Khoản vay không có Lịch kì vay thì coi là một kì duy nhất: đến hạn ở Ngày đáo hạn (nếu có), lãi = gốc × lãi suất × kì hạn / 12.

### 3.9 Kế hoạch hũ (`jar_plans`)

| Cột | key | Kiểu | Ghi chú |
|---|---|---|---|
| Tháng* | `month` | month | |
| Mã hũ* | `jar_id` | ref(Hũ) hoặc `_THU` | |
| Số tiền kế hoạch | `planned_amount` | vnd | Hoặc điền Tỉ lệ |
| Tỉ lệ thu nhập | `planned_pct` | pct | Số tiền kế hoạch = Tỉ lệ × Thu dự kiến của tháng |
| Thu dự kiến | `expected_income` | vnd | Một giá trị cho cả tháng: ghi ở dòng có Mã hũ = `_THU` |
| Ghi chú | `note` | text | |

### 3.10 Mục tiêu phân bổ (`targets`)

| Cột | key | Kiểu | Ghi chú |
|---|---|---|---|
| Theo* | `dimension` | enum(Lớp tài sản, Loại tài sản) | |
| Giá trị* | `key` | text | Tên lớp hoặc loại tài sản, vd. Bảo vệ, CCQ |
| Tỉ lệ mong muốn* | `target_pct` | pct | Tổng các dòng cùng "Theo" = 100% |

Mặc định của sổ mới: lớp Bảo vệ 40%, Thu nhập 25%, Tăng trưởng 30%, Rủi ro 5%.

## 4. Loại giao dịch và quy tắc Từ / Đến

Ký hiệu: `TK` = tài khoản của sổ; `—` = để trống, nghĩa là bên ngoài sổ.

| Loại | key | Từ TK | Đến TK | Bắt buộc thêm | Ý nghĩa với báo cáo |
|---|---|---|---|---|---|
| Thu | `income` | — | TK | Đến TK, Danh mục | Thu của tháng |
| Phân bổ | `allocate` | TK | TK của hũ (tuỳ chọn) | Từ TK, Hũ | Hũ **tiêu dùng**: tính là chi của nhóm hũ trong tháng, tiền rời khỏi tài sản. Hũ **tích luỹ**: chuyển nội bộ, ghi nhận vốn bỏ thêm vào hũ |
| Chi | `expense` | TK | — | Từ TK, Hũ, Danh mục | Khoản chi lớn. Hũ tiêu dùng đã được Phân bổ đủ trong tháng thì **không cộng chi lần nữa**; chi thẳng khi hũ chưa được phân bổ thì tính vào chi của nhóm hũ |
| Chuyển | `transfer` | TK | TK | Từ TK, Đến TK | Không ảnh hưởng thu chi |
| Mua tài sản | `buy` | TK | — | Mã tài sản | Vốn còn lại của tài sản tăng thêm Số tiền |
| Bán tài sản | `sell` | — | TK | Đến TK, Mã tài sản, Phần gốc, Phần lãi | Vốn còn lại giảm theo Phần gốc; lãi/lỗ thực hiện = Phần lãi |
| Thu lãi tài sản | `yield` | — | TK | Đến TK, Mã tài sản | Lãi tiền gửi, cổ tức, tất toán phần lãi |
| Ghi nhận mất vốn | `write_off` | — | — | Mã tài sản | Số tiền = phần vốn mất. Vốn còn lại giảm; lãi/lỗ thực hiện = −Số tiền |
| Góp vốn chủ | `capital_in` | — hoặc TK ngoài hũ Đầu tư | TK gắn hũ Đầu tư (tuỳ chọn) | Hũ (= Đầu tư) | Vốn chủ bơm thêm vào quỹ đầu tư ngoài phân bổ hằng tháng. Cộng vào **Vốn gốc** (§6.4) |
| Chi phí đầu tư | `invest_fee` | TK | — | Từ TK, Mã tài sản | Phí, thuế, chi phí vận hành |
| Đi vay | `borrow` | — | TK (tuỳ chọn) | Mã khoản vay | Dư nợ gốc tăng. Vay nội bộ: Từ TK = TK của hũ cho vay. Để trống Đến TK khi tiền vay không vào tài khoản nào của sổ (vd. dư nợ đầu kì, vay trả thẳng cho bên bán) |
| Trả nợ | `repay` | TK | — | Mã khoản vay | Dư nợ gốc giảm theo Phần gốc; Phần lãi là chi phí lãi |
| Cho vay | `lend` | TK | — | Mã khoản vay | Khoản phải thu tăng |
| Thu nợ | `collect` | — | TK | Đến TK, Mã khoản vay | Phải thu giảm; Phần lãi là thu nhập lãi |
| Nhận giữ hộ | `hold_in` | — | TK giữ hộ | Đến TK | Chỉ tác động TK có `Giữ hộ cho` |
| Trả giữ hộ | `hold_out` | TK giữ hộ | — | Từ TK | |
| Điều chỉnh | `adjust` | TK hoặc — | — hoặc TK | Ghi chú | Số dư đầu kì, sửa lệch so với thực tế |

"Bắt buộc thêm" là danh sách `MONYZ_TXN_REQUIRED` (Setup.gs), cũng là quy tắc của tab Kiểm tra. Mua, Trả nợ, Cho vay không
bắt buộc Từ TK, Đi vay không bắt buộc Đến TK: để trống khi tài khoản nguồn không theo dõi số dư; khi đó giao dịch chỉ tác động tài sản hoặc khoản vay.

## 5. Công thức nền

Ký hiệu: `d` = ngày báo cáo; Σ chỉ tính giao dịch có `Ngày ≤ d`.

| Đại lượng | Công thức |
|---|---|
| Số dư TK `a` | Σ Số tiền (Đến TK = a) − Σ Số tiền (Từ TK = a). Chỉ hiển thị nếu Theo dõi số dư |
| Vốn còn lại tài sản `s` | Σ Số tiền Mua(s) − Σ Phần gốc Bán(s) − Σ Số tiền Ghi nhận mất vốn(s) |
| Số lượng còn lại `s` | Σ Số lượng Mua − Σ Số lượng Bán |
| Giá trị tài sản `s` | Định giá mới nhất ≤ d. Nếu không có: (a) Tiền gửi có lãi suất → Vốn còn lại × (1 + lãi suất × số ngày từ Ngày mở / 365); (b) loại khác → Vốn còn lại. Tài sản Đã đóng = 0 |
| Lãi chưa thực hiện `s` | Giá trị − Vốn còn lại |
| Lãi đã thực hiện `s` | Σ Phần lãi Bán(s) + Σ Thu lãi tài sản(s) − Σ Chi phí đầu tư(s) − Σ Số tiền Ghi nhận mất vốn(s) |
| Dư nợ gốc khoản vay `v` | Σ Số tiền Đi vay/Cho vay(v) − Σ Phần gốc Trả nợ/Thu nợ(v) |
| Lãi dự kiến `v` | Σ Lãi phải trả của Lịch kì vay; không có lịch thì theo quy tắc §3.8 |
| Lãi đến hạn `v` | Σ Lãi phải trả các kì có Ngày đến hạn ≤ d |
| Lãi đã trả/thu `v` | Σ Phần lãi Trả nợ/Thu nợ(v) |
| Dư nợ lãi `v` | Lãi đến hạn − Lãi đã trả |
| Dư nợ lãi dự kiến `v` | Lãi dự kiến − Lãi đã trả |
| Tình trạng khoản vay | "Đã hoàn thành" nếu Dư nợ gốc = 0 và Dư nợ lãi ≤ 0; ngược lại "Chưa hoàn thành" |
| Tiền giữ hộ | Σ Số dư các TK có Giữ hộ cho (tách theo người) |

Bản cài đặt: `apps_script/library/Reports.gs` (Apps Script) và `scripts/monyz_ref.py` (Python tham chiếu). Cách giải thích
bằng lời cho người dùng: [`skill/monyz/references/cong_thuc.md`](../skill/monyz/references/cong_thuc.md).

## 6. Báo cáo

### 6.1 Tổng tài sản

| Chỉ số | Công thức |
|---|---|
| Vốn đầu tư | Σ Vốn còn lại tài sản hũ Đầu tư + Σ Dư nợ gốc khoản Cho vay hũ Đầu tư |
| Tài sản đầu tư | Σ Giá trị tài sản hũ Đầu tư + phải thu Cho vay hũ Đầu tư + Σ Số dư TK gắn hũ Đầu tư |
| Dư nợ đầu tư | Σ Dư nợ gốc khoản Đi vay, không nội bộ, mục đích = Đầu tư |
| Vốn đầu tư (trừ nợ) | Vốn đầu tư − Dư nợ đầu tư |
| Vốn chủ đầu tư | Tài sản đầu tư − Dư nợ đầu tư |
| Dự phòng | Σ Giá trị tài sản hũ Dự phòng + phải thu Cho vay hũ Dự phòng + Σ Số dư TK gắn hũ Dự phòng |
| Tổng tài sản | Tài sản đầu tư + Dự phòng + Σ Số dư TK khác có Theo dõi số dư (không gồm giữ hộ) |
| Tổng dư nợ | Σ Dư nợ gốc mọi khoản Đi vay, không nội bộ |
| **Tài sản ròng** | Tổng tài sản − Tổng dư nợ |
| D/E tổng | Tổng dư nợ / Tài sản ròng |
| D/E đầu tư | Dư nợ đầu tư / Vốn chủ đầu tư |
| Tiền giữ hộ | Theo §5, hiển thị riêng, không cộng vào chỉ số nào ở trên |
| Dư nợ nội bộ | Σ Dư nợ gốc khoản nội bộ, theo hũ |

### 6.2 Thu chi tháng

Một dòng cho mỗi tháng `m`, theo Tháng tính:

| Cột | Công thức |
|---|---|
| Thu | Σ Thu |
| Chi tiêu / Hưởng thụ / Phát triển / Cho đi | Σ Phân bổ vào hũ tiêu dùng thuộc nhóm đó + Σ Chi thẳng (chưa phân bổ) thuộc nhóm đó |
| Dự phòng / Đầu tư | Σ Phân bổ vào hũ tích luỹ thuộc nhóm đó |
| Trả nợ | Σ Số tiền Trả nợ (không nội bộ), ghi số dương |
| Cần tiết kiệm | Thu × Tỉ lệ tiết kiệm mục tiêu |
| Tỉ lệ chi/thu | Chi tiêu / Thu |
| Tỉ lệ tiết kiệm thực | (Dự phòng + Đầu tư + Σ Phần gốc Trả nợ) / Thu |
| Đạt mục tiêu tiết kiệm | Tỉ lệ tiết kiệm thực ≥ Tỉ lệ tiết kiệm mục tiêu |

### 6.3 Kế hoạch so với thực tế hũ

Một dòng cho mỗi cặp tháng × hũ:

| Cột | Công thức |
|---|---|
| Kế hoạch | Số tiền kế hoạch, hoặc Tỉ lệ thu nhập × Thu dự kiến |
| Thực tế | Σ Phân bổ vào hũ + Σ Chi thẳng gắn hũ (chưa phân bổ) |
| Chênh lệch | Thực tế − Kế hoạch |
| % thực hiện | Thực tế / Kế hoạch |
| Chi lớn đã ghi | Σ Chi gắn hũ (để biết hũ còn lại bao nhiêu sau khoản lớn) |

### 6.4 Dòng tiền đầu tư

- **Theo tháng:** Vốn bỏ thêm = Σ Phân bổ vào hũ Đầu tư + Σ Góp vốn chủ + Σ Chuyển từ TK ngoài hũ Đầu tư vào TK hũ Đầu tư
  − Σ Chuyển từ TK hũ Đầu tư ra TK ngoài hũ Đầu tư.
- **Luỹ kế "Vốn gốc":** Σ Vốn bỏ thêm từ đầu, cộng số dư đầu kì nhập bằng giao dịch Điều chỉnh.

### 6.5 Tăng trưởng

Một dòng cho mỗi tháng, tính tại ngày cuối tháng:

| Cột | Công thức |
|---|---|
| Vốn gốc | Luỹ kế §6.4 |
| Giá trị danh mục | Tài sản đầu tư (§6.1). Tháng thiếu định giá thì đánh dấu "ước tính" |
| Tổng nợ | Dư nợ đầu tư |
| Vốn chủ | Giá trị danh mục − Tổng nợ |
| Chênh lệch | Vốn chủ − Vốn gốc |
| Tỉ suất trên vốn chủ | Chênh lệch / Vốn gốc |
| Số tháng | Số tháng từ Ngày bắt đầu đầu tư |
| Lãi TB năm | Tỉ suất trên vốn chủ / Số tháng × 12 (lãi đơn) |
| CAGR | (Vốn chủ / Vốn gốc)^(12 / Số tháng) − 1 |

### 6.6 Vay nợ

- **Theo khoản:** Mã, Đối tác, Chiều, Ngày vay, Mục đích, Gốc ban đầu, Gốc đã trả, Dư nợ gốc, Lãi dự kiến, Lãi đến hạn, Lãi
  đã trả, Dư nợ lãi, Dư nợ lãi dự kiến, Tổng gốc lãi còn phải trả (= Dư nợ gốc + Dư nợ lãi dự kiến), Kì đến hạn tiếp theo,
  Tình trạng.
- **Theo đối tác:** Σ đi vay, Σ đã trả gốc, Σ còn nợ, Σ cho vay, Σ đã thu, Σ còn phải thu.
- **Tổng:** Tổng đi vay, Tổng đã trả gốc, Tổng dư nợ. Không gồm khoản nội bộ; khoản nội bộ có dòng riêng.

### 6.7 Tháp tài sản và phân bổ

- **Theo lớp:** Giá trị = Σ Giá trị tài sản theo lớp + phải thu Cho vay theo lớp, của cả hũ Đầu tư và Dự phòng. Tỉ lệ = Giá
  trị / Σ Giá trị. Mong muốn lấy từ Mục tiêu phân bổ. Chênh lệch = Mong muốn × Tổng − Giá trị.
- **Theo loại tài sản:** cùng cách tính, thêm "Giá trị mong muốn theo dự kiến" = Mong muốn × Tổng tài sản tài chính dự kiến.
- **Hiệu quả theo loại tài sản:** Vốn còn lại, Giá trị, Lãi chưa thực hiện, Lãi đã thực hiện, % tăng trưởng.

### 6.8 Danh mục đang giữ

Một dòng cho mỗi tài sản Đang giữ: Lớp, Loại, Nơi gửi, Số lượng, Vốn còn lại, Giá trị, Ngày định giá, Lãi chưa thực hiện,
% lãi, Tỉ trọng, Ngày đáo hạn, Cảnh báo. Cổ phiếu thêm: Giá hiện tại (Đơn giá định giá mới nhất), % đạt định giá
= (Giá hiện tại − Giá vốn bình quân) / (Giá mục tiêu − Giá vốn bình quân), Dưới giá cắt lỗ.

### 6.9 Cảnh báo

- **Đáo hạn:** tài sản có Ngày đáo hạn hoặc kì vay có Ngày đến hạn trong Số ngày cảnh báo đáo hạn tới.
- **Định giá cũ:** tài sản Đang giữ có định giá mới nhất cũ hơn Chu kì định giá (§3.5), hoặc chưa từng định giá.
- **Quỹ dự phòng:** Dự phòng / chi tiêu tiêu dùng trung bình 6 tháng < Số tháng quỹ dự phòng mục tiêu.
- **Thiếu dữ liệu:** giao dịch thiếu trường bắt buộc theo §4.
- **Tài sản mâu thuẫn** (§3.5.1).

## 7. Tab tự tính bằng công thức

Hai tab dưới đây tính bằng công thức Sheets, nên **không cần cấp quyền Apps Script**: sổ copy từ template, chỉ ghi qua AI,
vẫn có số để xem và vẫn bắt được dòng sai. `setup()` (menu monyz → Cài đặt / cập nhật cấu trúc sổ) dựng lại công thức theo
vị trí cột hiện có.

### 7.1 Kiểm tra

- `B1` = số dòng lỗi (0 = sổ sạch). `C1` = câu tóm tắt.
- Từ dòng 5: bảng `Tab | Dòng | Mã | Lỗi`, mỗi dòng sai một dòng, các lỗi nối bằng "; ".
- Quy tắc (giống `checkData()` của Apps Script):
  - Giao dịch: thiếu Mã GD, trùng Mã GD, Ngày trống/không phải ngày, Loại không hợp lệ, Số tiền ≤ 0, thiếu trường bắt buộc
    theo Loại (§4), mã Tài khoản / Hũ / Tài sản / Khoản vay chưa khai, Phần gốc + Phần lãi ≠ Số tiền (Trả nợ, Thu nợ khi có
    tách gốc/lãi; Bán tài sản luôn kiểm).
  - Mục tiêu phân bổ: tổng Tỉ lệ mong muốn của một "Theo" ≠ 100%.

### 7.2 Dashboard

- **Dòng 1–24 (công thức):** Tài sản ròng, Tổng tài sản, Tổng dư nợ, D/E tổng, Vốn chủ đầu tư, Dự phòng đủ mấy tháng chi,
  Số dòng lỗi (từ tab Kiểm tra); bảng Số dư tài khoản và Dư nợ đang vay. Tính tới hôm nay theo §5, §6.1. Bảng tính phụ ở
  cột T trở đi.
- **Từ dòng 25 (Apps Script):** thẻ tháng và biểu đồ, ghi lại mỗi lần chọn menu monyz → Cập nhật báo cáo.

## 8. Phiên bản cấu trúc

| Phiên bản | Thay đổi |
|---|---|
| 1 | Cấu trúc ban đầu: 10 tab §2–§4 |
| 2 | Cài đặt thêm khoá `Phiên bản cấu trúc` (`schema_version`); thêm tab Kiểm tra (§7.1); số chính Dashboard bằng công thức (§7.2) |

- Phiên bản của một sổ được ghi ở hai nơi: khoá `Phiên bản cấu trúc` của tab Cài đặt (connector nào cũng đọc được) và
  developer metadata `monyz_schema_version` (Apps Script). Sổ cấu trúc 1 không có khoá ở Cài đặt.
- Bên đọc/ghi so phiên bản của sổ với phiên bản nó hiểu: sổ **mới hơn** → không ghi, báo cập nhật skill / thư viện; sổ
  **cũ hơn** → đề nghị nâng cấp (menu monyz → Nâng cấp cấu trúc dữ liệu, hoặc các bước nâng cấp của skill).

## 9. Chưa có trong phiên bản này

- Nhiều tiền tệ (USD, USDT).
- Giá tự động. Đã để sẵn chỗ: cột `Mã giá` và nguồn `zaca` của Định giá.
- Ngân sách chi tiết theo danh mục trong hũ.
- Đồng bộ giữa các sổ (vd. khoản vay giữa hai người, mỗi người một sổ, phải tự khớp).
