# Tạo sổ mới và tìm sổ (trọn trong chat)

Đọc khi: người dùng nói "tạo sổ monyz", "bắt đầu dùng monyz", "lập sổ cho bố mẹ"; **hoặc** muốn ghi/hỏi mà cuộc chat chưa
biết sổ nào (chưa có link). Mục tiêu: người dùng không phải rời khung chat, trừ một lần bấm "Tạo bản sao" ở cách dự phòng.

## 1. Tìm sổ đã có (luôn làm trước, kể cả khi người dùng nói "tạo sổ")

Thử lần lượt, lớp sau đỡ lớp trước:

1. **Bộ nhớ / hướng dẫn Project:** có câu dạng "Sổ monyz của … là <link>" → lấy mã file từ link.
2. **Tìm trong Drive** (connector Google Drive): file Google Sheets có tên chứa `monyz`, bỏ file trong thùng rác, bỏ
   file tên `monyz - Sổ mới` (template gốc) và `monyz - Sổ demo` (sổ mẫu chỉ để xem).
3. **Xác minh từng file tìm được** (cả file lấy từ bộ nhớ): đọc `'Cài đặt'!A1:B20`. Chỉ một file thì dùng luôn lệnh đọc gộp đầu phiên (SKILL.md §1.1, có vùng Cài đặt) làm bước xác minh, không đọc riêng. Đúng là sổ monyz khi có dòng
   `Tên sổ` và `Phiên bản cấu trúc`. Không đạt thì bỏ qua file đó (link nhớ sai thì rơi xuống bước 2).

Kết quả:

| Tìm được | Làm |
|---|---|
| 1 sổ | Người dùng đang ghi/hỏi: nói tên sổ ("Mình thấy sổ **Nhà An**"), dùng luôn. Người dùng đang muốn **tạo sổ mới**: **luôn hỏi** dùng sổ này hay tạo thêm sổ khác (vd. sổ ghi hộ bố mẹ), kèm tình trạng sổ (số giao dịch, tên sổ). Không tự quyết dùng lại. |
| Nhiều sổ | Liệt kê theo `Tên sổ`, hỏi chọn sổ nào. |
| Không có | Hỏi một câu: "Bạn đã có sổ monyz chưa? Có thì dán link vào đây, chưa thì mình tạo sổ mới cho bạn nhé." |
| Không có connector Drive | Hỏi link sổ; người dùng chưa có sổ thì sang §2. |

Sổ chỉ được gọi là **trống** khi cột A tab `Giao dịch` không có dữ liệu từ dòng 2 trở xuống và tab `Tài khoản` chỉ có
`TIEN_MAT`. Phải đọc hai tab này rồi mới nói "sổ còn trống"; đoán theo tên file hay ngày tạo là sai. Kể cả sổ trống, dùng
lại vẫn phải được người dùng đồng ý (người dùng có thể muốn một file riêng).

Sau khi chọn được sổ: kiểm sổ đầu phiên (SKILL.md §1.1) trước khi ghi, như mọi sổ khác.

## 2. Tạo sổ mới

### 2.1 Hỏi (gộp một tin, có gợi ý sẵn)

1. **Tên sổ** (vd. "Nhà An", "Sổ của bố mẹ").
2. **Thành viên** (ai chi tiêu trong sổ, vd. "An, Bình"). Không bắt buộc.
3. **Tài khoản đang dùng**: ngân hàng, ví điện tử nào. Tiền mặt đã có sẵn.
4. **Hũ**: dùng 9 hũ mặc định (Thiết yếu, Con cái, Nhà cửa, Sức khỏe, Hưởng thụ, Đào tạo, Cho đi, Dự phòng, Đầu tư) hay
   bỏ bớt? Mặc định là dùng cả 9.
5. **Thu nhập tháng** (tuỳ chọn, để lập Kế hoạch hũ tháng này). Không muốn nói thì bỏ qua.

Không hỏi dồn thêm. Thiếu câu nào thì dùng mặc định và nói rõ là đã dùng mặc định.

### 2.2 Tạo bản sao template

Template gốc (chia sẻ công khai, chỉ xem):

| | |
|---|---|
| Mã file | `1zK1tosIIZ6wZqA_LLifjUekGRk73VG21WfHveEmiRTk` |
| Link tự tạo bản sao | https://docs.google.com/spreadsheets/d/1zK1tosIIZ6wZqA_LLifjUekGRk73VG21WfHveEmiRTk/copy |

Thử theo thứ tự:

**a. Sao chép hộ:** lệnh sao chép file của connector Drive (`copy_file`), mã file như trên,
tên = `monyz - <Tên sổ>`. Kết quả là file mới trong Drive của người dùng; lấy mã file mới từ kết quả.

**b. Dự phòng** (không có connector Drive, connector từ chối, nền tảng không có lệnh sao chép): gửi

> Bạn bấm link này → **Tạo bản sao** → rồi dán link file mới vào đây giúp mình nhé:
> https://docs.google.com/spreadsheets/d/1zK1tosIIZ6wZqA_LLifjUekGRk73VG21WfHveEmiRTk/copy

Người dùng quên dán link: tìm trong Drive file tên `Bản sao của monyz - Sổ mới` (hoặc `Copy of monyz - Sổ mới`) mới tạo
gần nhất. Ở cách b **không** đổi tên file (connector thường chỉ đổi được file do chính nó tạo); `Tên sổ` ghi ở tab
Cài đặt là đủ.

Sau khi có file: đọc `'Cài đặt'!A1:B20` xác minh như §1 bước 3 (template đúng thì luôn đạt).

### 2.3 Ghi phần cài đặt ban đầu

Sổ vừa sao chép là sổ của người dùng, do chính skill tạo: được sửa các ô mặc định dưới đây mà không cần hỏi lại từng ô
(người dùng đã trả lời ở §2.1). Dùng `USER_ENTERED`; thêm dòng thì ghi vào dòng trống đầu tiên bằng update values, **không append**
(xem [mapping_giao_dich.md](mapping_giao_dich.md) §5).

1. **Cài đặt:** sửa ô Giá trị của `Tên sổ` và `Thành viên` (tìm đúng dòng theo cột Khoá, không giả định số dòng). Không
   sửa `Phiên bản cấu trúc`.
2. **Tài khoản:** thêm mỗi tài khoản một dòng ngay dưới dòng `TIEN_MAT` có sẵn (dòng 3 trở đi). Mã viết hoa không dấu, ngắn
   (`TPBANK`, `MOMO`, `VCB_LUONG`); Loại theo [schema.md](schema.md) (Ngân hàng / Ví điện tử / Tiền mặt / Tài khoản đầu tư);
   `Theo dõi số dư = TRUE`, `Đang dùng = TRUE`. Không gắn Hũ trừ khi người dùng nói rõ tài khoản đó dành cho hũ tích luỹ
   (vd. "tài khoản tiết kiệm dự phòng" → Hũ `DU_PHONG`).
3. **Hũ:** người dùng bỏ hũ nào thì đặt `Đang dùng = FALSE` cho hũ đó (không xoá dòng). Thêm hũ mới khi được yêu cầu.
4. **Kế hoạch hũ** (chỉ khi có thu nhập tháng): dòng `_THU` với Tháng = ngày mùng 1 tháng này (`YYYY-MM-01`) và
   Thu dự kiến = thu nhập; rồi mỗi hũ đang dùng một dòng với Tỉ lệ thu nhập. Chưa có tỉ lệ riêng thì gợi ý một bộ tỉ lệ
   cộng 100%, hiện bảng xem trước và chờ xác nhận như ghi giao dịch.

### 2.4 Kiểm lại và bàn giao

1. Đọc `'Kiểm tra'!B1`: phải là `0`. Khác 0 thì đọc bảng lỗi, sửa đúng ô mình vừa ghi.
2. Báo người dùng, ngắn:
   - link sổ: `https://docs.google.com/spreadsheets/d/<mã file>`;
   - dashboard trên điện thoại: `https://script.google.com/macros/s/AKfycbydaP1IxBRUUP7EYSG8lJrJ0FWoOGPPtuMnlj6bjdUJ2D1NFOtSzxzqHd-CtgZfbiwX/exec?id=<mã file>`
     (lần đầu Google hỏi cấp quyền; không mở cũng không sao, số chính đã có ở tab Dashboard);
   - gợi ý câu nói đầu tiên: "lương về 25tr", "hôm nay đi chợ 300k".
3. **Nhớ sổ** (§3).

## 3. Nhớ sổ cho các cuộc chat sau

1. Claude coi chuyện tài chính là chủ đề nhạy cảm: khi lưu, có thể hiện hộp "Cho phép chủ đề nhạy cảm trong bộ nhớ?".
   Nói trước một câu: "Claude sẽ hỏi cho phép lưu vào bộ nhớ, bạn bấm **Cho phép** để lần sau mình nhớ sổ nhé; Từ chối
   cũng được, mình sẽ tìm sổ trong Drive." Rồi nhờ bộ nhớ của Claude/ChatGPT ghi một câu: "Sổ monyz của <tên người dùng> tên **<Tên sổ>**:
   https://docs.google.com/spreadsheets/d/<mã file>". Nền tảng không có bộ nhớ hoặc đang tắt thì bỏ qua: lần sau §1 bước 2
   (tìm trong Drive) vẫn tìm ra.
2. Người dùng có nhiều sổ (sổ mình + sổ ghi hộ bố mẹ): gợi ý tạo Project "monyz" và dán các link sổ vào hướng dẫn của
   Project, để khỏi phải chọn mỗi lần.
3. Mọi lần sau, link từ bộ nhớ vẫn phải qua bước xác minh ở §1 bước 3 rồi kiểm sổ đầu phiên trước khi ghi.
