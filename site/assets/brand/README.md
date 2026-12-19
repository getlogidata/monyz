# Bộ nhận diện monyz

Xem nhanh: mở [index.html](index.html). Mọi file trong thư mục này (trừ README) sinh từ [make_brand.py](make_brand.py):

```bash
python site/assets/brand/make_brand.py          # SVG + css/tokens.css + tokens.json
python site/assets/brand/make_brand.py --png    # thêm PNG (cần playwright)
```

Sửa màu, cỡ chữ… ở `TOKENS` trong script rồi chạy lại. Không sửa tay file sinh ra.

## Nhân vật

monyz là **một chiếc hũ nhỏ có mầm lá trên nắp**: hũ là phương pháp chia hũ ("chia trước cho yên"), đồng xu trong hũ là tiền để dành, mầm lá là kế hoạch bền vững.

| File | Dùng khi |
|---|---|
| `monyz-chao.svg` | Chào, mở đầu trang, ảnh chia sẻ |
| `monyz-vui.svg` | Ghi xong, đạt mục tiêu, lời kêu gọi |
| `monyz-nhac.svg` | Lưu ý, cảnh báo nhẹ, mẹo |
| `monyz-nghi.svg` | Hỏi đáp, "monyz hiểu", trạng thái đang tính |

Không: vẽ monyz buồn bã, giận dữ hay cầm tiền mặt; đổi màu thân hũ; dùng monyz cạnh nội dung về nợ, mất vốn theo kiểu đùa cợt.

## Logo

| File | Dùng khi |
|---|---|
| `logo.svg` / `logo-white.svg` | Đầu trang, chân trang, tài liệu. Bản trắng trên nền `teal-800` |
| `mark.svg` | Chỉ biểu tượng, từ 40 px trở lên |
| `favicon.svg`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png` | Biểu tượng tab, màn hình chính. Bản tối giản, đọc được ở 16 px |
| `wordmark.svg` / `wordmark-white.svg` | Chỉ chữ, khi đã có nhân vật lớn gần đó |
| `og-image.png` | Ảnh chia sẻ 1200×630 |

Tên luôn viết thường: **monyz**. Chữ logo là Be Vietnam Pro ExtraBold đã đổi thành path. Chừa khoảng trống quanh logo tối thiểu bằng chiều rộng nắp hũ.

## Màu

| Token | Mã | Dùng cho |
|---|---|---|
| `ink` | #23302E | Chữ chính, nét vẽ |
| `muted` | #5B6B68 | Chữ phụ (5,3:1 trên cream) |
| `teal-800` | #0F5C55 | Tiêu đề nhấn, nền tối |
| `teal-600` | #127A6B | Nút, link (5,2:1 trên trắng, đạt AA) |
| `teal-500` | #1F9E89 | Chỉ cho hình và khối lớn: **không** dùng cho chữ nhỏ (3,3:1) |
| `teal-300` / `teal-100` | #5CC4AE / #DDF3EE | Điểm nhấn hình / nền nhạt |
| `gold-400` / `gold-600` | #FFC24B / #E0A12A | Nắp hũ, đồng xu, điểm vui. Chữ trên nền gold dùng `ink` |
| `cream` / `surface` / `line` | #FFF8EC / #FFFFFF / #EAE3D4 | Nền trang / thẻ / đường kẻ |
| `good` `bad` `warn` `info` (+ `-soft`) | xem tokens.json | Trạng thái trên dashboard |

## Chữ

**Be Vietnam Pro** (giấy phép OFL, [fonts/OFL.txt](../fonts/OFL.txt)), tự host dạng WOFF, đã cắt còn bộ Latin + tiếng Việt. Không gọi Google Fonts, để trang không gửi gì ra ngoài.
400 cho thân bài · 600 cho nút, nhãn · 800 cho tiêu đề. Thang cỡ: biến `--mz-fs-*` trong `css/tokens.css`.

## Dùng trong code

Site: `<link rel="stylesheet" href="/assets/css/tokens.css">` rồi dùng `var(--mz-c-teal-600)`, `var(--mz-font-sans)`, `var(--mz-r-md)`…

Dashboard HTML (`apps_script/library/DashboardPage.html`) đang có biến riêng. Đổi sang màu monyz bằng cách gán:

| Biến dashboard | Token |
|---|---|
| `--bg` | `cream` |
| `--card` | `surface` |
| `--ink` / `--muted` / `--line` | `ink` / `muted` / `line` |
| `--soft` | `teal-100` |
| `--pri` / `--pri-soft` | `teal-600` / `teal-100` |
| `--good` / `--bad` / `--bad-soft` / `--warn` / `--warn-soft` / `--blue` | `good` / `bad` / `bad-soft` / `warn` / `warn-soft` / `info` |
| `--plan` | giữ #b8c2cc (xám trung tính cho cột kế hoạch) |

Apps Script không đọc được file CSS của site; chép giá trị từ `tokens.json`.
