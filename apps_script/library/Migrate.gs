/**
 * monyz - Nâng cấp cấu trúc dữ liệu (T236).
 *
 * Mỗi file ghi phiên bản cấu trúc của nó ở developer metadata `monyz_schema_version` và bản sao ở khoá
 * `schema_version` của tab Cài đặt cho AI đọc (xem Setup.gs, setSchemaVersion_).
 * Thư viện biết phiên bản mới nhất nó hiểu: MONYZ_SCHEMA_VERSION (Version.gs).
 *
 * Nâng cấp = chạy lần lượt các bước trong MONYZ_MIGRATIONS có `to` > phiên bản của file, ghi phiên bản sau MỖI bước
 * (bước sau lỗi thì lần chạy lại tiếp từ chỗ dừng), rồi chạy setup() để thêm tab/cột còn thiếu theo schema mới.
 *
 * Quy tắc viết một bước nâng cấp:
 *  - KHÔNG xoá dữ liệu người dùng. Đổi tên cột/tab: tìm theo tên cũ, đổi tên, giữ nguyên dữ liệu.
 *  - Thêm cột/tab mới thì KHÔNG cần bước riêng: setup() tự thêm vào cuối. Chỉ cần tăng MONYZ_SCHEMA_VERSION
 *    và thêm một bước rỗng (run để trống) để ghi lại lịch sử.
 *  - Chuyển đổi dữ liệu (vd. tách một cột thành hai) thì viết trong run(ss); phải chạy lại được (idempotent).
 */

var MONYZ_MIGRATIONS = [
  { to: 1, desc: 'Cấu trúc ban đầu (spec data_model v1.2)' },
  { to: 2, desc: 'Cài đặt: khoá Phiên bản cấu trúc (schema_version); tab Kiểm tra bằng công thức; số chính Dashboard bằng công thức (dòng 1-24)' }
  // { to: 2, desc: 'Thêm cột ...', run: function (ss) { ... } },
];

/** Trạng thái phiên bản của file đang mở so với thư viện. */
function schemaStatus(ss) {
  ss = ss || SpreadsheetApp.getActiveSpreadsheet();
  var file = getSchemaVersion(ss);
  var lib = MONYZ_SCHEMA_VERSION;
  return {
    file: file,
    library: lib,
    needsSetup: file === 0,
    needsUpgrade: file > 0 && file < lib,
    tooNew: file > lib,
    pending: MONYZ_MIGRATIONS.filter(function (m) { return m.to > file && m.to <= lib; })
      .map(function (m) { return m.to + ': ' + m.desc; })
  };
}

/** Chạy các bước nâng cấp còn thiếu rồi setup(). Trả {from, to, steps, setup}. */
function upgradeSchema() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var lock = LockService.getDocumentLock();
  if (!lock.tryLock(30000)) throw new Error('Đang có người khác chạy nâng cấp, thử lại sau.');
  try {
    var st = schemaStatus(ss);
    if (st.tooNew) {
      throw new Error('File này ở cấu trúc ' + st.file + ' nhưng thư viện chỉ hiểu đến ' + st.library +
        '. Cần cập nhật thư viện monyz cho file này trước (xem Thông tin phiên bản).');
    }
    var steps = [];
    if (!st.needsSetup) {
      MONYZ_MIGRATIONS.forEach(function (m) {
        if (m.to <= st.file || m.to > st.library) return;
        if (m.run) m.run(ss);
        setSchemaVersion_(ss, m.to);
        steps.push(m.to + ': ' + m.desc);
      });
    }
    var setupReport = setup(); // thêm tab/cột thiếu, áp lại định dạng/dropdown
    if (getSchemaVersion(ss) < st.library) setSchemaVersion_(ss, st.library);
    return { from: st.file, to: getSchemaVersion(ss), steps: steps, setup: setupReport };
  } finally {
    lock.releaseLock();
  }
}

function upgradeSchemaFromMenu() {
  var ui = SpreadsheetApp.getUi();
  var st = schemaStatus();
  if (st.tooNew) {
    ui.alert('monyz', 'File ở cấu trúc ' + st.file + ', thư viện chỉ hiểu đến ' + st.library +
      '.\nCần cập nhật thư viện cho file này trước (monyz → Thông tin phiên bản).', ui.ButtonSet.OK);
    return;
  }
  if (!st.needsSetup && !st.needsUpgrade) {
    var again = ui.alert('monyz', 'File đã ở cấu trúc mới nhất (' + st.file + ').\n' +
      'Vẫn chạy lại để bổ sung tab/cột bị thiếu và áp lại định dạng?', ui.ButtonSet.YES_NO);
    if (again !== ui.Button.YES) return;
  } else {
    var msg = st.needsSetup ? 'File chưa được cài đặt. Sẽ tạo các tab của sổ.' :
      'Nâng cấu trúc từ ' + st.file + ' lên ' + st.library + ':\n- ' + st.pending.join('\n- ') +
      '\n\nDữ liệu hiện có được giữ nguyên. Nên tạo bản sao lưu trước (Tệp → Tạo bản sao).';
    if (ui.alert('monyz: nâng cấp cấu trúc dữ liệu', msg + '\n\nTiếp tục?', ui.ButtonSet.YES_NO) !== ui.Button.YES) return;
  }
  var r = upgradeSchema();
  var lines = ['Cấu trúc: ' + r.from + ' → ' + r.to];
  if (r.steps.length) lines.push('Đã chạy: ' + r.steps.join('; '));
  if (r.setup.created.length) lines.push('Tab mới: ' + r.setup.created.join(', '));
  if (r.setup.addedColumns.length) lines.push('Cột mới: ' + r.setup.addedColumns.join(', '));
  var redraw = redrawDashboardAfterSetup_(r.setup);
  if (redraw) lines.push(redraw);
  ui.alert('monyz: nâng cấp xong', lines.join('\n'), ui.ButtonSet.OK);
}

/** Gọi từ onOpen: nhắc khi file cần cài đặt / nâng cấp (simple trigger, chỉ đọc). */
function notifySchemaOnOpen_() {
  try {
    var st = schemaStatus();
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    if (st.needsSetup) ss.toast('Chào bạn, mình là monyz. Chọn menu ' + MONYZ_MENU + ' → Cài đặt / cập nhật cấu trúc sổ để bắt đầu nha.', MONYZ_MENU, 15);
    else if (st.needsUpgrade) ss.toast('Sổ có bản cấu trúc mới (' + st.file + ' → ' + st.library + '). Chọn ' + MONYZ_MENU + ' → Nâng cấp cấu trúc dữ liệu nhé.', MONYZ_MENU, 20);
    else if (st.tooNew) ss.toast('Thư viện monyz của file này cũ hơn dữ liệu. Xem ' + MONYZ_MENU + ' → Thông tin phiên bản.', MONYZ_MENU, 20);
  } catch (err) {
    // onOpen không được làm hỏng việc mở file
  }
}
