/**
 * monyz - thư viện Apps Script.
 * Mọi logic nằm ở đây; mỗi file Sheets chỉ chứa shim gọi thư viện (xem apps_script/shim/).
 * Khung T212: phiên bản + menu. Cài đặt sổ: Setup.gs (T213). Báo cáo: Reports.gs + ReportsSheet.gs (T214). Nâng cấp cấu trúc: Migrate.gs (T236).
 */

/** Phiên bản mã thư viện (semver). Tăng khi tạo version mới bằng `clasp version`. */
var MONYZ_VERSION = '0.5.0';

/**
 * Phiên bản cấu trúc dữ liệu mà thư viện này hiểu (spec data_model.md v1.2).
 * Tăng khi đổi MONYZ_SCHEMA và thêm bước tương ứng vào MONYZ_MIGRATIONS (Migrate.gs).
 */
var MONYZ_SCHEMA_VERSION = 2;

/**
 * Web App nhập nhanh chung (T262): chính thư viện này triển khai một lần (chạy bằng quyền người mở, ai có
 * tài khoản Google cũng mở được, chỉ ghi được vào file họ có quyền sửa). Link một sổ = URL này + '?id=<mã file>'.
 * Mỗi lần release, push.sh trỏ deployment này sang version mới (ID giữ nguyên). '' = chưa triển khai.
 */
var MONYZ_WEBAPP_URL = 'https://script.google.com/macros/s/AKfycbydaP1IxBRUUP7EYSG8lJrJ0FWoOGPPtuMnlj6bjdUJ2D1NFOtSzxzqHd-CtgZfbiwX/exec';

/** Trả thông tin phiên bản (dùng cho shim, kiểm thử và AI). */
function version() {
  return { library: MONYZ_VERSION, schema: MONYZ_SCHEMA_VERSION };
}

/**
 * Gọi từ onOpen của shim. Menu chỉ được trỏ tới hàm của file chứa (shim),
 * nên tên hàm trong menu phải khớp hàm khai báo trong apps_script/shim/Shim.gs.
 */
function onOpen(e) {
  SpreadsheetApp.getUi()
    .createMenu('monyz')
    .addItem('Xem dashboard', 'monyzDashboard')
    .addItem('Nhập nhanh (mở tab mới)', 'monyzQuickEntry')
    .addItem('Cập nhật báo cáo', 'monyzRefreshReports')
    .addSeparator()
    .addItem('Cài đặt / cập nhật cấu trúc sổ', 'monyzSetup')
    .addItem('Kiểm tra dữ liệu', 'monyzCheckData')
    .addSeparator()
    .addItem('Nâng cấp cấu trúc dữ liệu', 'monyzUpgradeSchema')
    .addItem('Thông tin phiên bản', 'monyzShowVersion')
    .addToUi();
  notifySchemaOnOpen_();
}

/** Gọi từ onEdit của shim (simple trigger: không cần cấp quyền). */
function onEdit(e) {
  onEditSetup_(e);
  onEditReports_(e);
}

/** Hộp thoại phiên bản (chạy trong ngữ cảnh file Sheets đang mở). */
function showVersion() {
  var v = version();
  var st = schemaStatus();
  var lines = [
    'Thư viện: ' + v.library + ' (hiểu cấu trúc dữ liệu ' + v.schema + ')',
    'Cấu trúc của file này: ' + st.file + (st.needsUpgrade ? '  → cần Nâng cấp cấu trúc dữ liệu' : ''),
    '',
    'Cập nhật thư viện cho file này: Tiện ích mở rộng → Apps Script → mục Thư viện (Libraries) → monyz → chọn phiên bản mới nhất → Lưu.',
    'Sau đó mở lại file và chọn monyz → Nâng cấp cấu trúc dữ liệu.'
  ];
  if (st.tooNew) lines.splice(2, 0, 'Dữ liệu mới hơn thư viện: hãy cập nhật thư viện.');
  SpreadsheetApp.getUi().alert('monyz', lines.join('\n'), SpreadsheetApp.getUi().ButtonSet.OK);
}
