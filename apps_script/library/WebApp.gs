/**
 * monyz - Web App chung + tiện ích dùng chung (T292, thay QuickEntry.gs).
 *
 * Từ T310/T292 Web App chung chỉ để XEM: doGet trả trang dashboard (Dashboard.gs, DashboardPage.html).
 * Nhập liệu đi qua AI (skill monyz ghi qua connector Google Sheets). Trang nhập nhanh cũ đã gỡ (còn trong lịch sử git).
 *
 * Giữ lại: parseMoneyVnd (ô "Giá trị mới" của báo cáo Danh mục, ReportsSheet.gs), qeAppend_ (thêm dòng theo tên cột),
 * qeSs_ (mở sổ theo ?id=), qeWebAppUrl_. Các hàm của trang cũ là stub để shim đời cũ (≤ thư viện v8) không vỡ.
 */

var QE_REMOVED = 'Trang nhập nhanh đã bỏ: hãy ghi sổ qua Claude/ChatGPT (skill monyz). Xem số: menu monyz → Xem dashboard.';

/**
 * Đọc số tiền kiểu người Việt gõ: 45k, 1.2tr, 1,2tr, 1tr2, 1k5, 2 tỷ, 120.000.000, 500000.
 * Trả số nguyên VND > 0, hoặc null nếu không hiểu. Dùng cho ô "Giá trị mới" của báo cáo Danh mục (ReportsSheet.gs).
 */
function parseMoneyVnd(input) {
  if (typeof input === 'number') return isFinite(input) && input > 0 ? Math.round(input) : null;
  var s = String(input == null ? '' : input).toLowerCase().replace(/\s+/g, '');
  s = s.replace(/(vnđ|vnd|đồng|dong|đ)$/, '');
  if (!s) return null;
  var UNITS = { k: 1e3, n: 1e3, ng: 1e3, 'nghìn': 1e3, 'ngàn': 1e3, nghin: 1e3, ngan: 1e3,
    tr: 1e6, m: 1e6, 'triệu': 1e6, trieu: 1e6, 'tỷ': 1e9, 'tỉ': 1e9, ty: 1e9, ti: 1e9, b: 1e9 };
  var m = /^(\d+(?:[.,]\d+)*)([^\d.,]*)(\d*)$/.exec(s);
  if (!m) return null;
  var num = m[1], unit = m[2], tail = m[3];
  var seps = num.match(/[.,]/g) || [];
  var value;
  if (unit) {
    if (!(unit in UNITS)) return null;
    if (seps.length > 1) return null;
    if (tail) {
      if (seps.length) return null;
      value = parseFloat(num + '.' + tail); // 1tr2 = 1,2 triệu; 1k5 = 1.500
    } else {
      value = parseFloat(num.replace(',', '.'));
    }
    value *= UNITS[unit];
  } else {
    if (tail) return null;
    if (seps.length) {
      // Không đơn vị: dấu chấm/phẩy chỉ được là phân cách hàng nghìn (1.500.000). "1,5" không rõ nghĩa.
      var sameSep = seps.every(function (c) { return c === seps[0]; });
      if (!sameSep || !/^\d{1,3}([.,]\d{3})+$/.test(num)) return null;
      num = num.replace(/[.,]/g, '');
    }
    value = Number(num);
  }
  value = Math.round(value);
  return value > 0 && isFinite(value) ? value : null;
}

/**
 * File sổ để đọc/ghi. Web App chung (thư viện triển khai một lần) nhận mã file qua ?id=; trang gửi lại mã đó
 * ở mọi lượt gọi. Không có mã (shim cũ ≤ v5 gọi từ trong file) thì dùng file đang mở.
 */
function qeSs_(id) {
  if (id) {
    id = String(id).trim();
    if (!/^[A-Za-z0-9_-]{25,}$/.test(id)) throw new Error('Link sai: mã file sổ không hợp lệ. Mở lại từ menu monyz → Xem dashboard trong file Sheets.');
    var book;
    try { book = SpreadsheetApp.openById(id); } catch (e) {
      throw new Error('Không mở được file sổ. Tài khoản Google đang dùng cần có quyền xem file này; nếu trình duyệt đăng nhập ' +
        'nhiều tài khoản, hãy mở link trong cửa sổ ẩn danh rồi đăng nhập đúng tài khoản.');
    }
    if (!book.getSheetByName(schemaTab_('transactions').name)) {
      throw new Error('File "' + book.getName() + '" chưa phải sổ monyz (thiếu tab ' + schemaTab_('transactions').name + ').');
    }
    return book;
  }
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('Link thiếu mã file sổ. Mở lại từ menu monyz → Xem dashboard trong file Sheets.');
  return ss;
}

/** Link Web App chung cho một file sổ; '' nếu thư viện chưa được triển khai Web App. */
function qeWebAppUrl_(id) {
  return MONYZ_WEBAPP_URL ? MONYZ_WEBAPP_URL + '?id=' + encodeURIComponent(id) : '';
}

function qeKey_(d, tz, pattern) {
  return isDate_(d) ? Utilities.formatDate(d, tz, pattern) : '';
}

/** Ghi các dòng (object theo key cột) vào cuối tab, đúng vị trí cột hiện có. Trả số dòng đầu tiên. */
function qeAppend_(sh, tabKey, rows) {
  var idx = headerIndex_(sh);
  var cols = schemaTab_(tabKey).columns;
  var width = sh.getLastColumn();
  var out = rows.map(function (r) {
    var line = new Array(width).fill('');
    cols.forEach(function (c) {
      if (r[c[1]] !== undefined && idx[c[0]]) line[idx[c[0]] - 1] = r[c[1]];
    });
    return line;
  });
  var start = sh.getLastRow() + 1;
  if (sh.getMaxRows() < start + out.length - 1) sh.insertRowsAfter(sh.getMaxRows(), start + out.length - 1 - sh.getMaxRows());
  sh.getRange(start, 1, out.length, width).setValues(out);
  return start;
}

/** Web App chung: https://script.google.com/macros/s/<MONYZ_WEBAPP_URL>/exec?id=<mã file sổ> → dashboard (chỉ xem). */
function doGet(e) {
  var p = (e && e.parameter) || {};
  return dashboardPage(p.id || '');
}

// --- Tương thích shim cũ (doGet/qeBootstrap/qeSubmit/qeUndo/monyzQuickEntry gọi các hàm dưới) --------------------

function quickEntryPage(ssId) { return dashboardPage(ssId || ''); }
function quickEntryFromMenu() { dashboardFromMenu(); }
function qeBootstrap() { throw new Error(QE_REMOVED); }
function qeSubmit() { throw new Error(QE_REMOVED); }
function qeUndo() { throw new Error(QE_REMOVED); }
