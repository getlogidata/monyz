# Câu nói → dòng Giao dịch (17 loại)

Nguồn: [cấu trúc dữ liệu](https://github.com/getlogidata/monyz/blob/main/docs/data_model.md) §3.4 (cột), §4 (Loại + quy tắc Từ/Đến TK).

Quy ước trong bảng ví dụ:
- Mã tài khoản/hũ/tài sản/khoản vay lấy theo sổ thử [examples/snapshot_thu.json](../examples/snapshot_thu.json). Sổ thật phải tra mã trong tab tương ứng.
- `—` = để trống (bên ngoài sổ).
- Mọi dòng AI ghi có `Nguồn nhập = AI`. `Mã GD` lấy mã kế tiếp; `Tạo lúc` = lúc ghi.
- Ngày giả định hôm nay là 2026-12-15.

## 1. Bảng tóm tắt quy tắc

| Loại | Từ TK | Đến TK | Bắt buộc thêm | Tín hiệu trong câu nói |
|---|---|---|---|---|
| Thu | — | TK | Danh mục, Người | lương về, thưởng, nhận tiền bán hàng, được cho |
| Phân bổ | TK | TK của hũ (tuỳ chọn) | Hũ | chia lương, bỏ vào hũ, chuyển sang quỹ |
| Chi | TK | — | Hũ, Danh mục | trả học phí, mua tủ lạnh, sửa xe (khoản lớn) |
| Chuyển | TK | TK | | chuyển từ A sang B, rút tiền mặt |
| Mua tài sản | TK (có thể trống) | — | Mã tài sản | mua vàng, mua CCQ, gửi tiết kiệm, góp vốn |
| Bán tài sản | — | TK | Mã TS, Phần gốc, Phần lãi | bán vàng, rút CCQ, tất toán sổ (phần gốc) |
| Thu lãi tài sản | — | TK | Mã tài sản | lãi tiền gửi về, cổ tức, lãi tất toán |
| Ghi nhận mất vốn | — | — | Mã tài sản | mất trắng, công ty giải thể, coi như mất |
| Góp vốn chủ | — hoặc TK ngoài hũ Đầu tư | TK hũ Đầu tư (tuỳ chọn) | Hũ = Đầu tư | bơm thêm vốn vào quỹ đầu tư (ngoài phân bổ tháng) |
| Chi phí đầu tư | TK | — | Mã tài sản | phí giao dịch, thuế bán, phí quản lý |
| Đi vay | — (nội bộ: TK hũ cho vay) | TK (trống nếu tiền vay không vào TK nào, vd. dư nợ đầu kì) | Mã khoản vay | vay ngân hàng, vay người nhà, quẹt thẻ tín dụng |
| Trả nợ | TK | — | Mã khoản vay, Phần gốc, Phần lãi | trả nợ, trả góp, trả thẻ |
| Cho vay | TK | — | Mã khoản vay | cho ai mượn tiền |
| Thu nợ | — | TK | Mã khoản vay, Phần gốc, Phần lãi | được trả nợ, thu lại tiền cho mượn |
| Nhận giữ hộ | — | TK giữ hộ | | nhận tiền giữ giùm |
| Trả giữ hộ | TK giữ hộ | — | | trả lại/rút tiền giữ giùm |
| Điều chỉnh | TK hoặc — | — hoặc TK | Ghi chú | số dư thực tế lệch, nhập số dư đầu kì |

Phân biệt dễ nhầm:
- **Phân bổ vs Chi:** tiền vào **hũ tiêu dùng** (Thiết yếu, Con cái...) bằng Phân bổ là **đã chi** (quyết định Q3); không ghi từng khoản chi nhỏ sau đó. Chỉ ghi `Chi` cho **khoản lớn**, gắn hũ. Nếu khoản lớn trả bằng tiền đã phân bổ (ví chi tiêu), báo cáo không cộng chi lần nữa. Nếu trả thẳng từ TK chưa phân bổ thì tính là chi của nhóm hũ.
- **Phân bổ vs Góp vốn chủ:** tiền đều đặn theo Kế hoạch hũ là Phân bổ. Khoản bơm thêm bất thường vào quỹ đầu tư là Góp vốn chủ.
- **Chuyển vs Phân bổ:** giữa hai TK mà không đổi hũ (rút ATM, chuyển ngân hàng) là Chuyển.
- **Mua tài sản vs Góp vốn chủ:** Mua gắn một tài sản cụ thể. Góp vốn chủ chỉ đưa tiền vào hũ Đầu tư.
- **Quẹt thẻ tín dụng mua đồ lớn:** 2 dòng: Đi vay (khoản vay thẻ) vào TK + Chi từ TK đó. Hoặc hỏi người dùng có muốn theo dõi thẻ như khoản vay không.
- **Giữ hộ:** tiền của người khác (vd. bà ngoại gửi) không phải Thu, không phải Đi vay. Đây là Nhận giữ hộ vào TK có cột `Giữ hộ cho`.
- **Chi chưa rõ hũ:** "đi khám cho con 1,8 triệu" có thể là Sức khỏe hoặc Con cái → hỏi.

## 2. Ví dụ đủ 17 loại

Cột không nêu = để trống.

| # | Câu nói | Loại | Số tiền | Từ TK | Đến TK | Cột khác |
|---|---|---|---|---|---|---|
| 1 | "Lương An về 25 triệu" | Thu | 25.000.000 | — | NH_CHINH | Danh mục=Lương, Người=An |
| 1b | "Thưởng tháng 13 của Bình 18tr, nhận hôm nay" | Thu | 18.000.000 | — | NH_CHINH | Danh mục=Lương, Người=Bình, Tháng tính=2026-12-01 (hỏi nếu không chắc là tháng nào) |
| 2 | "Chia lương theo kế hoạch" | Phân bổ × 9 | theo tab Kế hoạch hũ tháng này | NH_CHINH | TK mặc định của hũ | Hũ=từng hũ. Hiện bảng 9 dòng, xác nhận một lần |
| 3 | "Đóng học phí cho con 6 triệu từ ví chi tiêu" | Chi | 6.000.000 | VI_CHI_TIEU | — | Hũ=CON_CAI, Danh mục=Học phí |
| 4 | "Rút 2 triệu tiền mặt từ ngân hàng" | Chuyển | 2.000.000 | NH_CHINH | TIEN_MAT (tạo TK nếu chưa có) | |
| 5 | "Mua thêm 4 triệu CCQ cổ phiếu" | Mua tài sản | 4.000.000 | CK_DAU_TU | — | Mã TS=CCQ_CP_01, Số lượng nếu biết |
| 6 | "Bán 1 chỉ vàng được 13,5tr, lúc mua 11tr" | Bán tài sản | 13.500.000 | — | NH_CHINH | Mã TS=VANG_01, Số lượng=1, Phần gốc=11.000.000, Phần lãi=2.500.000 |
| 7 | "Sổ tiết kiệm trả lãi 825 nghìn" | Thu lãi tài sản | 825.000 | — | TK_DU_PHONG | Mã TS=TG_DP_01 |
| 8 | "Khoản crypto coi như mất, 3,5 triệu" | Ghi nhận mất vốn | 3.500.000 | — | — | Mã TS=CRYPTO_01. Hỏi: mất hết hay một phần? amount = phần vốn mất |
| 9 | "Bơm thêm 20 triệu tiền thưởng vào quỹ đầu tư" | Góp vốn chủ | 20.000.000 | NH_CHINH | CK_DAU_TU | Hũ=DAU_TU |
| 10 | "Phí chuyển nhượng quỹ 50 nghìn" | Chi phí đầu tư | 50.000 | CK_DAU_TU | — | Mã TS=CCQ_TP_01 |
| 11 | "Quẹt thẻ 15 triệu mua điều hoà" | Đi vay + Chi | 15.000.000 + 15.000.000 | — / NH_CHINH | NH_CHINH / — | Đi vay: Mã khoản vay=V02. Chi: Hũ=NHA_CUA, Danh mục=Điều hoà |
| 11b | "Quỹ đầu tư cho quỹ hưởng thụ mượn 12tr mua xe" | Đi vay (nội bộ) | 12.000.000 | CK_DAU_TU | NH_CHINH | Mã khoản vay = khoản có Nội bộ=TRUE (tạo nếu chưa có) |
| 12 | "Trả ngân hàng kì này 3,52 triệu" | Trả nợ | 3.520.000 | NH_CHINH | — | Mã khoản vay=V01. Gốc/lãi lấy từ Lịch kì vay kì 5: Phần gốc=3.000.000, Phần lãi=520.000. Đưa ra để người dùng đối chiếu sao kê |
| 13 | "Cho em Tư mượn 5 triệu" | Cho vay | 5.000.000 | NH_CHINH | — | Tạo khoản vay mới (Chiều=Cho vay, Hũ bỏ tiền ra, Lớp tài sản) rồi ghi |
| 14 | "Em Tư trả 5,1tr, trong đó 100k tiền lãi" | Thu nợ | 5.100.000 | — | NH_CHINH | Mã khoản vay của em Tư, Phần gốc=5.000.000, Phần lãi=100.000 |
| 15 | "Bà ngoại gửi giữ 20 triệu" | Nhận giữ hộ | 20.000.000 | — | GIU_HO_BA | Ghi chú tuỳ ý |
| 16 | "Bà rút 5 triệu tiền gửi giữ" | Trả giữ hộ | 5.000.000 | GIU_HO_BA | — | |
| 17 | "Tài khoản đầu tư thực tế còn 15,8tr, sổ ghi 16tr" | Điều chỉnh | 200.000 | CK_DAU_TU | — | Ghi chú="Khớp số dư thực tế 15/12, lệch chưa rõ". Hỏi trước: có khoản nào quên ghi không? |

Ví dụ cập nhật định giá (tab **Định giá**, không phải Giao dịch): "vàng giờ 14 triệu một chỉ".
→ Thêm dòng: Ngày=2026-12-15, Mã TS=VANG_01, Số lượng=2 (lấy số lượng còn lại), Đơn giá=14.000.000, Giá trị=28.000.000, Nguồn=Tay, Ghi chú="qua AI".

## 3. Mẫu xem trước và xác nhận

```
Mình sẽ ghi 1 dòng vào tab Giao dịch:

| Ngày | Loại | Số tiền | Từ TK | Mã khoản vay | Phần gốc | Phần lãi | Ghi chú |
|---|---|---|---|---|---|---|---|
| 15/12/2026 | Trả nợ | 3.520.000 | NH_CHINH | V01 (Ngân hàng A) | 3.000.000 | 520.000 | Kì 5 |

Phần gốc/lãi lấy theo tab Lịch kì vay (V01, kì 5). Nếu sao kê khác thì bạn báo số đúng nhé.
Ghi luôn chứ?
```

Sau khi ghi: "Đã ghi G000086. Dư nợ gốc V01 còn 75.000.000 đ (78.000.000 − 3.000.000)."

## 4. Kiểm tra trước khi ghi

- [ ] Loại đúng 1 trong 17 giá trị (viết đúng chính tả như dropdown).
- [ ] Số tiền > 0, số nguyên đồng. "3 triệu rưỡi" = 3.500.000, "800 nghìn/800k" = 800.000, "1 tỏi" = 1.000.000.000.
- [ ] Từ TK / Đến TK đúng quy tắc của Loại; mã có trong tab Tài khoản.
- [ ] Phân bổ/Chi có Hũ; Trả nợ/Thu nợ/Bán có Phần gốc + Phần lãi = Số tiền.
- [ ] Mã tài sản / mã khoản vay đã tồn tại.
- [ ] Không trùng: tìm giao dịch cùng ngày, cùng loại, cùng số tiền; có thì hỏi "đã ghi rồi phải không?".

## 5. Ghi qua connector Google Sheets

Ghi qua connector (API) thì `onEdit` của Apps Script **không chạy** và danh sách chọn **không chặn** giá trị sai. Skill tự làm phần Apps Script vẫn làm khi gõ tay:

**Trước khi ghi**

1. Đã qua bước kiểm sổ đầu phiên (SKILL.md §1.1).
2. Vị trí từng cột lấy từ dòng 1 tab Giao dịch đã đọc ở bước kiểm sổ (theo tên tiêu đề, không giả định thứ tự); không đọc lại.
3. Đọc **ngay trước khi ghi** cột `Mã GD` (lần đầu `'Giao dịch'!A:A` trong lệnh đọc gộp đầu phiên; các lần sau chỉ đọc phần đuôi từ dòng cuối đã biết, vd. `'Giao dịch'!A210:A400`; đọc lại, không dùng số đã đọc từ đầu cuộc chat: người khác có thể vừa ghi thêm). Lần đọc này cho luôn **dòng trống đầu tiên** (mục Chỗ ghi bên dưới). Lấy số lớn nhất trong các mã dạng `G` + chữ số, bỏ qua ô trống và mã khác dạng.
4. Mã mới = số lớn nhất + 1, viết `G` + 6 chữ số, đệm số 0 bên trái: `G000085` → `G000086`; cột trống → `G000001`. Ghi n dòng một lần thì tăng dần `G000086`, `G000087`, … theo đúng thứ tự dòng.

**Giá trị từng ô**

| Cột / kiểu | Gửi lên như thế nào |
|---|---|
| `Mã GD` | Chuỗi mã mới ở bước 4 |
| `Tạo lúc` | Thời điểm ghi, giờ Việt Nam, chuỗi `YYYY-MM-DD HH:MM:SS` |
| `Nguồn nhập` | `AI` |
| Số tiền, Số lượng, Phần gốc, Phần lãi… | **Số** (kiểu number của JSON), không dấu chấm/phẩy ngăn nghìn, không gửi chuỗi `"3.000.000"` hay `"0.4"` (sổ tiếng Việt sẽ hiểu thành chữ) |
| Ngày, Tháng tính | Chuỗi `YYYY-MM-DD` (Tháng tính: ngày mùng 1, vd. `2026-12-01`) |
| Ô đánh dấu | `TRUE` / `FALSE` |
| Ô không dùng | Chuỗi rỗng `""` |
| Công thức | **Không ghi** công thức vào sổ |

Chế độ nhập giá trị: `USER_ENTERED` (để ngày được hiểu là ngày).

**Chỗ ghi: dòng trống đầu tiên, bằng update values (không dùng append).** Áp cho mọi tab (Giao dịch, Tài khoản, Hũ,
Tài sản, Định giá, Khoản vay, Kế hoạch hũ…):

1. Đọc cột A của tab (vd. `'Giao dịch'!A:A`). Dòng ghi đầu tiên = ngay dưới ô cột A **có giá trị** cuối cùng (tab chỉ có
   tiêu đề thì là dòng 2).
2. Ghi n dòng bằng lệnh update values vào đúng vùng đó, vd. `'Giao dịch'!A86:S87`. Các dòng này đang trống ở cột A nên
   không đè dữ liệu nào (ô tích FALSE có sẵn ở dòng trống không tính là dữ liệu).

Vì sao không append: (a) tab trống thì Sheets chèn dòng ngay dưới tiêu đề, dòng mới mang định dạng tiêu đề (nền tối, chữ
đậm, ngày thành số `46375`) và mất danh sách chọn; (b) tab có cột ô tích (Tài khoản, Hũ, Khoản vay) sẵn FALSE tới dòng
1000, append coi cả vùng là bảng và ghi xuống **dòng 1001**. Đã thử cả hai trên bản sao template 2026-12-19.

**Sau khi ghi**

1. **Một** lệnh đọc gộp hai vùng: các dòng vừa ghi và `'Kiểm tra'!A1:D`. Dòng vừa ghi: đúng cột, Số tiền là số (không bị thành chữ), Ngày là ngày.
2. Tab Kiểm tra: `B1` = số dòng lỗi; bảng `Tab | Dòng | Mã | Lỗi` từ dòng 5.
   - Có dòng lỗi mang **Mã GD vừa ghi** → báo người dùng đúng lỗi, đề nghị sửa ngay đúng ô đó (nêu giá trị cũ → mới, chờ xác nhận). Không xoá dòng khi chưa được đồng ý.
   - Lỗi thuộc dòng cũ (có từ trước) → chỉ nhắc một câu, không tự sửa.
   - Không có lỗi của dòng mới → báo đã ghi kèm Mã GD (vd. "Đã ghi G000086, G000087. Đâu vào đấy rồi nha.").
3. Sổ chưa có tab Kiểm tra (cấu trúc 1) → tự rà lại theo §4 và đề nghị nâng cấp sổ.
