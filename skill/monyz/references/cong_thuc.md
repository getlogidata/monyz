# Công thức chỉ số (spec §5, §6) bằng lời

Dùng khi trả lời câu hỏi về số liệu.
- **Ưu tiên đọc tab Báo cáo** nếu file đã có (Apps Script tính sẵn).
- Tab chưa có hoặc cần kiểm lại: tự tính theo các bước dưới, nói rõ "tự tính".
- Bản tham chiếu là `Reports.gs` trong thư viện Apps Script monyz (cùng bộ tính với menu Cập nhật báo cáo).

Ký hiệu: **d** = ngày báo cáo, mặc định là hôm nay. Chỉ cộng giao dịch có Ngày ≤ d. Tên Loại viết đúng như dropdown.

## 1. Đại lượng nền (§5)

| Đại lượng | Cách tính | Ghi chú khi trả lời |
|---|---|---|
| **Số dư tài khoản** | Tổng Số tiền các dòng có Đến TK = tài khoản đó, trừ tổng các dòng có Từ TK = tài khoản đó | Chỉ nói số dư nếu `Theo dõi số dư` = TRUE. Ví chi tiêu (FALSE) không có số dư vì không ghi chi nhỏ |
| **Vốn còn lại của tài sản** | Σ Mua tài sản − Σ Phần gốc của Bán tài sản − Σ Ghi nhận mất vốn | |
| **Số lượng còn lại** | Σ Số lượng Mua − Σ Số lượng Bán | |
| **Giá trị tài sản** | Dòng Định giá mới nhất có Ngày ≤ d. Cùng ngày có cả Tay và zaca thì lấy dòng Tay | Nếu không có dòng định giá: Tiền gửi = Vốn × (1 + lãi suất × số ngày từ Ngày mở / 365); loại khác = Vốn còn lại. Tài sản Đã đóng = 0. Nói rõ ngày định giá |
| **Lãi chưa thực hiện** | Giá trị − Vốn còn lại | |
| **Lãi đã thực hiện** | Σ Phần lãi Bán + Σ Thu lãi tài sản − Σ Chi phí đầu tư − Σ Ghi nhận mất vốn | |
| **Dư nợ gốc khoản vay** | Σ Đi vay (hoặc Cho vay) − Σ Phần gốc của Trả nợ (hoặc Thu nợ) | |
| **Lãi đến hạn** | Σ Lãi phải trả các kì trong Lịch kì vay có Ngày đến hạn ≤ d | Kì trống Lãi phải trả: dư nợ gốc đầu kì × lãi suất kì × số tháng của kì / 12 |
| **Dư nợ lãi** | Lãi đến hạn − Σ Phần lãi đã trả | |
| **Khoản vay không có Lịch kì vay** | Một kì duy nhất, đến hạn ở Ngày đáo hạn. Lãi = gốc × lãi suất × kì hạn / 12 | Thẻ tín dụng, "Linh hoạt": ước lãi tháng = dư nợ × lãi suất/năm / 12 và nói là ước tính |
| **Tiền giữ hộ** | Σ số dư các TK có `Giữ hộ cho`, tách theo người | **Không cộng vào bất kỳ chỉ số nào khác** |

## 2. Tổng tài sản (§6.1)

1. **Tài sản đầu tư** = giá trị các tài sản Đang giữ thuộc hũ Đầu tư + dư nợ các khoản Cho vay từ hũ Đầu tư + số dư các TK gắn hũ Đầu tư.
2. **Dự phòng** = tương tự cho hũ Dự phòng.
3. **Tổng tài sản** = Tài sản đầu tư + Dự phòng + số dư các TK khác đang theo dõi, **trừ TK giữ hộ**.
4. **Tổng dư nợ** = Σ dư nợ gốc các khoản Đi vay **không nội bộ**.
5. **Tài sản ròng** = Tổng tài sản − Tổng dư nợ.
6. Dư nợ đầu tư = dư nợ Đi vay (không nội bộ) có Mục đích = Đầu tư. Vốn chủ đầu tư = Tài sản đầu tư − Dư nợ đầu tư.
7. D/E tổng = Tổng dư nợ / Tài sản ròng. D/E đầu tư = Dư nợ đầu tư / Vốn chủ đầu tư.
8. **Dư nợ nội bộ** (hũ vay hũ) báo riêng.

## 3. Thu chi tháng (§6.2), theo `Tháng tính` (trống thì lấy tháng của Ngày)

- **Thu** = Σ Thu.
- **Chi theo nhóm** (Chi tiêu / Hưởng thụ / Phát triển / Cho đi):
  - Σ Phân bổ vào hũ tiêu dùng của nhóm;
  - cộng Σ Chi **thẳng** gắn hũ nhóm đó. "Thẳng" nghĩa là tháng đó hũ chưa được phân bổ đủ số tiền khoản chi. Khoản chi lớn trả bằng tiền đã phân bổ thì không cộng lần nữa.
- **Dự phòng / Đầu tư** = Σ Phân bổ vào hũ tích luỹ.
- **Trả nợ** = Σ Số tiền Trả nợ, không gồm nợ nội bộ.
- **Tỉ lệ tiết kiệm thực** = (Dự phòng + Đầu tư + Σ Phần gốc Trả nợ) / Thu. So với `Tỉ lệ tiết kiệm mục tiêu` (Cài đặt).
- **Kế hoạch so với thực tế hũ (§6.3):**
  - Kế hoạch = Số tiền kế hoạch, hoặc Tỉ lệ × Thu dự kiến (dòng `_THU`).
  - Thực tế = Phân bổ + Chi thẳng.

## 4. Quỹ dự phòng đủ mấy tháng (§6.9)

- Công thức spec: **Dự phòng (mục 2) / chi tiêu tiêu dùng trung bình 6 tháng gần nhất** (tổng các nhóm Chi tiêu, Hưởng thụ, Phát triển, Cho đi). So với `Số tháng quỹ dự phòng mục tiêu`.
- Có khoản chi bất thường (sửa nhà, mua xe, thường do vay mà chi) thì mẫu số bị đội lên. Khi đó **nêu cả hai số**:
  - (a) theo spec;
  - (b) theo chi thường xuyên = tổng Kế hoạch hũ tiêu dùng của tháng gần nhất (hoặc trung bình các tháng không có khoản bất thường).
  - Lập kế hoạch thì dùng (b), ghi giả định.
- Sổ chưa đủ 6 tháng dữ liệu thì nói rõ đang tính trên bao nhiêu tháng.

## 5. Tháp tài sản (§6.7)

- Giá trị lớp = Σ Giá trị tài sản Đang giữ theo `Lớp tài sản` (cả hũ Đầu tư và Dự phòng) + dư nợ các khoản Cho vay có `Lớp tài sản`.
- **Không gồm** số dư tiền chờ trong TK (vd. TK đầu tư), tiền giữ hộ, nợ nội bộ.
- Tỉ lệ = Giá trị lớp / Tổng. Mong muốn lấy tab Mục tiêu phân bổ (Theo = Lớp tài sản).
- **Chênh lệch = Mong muốn × Tổng − Giá trị.** Dương = đang thiếu (nên rót thêm), âm = đang thừa.
- Theo Loại tài sản cũng tính tương tự nếu tab có dòng Theo = Loại tài sản.

## 6. Cảnh báo cần nhắc khi trả lời (§6.9)

- **Đáo hạn:** tài sản có Ngày đáo hạn, hoặc kì vay có Ngày đến hạn, trong `Số ngày cảnh báo đáo hạn` tới.
- **Định giá cũ:** quá `Chu kì định giá` (mặc định CCQ/Cổ phiếu/Crypto/Vàng 30 ngày, Kinh doanh 90, BĐS/Bảo hiểm 180). Khi đó nói "giá trị theo định giá ngày ...".
- **Quỹ dự phòng** dưới mục tiêu.
- **Thiếu dữ liệu, tài sản mâu thuẫn:** báo, không tự sửa.

## 7. Cách trình bày số

- Đơn vị đồng, dấu chấm ngăn nghìn: `13.375.000 đ`. Trong văn nói có thể làm tròn "13,4 triệu", nhưng bảng thì giữ số đủ.
- Mỗi số kèm nguồn: `(tab Khoản vay V02; Giao dịch G000059, G000075)` hoặc `(tự tính: 46.720.000 − 13.709.375)`.
- Phép tính có giả định (lãi ước tính, giá giữ nguyên) thì đánh dấu "ước tính".
