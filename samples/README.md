# Bộ dữ liệu mẫu (giả)

Sổ mẫu cho template gốc và file dev (T237). **Toàn bộ là hư cấu**: tên người, đối tác, nơi gửi, giá và số tiền đều bịa, số tròn. Không lấy gì từ `data/` hay `input/`.

## Gia đình hư cấu

- Sổ "Gia đình An Bình (mẫu)", thành viên **An** (lương 40tr/tháng) và **Bình** (lương 30tr/tháng, thêm bán đồ handmade vài tháng). Con là bé **Cốm**, vào lớp 1 năm 2025.
- Bà **Tư** gửi tiền giữ hộ.
- Đối tác bịa: Ngân hàng Hoa Mai, Ngân hàng Bằng Lăng, Cậu Hai, chung cư Hoa Sữa, ví Mây, nền tảng quỹ Sen Vàng, tiệm vàng Kim Lan, quán cà phê Góc Phố, sàn Mèo, Chú Tám.
- Thời gian: 12 tháng, 2025-01 đến 2025-12.

## Dữ liệu phủ những gì

- **10 bảng** theo `docs/data_model.md` v1.2. Header là `key` không dấu, cùng định dạng với `scripts/monyz_ref.py` (`COLUMNS`): utf-8-sig, bool TRUE/FALSE, ngày ISO, cột `type` ghi nhãn tiếng Việt.
- **Đủ 17 loại giao dịch §4:**
  - lương hằng tháng, một khoản thu có `period` khác tháng nhận, thưởng tháng 12;
  - phân bổ 9 hũ đúng theo Kế hoạch hũ (`jar_plans`). Mỗi tháng có dòng `_THU`; tháng 6 hũ Con cái ghi số tiền thay vì tỉ lệ;
  - chi lớn: sửa nhà, học phí, du lịch, tủ lạnh;
  - rút tiền mặt (`transfer`);
  - số dư đầu kì và một lần sửa lệch tiền mặt (`adjust`).
- **Tài sản:**
  - CCQ cổ phiếu mua định kì 6tr/tháng;
  - CCQ trái phiếu mua rồi bán hết, có lãi, có phí bán → Đã đóng;
  - tiền gửi 6 tháng đáo hạn, có lãi → Đã đóng; tiền gửi 12 tháng đang giữ, không định giá tay nên giá trị tự tính theo lãi suất;
  - vàng nhẫn theo chỉ;
  - góp vốn quán cà phê: có phí, có chia lãi, rồi mất vốn (`write_off`) → Đã đóng;
  - căn hộ Hoa Sữa (Bất động sản): ghi vốn đầu kì 2025-01-01, chỉ có một lần định giá nên có cảnh báo định giá cũ;
  - crypto thử nghiệm;
  - góp vốn chủ (`capital_in`) vào hũ Đầu tư.
- **Định giá** cuối tháng cho mọi tài sản đang giữ có giá thị trường. Riêng quán cà phê định giá theo quý.
- **Khoản vay:**
  - V004: vay mua căn hộ ở Ngân hàng Bằng Lăng. Dư nợ 600tr đưa vào sổ ngày 2025-01-01, lịch 120 kì lãi 8,5%;
  - V005: mượn Cậu Hai 40tr, lãi 0%, đã trả 10tr. Đây là khoản dư nợ nhỏ nhất nhưng không phải khoản lãi cao nhất, nên avalanche ra V001 còn snowball ra V005;
  - V001: vay ngân hàng 240tr, 24 kì gốc đều. Kì 1–6 lãi 8%, từ kì 7 lãi 10%. Đã trả 9 kì;
  - V002: cho Chú Tám vay 20tr từ hũ Dự phòng, đã thu một nửa gốc cùng toàn bộ lãi;
  - V003: vay nội bộ (`internal`), hũ Hưởng thụ mượn hũ Dự phòng 10tr, đã trả 5tr, còn nợ 5tr.
- **Tiền giữ hộ:** TK `GIU_HO` có `held_for` là bà Tư. Nhận 50tr (`hold_in`), trả 20tr (`hold_out`).
- **Cho bộ câu hỏi AI** (`docs/eval/questions.md` §3):
  - tháng 12 hũ Nhà cửa vượt kế hoạch vì mua tủ lạnh 12tr;
  - kì vay V001#10 và V004#13 đến hạn trong 30 ngày sau ngày cuối dữ liệu 2025-12-31;
  - tháp tài sản lệch mục tiêu.
- **Mục tiêu phân bổ** theo lớp và theo loại tài sản, mỗi chiều tổng 100%.

## Chạy lại

```bash
python samples/make_samples.py    # sinh lại 10 file CSV (deterministic, chạy lại ra y hệt)
python samples/check_samples.py   # kiểm cột, 17 loại, ràng buộc, tham chiếu, từ cấm, yêu cầu bộ câu hỏi AI + chạy Engine của monyz_ref.py
```

`check_samples.py` trả mã thoát 1 nếu có lỗi. Nếu sửa dữ liệu mẫu thì sửa `make_samples.py`, không sửa tay CSV.
