# 3 câu trả lời mẫu (dữ liệu thử)

Dữ liệu:
- [snapshot_thu.json](snapshot_thu.json), sổ **hư cấu** "Gia đình An - Bình", ngày báo cáo **2026-12-15**.
- 84 giao dịch G000001–G000084, tab Báo cáo trống (`reports: {}`), nên mọi số đều **tự tính** theo [cong_thuc.md](../references/cong_thuc.md).
- Ba câu độc lập, cùng tính trên snapshot gốc (câu 1 ghi xong thì câu 2, 3 không tính dòng mới).

Số liệu nền dùng chung (tự tính theo [cong_thuc.md](../references/cong_thuc.md), đã đối chiếu với `Reports.gs`):

| Chỉ số | Giá trị | Cách tính / nguồn |
|---|---|---|
| Số dư NH_CHINH | 46.720.000 | Σ Đến TK − Σ Từ TK |
| Số dư TK_DU_PHONG | 40.000.000 | 20.000.000 đầu kì (G000002) + 5 × 4.000.000 Phân bổ |
| Số dư CK_DAU_TU (tiền chờ) | 16.000.000 | |
| TK giữ hộ GIU_HO_BA | 20.000.000 | G000038, **không tính vào tài sản** |
| TG_DP_01 (tiền gửi dự phòng) | 30.754.932 | 30.000.000 × (1 + 5,5% × 167/365), chưa có định giá → tự tính lãi |
| Dự phòng | 70.754.932 | 30.754.932 + 40.000.000 |
| Tài sản đầu tư | 122.600.000 | Vàng 27.000.000 + CCQ trái phiếu 25.600.000 + CCQ cổ phiếu 50.500.000 + Crypto 3.500.000 (định giá 30/11) + tiền chờ 16.000.000 |
| Tổng tài sản | 240.074.932 | 122.600.000 + 70.754.932 + 46.720.000 |
| Tổng dư nợ (không nội bộ) | 101.375.000 | V01 78.000.000 + V02 13.375.000 + V03 10.000.000 |
| Tài sản ròng | 138.699.932 | 240.074.932 − 101.375.000 |
| Nợ nội bộ V04 | 9.000.000 | 12.000.000 (G000023) − 3 × 1.000.000; hũ Hưởng thụ nợ hũ Đầu tư, báo riêng |
| Chi thường xuyên/tháng | 24.000.000 | Kế hoạch hũ T12: 12 + 5 + 2 + 1 + 2 + 1 + 1 triệu (7 hũ tiêu dùng) |

---

## Câu 1: Ghi giao dịch bằng lời

**Người dùng:** "Hôm nay trả Cô Hoa 2 triệu, với lại bà ngoại rút 5 triệu tiền gửi giữ."

**Claude (lượt 1):**

> Mình hiểu là 2 giao dịch:
>
> 1. **Trả nợ** khoản **V03 (Cô Hoa)**. Tab Khoản vay: dư nợ gốc 10.000.000 đ, lãi 6%/năm, hình thức *Gốc lãi cuối kì*, đáo hạn 10/08/2027.
> 2. **Trả giữ hộ** từ tài khoản **GIU_HO_BA** (giữ hộ Bà ngoại), số dư hiện tại 20.000.000 đ.
>
> Cho mình hỏi 2 điều:
> - Khoản trả Cô Hoa 2 triệu **chuyển từ tài khoản nào** (Ngân hàng chính NH_CHINH?) và **có phần lãi không**?
>   - Khoản này là gốc lãi cuối kì, nên nếu trả trước một phần thì thường **toàn bộ là gốc**.
>   - Lãi cộng dồn tới hôm nay ước tính 208.767 đ (10.000.000 × 6% × 127 ngày / 365). Đây chỉ là ước tính, tuỳ thoả thuận với Cô Hoa.
> - 5 triệu của bà rút ra từ TK giữ hộ, đúng chứ?

**Người dùng:** "Toàn gốc, chuyển từ ngân hàng chính. Bà rút đúng rồi."

**Claude (lượt 2):**

> Mình sẽ ghi 2 dòng vào tab **Giao dịch**:
>
> | Mã GD | Ngày | Loại | Số tiền | Từ TK | Đến TK | Mã khoản vay | Phần gốc | Phần lãi | Ghi chú | Nguồn nhập |
> |---|---|---|---|---|---|---|---|---|---|---|
> | G000085 | 15/12/2026 | Trả nợ | 2.000.000 | NH_CHINH | | V03 | 2.000.000 | 0 | Trả trước một phần, toàn gốc | AI |
> | G000086 | 15/12/2026 | Trả giữ hộ | 5.000.000 | GIU_HO_BA | | | | | Bà ngoại rút | AI |
>
> Ghi luôn chứ?

**Người dùng:** "Ok."

**Claude (lượt 3):** thêm 2 dòng vào dòng trống đầu tiên của tab Giao dịch qua connector:
- ghép cột theo dòng tiêu đề;
- `Tạo lúc` = thời điểm ghi;
- đọc lại 2 dòng vừa ghi để kiểm.

> Đã ghi **G000085** và **G000086**.
> - Dư nợ gốc **V03 (Cô Hoa)**: 10.000.000 − 2.000.000 = **8.000.000 đ**. Lãi vẫn tính đến ngày tất toán 10/08/2027.
> - Ngân hàng chính **NH_CHINH**: 46.720.000 − 2.000.000 = **44.720.000 đ**.
> - Tiền giữ hộ Bà ngoại (**GIU_HO_BA**): 20.000.000 − 5.000.000 = **15.000.000 đ**. Khoản này không tính vào tài sản của sổ.

Điểm skill được kiểm qua câu này:
- một câu nói sinh ra 2 Loại;
- tra mã theo tên ("Cô Hoa" → V03, "bà ngoại" → TK có `Giữ hộ cho = Bà ngoại`);
- hỏi tài khoản và cách tách gốc/lãi; số lãi gợi ý được đánh dấu "ước tính";
- xem trước rồi chờ xác nhận mới ghi; `Nguồn nhập = AI`; Mã GD kế tiếp sau G000084;
- báo lại số dư và dư nợ bị ảnh hưởng.

---

## Câu 2: "Nợ nào nên trả trước?"

**Claude:**

> **Tóm tắt:** Nên trả **thẻ tín dụng (V02) trước**: lãi 30%/năm, cao hơn hẳn V01 (8%, lên 11,5% từ tháng 3) và V03 (6%).
> - Tiền nhàn rỗi ở Ngân hàng chính đủ trả hết thẻ ngay kì sao kê 20/12.
> - So với chỉ trả tối thiểu, cách này tiết kiệm khoảng **1,29 triệu tiền lãi trong 7 kì** tới. So với cách snowball, tiết kiệm khoảng **474 nghìn**.
>
> **Các khoản nợ** (ngày 15/12/2026; nguồn: tab Khoản vay, Lịch kì vay, Giao dịch)
>
> | Khoản | Dư nợ gốc | Lãi suất | Cách trả | Ghi chú |
> |---|---|---|---|---|
> | V02 Thẻ tín dụng F | 13.375.000 | **30%/năm** | Linh hoạt, đang trả 2.000.000/tháng (G000071) | 15.000.000 (G000054) − 1.625.000 gốc |
> | V01 Ngân hàng A | 78.000.000 | 8% đến kì 6 (05/02/2027) → **11,5% từ kì 7 (05/03/2027)** | 3.000.000 gốc + lãi mỗi tháng | 90.000.000 (G000020) − 4 kì × 3.000.000 |
> | V03 Cô Hoa | 10.000.000 | 6%/năm | Gốc lãi cuối kì, đáo hạn 10/08/2027 | G000022 |
> | *V04 nội bộ: hũ Hưởng thụ nợ hũ Đầu tư* | *9.000.000* | *0%* | *1.000.000/tháng* | *Không tính vào tổng nợ, không xếp hạng* |
>
> Tổng dư nợ: **101.375.000 đ**.
>
> **Thứ tự**
> - **Avalanche** (lãi cao trước, khuyên dùng): V02 (30%) → V01 (11,5% từ tháng 3) → V03 (6%).
> - **Snowball** (nợ nhỏ trước, nếu bạn muốn "xoá bớt đầu nợ" cho có động lực): V03 (10 triệu) → V02 (13,4 triệu) → V01 (78 triệu).
>
> **Tiền lãi theo từng cách.** Ước tính trên cùng ngân sách: trả thêm một lần 13.375.000 đ vào 20/12/2026 (lấy từ NH_CHINH đang có 46.720.000 đ), cộng 2.000.000 đ/tháng như đang trả thẻ. Tính 7 kì, từ 20/12/2026 đến 20/06/2027. V01 vẫn trả theo lịch, giống nhau ở cả ba cách.
>
> | Cách | Lãi thẻ V02 | Lãi Cô Hoa V03 | Tổng lãi | Hết nợ thẻ + Cô Hoa |
> |---|---|---|---|---|
> | Chỉ trả tối thiểu thẻ (để tiền nằm yên) | 1.428.812 | 350.000 | **1.778.812** | Sau 7 kì thẻ vẫn còn 803.812 |
> | Snowball: 10 triệu trả hết Cô Hoa, 3,375 triệu trả thêm thẻ | 916.923 | 50.000 | **966.923** | Kì 20/05/2027 |
> | **Avalanche: trả hết thẻ 20/12** (13.375.000 gốc + 334.375 lãi kì), phần còn lại và 2 triệu/tháng trả dần Cô Hoa | 334.375 | 158.359 | **492.734** | Kì 20/05/2027 |
>
> - Avalanche tiết kiệm **1.286.078 đ** so với trả tối thiểu (1.778.812 − 492.734).
> - Avalanche tiết kiệm **474.189 đ** so với snowball (966.923 − 492.734).
> - Lãi thẻ mỗi kì = dư nợ × 30% / 12. Kì 20/12: 13.375.000 × 2,5% = 334.375.
>
> **Giả định**
> - Lãi thẻ tính trên dư nợ, 30%/năm, theo tab Khoản vay V02. Số thật theo sao kê ngân hàng.
> - Cô Hoa đồng ý trả trước và tính lãi theo thời gian thực (6%/năm trên dư gốc). Nếu cô tính lãi cố định cả năm (600.000 đ) thì trả sớm Cô Hoa không bớt được lãi, và snowball còn kém hơn.
> - Thu nhập và Kế hoạch hũ giữ như tháng 12. Không dùng 20.000.000 đ giữ hộ Bà ngoại (GIU_HO_BA).
> - Trả trước V01 (ngân hàng) có thể mất phí. Sau khi hết thẻ, nên hỏi phí trước khi cân nhắc trả thêm V01, vì lãi V01 lên 11,5% từ 05/03/2027.
> - Nợ nội bộ V04 cứ trả đều 1.000.000/tháng về hũ Đầu tư như đang làm.
>
> Bạn có muốn mình ghi luôn giao dịch **Trả nợ V02 13.709.375 đ** (gốc 13.375.000, lãi 334.375) vào ngày 20/12 không? Bạn đối chiếu số lãi với sao kê trước nhé.
>
> _Đây là gợi ý dựa trên số liệu trong sổ và các giả định nêu trên, không phải tư vấn tài chính chuyên nghiệp. Hãy kiểm lại với hợp đồng/sao kê và cân nhắc hoàn cảnh riêng trước khi quyết định._

Phép tính (kiểm bằng Python):
- **Avalanche**, kì 0: tiền có 13.375.000 + 2.000.000 = 15.375.000.
  - Trả lãi thẻ 334.375 + gốc thẻ 13.375.000.
  - Còn 1.665.625 trả Cô Hoa → dư nợ Cô Hoa 8.334.375.
  - Các kì sau trả Cô Hoa 2.000.000/kì: 6.334.375 → 4.334.375 → 2.334.375 → 334.375 → 0 (kì 5).
  - Lãi Cô Hoa = Σ dư × 0,5% = 158.359.
- **Snowball**, kì 0: trả hết Cô Hoa 10.000.000, lãi kì 50.000.
  - Thẻ: lãi 334.375, trả 5.375.000 → dư 8.334.375.
  - Lãi các kì sau: 208.359, 163.568, 117.658, 70.599, 22.364; hết ở kì 5.
  - Tổng lãi thẻ 916.923.
- **Tối thiểu:** thẻ trả 2.000.000/kì trong 7 kì, tổng lãi 1.428.812, còn dư 803.812. Lãi Cô Hoa = 10.000.000 × 6% × 7/12 = 350.000.

---

## Câu 3: "Lập kế hoạch 6 tháng tới cho nhà mình"

**Claude:**

> **Tóm tắt**
> - **Tháng 12:** trả hết thẻ tín dụng V02 bằng tiền nhàn rỗi ở Ngân hàng chính; chuyển 22.010.625 đ sang quỹ Dự phòng.
> - **Tháng 1–6/2027:** giữ nguyên Kế hoạch hũ, dồn toàn bộ phần dư (~5,3–5,5 triệu/tháng) vào Dự phòng. Tiền hũ Đầu tư (5 triệu/tháng) rót vào lớp **Thu nhập** và **Bảo vệ** đang thiếu.
> - **Kết quả dự kiến cuối tháng 6/2027:**
>   - hết nợ đắt;
>   - quỹ dự phòng **≈ 6,2 tháng chi** (đạt mục tiêu 6 tháng);
>   - tổng dư nợ giảm từ 101.375.000 còn **70.000.000 đ**.
>
> **Số liệu hiện tại** (15/12/2026, tự tính từ snapshot, tab Báo cáo chưa có)
> - **Cài đặt:** tỉ lệ tiết kiệm mục tiêu 30%; quỹ dự phòng mục tiêu 6 tháng; cảnh báo đáo hạn 30 ngày.
> - **Kế hoạch hũ T12:**
>   - thu dự kiến 43.000.000 (An 25 tr + Bình 18 tr);
>   - hũ tiêu dùng 24.000.000; Dự phòng 4.000.000; Đầu tư 5.000.000;
>   - tổng phân bổ 33.000.000.
> - **Thu chi 5 tháng (T8–T12):**
>   - thu đều 43.000.000/tháng;
>   - tỉ lệ tiết kiệm thực: T9 27,9%, T10 27,9%, T11 31,7%, T12 27,9%. Hơi dưới mục tiêu 30%: cần 12.900.000/tháng, đang 12.000.000 (Dự phòng 4 tr + Đầu tư 5 tr + gốc V01 3 tr).
>   - Chi bất thường: T8 sửa nhà 90.000.000 + xe máy 12.000.000; T10 điều hoà + tủ lạnh 15.000.000. Đều là tiền vay mà chi.
> - **Quỹ dự phòng:** 70.754.932 (TG_DP_01 30.754.932 + TK_DU_PHONG 40.000.000).
>   - Theo công thức spec (chia trung bình chi tiêu 5 tháng 47.400.000, có cả các khoản bất thường): **1,49 tháng**.
>   - Theo chi thường xuyên 24.000.000: **2,95 tháng**.
>   - Kế hoạch dùng số thứ hai.
> - **Tiền nhàn rỗi:** NH_CHINH 46.720.000 (trong đó có 10.000.000 vay Cô Hoa chưa dùng). Tiền chờ trong CK_DAU_TU 16.000.000.
> - **Nợ:** V02 thẻ 13.375.000 @30%; V01 ngân hàng 78.000.000 @8% → 11,5% từ 05/03/2027; V03 Cô Hoa 10.000.000 @6%, đáo hạn 10/08/2027. Nợ nội bộ V04 9.000.000.
> - **Cảnh báo:** sổ tiết kiệm **TG_DP_01 đáo hạn 01/01/2027** (trong 30 ngày tới).
>
> **Thứ tự ưu tiên**
> - B1 đệm 1 tháng: **đạt** (2,95 tháng).
> - B2 nợ đắt (thẻ 30%): **làm ngay tháng 12**.
> - B3 dự phòng 6 tháng (cần 144.000.000): **làm T1–T6**.
> - B4 V01 (11,5% từ tháng 3): trả theo lịch, xét trả trước sau tháng 6.
> - B5 Cô Hoa: để sẵn tiền đáo hạn.
> - B6 đầu tư theo tháp: giữ 5 triệu/tháng, **chưa thêm lớp Rủi ro** cho tới khi xong B3.
>
> **Việc làm trong tháng 12/2026**
> 1. 20/12: trả hết thẻ V02: **13.709.375** (gốc 13.375.000 + lãi kì ước tính 334.375).
> 2. 25/12: hũ Hưởng thụ trả hũ Đầu tư 1.000.000 (V04, như các tháng trước) → V04 còn 8.000.000.
> 3. NH_CHINH còn 46.720.000 − 13.709.375 − 1.000.000 = 32.010.625:
>    - giữ **đệm 10.000.000**, để dành trả Cô Hoa khi đáo hạn 10/08/2027 (10.000.000 gốc + 600.000 lãi dự kiến);
>    - **chuyển 22.010.625 sang TK_DU_PHONG** (ghi là Phân bổ vào hũ Dự phòng).
>    - Dự phòng lên 92.765.557 = **3,87 tháng**.
> 4. 01/01/2027: tái tục sổ TG_DP_01 (30.000.000; lãi tất toán ước 825.000 = 30.000.000 × 5,5% × 6/12, chưa cộng vào bảng dưới).
>
> **Kế hoạch 6 tháng** (đơn vị đồng; mỗi tháng: thu 43.000.000, hũ tiêu dùng 24.000.000, Dự phòng 4.000.000, Đầu tư 5.000.000, nội bộ V04 1.000.000)
>
> | Tháng | Trả V01 theo lịch (gốc + lãi) | Lãi suất V01 | Dư ra → Dự phòng | Dự phòng luỹ kế | Số tháng chi | Dư nợ cuối tháng (V01 + V03) | Đầu tư 5 tr vào |
> |---|---|---|---|---|---|---|---|
> | 01/2027 | 3.520.000 (3.000.000 + 520.000) | 8% | 5.480.000 | 102.245.557 | 4,26 | 85.000.000 | CCQ trái phiếu (Thu nhập) |
> | 02/2027 | 3.500.000 (3.000.000 + 500.000) | 8% | 5.500.000 | 111.745.557 | 4,66 | 82.000.000 | CCQ trái phiếu |
> | 03/2027 | 3.690.000 (3.000.000 + 690.000) | **11,5%** | 5.310.000 | 121.055.557 | 5,04 | 79.000.000 | CCQ trái phiếu |
> | 04/2027 | 3.661.250 (3.000.000 + 661.250) | 11,5% | 5.338.750 | 130.394.307 | 5,43 | 76.000.000 | Để dành mua vàng (Bảo vệ) |
> | 05/2027 | 3.632.500 (3.000.000 + 632.500) | 11,5% | 5.367.500 | 139.761.807 | 5,82 | 73.000.000 | Để dành mua vàng |
> | 06/2027 | 3.603.750 (3.000.000 + 603.750) | 11,5% | 5.396.250 | **149.158.057** | **6,21** | **70.000.000** | Mua 1 chỉ vàng 13.500.000 + 1.500.000 CCQ trái phiếu |
>
> Cách tính:
> - Dư ra = 43.000.000 − 33.000.000 − trả V01 − 1.000.000 (V04).
> - Dự phòng luỹ kế = tháng trước + 4.000.000 + dư ra.
> - Số tháng chi = Dự phòng / 24.000.000.
> - Lãi V01 lấy từ tab Lịch kì vay kì 5–10 (tổng 3.607.500).
>
> **Tháp tài sản sau 6 tháng** (định giá 30/11/2026, giả định giá không đổi; thêm 30.000.000 → tổng 167.354.932)
>
> | Lớp | Hiện tại | Tỉ lệ | Rót thêm | Sau 6 tháng | Tỉ lệ sau | Mong muốn |
> |---|---|---|---|---|---|---|
> | Bảo vệ | 57.754.932 | 42,0% | 13.500.000 | 71.254.932 | 42,6% | 40% |
> | Thu nhập | 25.600.000 | 18,6% | 16.500.000 | 42.100.000 | 25,2% | 25% |
> | Tăng trưởng | 50.500.000 | 36,8% | 0 (tạm dừng mua CCQ cổ phiếu, đang thừa) | 50.500.000 | 30,2% | 30% |
> | Rủi ro | 3.500.000 | 2,5% | 0 (chờ xong quỹ dự phòng) | 3.500.000 | 2,1% | 5% |
>
> Phần thiếu tính theo tổng sau khi rót: Thu nhập thiếu 16.238.733, Bảo vệ 9.187.041, Rủi ro 4.867.747; Tăng trưởng thừa 293.520.
> - Phần lẽ ra vào Rủi ro chuyển sang Thu nhập và Bảo vệ.
> - Bảo vệ làm tròn lên 1 chỉ vàng (VANG_01), theo đơn giá định giá 30/11 là 13.500.000/chỉ.
>
> **Sau tháng 6/2027**
> - Quỹ dự phòng đã đủ 6 tháng. Có thể bắt đầu:
>   - (a) trả trước V01 đang 11,5% (hỏi phí trả trước hạn);
>   - (b) rót lớp Rủi ro còn thiếu khoảng 4,9 triệu, từ tiền chờ CK_DAU_TU 16.000.000 và 6.000.000 V04 trả về hũ Đầu tư trong T1–T6.
> - Cô Hoa đáo hạn 10/08/2027: dùng 10.000.000 đệm đã giữ + 600.000 lãi.
>
> **Giả định**
> - Thu nhập 43.000.000/tháng và Kế hoạch hũ giữ như tháng 12. Không có chi bất thường mới.
> - Lãi V01 theo Lịch kì vay (11,5% từ kì 7); lãi thẻ kì 20/12 ước tính, theo sao kê thật.
> - Dự phòng không cộng lãi tiền gửi/tái tục (bảo thủ). Giá tài sản đầu tư giữ như định giá 30/11/2026.
> - Không dùng 20.000.000 đ giữ hộ Bà ngoại. Nợ nội bộ V04 không tính vào tổng dư nợ.
> - Ngưỡng nợ đắt 15%/năm và nợ vừa 8–15% là mặc định của playbook.
>
> **Cần bạn xác nhận**
> - (1) Ghi giao dịch trả thẻ 20/12 và Phân bổ 22.010.625 vào Dự phòng?
> - (2) Có muốn mình thêm Kế hoạch hũ tháng 1–6/2027 (giữ nguyên số tháng 12) không?
>
> _Đây là gợi ý dựa trên số liệu trong sổ và các giả định nêu trên, không phải tư vấn tài chính chuyên nghiệp. Hãy kiểm lại với hợp đồng/sao kê và cân nhắc hoàn cảnh riêng trước khi quyết định._

---

## Tự rà số liệu

Chạy lại tính toán trên `snapshot_thu.json` (cùng công thức với [cong_thuc.md](../references/cong_thuc.md)), các số dưới đây khớp:

- Số dư NH_CHINH 46.720.000; TK_DU_PHONG 40.000.000; CK_DAU_TU 16.000.000; GIU_HO_BA 20.000.000.
- Dự phòng 70.754.932; Tổng tài sản 240.074.932; Tổng dư nợ 101.375.000; Tài sản ròng 138.699.932.
- Dư nợ V01 78.000.000, V02 13.375.000, V03 10.000.000, V04 9.000.000.
- Thu chi: T8 tiêu dùng 126.000.000 (chi thẳng 102.000.000), T10 39.000.000 (chi thẳng 15.000.000); TB 5 tháng 47.400.000.
- Tháp: Bảo vệ 57.754.932, Thu nhập 25.600.000, Tăng trưởng 50.500.000, Rủi ro 3.500.000; tổng 137.354.932.
- Lịch kì vay V01 kì 5–10: lãi 520.000 / 500.000 / 690.000 / 661.250 / 632.500 / 603.750.
