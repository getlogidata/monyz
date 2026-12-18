# Playbook: phân bổ đầu tư theo tháp tài sản

Dùng khi người dùng hỏi:
- "tiền hũ Đầu tư tháng này bỏ vào đâu";
- "danh mục có lệch không";
- "có nên mua thêm X không";
- "cân đối lại tài sản".

Công thức tháp xem [cong_thuc.md](cong_thuc.md) §5.

## Tháp 4 lớp (cột `Lớp tài sản` của tab Tài sản / Khoản vay)

| Lớp | Thường gồm | Vai trò |
|---|---|---|
| Bảo vệ | Tiền gửi, vàng, bảo hiểm | Giữ giá trị, thanh khoản/khủng hoảng |
| Thu nhập | CCQ trái phiếu, cho vay có lãi, BĐS cho thuê | Dòng tiền đều |
| Tăng trưởng | CCQ cổ phiếu, cổ phiếu | Tăng vốn dài hạn, biến động |
| Rủi ro | Crypto, kinh doanh nhỏ, đầu cơ | Có thể mất nhiều |

- Tỉ lệ mong muốn lấy ở tab **Mục tiêu phân bổ** (Theo = Lớp tài sản).
- Tab trống thì **hỏi** người dùng. Không tự đặt; có thể gợi ý mức của template (Bảo vệ 40%, Thu nhập 25%, Tăng trưởng 30%, Rủi ro 5%) và nói đó là mẫu.

## Bước 1. Hiện trạng

1. Giá trị từng lớp = Σ Giá trị tài sản Đang giữ (hũ Đầu tư + Dự phòng) + dư nợ Cho vay có Lớp tài sản.
   - Giá trị = định giá mới nhất. Nêu **ngày định giá** và cảnh báo nếu cũ hơn chu kì.
2. Tỉ lệ hiện tại, tỉ lệ mong muốn, **chênh lệch = Mong muốn × Tổng − Giá trị** (dương = thiếu).
3. Tiền chờ trong TK hũ Đầu tư (chưa mua gì) nêu riêng. Nó không nằm trong tháp nhưng là tiền sẵn sàng phân bổ.

## Bước 2. Kiểm tra điều kiện trước khi đầu tư (từ playbook kế hoạch 6 tháng)

- Còn **nợ đắt** (≥ 15%/năm)? → đề xuất ưu tiên trả nợ. Nếu vẫn đầu tư thì chỉ theo Kế hoạch hũ, không thêm.
- Quỹ dự phòng chưa đủ N tháng? → **không mua thêm lớp Rủi ro**. Phần lẽ ra vào Rủi ro chia cho các lớp thiếu còn lại.
- Có tài sản sắp đáo hạn (tiền gửi)? → tiền đáo hạn cũng là tiền cần phân bổ lại (tái tục hay chuyển lớp).

## Bước 3. Chia tiền mới (cách mặc định: rót vào chỗ thiếu, không bán)

1. Tiền mới trong kì = Σ Phân bổ hũ Đầu tư theo Kế hoạch hũ cho số tháng đang xét (+ tiền chờ, + tiền nợ nội bộ trả về nếu người dùng đồng ý dùng).
2. Tổng sau khi rót = Tổng tháp hiện tại + tiền mới (giả định giá không đổi).
3. Thiếu của từng lớp = max(0, Mong muốn × Tổng sau khi rót − Giá trị hiện tại).
4. Chia tiền mới theo tỉ lệ phần thiếu của các lớp được phép mua (bước 2). Làm tròn theo bước mua thực tế (vd. 0,5–1 triệu).
   - Nếu tiền mới > tổng thiếu: phần dư chia theo tỉ lệ mong muốn.
5. Lớp **thừa** (chênh lệch âm): **tạm dừng mua**, không đề xuất bán, trừ khi người dùng hỏi tái cân bằng. Khi bán thì nhắc phí/thuế và lãi/lỗ thực hiện.
6. Mỗi lớp chỉ gợi ý **tài sản đã có trong sổ** thuộc lớp đó (vd. "CCQ trái phiếu CCQ_TP_01"). Không gợi ý mã/sản phẩm mới. Người dùng muốn sản phẩm mới thì nói đó là quyết định của họ.
7. Chia theo tháng nếu kéo dài nhiều tháng: tháng nào cũng rót vào lớp thiếu nhiều nhất (theo %), tính lại sau mỗi lần cập nhật định giá.

## Bước 4. Kết quả sau phân bổ

Bảng: Lớp | Hiện tại | % | Rót thêm | Sau | % sau | Mong muốn. Nêu lớp nào vẫn lệch và vì sao (vd. Rủi ro để thấp vì quỹ dự phòng chưa đủ).

## Mẫu câu trả lời

```
**Tóm tắt:** <tiền mới bao nhiêu, rót vào lớp nào, lớp nào tạm dừng>

**Tháp hiện tại** (định giá ngày ..., nguồn tab Tài sản + Định giá; tiền gửi tự tính lãi)
| Lớp | Giá trị | Tỉ lệ | Mong muốn | Chênh lệch |

**Điều kiện:** nợ đắt: có/không; quỹ dự phòng: x/N tháng → lớp Rủi ro: được/không được mua thêm

**Đề xuất phân bổ <số tiền> (<kì>)**
| Lớp | Rót thêm | Tài sản trong sổ | Tỉ lệ sau |

**Giả định:** giá không đổi; định giá ngày ...; Kế hoạch hũ Đầu tư giữ ... /tháng; ...

_Đây là gợi ý dựa trên số liệu trong sổ và các giả định nêu trên, không phải tư vấn tài chính chuyên nghiệp. Đầu tư có rủi ro mất vốn; hãy cân nhắc khẩu vị rủi ro và hoàn cảnh riêng trước khi quyết định._
```

## Không làm

- Không dự báo giá, không hứa lợi nhuận.
- Không tính tiền giữ hộ, tiền chờ, nợ nội bộ vào tháp.
- Không sửa tab Mục tiêu phân bổ khi người dùng chưa đồng ý. Đổi tỉ lệ thì kiểm tổng các dòng cùng "Theo" = 100%.
