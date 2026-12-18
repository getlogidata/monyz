# Playbook: kế hoạch 6 tháng và ưu tiên trả nợ

Dùng khi người dùng hỏi:
- "kế hoạch 6 tháng tới";
- "dư tiền thì làm gì";
- "nợ nào trả trước", "có nên trả trước hạn không";
- "bao giờ hết nợ", "quỹ dự phòng bao giờ đủ".

Công thức xem [cong_thuc.md](cong_thuc.md). Phần đầu tư theo tháp xem [playbook_phan_bo_thap.md](playbook_phan_bo_thap.md).

Nguyên tắc: **mọi số lấy từ sổ hoặc tính ra từ sổ, có nguồn**. Cái gì không có trong sổ thì là **giả định**, phải ghi rõ và để người dùng sửa.

## Bước 1. Đọc dữ liệu

1. **Cài đặt:**
   - `Tỉ lệ tiết kiệm mục tiêu`;
   - `Số tháng quỹ dự phòng mục tiêu` (gọi là N; trống thì giả định 6 và nói rõ);
   - `Số ngày cảnh báo đáo hạn`.
2. **Kế hoạch hũ** của tháng gần nhất:
   - Thu dự kiến (dòng `_THU`);
   - số tiền từng hũ, tách hũ tiêu dùng / hũ tích luỹ (cột Tính chất ở tab Hũ).
3. **Thu chi 3–6 tháng gần nhất** (§6.2): Thu, chi theo nhóm, Trả nợ, tỉ lệ tiết kiệm thực. Đánh dấu khoản chi bất thường (Chi thẳng lớn).
4. **Số dư hiện tại:**
   - TK thường (tiền nhàn rỗi);
   - Dự phòng (§6.1);
   - tiền chờ trong TK hũ Đầu tư.
   Loại TK giữ hộ.
5. **Nợ:**
   - Mọi Khoản vay Đi vay còn dư nợ: dư nợ gốc, lãi suất **theo kì** (Lịch kì vay ghi đè lãi suất mặc định, vd. hết ưu đãi), hình thức trả, kì đến hạn tiếp theo, ngày đáo hạn.
   - Tách riêng nợ **nội bộ**.
6. **Cảnh báo** đáo hạn trong 30 ngày (tiền gửi đáo hạn, kì vay).

## Bước 2. Dòng tiền dự kiến mỗi tháng

```
Dư ra/tháng = Thu dự kiến
            − Σ Kế hoạch hũ (cả tiêu dùng và tích luỹ)
            − Σ trả nợ theo lịch (gốc + lãi từng kì, theo Lịch kì vay; thẻ/linh hoạt: mức đang trả hằng tháng)
            − trả nợ nội bộ đều đặn (nếu có)
```

- Tính **từng tháng** vì lãi đổi theo kì (dư nợ giảm, lãi suất thả nổi).
- Giả định mặc định:
  - thu nhập và Kế hoạch hũ giữ như tháng gần nhất;
  - giá tài sản không đổi;
  - không có khoản chi bất thường.
- So với lịch sử: nếu 3–6 tháng gần đây thực tế khác kế hoạch nhiều thì dùng số thực tế và nói rõ.
- **Tiền nhàn rỗi một lần** = số dư TK thường − **đệm** (giả định mặc định: giữ lại khoản sắp phải trả trong ~2 tháng tới, ví dụ nợ đáo hạn, tối thiểu ~10–20% chi tháng). Không bao giờ dùng tiền giữ hộ.

## Bước 3. Thứ tự ưu tiên mặc định

Đây là giả định của playbook. Người dùng muốn khác thì làm theo người dùng.

| Bậc | Việc | Điều kiện xong |
|---|---|---|
| B1 | Đệm khẩn cấp tối thiểu | Dự phòng ≥ 1 tháng chi thường xuyên |
| B2 | Trả nhanh **nợ đắt**: lãi ≥ 15%/năm (thẻ tín dụng, vay app, vay tiêu dùng lãi cao) | Hết nợ đắt |
| B3 | Đầy quỹ dự phòng đến N tháng chi thường xuyên | Dự phòng ≥ N × chi thường xuyên |
| B4 | **Nợ vừa** (khoảng 8–15%/năm): trả theo lịch; dư thì so sánh trả trước với đầu tư | Lãi nợ > lợi suất an toàn (lãi tiền gửi) thì nghiêng về trả trước, sau khi hỏi phí trả trước hạn |
| B5 | **Nợ rẻ** (< 8%, người thân): trả theo lịch/thoả thuận, để sẵn tiền trước ngày đáo hạn | |
| B6 | Đầu tư theo tháp (playbook tháp) | |

Ngưỡng 8% và 15% là mặc định, nêu rõ trong câu trả lời.

Lưu ý:
- **Hũ Đầu tư theo kế hoạch** vẫn rót đều ở B3–B5 để giữ thói quen.
- Đang ở B2 thì **đề xuất** (không tự quyết):
  - tạm giảm hũ Đầu tư sang trả nợ đắt;
  - **không mua thêm lớp Rủi ro** cho tới khi xong B3.

## Bước 4. Nợ: avalanche (mặc định) hay snowball

- **Avalanche (mặc định):** dồn tiền trả thêm vào khoản **lãi suất cao nhất trước**.
  - Dùng lãi suất **của kì đang/sắp áp dụng** trong Lịch kì vay, không chỉ lãi suất mặc định của khoản vay.
  - Khoản sắp hết ưu đãi thì nêu ngày lãi tăng.
  - Các khoản khác trả mức tối thiểu/theo lịch.
- **Snowball:** dồn vào khoản **dư nợ nhỏ nhất trước**. Dùng khi người dùng nói cần động lực, nhiều khoản lặt vặt, muốn "xoá bớt đầu nợ".
- **Luôn nêu số tiền lãi tiết kiệm được.** Mô phỏng theo tháng với **cùng một ngân sách trả nợ** cho cả ba cách:
  - (0) không trả thêm;
  - (A) avalanche;
  - (S) snowball.
  Báo tổng lãi mỗi cách, chênh lệch A so với S và so với (0), và tháng hết từng khoản.
- Mỗi tháng của mô phỏng:
  - lãi = dư nợ × lãi suất kì / 12;
  - trả lãi đến hạn trước, phần còn lại trả gốc theo thứ tự ưu tiên.
  Khoản "gốc lãi cuối kì" thì lãi cộng dồn, trả lúc tất toán.
- Giả định cần nêu:
  - trả trước hạn có thể **mất phí** (vay ngân hàng);
  - với người thân, lãi có thể tính theo thời gian thực hoặc cố định (hỏi);
  - thẻ tín dụng: lãi tính trên dư nợ sao kê, số thật theo sao kê.
- **Nợ nội bộ** (hũ vay hũ) không xếp chung. Đây là cam kết trả lại hũ cho vay (thường là hũ Đầu tư/Dự phòng): giữ lịch trả đều, nêu riêng.

## Bước 5. Lập bảng 6 tháng

Một dòng mỗi tháng (tháng sau tháng hiện tại, hoặc gồm phần còn lại của tháng này nếu có việc cần làm ngay):

| Tháng | Thu dự kiến | Hũ tiêu dùng | Dự phòng | Đầu tư | Trả nợ theo lịch | Trả thêm / dồn quỹ | Dự phòng luỹ kế (tháng chi) | Dư nợ cuối tháng | Ghi chú |
|---|---|---|---|---|---|---|---|---|---|

- Ghi việc **một lần** (trả hết thẻ, tái tục sổ đáo hạn) vào cột Ghi chú của tháng đó.
- Kết thúc bảng: trạng thái sau 6 tháng: hết nợ đắt chưa, quỹ dự phòng bao nhiêu tháng, tổng dư nợ, khoản nào sắp đáo hạn ngay sau 6 tháng.
- Đề xuất **thay đổi Kế hoạch hũ** (nếu có) ghi thành danh sách cụ thể: hũ, tháng, số cũ → số mới. **Không tự sửa tab Kế hoạch hũ**; hỏi người dùng có muốn ghi không.

## Mẫu câu trả lời

```
**Tóm tắt:** <1–3 câu: việc làm ngay, mục tiêu 6 tháng, kết quả dự kiến>

**Số liệu hiện tại** (ngày <d>, nguồn: <tab>)
- Thu dự kiến: ... ; Kế hoạch hũ: tiêu dùng ..., Dự phòng ..., Đầu tư ...
- Tiền nhàn rỗi: ... (TK ...), Dự phòng: ... = ... tháng chi thường xuyên (mục tiêu N)
- Nợ: <bảng Khoản | Dư nợ gốc | Lãi suất kì này → kì sau | Trả hằng tháng | Đáo hạn>
- Nợ nội bộ (riêng): ...

**Thứ tự ưu tiên** <B1…B6 đã/đang/chưa đạt>

**Kế hoạch 6 tháng** <bảng bước 5>

**Lãi tiết kiệm** <avalanche vs snowball vs không trả thêm, nếu có trả nợ>

**Giả định** <gạch đầu dòng>

**Việc cần bạn xác nhận** <đổi Kế hoạch hũ? ghi giao dịch trả nợ?>

_Đây là gợi ý dựa trên số liệu trong sổ và các giả định nêu trên, không phải tư vấn tài chính chuyên nghiệp. Hãy kiểm lại với hợp đồng/sao kê và cân nhắc hoàn cảnh riêng trước khi quyết định._
```

Câu hỏi hẹp "nợ nào trả trước" thì rút gọn còn:
- bảng nợ;
- thứ tự avalanche / snowball;
- lãi tiết kiệm;
- giả định;
- câu miễn trừ.

## Không làm

- Không khuyên vay thêm để đầu tư, không khuyên sản phẩm/mã cụ thể ngoài những gì sổ đang có.
- Không dùng tiền giữ hộ, không tính nợ nội bộ vào tổng dư nợ.
- Không bỏ qua lãi suất thả nổi trong Lịch kì vay.
- Không đưa kết quả mô phỏng như chắc chắn: luôn có "ước tính" + giả định.
