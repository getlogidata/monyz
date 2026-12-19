# Cấu trúc sổ monyz (để kiểm sổ trước khi ghi)

<!-- Sinh bởi scripts/gen_schema_ref.py từ apps_script/library/Setup.gs. Không sửa tay. -->

Skill này hiểu **cấu trúc 2**. Sổ ghi phiên bản ở tab `Cài đặt`, khoá `Phiên bản cấu trúc` (sổ cấu trúc 1 không có khoá này).

Tên tab và tên cột phải **đúng từng chữ** (có dấu). Thứ tự cột không quan trọng: luôn ghép theo tên tiêu đề ở dòng 1. Cột thừa (người dùng tự thêm) thì bỏ qua. `*` = bắt buộc có giá trị.

## 1. Tab và cột bắt buộc phải có

| Tab | Dòng 1 (tiêu đề) phải có đủ các cột |
|---|---|
| Cài đặt | Khoá, Giá trị |
| Hũ | Mã hũ, Tên hũ, Nhóm, Tính chất, Tài khoản mặc định, Tỉ lệ thu nhập mặc định, Đang dùng |
| Tài khoản | Mã TK, Tên, Loại, Hũ, Theo dõi số dư, Giữ hộ cho, Đang dùng |
| Giao dịch | Mã GD, Ngày, Tháng tính, Loại, Số tiền, Từ TK, Đến TK, Hũ, Danh mục, Người, Mã tài sản, Số lượng, Đơn giá, Mã khoản vay, Phần gốc, Phần lãi, Ghi chú, Nguồn nhập, Tạo lúc |
| Tài sản | Mã TS, Tên, Loại tài sản, Lớp tài sản, Hũ, Nơi gửi, Đơn vị, Ngày mở, Kì hạn (tháng), Lãi suất/năm, Ngày đáo hạn, Trạng thái, Mã giá, Chu kì định giá (ngày), Giá mục tiêu, Giá cắt lỗ, Ngành, Ghi chú |
| Định giá | Ngày, Mã TS, Số lượng, Đơn giá, Giá trị, Nguồn, Ghi chú |
| Khoản vay | Mã khoản vay, Chiều, Đối tác, Nội bộ, Ngày vay, Số tiền gốc, Lãi suất/năm, Kì hạn (tháng), Hình thức trả, Mục đích, Hũ, Lớp tài sản, Ngày đáo hạn, Ghi chú |
| Lịch kì vay | Mã khoản vay, Kì, Ngày đến hạn, Lãi suất, Gốc phải trả, Lãi phải trả, Ghi chú |
| Kế hoạch hũ | Tháng, Mã hũ, Số tiền kế hoạch, Tỉ lệ thu nhập, Thu dự kiến, Ghi chú |
| Mục tiêu phân bổ | Theo, Giá trị, Tỉ lệ mong muốn |
| Kiểm tra | (công thức, không ghi) `B1` = số dòng lỗi, bảng lỗi từ dòng 5 |

Tab `Dashboard` và các tab báo cáo do công thức / Apps Script tính: không bắt buộc, không ghi vào.

## 2. Tab Cài đặt (2 cột Khoá | Giá trị)

| Khoá (cột A) | Kiểu | Ghi chú |
|---|---|---|
| Tên sổ* | chữ | Tên hiển thị của sổ (một file = một sổ). |
| Thành viên | chữ | Phân cách bằng dấu phẩy, vd. "An, Bình". Dùng cho dropdown cột Người của Giao dịch. |
| Ngày bắt đầu đầu tư | ngày | Dùng tính số tháng ở báo cáo Tăng trưởng. |
| Tỉ lệ tiết kiệm mục tiêu | tỉ lệ (0,32 = 32%) | "Cần tiết kiệm" = Thu × tỉ lệ này. |
| Số tháng quỹ dự phòng mục tiêu | số | Quỹ dự phòng thấp hơn số tháng chi tiêu này thì cảnh báo. |
| Tổng tài sản tài chính dự kiến | số tiền ≥ 0 | Dùng ở báo cáo Cân đối phân bổ (cột "dự kiến"). |
| Số ngày cảnh báo đáo hạn | số | Tài sản/kì vay đến hạn trong số ngày này thì cảnh báo. |
| Tiền tệ | chữ |  |
| Phiên bản cấu trúc | số | **Hệ thống ghi, AI không sửa.** Tự ghi khi cài đặt / nâng cấp, không sửa tay. AI đọc khoá này để biết sổ ở cấu trúc nào. |

## 3. Cột từng tab

### Hũ

| Cột | Kiểu | Ghi chú |
|---|---|---|
| Mã hũ* | chữ | Mã viết hoa không dấu, vd. THIET_YEU. |
| Tên hũ* | chữ |  |
| Nhóm* | một trong: Chi tiêu, Hưởng thụ, Phát triển, Cho đi, Dự phòng, Đầu tư | Nhóm dùng cho báo cáo Thu chi tháng. |
| Tính chất* | một trong: Tiêu dùng, Tích luỹ | Tiêu dùng: tiền phân bổ vào là đã chi. Tích luỹ: là tài sản, có số dư. |
| Tài khoản mặc định | mã ở tab Tài khoản |  |
| Tỉ lệ thu nhập mặc định | tỉ lệ (0,32 = 32%) | Gợi ý khi lập Kế hoạch hũ. |
| Đang dùng | TRUE/FALSE |  |

Hũ mặc định của sổ mới: `THIET_YEU` Thiết yếu, `CON_CAI` Con cái, `NHA_CUA` Nhà cửa, `SUC_KHOE` Sức khỏe, `HUONG_THU` Hưởng thụ, `DAO_TAO` Đào tạo, `CHO_DI` Cho đi, `DU_PHONG` Dự phòng, `DAU_TU` Đầu tư.

### Tài khoản

| Cột | Kiểu | Ghi chú |
|---|---|---|
| Mã TK* | chữ | Mã viết hoa không dấu, vd. TPBANK, TIEN_MAT. |
| Tên* | chữ |  |
| Loại* | một trong: Ngân hàng, Ví điện tử, Tiền mặt, Tài khoản đầu tư |  |
| Hũ | mã ở tab Hũ | Gắn hũ tích luỹ để số dư được tính vào hũ đó. |
| Theo dõi số dư | TRUE/FALSE | Bỏ tích với tài khoản chỉ dùng chi hũ tiêu dùng (không ghi chi nhỏ nên số dư vô nghĩa). |
| Giữ hộ cho | chữ | Có giá trị = tiền giữ hộ người khác, KHÔNG tính vào tài sản của sổ. |
| Đang dùng | TRUE/FALSE |  |

### Giao dịch

| Cột | Kiểu | Ghi chú |
|---|---|---|
| Mã GD* | chữ | Để trống khi gõ tay: tự sinh G000123. Ghi qua API/AI thì bên ghi tự điền mã kế tiếp. |
| Ngày* | ngày | Ngày tiền thực sự đi hoặc đến. |
| Tháng tính | tháng (ngày mùng 1) | Để trống = tháng của Ngày. Dùng khi khoản thuộc tháng khác (vd. lương tháng 13). |
| Loại* | một trong: Thu, Phân bổ, Chi, Chuyển, Mua tài sản, Bán tài sản, Thu lãi tài sản, Ghi nhận mất vốn, Góp vốn chủ, Chi phí đầu tư, Đi vay, Trả nợ, Cho vay, Thu nợ, Nhận giữ hộ, Trả giữ hộ, Điều chỉnh |  |
| Số tiền* | số tiền ≥ 0 | Luôn > 0. Chiều tiền do Loại quyết định. |
| Từ TK | mã ở tab Tài khoản |  |
| Đến TK | mã ở tab Tài khoản |  |
| Hũ | mã ở tab Hũ | Bắt buộc với Phân bổ và Chi. |
| Danh mục | chữ | Thu: Lương, Kinh doanh, Khác. Chi lớn: tự do. |
| Người | tên trong Cài đặt → Thành viên | Danh sách lấy từ Cài đặt → Thành viên. |
| Mã tài sản | mã ở tab Tài sản |  |
| Số lượng | số |  |
| Đơn giá | số tiền ≥ 0 |  |
| Mã khoản vay | mã ở tab Khoản vay |  |
| Phần gốc | số tiền ≥ 0 | Trả nợ/Thu nợ: phần gốc. Bán: giá vốn phần bán ra. |
| Phần lãi | số tiền (được âm) | Trả nợ/Thu nợ: phần lãi. Bán: lãi/lỗ thực hiện (được phép âm). |
| Ghi chú | chữ |  |
| Nguồn nhập | một trong: Tay, Web App, AI, Chuyển đổi |  |
| Tạo lúc | ngày giờ | Tự ghi. |

### Tài sản

| Cột | Kiểu | Ghi chú |
|---|---|---|
| Mã TS* | chữ | Mã viết hoa không dấu, vd. CCQ_DCDS, VANG_01. |
| Tên* | chữ |  |
| Loại tài sản* | một trong: Tiền gửi, CCQ, Cổ phiếu, Vàng/bạc, Crypto, Bất động sản, Kinh doanh, Bảo hiểm |  |
| Lớp tài sản* | một trong: Bảo vệ, Thu nhập, Tăng trưởng, Rủi ro | Tháp tài sản. |
| Hũ* | mã ở tab Hũ | Chỉ chọn hũ tích luỹ (Đầu tư hoặc Dự phòng). |
| Nơi gửi | chữ |  |
| Đơn vị | chữ | ccq, chỉ, lượng, cp, coin. |
| Ngày mở | ngày |  |
| Kì hạn (tháng) | số |  |
| Lãi suất/năm | tỉ lệ (0,32 = 32%) |  |
| Ngày đáo hạn | ngày |  |
| Trạng thái | một trong: Đang giữ, Đã đóng | Tự tính từ Giao dịch, không nhập tay. |
| Mã giá | chữ | Mã lấy giá tự động sau này. Trống = chỉ định giá tay. |
| Chu kì định giá (ngày) | số | Trống = mặc định theo loại (CCQ/Cổ phiếu/Crypto/Vàng 30, Kinh doanh 90, BĐS/Bảo hiểm 180). |
| Giá mục tiêu | số tiền ≥ 0 |  |
| Giá cắt lỗ | số tiền ≥ 0 |  |
| Ngành | chữ |  |
| Ghi chú | chữ |  |

### Định giá

| Cột | Kiểu | Ghi chú |
|---|---|---|
| Ngày* | ngày |  |
| Mã TS* | mã ở tab Tài sản |  |
| Số lượng | số |  |
| Đơn giá | số tiền ≥ 0 |  |
| Giá trị* | số tiền ≥ 0 | Tổng giá trị thị trường tại Ngày. Thêm dòng mới, không sửa dòng cũ. |
| Nguồn* | một trong: Tay, zaca, Tự tính |  |
| Ghi chú | chữ |  |

### Khoản vay

| Cột | Kiểu | Ghi chú |
|---|---|---|
| Mã khoản vay* | chữ | V001... |
| Chiều* | một trong: Đi vay, Cho vay |  |
| Đối tác* | chữ |  |
| Nội bộ | TRUE/FALSE | Hũ này vay hũ kia: không tính vào Tổng dư nợ. |
| Ngày vay* | ngày |  |
| Số tiền gốc* | số tiền ≥ 0 | Theo hợp đồng; số giải ngân thực lấy từ Giao dịch. |
| Lãi suất/năm | tỉ lệ (0,32 = 32%) |  |
| Kì hạn (tháng) | số | Trống = không kì hạn. |
| Hình thức trả* | một trong: Gốc lãi cuối kì, Gốc lãi hằng tháng, Lãi hằng tháng gốc cuối kì, Linh hoạt |  |
| Mục đích | một trong: Đầu tư, Chi tiêu, Kinh doanh, Khác |  |
| Hũ | mã ở tab Hũ | Cho vay: hũ bỏ tiền ra. Đi vay nội bộ: hũ cho vay. |
| Lớp tài sản | một trong: Bảo vệ, Thu nhập, Tăng trưởng, Rủi ro | Chỉ với Cho vay. |
| Ngày đáo hạn | ngày | Trống = Ngày vay + Kì hạn. |
| Ghi chú | chữ |  |

### Lịch kì vay

| Cột | Kiểu | Ghi chú |
|---|---|---|
| Mã khoản vay* | mã ở tab Khoản vay |  |
| Kì* | số |  |
| Ngày đến hạn* | ngày |  |
| Lãi suất | tỉ lệ (0,32 = 32%) | Ghi đè lãi suất mặc định của khoản vay. |
| Gốc phải trả | số tiền ≥ 0 |  |
| Lãi phải trả | số tiền ≥ 0 | Trống = dư nợ gốc đầu kì × lãi suất × số tháng / 12. |
| Ghi chú | chữ |  |

### Kế hoạch hũ

| Cột | Kiểu | Ghi chú |
|---|---|---|
| Tháng* | tháng (ngày mùng 1) |  |
| Mã hũ* | mã ở tab Hũ hoặc `_THU` | Dòng Thu dự kiến của tháng: chọn _THU. |
| Số tiền kế hoạch | số tiền ≥ 0 | Hoặc điền Tỉ lệ thu nhập. |
| Tỉ lệ thu nhập | tỉ lệ (0,32 = 32%) |  |
| Thu dự kiến | số tiền ≥ 0 | Chỉ ghi ở dòng Mã hũ = _THU. |
| Ghi chú | chữ |  |

### Mục tiêu phân bổ

| Cột | Kiểu | Ghi chú |
|---|---|---|
| Theo* | một trong: Lớp tài sản, Loại tài sản |  |
| Giá trị* | chữ | Tên lớp hoặc loại tài sản, vd. Bảo vệ, CCQ. |
| Tỉ lệ mong muốn* | tỉ lệ (0,32 = 32%) | Tổng các dòng cùng "Theo" phải = 100%. |

## 4. Giao dịch: trường bắt buộc thêm theo Loại

| Loại | Bắt buộc thêm (ngoài Mã GD, Ngày, Loại, Số tiền) |
|---|---|
| Thu | Đến TK, Danh mục |
| Phân bổ | Từ TK, Hũ |
| Chi | Từ TK, Hũ, Danh mục |
| Chuyển | Từ TK, Đến TK |
| Mua tài sản | Mã tài sản |
| Bán tài sản | Đến TK, Mã tài sản, Phần gốc, Phần lãi |
| Thu lãi tài sản | Đến TK, Mã tài sản |
| Ghi nhận mất vốn | Mã tài sản |
| Góp vốn chủ | Hũ |
| Chi phí đầu tư | Từ TK, Mã tài sản |
| Đi vay | Đến TK, Mã khoản vay |
| Trả nợ | Mã khoản vay |
| Cho vay | Mã khoản vay |
| Thu nợ | Đến TK, Mã khoản vay |
| Nhận giữ hộ | Đến TK |
| Trả giữ hộ | Từ TK |
| Điều chỉnh | Ghi chú |

## 5. Cột hệ thống khi ghi qua connector

- `Mã GD` = `G` + 6 chữ số. Lấy số lớn nhất trong các mã dạng `G` + số đang có ở cột Mã GD, cộng 1, đệm số 0 bên trái (vd. `G000085` → `G000086`; sổ trống → `G000001`). Ghi nhiều dòng một lần thì tăng dần.
- `Tạo lúc` = thời điểm ghi. `Nguồn nhập` = `AI`.
- Ghi qua connector thì danh sách chọn **không chặn** giá trị sai: tự kiểm mã có thật trước khi ghi, rồi đọc lại tab `Kiểm tra`.
