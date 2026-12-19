# Quy trình phát hành monyz

Hai thứ phát hành độc lập: **skill AI** (`skill/monyz/`, mục ngay dưới) và **thư viện Apps Script** (các mục sau).

## Phát hành skill

Người dùng cài bằng link cố định `https://github.com/getlogidata/monyz/releases/latest/download/monyz-skill.zip`
(luôn là Release mới nhất), dán vào ô tải lên plugin của Claude hoặc ChatGPT. Gói là dạng plugin
(`.claude-plugin/plugin.json` + `skills/monyz/**`), một file cho cả hai nền tảng. Skill đã cài là bản chụp lúc cài: muốn
bản mới, người dùng tải lên lại và chọn Thay thế. **Release mới nhất chính là bản người dùng cài**, nên chỉ phát hành khi
skill đã ổn. Phát hành bằng cách đẩy tag (workflow `release` tự tạo Release); `gh release create` tay cũng đẩy tag và
kích hoạt workflow, workflow chỉ thay file zip.

1. Sửa `skill/monyz/`. Chỉ đặt file `.md` / `.json`; link giữa các file là đường dẫn tương đối **trong** thư mục skill
   (skill cài lẻ không thấy phần còn lại của repo; tài liệu ngoài skill thì dùng link `https://github.com/...`).
2. Tăng `skill_version` trong `SKILL.md` (dòng `skill_version: X.Y.Z` ở thân file, không đặt trong frontmatter) nếu skill
   đổi hành vi. Skill đổi cách hiểu cấu trúc dữ liệu thì cập nhật cả `schema_version` nó hiểu.
3. Kiểm đóng gói trên máy:
   ```bash
   python scripts/build_skill_zip.py      # → dist/monyz-skill.zip, kiểm frontmatter + link nội bộ
   ```
4. Commit, push `main`. Từ lúc này link cài đã trả bản mới.
5. Tạo Release (tag trùng `skill_version`):
   ```bash
   git tag v0.1.0 && git push origin v0.1.0
   ```
   Workflow `.github/workflows/release.yml` chạy test, kiểm tag khớp `skill_version`, build zip và tạo Release
   `monyz v0.1.0` đính kèm `monyz-skill.zip`. Làm tay khi không có Actions:
   `gh release create v0.1.0 dist/monyz-skill.zip --title "monyz v0.1.0" --generate-notes`.

# Phát hành thư viện Apps Script

Dành cho người bảo trì (tài khoản sở hữu thư viện, đã `clasp login`). Lệnh chạy ở gốc repo bằng Git Bash.

## Bối cảnh: bản sao nhận bản mới như thế nào

- Toàn bộ logic nằm trong **thư viện monyz**. Mỗi file Sheets chỉ có shim (`apps_script/shim/Shim.gs`) gọi thư viện.
- Template gốc và mọi bản sao gọi thư viện ở một **version cố định**. Tạo version mới **không** tự đổi các file đã có.
  `developmentMode` (luôn chạy bản HEAD) chỉ có tác dụng với người có quyền sửa thư viện, nên chỉ dùng cho file DEV.
- Có 3 đường để một file lên version mới:

| File | Cách lên version mới |
|---|---|
| Template gốc | `push.sh release` tự ghim. Người tạo bản sao **sau** thời điểm này nhận bản mới |
| Bản sao người bảo trì có quyền sửa (sổ của mình, sổ ghi hộ người thân) | Đăng ký một lần, rồi `push.sh copies <version>` đẩy shim + ghim version cho tất cả |
| Bản sao của người khác | Người dùng tự làm: Tiện ích mở rộng → Apps Script → Thư viện (Libraries) → monyz → chọn version mới → Lưu. Hướng dẫn nằm trong menu monyz → Thông tin phiên bản |

- Cấu trúc dữ liệu có số phiên bản riêng (`MONYZ_SCHEMA_VERSION`), lưu trong file ở developer metadata `monyz_schema_version`
  và bản sao ở khoá `schema_version` của tab Cài đặt (từ cấu trúc 2, để AI đọc qua connector Sheets).
  File mở bằng thư viện mới hơn sẽ hiện thông báo, người dùng chọn **monyz → Nâng cấp cấu trúc dữ liệu**.

## Các bước phát hành

1. **Sửa mã** trong `apps_script/library/` (và `apps_script/shim/` nếu thêm mục menu: mỗi mục cần một hàm cùng tên trong shim).
   - Đổi cấu trúc dữ liệu (thêm/đổi tab, cột) thì làm đủ 3 việc:
     1. sửa `MONYZ_SCHEMA` trong `Setup.gs`, spec `docs/data_model.md`, rồi chạy `python scripts/gen_schema_ref.py`
        (sinh lại `skill/monyz/references/schema.md`);
     2. tăng `MONYZ_SCHEMA_VERSION` trong `Version.gs`;
     3. thêm một bước vào `MONYZ_MIGRATIONS` trong `Migrate.gs` với `to` = số mới. Thêm cột/tab mới thì bước để trống
        (`setup()` tự thêm vào cuối). Đổi tên hoặc chuyển dữ liệu thì viết `run(ss)`, chạy lại được, không xoá dữ liệu.
   - Tăng `MONYZ_VERSION` (semver) trong `Version.gs`.
2. **Thử trên DEV:**
   ```bash
   bash apps_script/push.sh library
   bash apps_script/push.sh dev
   ```
   Mở file DEV, tải lại trang, chạy các mục menu đã đổi. Đổi cấu trúc thì thử cả **Nâng cấp cấu trúc dữ liệu** trên một
   bản sao có dữ liệu (xem mục Thử nâng cấp dưới đây).
3. **Tạo version thư viện + ghim template:**
   ```bash
   bash apps_script/push.sh release "0.3.0: mô tả ngắn"
   ```
   Lệnh in ra số version vừa tạo. Ghi vào bảng **Phiên bản thư viện** trong `apps_script/README.md`.
4. **Đẩy cho các bản sao đã đăng ký:**
   ```bash
   bash apps_script/push.sh copies <version>
   ```
   Mở từng file, chọn **monyz → Nâng cấp cấu trúc dữ liệu** nếu có thông báo.
5. **Commit** mã + README (không commit `apps_script/copies/`, `dev/src`, `template/src`).

## Đăng ký một bản sao

Bản sao phải do bạn sở hữu hoặc đã chia sẻ cho tài khoản sở hữu thư viện quyền **Người chỉnh sửa**.

1. Mở file → Tiện ích mở rộng → Apps Script. URL có dạng `https://script.google.com/home/projects/<SCRIPT_ID>/edit`.
2. Đăng ký:
   ```bash
   bash apps_script/push.sh register so_cua_toi <SCRIPT_ID>
   bash apps_script/push.sh copy so_cua_toi <version>
   ```
   `apps_script/copies/` nằm trong `.gitignore` vì chứa ID file cá nhân.
3. Lần đầu chạy menu trên file đó, chủ file phải tự cấp quyền OAuth.

## Thử nâng cấp (bắt buộc khi đổi cấu trúc)

1. Tạo 1-2 bản sao thử từ Template gốc, chạy Cài đặt, nhập vài dòng dữ liệu.
2. Đăng ký bản sao thử, đẩy version mới bằng `push.sh copy <tên> <version>`.
3. Mở bản sao: thấy thông báo "Có cấu trúc dữ liệu mới" → Nâng cấp. Kiểm: cột/tab mới có mặt, dữ liệu cũ giữ nguyên,
   `monyz → Thông tin phiên bản` báo cấu trúc mới.
4. Xoá bản sao thử và thư mục `apps_script/copies/<tên>` của nó.

## Lỗi thường gặp

| Hiện tượng | Nguyên nhân / cách xử lý |
|---|---|
| Menu monyz không hiện | Thư viện chưa chia sẻ cho người dùng (cần quyền Người xem), hoặc file chưa tải lại |
| "Thư viện cũ hơn dữ liệu" | File đã nâng cấu trúc bằng thư viện mới, nhưng đang ghim version cũ. Đẩy lại `push.sh copy` hoặc tự chọn version mới |
| `clasp push` báo không có quyền | Tài khoản clasp không có quyền sửa file đó, hoặc sai Script ID |
| Hàm menu "không tìm thấy" | Thêm mục menu ở thư viện nhưng chưa thêm hàm trong shim, hoặc chưa đẩy shim cho file đó |
