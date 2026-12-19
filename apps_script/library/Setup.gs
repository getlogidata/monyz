/**
 * monyz - Cài đặt sổ (T213 / S1): tạo tab, cột, định dạng, dropdown, danh mục mặc định, khoá vùng hệ thống.
 * Nguồn cấu trúc: docs/data_model.md v1.2 (§2-§4). Sửa cấu trúc ở đây thì sửa spec cùng lúc.
 *
 * setup() chạy lại bao nhiêu lần cũng được (idempotent):
 *  - tab thiếu thì tạo; tab có rồi thì chỉ thêm cột còn thiếu vào cuối, KHÔNG xoá/đổi thứ tự cột người dùng;
 *  - danh mục mặc định (hũ, mục tiêu, tài khoản tiền mặt) chỉ ghi khi tab chưa có dòng dữ liệu nào;
 *  - định dạng, dropdown, ghi chú tiêu đề, khoá tiêu đề được áp lại từ đầu.
 * Dòng ghi qua API (connector Google Sheets, scripts/monyz.py) không chạy onEdit: Mã GD/Tạo lúc do bên ghi tự điền;
 * dropdown chỉ đánh dấu ô sai (tam giác đỏ), không chặn dòng đó.
 */

// ---------------------------------------------------------------------------
// Danh mục giá trị (enum) - phải khớp spec §3 và §4
// ---------------------------------------------------------------------------

var MONYZ_ENUMS = {
  jarGroup: ['Chi tiêu', 'Hưởng thụ', 'Phát triển', 'Cho đi', 'Dự phòng', 'Đầu tư'],
  jarNature: ['Tiêu dùng', 'Tích luỹ'],
  accountType: ['Ngân hàng', 'Ví điện tử', 'Tiền mặt', 'Tài khoản đầu tư'],
  txnType: ['Thu', 'Phân bổ', 'Chi', 'Chuyển', 'Mua tài sản', 'Bán tài sản', 'Thu lãi tài sản', 'Ghi nhận mất vốn',
    'Góp vốn chủ', 'Chi phí đầu tư', 'Đi vay', 'Trả nợ', 'Cho vay', 'Thu nợ', 'Nhận giữ hộ', 'Trả giữ hộ', 'Điều chỉnh'],
  txnSource: ['Tay', 'Web App', 'AI', 'Chuyển đổi'],
  assetType: ['Tiền gửi', 'CCQ', 'Cổ phiếu', 'Vàng/bạc', 'Crypto', 'Bất động sản', 'Kinh doanh', 'Bảo hiểm'],
  tier: ['Bảo vệ', 'Thu nhập', 'Tăng trưởng', 'Rủi ro'],
  assetStatus: ['Đang giữ', 'Đã đóng'],
  valuationSource: ['Tay', 'zaca', 'Tự tính'],
  loanDirection: ['Đi vay', 'Cho vay'],
  repayment: ['Gốc lãi cuối kì', 'Gốc lãi hằng tháng', 'Lãi hằng tháng gốc cuối kì', 'Linh hoạt'],
  loanPurpose: ['Đầu tư', 'Chi tiêu', 'Kinh doanh', 'Khác'],
  targetDimension: ['Lớp tài sản', 'Loại tài sản']
};

/** Loại giao dịch hiển thị -> key (spec §4). */
var MONYZ_TXN_KEYS = {
  'Thu': 'income', 'Phân bổ': 'allocate', 'Chi': 'expense', 'Chuyển': 'transfer', 'Mua tài sản': 'buy',
  'Bán tài sản': 'sell', 'Thu lãi tài sản': 'yield', 'Ghi nhận mất vốn': 'write_off', 'Góp vốn chủ': 'capital_in',
  'Chi phí đầu tư': 'invest_fee', 'Đi vay': 'borrow', 'Trả nợ': 'repay', 'Cho vay': 'lend', 'Thu nợ': 'collect',
  'Nhận giữ hộ': 'hold_in', 'Trả giữ hộ': 'hold_out', 'Điều chỉnh': 'adjust'
};

// ---------------------------------------------------------------------------
// Cấu trúc tab. Cột: [tên tiêu đề, key, kiểu, tuỳ chọn]
//   kiểu: text | vnd | vnd_signed | num | pct | date | month | datetime | bool | enum | ref | member
//   tuỳ chọn: {req: bắt buộc, list: tên enum, ref: key tab đích, w: độ rộng, note: ghi chú tiêu đề}
// ---------------------------------------------------------------------------

var MONYZ_SCHEMA = [
  {
    key: 'settings', name: 'Cài đặt', kv: true, color: '#5B6B68',
    columns: [['Khoá', 'key', 'text', { w: 260 }], ['Giá trị', 'value', 'text', { w: 220 }]],
    rows: [
      ['Tên sổ', 'book_name', 'text', { req: true, def: 'Sổ tài chính của tôi', note: 'Tên hiển thị của sổ (một file = một sổ).' }],
      ['Thành viên', 'members', 'text', { def: '', note: 'Phân cách bằng dấu phẩy, vd. "An, Bình". Dùng cho dropdown cột Người của Giao dịch.' }],
      ['Ngày bắt đầu đầu tư', 'invest_start', 'date', { note: 'Dùng tính số tháng ở báo cáo Tăng trưởng.' }],
      ['Tỉ lệ tiết kiệm mục tiêu', 'saving_rate_target', 'pct', { def: 0.32, note: '"Cần tiết kiệm" = Thu × tỉ lệ này.' }],
      ['Số tháng quỹ dự phòng mục tiêu', 'emergency_months_target', 'num', { def: 6, note: 'Quỹ dự phòng thấp hơn số tháng chi tiêu này thì cảnh báo.' }],
      ['Tổng tài sản tài chính dự kiến', 'planned_financial_assets', 'vnd', { note: 'Dùng ở báo cáo Cân đối phân bổ (cột "dự kiến").' }],
      ['Số ngày cảnh báo đáo hạn', 'due_alert_days', 'num', { def: 30, note: 'Tài sản/kì vay đến hạn trong số ngày này thì cảnh báo.' }],
      ['Tiền tệ', 'currency', 'text', { def: 'VND' }],
      ['Phiên bản cấu trúc', 'schema_version', 'num', { system: true, note: 'Tự ghi khi cài đặt / nâng cấp, không sửa tay. AI đọc khoá này để biết sổ ở cấu trúc nào.' }]
    ]
  },
  {
    key: 'jars', name: 'Hũ', color: '#FFC24B',
    columns: [
      ['Mã hũ', 'jar_id', 'text', { req: true, w: 110, note: 'Mã viết hoa không dấu, vd. THIET_YEU.' }],
      ['Tên hũ', 'name', 'text', { req: true, w: 140 }],
      ['Nhóm', 'group', 'enum', { req: true, list: 'jarGroup', w: 110, note: 'Nhóm dùng cho báo cáo Thu chi tháng.' }],
      ['Tính chất', 'nature', 'enum', { req: true, list: 'jarNature', w: 100, note: 'Tiêu dùng: tiền phân bổ vào là đã chi. Tích luỹ: là tài sản, có số dư.' }],
      ['Tài khoản mặc định', 'default_account', 'ref', { ref: 'accounts', w: 130 }],
      ['Tỉ lệ thu nhập mặc định', 'default_pct', 'pct', { w: 110, note: 'Gợi ý khi lập Kế hoạch hũ.' }],
      ['Đang dùng', 'active', 'bool', { w: 80 }]
    ],
    defaults: [
      ['THIET_YEU', 'Thiết yếu', 'Chi tiêu', 'Tiêu dùng', '', '', true],
      ['CON_CAI', 'Con cái', 'Chi tiêu', 'Tiêu dùng', '', '', true],
      ['NHA_CUA', 'Nhà cửa', 'Chi tiêu', 'Tiêu dùng', '', '', true],
      ['SUC_KHOE', 'Sức khỏe', 'Chi tiêu', 'Tiêu dùng', '', '', true],
      ['HUONG_THU', 'Hưởng thụ', 'Hưởng thụ', 'Tiêu dùng', '', '', true],
      ['DAO_TAO', 'Đào tạo', 'Phát triển', 'Tiêu dùng', '', '', true],
      ['CHO_DI', 'Cho đi', 'Cho đi', 'Tiêu dùng', '', '', true],
      ['DU_PHONG', 'Dự phòng', 'Dự phòng', 'Tích luỹ', '', '', true],
      ['DAU_TU', 'Đầu tư', 'Đầu tư', 'Tích luỹ', '', '', true]
    ]
  },
  {
    key: 'accounts', name: 'Tài khoản', color: '#FFC24B',
    columns: [
      ['Mã TK', 'account_id', 'text', { req: true, w: 110, note: 'Mã viết hoa không dấu, vd. TPBANK, TIEN_MAT.' }],
      ['Tên', 'name', 'text', { req: true, w: 180 }],
      ['Loại', 'type', 'enum', { req: true, list: 'accountType', w: 130 }],
      ['Hũ', 'jar_id', 'ref', { ref: 'jars', w: 100, note: 'Gắn hũ tích luỹ để số dư được tính vào hũ đó.' }],
      ['Theo dõi số dư', 'track_balance', 'bool', { w: 90, note: 'Bỏ tích với tài khoản chỉ dùng chi hũ tiêu dùng (không ghi chi nhỏ nên số dư vô nghĩa).' }],
      ['Giữ hộ cho', 'held_for', 'text', { w: 110, note: 'Có giá trị = tiền giữ hộ người khác, KHÔNG tính vào tài sản của sổ.' }],
      ['Đang dùng', 'active', 'bool', { w: 80 }]
    ],
    defaults: [['TIEN_MAT', 'Tiền mặt', 'Tiền mặt', '', true, '', true]]
  },
  {
    key: 'transactions', name: 'Giao dịch', color: '#127A6B', frozenCols: 1,
    columns: [
      ['Mã GD', 'txn_id', 'text', { req: true, w: 85, note: 'Để trống khi gõ tay: tự sinh G000123. Ghi qua API/AI thì bên ghi tự điền mã kế tiếp.' }],
      ['Ngày', 'date', 'date', { req: true, w: 95, note: 'Ngày tiền thực sự đi hoặc đến.' }],
      ['Tháng tính', 'period', 'month', { w: 80, note: 'Để trống = tháng của Ngày. Dùng khi khoản thuộc tháng khác (vd. lương tháng 13).' }],
      ['Loại', 'type', 'enum', { req: true, list: 'txnType', w: 120 }],
      ['Số tiền', 'amount', 'vnd', { req: true, w: 115, note: 'Luôn > 0. Chiều tiền do Loại quyết định.' }],
      ['Từ TK', 'from_account', 'ref', { ref: 'accounts', w: 100 }],
      ['Đến TK', 'to_account', 'ref', { ref: 'accounts', w: 100 }],
      ['Hũ', 'jar_id', 'ref', { ref: 'jars', w: 100, note: 'Bắt buộc với Phân bổ và Chi.' }],
      ['Danh mục', 'category', 'text', { w: 110, note: 'Thu: Lương, Kinh doanh, Khác. Chi lớn: tự do.' }],
      ['Người', 'member', 'member', { w: 80, note: 'Danh sách lấy từ Cài đặt → Thành viên.' }],
      ['Mã tài sản', 'asset_id', 'ref', { ref: 'assets', w: 120 }],
      ['Số lượng', 'quantity', 'num', { w: 80 }],
      ['Đơn giá', 'unit_price', 'vnd', { w: 100 }],
      ['Mã khoản vay', 'loan_id', 'ref', { ref: 'loans', w: 95 }],
      ['Phần gốc', 'principal', 'vnd', { w: 110, note: 'Trả nợ/Thu nợ: phần gốc. Bán: giá vốn phần bán ra.' }],
      ['Phần lãi', 'interest', 'vnd_signed', { w: 110, note: 'Trả nợ/Thu nợ: phần lãi. Bán: lãi/lỗ thực hiện (được phép âm).' }],
      ['Ghi chú', 'note', 'text', { w: 220 }],
      ['Nguồn nhập', 'source', 'enum', { list: 'txnSource', w: 90 }],
      ['Tạo lúc', 'created_at', 'datetime', { w: 130, note: 'Tự ghi.' }]
    ]
  },
  {
    key: 'assets', name: 'Tài sản', color: '#5CC4AE', frozenCols: 1,
    columns: [
      ['Mã TS', 'asset_id', 'text', { req: true, w: 130, note: 'Mã viết hoa không dấu, vd. CCQ_DCDS, VANG_01.' }],
      ['Tên', 'name', 'text', { req: true, w: 200 }],
      ['Loại tài sản', 'asset_type', 'enum', { req: true, list: 'assetType', w: 110 }],
      ['Lớp tài sản', 'tier', 'enum', { req: true, list: 'tier', w: 100, note: 'Tháp tài sản.' }],
      ['Hũ', 'jar_id', 'ref', { req: true, ref: 'jars', w: 100, note: 'Chỉ chọn hũ tích luỹ (Đầu tư hoặc Dự phòng).' }],
      ['Nơi gửi', 'custodian', 'text', { w: 110 }],
      ['Đơn vị', 'unit', 'text', { w: 70, note: 'ccq, chỉ, lượng, cp, coin.' }],
      ['Ngày mở', 'open_date', 'date', { w: 95 }],
      ['Kì hạn (tháng)', 'term_months', 'num', { w: 80 }],
      ['Lãi suất/năm', 'rate', 'pct', { w: 85 }],
      ['Ngày đáo hạn', 'maturity_date', 'date', { w: 95 }],
      ['Trạng thái', 'status', 'enum', { list: 'assetStatus', w: 90, note: 'Tự tính từ Giao dịch, không nhập tay.' }],
      ['Mã giá', 'price_code', 'text', { w: 90, note: 'Mã lấy giá tự động sau này. Trống = chỉ định giá tay.' }],
      ['Chu kì định giá (ngày)', 'valuation_every_days', 'num', { w: 100, note: 'Trống = mặc định theo loại (CCQ/Cổ phiếu/Crypto/Vàng 30, Kinh doanh 90, BĐS/Bảo hiểm 180).' }],
      ['Giá mục tiêu', 'target_price', 'vnd', { w: 100 }],
      ['Giá cắt lỗ', 'stop_price', 'vnd', { w: 100 }],
      ['Ngành', 'sector', 'text', { w: 110 }],
      ['Ghi chú', 'note', 'text', { w: 220 }]
    ]
  },
  {
    key: 'valuations', name: 'Định giá', color: '#5CC4AE',
    columns: [
      ['Ngày', 'date', 'date', { req: true, w: 95 }],
      ['Mã TS', 'asset_id', 'ref', { req: true, ref: 'assets', w: 130 }],
      ['Số lượng', 'quantity', 'num', { w: 80 }],
      ['Đơn giá', 'unit_price', 'vnd', { w: 100 }],
      ['Giá trị', 'value', 'vnd', { req: true, w: 120, note: 'Tổng giá trị thị trường tại Ngày. Thêm dòng mới, không sửa dòng cũ.' }],
      ['Nguồn', 'source', 'enum', { req: true, list: 'valuationSource', w: 80 }],
      ['Ghi chú', 'note', 'text', { w: 220 }]
    ]
  },
  {
    key: 'loans', name: 'Khoản vay', color: '#FF9C8A', frozenCols: 1,
    columns: [
      ['Mã khoản vay', 'loan_id', 'text', { req: true, w: 95, note: 'V001...' }],
      ['Chiều', 'direction', 'enum', { req: true, list: 'loanDirection', w: 80 }],
      ['Đối tác', 'counterparty', 'text', { req: true, w: 140 }],
      ['Nội bộ', 'internal', 'bool', { w: 70, note: 'Hũ này vay hũ kia: không tính vào Tổng dư nợ.' }],
      ['Ngày vay', 'start_date', 'date', { req: true, w: 95 }],
      ['Số tiền gốc', 'principal', 'vnd', { req: true, w: 120, note: 'Theo hợp đồng; số giải ngân thực lấy từ Giao dịch.' }],
      ['Lãi suất/năm', 'rate', 'pct', { w: 85 }],
      ['Kì hạn (tháng)', 'term_months', 'num', { w: 80, note: 'Trống = không kì hạn.' }],
      ['Hình thức trả', 'repayment', 'enum', { req: true, list: 'repayment', w: 170 }],
      ['Mục đích', 'purpose', 'enum', { list: 'loanPurpose', w: 90 }],
      ['Hũ', 'jar_id', 'ref', { ref: 'jars', w: 100, note: 'Cho vay: hũ bỏ tiền ra. Đi vay nội bộ: hũ cho vay.' }],
      ['Lớp tài sản', 'tier', 'enum', { list: 'tier', w: 100, note: 'Chỉ với Cho vay.' }],
      ['Ngày đáo hạn', 'maturity_date', 'date', { w: 95, note: 'Trống = Ngày vay + Kì hạn.' }],
      ['Ghi chú', 'note', 'text', { w: 220 }]
    ]
  },
  {
    key: 'loan_periods', name: 'Lịch kì vay', color: '#FF9C8A',
    columns: [
      ['Mã khoản vay', 'loan_id', 'ref', { req: true, ref: 'loans', w: 95 }],
      ['Kì', 'period_no', 'num', { req: true, w: 50 }],
      ['Ngày đến hạn', 'due_date', 'date', { req: true, w: 95 }],
      ['Lãi suất', 'rate', 'pct', { w: 80, note: 'Ghi đè lãi suất mặc định của khoản vay.' }],
      ['Gốc phải trả', 'principal_due', 'vnd', { w: 115 }],
      ['Lãi phải trả', 'interest_due', 'vnd', { w: 115, note: 'Trống = dư nợ gốc đầu kì × lãi suất × số tháng / 12.' }],
      ['Ghi chú', 'note', 'text', { w: 220 }]
    ]
  },
  {
    key: 'jar_plans', name: 'Kế hoạch hũ', color: '#FFC24B',
    columns: [
      ['Tháng', 'month', 'month', { req: true, w: 80 }],
      ['Mã hũ', 'jar_id', 'ref', { req: true, ref: 'jars', extra: ['_THU'], loose: true, w: 100, note: 'Dòng Thu dự kiến của tháng: chọn _THU.' }],
      ['Số tiền kế hoạch', 'planned_amount', 'vnd', { w: 120, note: 'Hoặc điền Tỉ lệ thu nhập.' }],
      ['Tỉ lệ thu nhập', 'planned_pct', 'pct', { w: 90 }],
      ['Thu dự kiến', 'expected_income', 'vnd', { w: 120, note: 'Chỉ ghi ở dòng Mã hũ = _THU.' }],
      ['Ghi chú', 'note', 'text', { w: 220 }]
    ]
  },
  {
    key: 'targets', name: 'Mục tiêu phân bổ', color: '#5B6B68',
    columns: [
      ['Theo', 'dimension', 'enum', { req: true, list: 'targetDimension', w: 110 }],
      ['Giá trị', 'key', 'text', { req: true, w: 120, note: 'Tên lớp hoặc loại tài sản, vd. Bảo vệ, CCQ.' }],
      ['Tỉ lệ mong muốn', 'target_pct', 'pct', { req: true, w: 110, note: 'Tổng các dòng cùng "Theo" phải = 100%.' }]
    ],
    defaults: [
      ['Lớp tài sản', 'Bảo vệ', 0.4],
      ['Lớp tài sản', 'Thu nhập', 0.25],
      ['Lớp tài sản', 'Tăng trưởng', 0.3],
      ['Lớp tài sản', 'Rủi ro', 0.05]
    ]
  }
];

var MONYZ_FORMATS = {
  vnd: '#,##0', vnd_signed: '#,##0;-#,##0', num: '#,##0.####', pct: '0.##%',
  date: 'dd/mm/yyyy', month: 'mm/yyyy', datetime: 'dd/mm/yyyy hh:mm', text: '@'
};

var MONYZ_TXN_ID_PREFIX = 'G';
var MONYZ_TXN_ID_DIGITS = 6;

// ---------------------------------------------------------------------------
// Tra cứu
// ---------------------------------------------------------------------------

function schemaTab_(key) {
  for (var i = 0; i < MONYZ_SCHEMA.length; i++) if (MONYZ_SCHEMA[i].key === key) return MONYZ_SCHEMA[i];
  throw new Error('monyz: không có tab ' + key);
}

/** Sheet theo key tab (vd. 'transactions'), hoặc null nếu chưa có. */
function getTab(key, ss) {
  ss = ss || SpreadsheetApp.getActiveSpreadsheet();
  return ss.getSheetByName(schemaTab_(key).name);
}

/** Map tên tiêu đề -> số cột (1-based) theo dòng 1 hiện có. */
function headerIndex_(sheet) {
  var last = sheet.getLastColumn();
  var map = {};
  if (last < 1) return map;
  var h = sheet.getRange(1, 1, 1, last).getValues()[0];
  for (var i = 0; i < h.length; i++) if (h[i] !== '' && !(h[i] in map)) map[String(h[i]).trim()] = i + 1;
  return map;
}

/**
 * Ô ngày đọc từ Sheets. KHÔNG dùng `instanceof Date`: thư viện chạy ở realm khác file gọi nó,
 * nên Date do getValues() trả về không phải instanceof Date của thư viện.
 */
function isDate_(v) {
  return Object.prototype.toString.call(v) === '[object Date]' && !isNaN(v.getTime());
}

/** Danh sách thành viên từ Cài đặt (đã tách, bỏ trống). */
function getMembers_(ss) {
  var v = getSetting('members', ss);
  if (!v) return [];
  return String(v).split(/[,;]/).map(function (s) { return s.trim(); }).filter(function (s) { return s; });
}

/** Đọc một khoá trong tab Cài đặt theo key không dấu (vd. 'members'). */
function getSetting(key, ss) {
  ss = ss || SpreadsheetApp.getActiveSpreadsheet();
  var tab = schemaTab_('settings');
  var label = null;
  tab.rows.forEach(function (r) { if (r[1] === key) label = r[0]; });
  var sh = ss.getSheetByName(tab.name);
  if (!sh || !label || sh.getLastRow() < 2) return null;
  var vals = sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues();
  for (var i = 0; i < vals.length; i++) if (String(vals[i][0]).trim() === label) return vals[i][1];
  return null;
}

// ---------------------------------------------------------------------------
// Cài đặt
// ---------------------------------------------------------------------------

/** Menu "monyz → Cài đặt / cập nhật cấu trúc". Trả tóm tắt những gì đã làm. */
function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var freshFile = ss.getSheets().every(function (s) { return !isMonyzTab_(s.getName()) && isBlankSheet_(s); });
  var report = { created: [], addedColumns: [], seeded: [] };

  if (freshFile) {
    ss.setSpreadsheetTimeZone('Asia/Ho_Chi_Minh');
    ss.setSpreadsheetLocale('vi_VN');
  }

  // 1) Tạo tab + cột (trước khi gắn dropdown ref, vì dropdown cần tab đích tồn tại)
  MONYZ_SCHEMA.forEach(function (tab, i) {
    var sh = ss.getSheetByName(tab.name);
    if (!sh) {
      sh = ss.insertSheet(tab.name, Math.min(i, ss.getSheets().length));
      report.created.push(tab.name);
    }
    ensureHeader_(sh, tab, report);
    sh.setTabColor(tab.color);
  });

  // 2) Danh mục mặc định (chỉ khi tab trống)
  MONYZ_SCHEMA.forEach(function (tab) {
    var sh = ss.getSheetByName(tab.name);
    if (tab.kv) seedSettings_(sh, tab, report);
    else if (tab.defaults && sh.getLastRow() < 2) {
      writeRowsByHeader_(sh, tab, tab.defaults);
      report.seeded.push(tab.name);
    }
  });

  // 3) Định dạng, dropdown, ghi chú, khoá
  MONYZ_SCHEMA.forEach(function (tab) {
    var sh = ss.getSheetByName(tab.name);
    if (tab.kv) formatSettings_(sh, tab);
    else formatTab_(ss, sh, tab);
    protectHeader_(sh, tab);
  });
  ensureCheckTab_(ss); // tab Kiểm tra bằng công thức (T291)
  // số chính trên tab Dashboard bằng công thức (T290, Dashboard.gs); sổ bố cục cũ thì phần dưới bị dọn → cần vẽ lại
  report.dashboardReset = dbEnsureFormulaZone_(ss).lowerReset;

  // 4) Bỏ tab trống mặc định của file mới (Trang tính1 / Sheet1)
  if (freshFile) {
    ss.getSheets().forEach(function (s) {
      if (!isMonyzTab_(s.getName()) && isBlankSheet_(s) && ss.getSheets().length > 1) ss.deleteSheet(s);
    });
  }

  // File mới dựng thẳng theo schema mới nhất. File cũ chỉ được nâng phiên bản qua upgradeSchema() (Migrate.gs),
  // để không bỏ qua bước chuyển đổi dữ liệu nào.
  if (getSchemaVersion(ss) === 0) setSchemaVersion_(ss, MONYZ_SCHEMA_VERSION);
  else setSetting_('schema_version', getSchemaVersion(ss), ss); // file cũ chưa có khoá ở Cài đặt
  orderTabs_(ss);
  ss.setActiveSheet(ss.getSheetByName(schemaTab_('settings').name));
  return report;
}

/**
 * Thứ tự tab: hay xem / hay sửa đứng trước. Dashboard (xem hằng ngày) → Giao dịch (ghi hằng ngày) → Kiểm tra (xem sau
 * khi ghi) → Kế hoạch hũ (đầu tháng) → Định giá (định kì) → nợ, tài sản → báo cáo BC (xem khi cần) → các tab khai báo
 * ít sửa (Tài khoản, Hũ, Mục tiêu phân bổ, Cài đặt). Tab khác (người dùng tự thêm) giữ thứ tự cũ, xếp cuối.
 */
var MONYZ_TAB_ORDER = ['Dashboard', 'Giao dịch', 'Kiểm tra', 'Kế hoạch hũ', 'Định giá', 'Khoản vay', 'Lịch kì vay',
  'Tài sản', 'BC Tổng quan', 'BC Cảnh báo', 'BC Thu chi tháng', 'BC Kế hoạch hũ', 'BC Danh mục', 'BC Phân bổ',
  'BC Tăng trưởng', 'BC Vay nợ', 'Tài khoản', 'Hũ', 'Mục tiêu phân bổ', 'Cài đặt'];

/** Thứ tự đích (thuần, test bằng node): names = tên tab hiện có theo thứ tự hiện tại. */
function tabOrder_(names) {
  var known = MONYZ_TAB_ORDER.filter(function (n) { return names.indexOf(n) >= 0; });
  return known.concat(names.filter(function (n) { return MONYZ_TAB_ORDER.indexOf(n) < 0; }));
}

/** Sắp xếp tab theo MONYZ_TAB_ORDER; chỉ di chuyển tab lệch chỗ, giữ nguyên tab đang mở. */
function orderTabs_(ss) {
  var active = ss.getActiveSheet();
  var want = tabOrder_(ss.getSheets().map(function (sh) { return sh.getName(); }));
  want.forEach(function (name, i) {
    var sheets = ss.getSheets();
    if (sheets[i] && sheets[i].getName() === name) return;
    ss.setActiveSheet(ss.getSheetByName(name));
    ss.moveActiveSheet(i + 1);
  });
  if (active) ss.setActiveSheet(active);
}

/** Bản cho menu: chạy setup() rồi báo kết quả. */
function setupFromMenu() {
  var st = schemaStatus();
  if (st.needsUpgrade || st.tooNew) { upgradeSchemaFromMenu(); return; }
  var r = setup();
  var lines = [];
  var redraw = redrawDashboardAfterSetup_(r);
  if (redraw) lines.push(redraw);
  lines.push(r.created.length ? 'Đã tạo tab: ' + r.created.join(', ') : 'Đủ tab, không tạo thêm.');
  if (r.addedColumns.length) lines.push('Đã thêm cột: ' + r.addedColumns.join(', '));
  if (r.seeded.length) lines.push('Đã điền mặc định: ' + r.seeded.join(', '));
  lines.push('Đã áp lại định dạng, dropdown và khoá dòng tiêu đề.');
  var fresh = r.created.length > 0;
  showMascotDialog_({
    pose: fresh ? 'chao' : 'vui', title: 'monyz: cài đặt xong',
    say: fresh ? 'Chào bạn, mình là monyz. Sổ đã sẵn sàng rồi nha.' : 'Sổ đã gọn gàng, đúng cấu trúc rồi nha.',
    lines: lines.concat(['Việc tiếp: điền Tên sổ ở tab Cài đặt, rồi khai Tài khoản và Hũ (hoặc nhờ Claude làm giúp).']),
    tips: fresh ? ['lập kế hoạch hũ cho mình', 'lương về 25tr', 'trả thẻ 3 triệu'] : []
  });
}

/**
 * Sổ bố cục Dashboard cũ: setup() đã dọn phần biểu đồ + thẻ tháng (report.dashboardReset) → Cập nhật báo cáo luôn để
 * vẽ lại, khỏi để Dashboard trống nửa dưới. Trả một dòng báo kết quả ('' nếu không cần).
 */
function redrawDashboardAfterSetup_(report) {
  if (!report || !report.dashboardReset) return '';
  try {
    refreshReports(SpreadsheetApp.getActiveSpreadsheet());
    return 'Đã vẽ lại biểu đồ và thẻ tháng trên tab ' + DB_TAB + ' (bố cục mới).';
  } catch (e) {
    return 'Chưa vẽ lại được biểu đồ Dashboard (' + e.message + '). Chọn ' + MONYZ_MENU + ' → Cập nhật báo cáo.';
  }
}

function isMonyzTab_(name) {
  return MONYZ_SCHEMA.some(function (t) { return t.name === name; });
}

function isBlankSheet_(sh) {
  return sh.getLastRow() === 0 && sh.getLastColumn() === 0;
}

/** Ghi tiêu đề nếu tab trống; nếu có rồi thì thêm cột còn thiếu vào cuối. */
function ensureHeader_(sh, tab, report) {
  var idx = headerIndex_(sh);
  var missing = tab.columns.filter(function (c) { return !(c[0] in idx); });
  if (!missing.length) return;
  var start = Object.keys(idx).length ? sh.getLastColumn() + 1 : 1;
  if (sh.getMaxColumns() < start + missing.length - 1) {
    sh.insertColumnsAfter(sh.getMaxColumns(), start + missing.length - 1 - sh.getMaxColumns());
  }
  sh.getRange(1, start, 1, missing.length).setValues([missing.map(function (c) { return c[0]; })]);
  if (start > 1) missing.forEach(function (c) { report.addedColumns.push(tab.name + '.' + c[0]); });
}

/** Ghi các dòng mặc định (theo thứ tự cột schema) vào đúng vị trí cột hiện có. */
function writeRowsByHeader_(sh, tab, rows) {
  var idx = headerIndex_(sh);
  var width = sh.getLastColumn();
  var out = rows.map(function (r) {
    var line = new Array(width).fill('');
    tab.columns.forEach(function (c, j) { if (r[j] !== undefined) line[idx[c[0]] - 1] = r[j]; });
    return line;
  });
  sh.getRange(sh.getLastRow() + 1, 1, out.length, width).setValues(out);
}

function seedSettings_(sh, tab, report) {
  var have = {};
  if (sh.getLastRow() >= 2) {
    sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues().forEach(function (r) { have[String(r[0]).trim()] = true; });
  }
  var add = tab.rows.filter(function (r) { return !have[r[0]]; }).map(function (r) {
    var d = r[3].def;
    return [r[0], d === undefined ? '' : d];
  });
  if (!add.length) return;
  sh.getRange(sh.getLastRow() + 1, 1, add.length, 2).setValues(add);
  report.seeded.push(tab.name + ' (' + add.length + ' khoá)');
}

function styleHeader_(sh, width) {
  sh.setFrozenRows(1);
  sh.getRange(1, 1, 1, width)
    .setFontWeight('bold').setBackground(MONYZ_COLORS.teal800).setFontColor('#ffffff')
    .setVerticalAlignment('middle').setWrap(true);
  sh.setRowHeight(1, 36);
}

function formatSettings_(sh, tab) {
  styleHeader_(sh, 2);
  sh.setColumnWidth(1, tab.columns[0][3].w);
  sh.setColumnWidth(2, tab.columns[1][3].w);
  var n = sh.getLastRow() - 1;
  if (n < 1) return;
  var keys = sh.getRange(2, 1, n, 1).getValues();
  var byLabel = {};
  tab.rows.forEach(function (r) { byLabel[r[0]] = r; });
  sh.getRange(2, 1, n, 1).setFontWeight('bold').setBackground(MONYZ_COLORS.teal100);
  keys.forEach(function (k, i) {
    var r = byLabel[String(k[0]).trim()];
    if (!r) return;
    var row = i + 2;
    var cell = sh.getRange(row, 2);
    cell.clearDataValidations();
    cell.setNumberFormat(MONYZ_FORMATS[r[2]] || '@');
    if (r[2] === 'pct') cell.setDataValidation(numberRule_(0, 1, 'Tỉ lệ từ 0% đến 100%.'));
    else if (r[2] === 'num' || r[2] === 'vnd') cell.setDataValidation(numberRule_(0, null, 'Số không âm.'));
    else if (r[2] === 'date') cell.setDataValidation(SpreadsheetApp.newDataValidation().requireDate().setAllowInvalid(true).build());
    sh.getRange(row, 1).setNote((r[3].req ? '(Bắt buộc) ' : '') + (r[3].note || '') + '\nkey: ' + r[1]);
    if (r[3].system) cell.setBackground('#f3f3f3').setFontColor('#666666');
  });
}

function numberRule_(min, max, help) {
  var b = SpreadsheetApp.newDataValidation().setAllowInvalid(false).setHelpText(help);
  if (max === null) b.requireNumberGreaterThanOrEqualTo(min);
  else b.requireNumberBetween(min, max);
  return b.build();
}

/** Dropdown/kiểm tra cho một kiểu cột; null = không kiểm. */
function ruleFor_(ss, col) {
  var type = col[2], o = col[3] || {};
  var dv = SpreadsheetApp.newDataValidation();
  switch (type) {
    case 'enum':
      return dv.requireValueInList(MONYZ_ENUMS[o.list], true).setAllowInvalid(false).build();
    case 'ref': {
      var target = ss.getSheetByName(schemaTab_(o.ref).name);
      // Cột A của tab đích là mã. loose: giá trị ngoài danh sách chỉ cảnh báo, không chặn.
      if (o.extra) {
        // Có mã đặc biệt (vd. '_THU' ở Kế hoạch hũ) thì dùng danh sách tĩnh = mã đặc biệt + mã ở tab đích, để chọn được
        // mà không hiện "Invalid". Danh sách tĩnh nên phải dựng lại khi sửa tab đích (onEditSetup_ → refreshExtraRefValidation).
        var ids = target.getLastRow() < 2 ? [] : target.getRange(2, 1, target.getLastRow() - 1, 1).getValues()
          .map(function (r) { return String(r[0]).trim(); }).filter(function (v) { return v !== ''; });
        return dv.requireValueInList(o.extra.concat(ids), true).setAllowInvalid(!!o.loose).build();
      }
      return dv.requireValueInRange(target.getRange('A2:A'), true).setAllowInvalid(!!o.loose).build();
    }
    case 'member': {
      var m = getMembers_(ss);
      return m.length ? dv.requireValueInList(m, true).setAllowInvalid(false).build() : null;
    }
    case 'bool': return dv.requireCheckbox().build();
    case 'vnd': return numberRule_(0, null, 'Số tiền không âm (VND, không ghi dấu âm).');
    case 'pct': return numberRule_(0, 1, 'Tỉ lệ từ 0% đến 100%.');
    case 'num': return dv.requireNumberGreaterThanOrEqualTo(0).setAllowInvalid(false).build();
    case 'date': case 'month': case 'datetime':
      // Chỉ cảnh báo, không chặn: cách Sheets hiểu "15/12/2026" phụ thuộc locale; chặn cứng làm người dùng không nhập được.
      return dv.requireDate().setAllowInvalid(true).setHelpText('Nhập ngày, vd. 15/12/2026 hoặc 2026-12-15.').build();
    default: return null;
  }
}

function formatTab_(ss, sh, tab) {
  var idx = headerIndex_(sh);
  styleHeader_(sh, sh.getLastColumn());
  if (tab.frozenCols) sh.setFrozenColumns(tab.frozenCols);
  var rows = sh.getMaxRows() - 1;
  if (rows < 1) { sh.insertRowsAfter(1, 999); rows = 999; }
  tab.columns.forEach(function (col) {
    var c = idx[col[0]];
    if (!c) return;
    var o = col[3] || {};
    var head = sh.getRange(1, c);
    head.setNote((o.req ? '(Bắt buộc) ' : '') + (o.note || '') + '\nkey: ' + col[1]);
    if (o.req) head.setFontColor(MONYZ_COLORS.gold400);
    if (o.w) sh.setColumnWidth(c, o.w);
    var body = sh.getRange(2, c, rows, 1);
    var fmt = MONYZ_FORMATS[col[2]];
    if (fmt && col[2] !== 'text') body.setNumberFormat(fmt);
    var rule = ruleFor_(ss, col);
    if (rule) body.setDataValidation(rule); else body.clearDataValidations();
  });
  // Cột hệ thống (tự tính / tự ghi) tô xám để người dùng biết không cần nhập.
  ['Trạng thái', 'Tạo lúc'].forEach(function (name) {
    if (idx[name]) sh.getRange(2, idx[name], rows, 1).setBackground('#f3f3f3').setFontColor('#666666');
  });
}

/**
 * Khoá vùng hệ thống: dòng tiêu đề mọi tab (+ cột Khoá của Cài đặt).
 * Dùng chế độ cảnh báo (warningOnly): người cùng sửa sổ vẫn nhập dữ liệu bình thường,
 * chỉ khi sửa tiêu đề mới hiện hộp "Bạn có chắc?" - đổi tên cột làm hỏng AI và báo cáo.
 */
function protectHeader_(sh, tab) {
  var desc = 'monyz: vùng hệ thống';
  sh.getProtections(SpreadsheetApp.ProtectionType.RANGE).forEach(function (p) {
    if (p.getDescription() === desc) p.remove();
  });
  var ranges = [sh.getRange(1, 1, 1, sh.getMaxColumns())];
  if (tab.kv && sh.getLastRow() >= 2) ranges.push(sh.getRange(2, 1, sh.getLastRow() - 1, 1));
  ranges.forEach(function (r) { r.protect().setDescription(desc).setWarningOnly(true); });
}

// ---------------------------------------------------------------------------
// Phiên bản cấu trúc trong file (T236 dùng để nâng cấp)
// ---------------------------------------------------------------------------

// Ghi hai nơi (T293): developer metadata là nguồn chính của Apps Script; khoá `schema_version` ở tab Cài đặt là bản
// sao để connector Google Sheets / AI (không đọc được developer metadata) biết sổ ở cấu trúc nào.
var MONYZ_SCHEMA_META_KEY = 'monyz_schema_version';

function getSchemaVersion(ss) {
  ss = ss || SpreadsheetApp.getActiveSpreadsheet();
  var m = ss.createDeveloperMetadataFinder().withKey(MONYZ_SCHEMA_META_KEY).find();
  return m.length ? Number(m[0].getValue()) : 0;
}

function setSchemaVersion_(ss, v) {
  var m = ss.createDeveloperMetadataFinder().withKey(MONYZ_SCHEMA_META_KEY).find();
  if (m.length) m[0].setValue(String(v));
  else ss.addDeveloperMetadata(MONYZ_SCHEMA_META_KEY, String(v), SpreadsheetApp.DeveloperMetadataVisibility.DOCUMENT);
  setSetting_('schema_version', v, ss);
}

/** Ghi giá trị một khoá ở tab Cài đặt (thêm dòng nếu thiếu). Không có tab Cài đặt thì bỏ qua. */
function setSetting_(key, value, ss) {
  ss = ss || SpreadsheetApp.getActiveSpreadsheet();
  var tab = schemaTab_('settings');
  var spec = null;
  tab.rows.forEach(function (r) { if (r[1] === key) spec = r; });
  var sh = ss.getSheetByName(tab.name);
  if (!sh || !spec) return;
  var n = sh.getLastRow() - 1;
  var labels = n > 0 ? sh.getRange(2, 1, n, 1).getValues() : [];
  for (var i = 0; i < labels.length; i++) {
    if (String(labels[i][0]).trim() === spec[0]) { sh.getRange(i + 2, 2).setValue(value); return; }
  }
  sh.getRange(sh.getLastRow() + 1, 1, 1, 2).setValues([[spec[0], value]]);
}

// ---------------------------------------------------------------------------
// onEdit: tự sinh Mã GD cho dòng gõ tay, cập nhật dropdown Người khi đổi Thành viên
// ---------------------------------------------------------------------------

function onEditSetup_(e) {
  if (!e || !e.range) return;
  var sh = e.range.getSheet();
  var name = sh.getName();
  if (name === schemaTab_('transactions').name && e.range.getRow() >= 2) fillTxnSystemCols_(sh, e.range);
  else if (name === schemaTab_('settings').name && e.range.getColumn() <= 2) refreshMemberValidation(sh.getParent());
  else if (e.range.getColumn() === 1 && e.range.getRow() >= 2) refreshExtraRefValidation(sh.getParent(), name);
}

/** Dòng Giao dịch mới gõ tay: điền Mã GD kế tiếp, Tạo lúc, Nguồn nhập = Tay (chỉ ô đang trống). */
function fillTxnSystemCols_(sh, range) {
  var idx = headerIndex_(sh);
  var cId = idx['Mã GD'], cAt = idx['Tạo lúc'], cSrc = idx['Nguồn nhập'];
  if (!cId) return;
  var r0 = range.getRow(), n = range.getNumRows(), width = sh.getLastColumn();
  var rows = sh.getRange(r0, 1, n, width).getValues();
  var next = null, now = new Date();
  for (var i = 0; i < n; i++) {
    var row = rows[i];
    var hasData = row.some(function (v, j) { return v !== '' && j + 1 !== cId && j + 1 !== cAt && j + 1 !== cSrc; });
    if (!hasData) continue;
    if (row[cId - 1] === '') {
      if (next === null) next = nextTxnNumber_(sh, cId);
      sh.getRange(r0 + i, cId).setValue(formatTxnId_(next++));
    }
    if (cAt && row[cAt - 1] === '') sh.getRange(r0 + i, cAt).setValue(now);
    if (cSrc && row[cSrc - 1] === '') sh.getRange(r0 + i, cSrc).setValue('Tay');
  }
}

function nextTxnNumber_(sh, cId) {
  var last = sh.getLastRow();
  var max = 0;
  if (last >= 2) {
    sh.getRange(2, cId, last - 1, 1).getValues().forEach(function (r) {
      var m = /^G(\d+)$/.exec(String(r[0]).trim());
      if (m) max = Math.max(max, Number(m[1]));
    });
  }
  return max + 1;
}

function formatTxnId_(n) {
  var s = String(n);
  while (s.length < MONYZ_TXN_ID_DIGITS) s = '0' + s;
  return MONYZ_TXN_ID_PREFIX + s;
}

/** Sửa mã ở tab tên targetName: dựng lại các dropdown ref có mã đặc biệt (extra) trỏ tới tab đó. */
function refreshExtraRefValidation(ss, targetName) {
  MONYZ_SCHEMA.forEach(function (tab) {
    tab.columns.forEach(function (col) {
      var o = col[3] || {};
      if (col[2] !== 'ref' || !o.extra || schemaTab_(o.ref).name !== targetName) return;
      var sh = ss.getSheetByName(tab.name);
      var c = sh ? headerIndex_(sh)[col[0]] : null;
      if (!c || sh.getMaxRows() < 2) return;
      sh.getRange(2, c, sh.getMaxRows() - 1, 1).setDataValidation(ruleFor_(ss, col));
    });
  });
}

/** Áp lại dropdown cột Người theo Cài đặt → Thành viên. */
function refreshMemberValidation(ss) {
  ss = ss || SpreadsheetApp.getActiveSpreadsheet();
  var tab = schemaTab_('transactions');
  var sh = ss.getSheetByName(tab.name);
  if (!sh) return;
  var idx = headerIndex_(sh);
  tab.columns.forEach(function (col) {
    if (col[2] !== 'member' || !idx[col[0]]) return;
    var body = sh.getRange(2, idx[col[0]], sh.getMaxRows() - 1, 1);
    var rule = ruleFor_(ss, col);
    if (rule) body.setDataValidation(rule); else body.clearDataValidations();
  });
}

// ---------------------------------------------------------------------------
// Kiểm tra dữ liệu (spec §3.4, §3.10, §4). Trả danh sách lỗi; báo cáo Cảnh báo (T214) dùng lại.
// ---------------------------------------------------------------------------

/** Trường bắt buộc thêm theo loại giao dịch (key cột). */
var MONYZ_TXN_REQUIRED = {
  income: ['to_account', 'category'], allocate: ['from_account', 'jar_id'], expense: ['from_account', 'jar_id', 'category'],
  transfer: ['from_account', 'to_account'], buy: ['asset_id'], sell: ['to_account', 'asset_id', 'principal', 'interest'],
  yield: ['to_account', 'asset_id'], write_off: ['asset_id'], capital_in: ['jar_id'], invest_fee: ['from_account', 'asset_id'],
  borrow: ['loan_id'], repay: ['loan_id'], lend: ['loan_id'], collect: ['to_account', 'loan_id'],
  hold_in: ['to_account'], hold_out: ['from_account'], adjust: ['note']
};

/** Đọc tab thành mảng object theo key cột (bỏ dòng trống). Mỗi object có _row = số dòng trên sheet. */
function readTab(key, ss) {
  ss = ss || SpreadsheetApp.getActiveSpreadsheet();
  var tab = schemaTab_(key);
  var sh = ss.getSheetByName(tab.name);
  if (!sh || sh.getLastRow() < 2) return [];
  var idx = headerIndex_(sh);
  var vals = sh.getRange(2, 1, sh.getLastRow() - 1, sh.getLastColumn()).getValues();
  var out = [];
  vals.forEach(function (r, i) {
    if (r.every(function (v) { return v === ''; })) return;
    var o = { _row: i + 2 };
    tab.columns.forEach(function (c) { o[c[1]] = idx[c[0]] ? r[idx[c[0]] - 1] : ''; });
    out.push(o);
  });
  return out;
}

/** Kiểm tra dữ liệu, trả [{tab, row, id, msg}]. */
function checkData(ss) {
  ss = ss || SpreadsheetApp.getActiveSpreadsheet();
  var issues = [];
  var labels = {};
  schemaTab_('transactions').columns.forEach(function (c) { labels[c[1]] = c[0]; });
  var ids = function (key, field) {
    var s = {};
    readTab(key, ss).forEach(function (r) { if (r[field] !== '') s[String(r[field])] = true; });
    return s;
  };
  var refs = { from_account: ids('accounts', 'account_id'), to_account: ids('accounts', 'account_id'),
    jar_id: ids('jars', 'jar_id'), asset_id: ids('assets', 'asset_id'), loan_id: ids('loans', 'loan_id') };
  var seen = {};
  var TXN = schemaTab_('transactions').name;

  readTab('transactions', ss).forEach(function (t) {
    var add = function (msg) { issues.push({ tab: TXN, row: t._row, id: t.txn_id, msg: msg }); };
    if (t.txn_id === '') add('thiếu Mã GD');
    else if (seen[t.txn_id]) add('trùng Mã GD với dòng ' + seen[t.txn_id]);
    else seen[t.txn_id] = t._row;
    if (!isDate_(t.date)) add('Ngày trống hoặc không phải ngày');
    var k = MONYZ_TXN_KEYS[t.type];
    if (!k) { add('Loại "' + t.type + '" không hợp lệ'); return; }
    if (typeof t.amount !== 'number' || !(t.amount > 0)) add('Số tiền phải > 0');
    (MONYZ_TXN_REQUIRED[k] || []).forEach(function (f) { if (t[f] === '') add(t.type + ' cần ' + labels[f]); });
    Object.keys(refs).forEach(function (f) {
      if (t[f] !== '' && !refs[f][String(t[f])]) add(labels[f] + ' "' + t[f] + '" chưa khai');
    });
    var p = Number(t.principal || 0), it = Number(t.interest || 0);
    if ((k === 'repay' || k === 'collect') && (t.principal !== '' || t.interest !== '') && Math.abs(p + it - t.amount) > 0.5) {
      add('Phần gốc + Phần lãi (' + (p + it) + ') khác Số tiền (' + t.amount + ')');
    }
    if (k === 'sell' && Math.abs(p + it - t.amount) > 0.5) add('Bán: Phần gốc + Phần lãi khác Số tiền');
  });

  var sums = {};
  readTab('targets', ss).forEach(function (r) { sums[r.dimension] = (sums[r.dimension] || 0) + Number(r.target_pct || 0); });
  Object.keys(sums).forEach(function (d) {
    if (Math.abs(sums[d] - 1) > 0.0001) {
      issues.push({ tab: schemaTab_('targets').name, row: '', id: d, msg: 'tổng Tỉ lệ mong muốn = ' + Math.round(sums[d] * 10000) / 100 + '%, cần 100%' });
    }
  });
  return issues;
}

// ---------------------------------------------------------------------------
// Tab Kiểm tra (T291): cùng quy tắc với checkData() nhưng bằng CÔNG THỨC, để dòng ghi qua API/AI (không chạy
// onEdit, không bị dropdown chặn) vẫn được đánh dấu ngay, không cần cấp quyền Apps Script. AI đọc lại tab này sau khi ghi.
// setup() sinh lại công thức theo vị trí cột hiện có (Sheets tự dời tham chiếu khi người dùng chèn/di chuyển cột).
// ---------------------------------------------------------------------------

var MONYZ_CHECK_TAB = 'Kiểm tra';
var MONYZ_CHECK_FIRST_ROW = 5; // dòng đầu của bảng lỗi (dòng 4 là tiêu đề)

function colLetter_(n) {
  var s = '';
  while (n > 0) { var m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); }
  return s;
}

/**
 * Vùng dữ liệu một cột (từ dòng 2 tới hết tab) dùng trong công thức, cú pháp en_US.
 * KHÔNG viết 'Tab'!X2:X: tab trống mà ghi bằng values.append (connector Sheets của AI), Sheets chèn dòng ngay dưới
 * tiêu đề và dời mọi tham chiếu X2:X thành X4:X, nên dòng đầu biến mất khỏi Dashboard / Kiểm tra (T330).
 * Tham chiếu cả cột X:X không bị dời khi chèn dòng.
 */
function colRange_(tabName, L) {
  var c = "'" + tabName + "'!" + L + ':' + L;
  return 'INDEX(' + c + ',2):INDEX(' + c + ',ROWS(' + c + '))';
}

/**
 * Ghi công thức viết theo cú pháp en_US (dấu phẩy ngăn đối số, {"a","b"}). setFormula đọc công thức theo locale của
 * file: sổ vi_VN cần dấu chấm phẩy, nên ghi thẳng sẽ ra #ERROR! (thấy khi nâng cấp file DEV, T329). Tạm đổi locale sang
 * en_US, ghi, rồi trả lại: Sheets lưu công thức dạng nội bộ, đổi locale chỉ đổi cách hiển thị.
 * items: [[Range, công thức], ...].
 */
function setFormulasEn_(ss, items) {
  var loc = ss.getSpreadsheetLocale();
  var swap = !/^en(_|$)/.test(loc);
  if (swap) ss.setSpreadsheetLocale('en_US');
  try {
    items.forEach(function (it) { it[0].setFormula(it[1]); });
    SpreadsheetApp.flush();
  } finally {
    if (swap) { ss.setSpreadsheetLocale(loc); SpreadsheetApp.flush(); }
  }
}

/** Chuỗi công thức mảng {"a","b"} (cú pháp en_US, ghi bằng setFormulasEn_). */
function fxList_(arr) {
  return '{' + arr.map(function (v) { return '"' + String(v).replace(/"/g, '""') + '"'; }).join(',') + '}';
}

/**
 * Công thức bảng lỗi. colOf(tabKey, label) → số cột (1-based) hoặc 0. Thuần (không gọi Sheets) để test được bằng node.
 * Kết quả: 4 cột Tab | Dòng | Mã | Lỗi, mỗi dòng sai một dòng (các lỗi nối bằng "; "); không có lỗi thì trống.
 */
function checkFormula_(colOf) {
  var tx = schemaTab_('transactions'), T = "'" + tx.name + "'!";
  var lab = {}; tx.columns.forEach(function (c) { lab[c[1]] = c[0]; });
  var rng = function (tabKey, key) {
    var t = schemaTab_(tabKey), label = null;
    t.columns.forEach(function (c) { if (c[1] === key) label = c[0]; });
    var n = colOf(tabKey, label);
    if (!n) throw new Error('monyz: tab ' + t.name + ' thiếu cột ' + label);
    return colRange_(t.name, colLetter_(n));
  };
  var v = {}; // tên biến LET theo key cột Giao dịch
  ['txn_id', 'date', 'type', 'amount', 'from_account', 'to_account', 'jar_id', 'category', 'asset_id', 'loan_id',
    'principal', 'interest', 'note'].forEach(function (k) { v[k] = 'c_' + k; });
  var defs = Object.keys(v).map(function (k) { return v[k] + ',' + rng('transactions', k); });

  var m = [];
  m.push('IF(c_txn_id="","thiếu Mã GD; ","")');
  m.push('IF((c_txn_id<>"")*(IFNA(MATCH(c_txn_id,c_txn_id,0),0)<>rn-1),"trùng Mã GD với dòng "&(IFNA(MATCH(c_txn_id,c_txn_id,0),0)+1)&"; ","")');
  m.push('IF(ISNUMBER(c_date),"","Ngày trống hoặc không phải ngày; ")');
  m.push('IF(ok_type,"","Loại """&c_type&""" không hợp lệ; ")');
  m.push('IF(IF(ISNUMBER(c_amount),c_amount>0,FALSE),"","Số tiền phải > 0; ")');
  // bắt buộc theo loại (MONYZ_TXN_REQUIRED): gom theo trường
  var byField = {};
  Object.keys(MONYZ_TXN_REQUIRED).forEach(function (k) {
    var type = null;
    Object.keys(MONYZ_TXN_KEYS).forEach(function (t) { if (MONYZ_TXN_KEYS[t] === k) type = t; });
    MONYZ_TXN_REQUIRED[k].forEach(function (f) { (byField[f] = byField[f] || []).push(type); });
  });
  Object.keys(byField).forEach(function (f) {
    if (!v[f]) throw new Error('monyz: checkFormula_ thiếu biến cho ' + f);
    m.push('IF(ISNUMBER(MATCH(c_type,' + fxList_(byField[f]) + ',0))*(' + v[f] + '=""),c_type&" cần ' + lab[f] + '; ","")');
  });
  // mã tham chiếu chưa khai (cột A của tab đích là mã)
  var refTab = { from_account: 'accounts', to_account: 'accounts', jar_id: 'jars', asset_id: 'assets', loan_id: 'loans' };
  Object.keys(refTab).forEach(function (f) {
    var dst = colRange_(schemaTab_(refTab[f]).name, 'A');
    m.push('IF((' + v[f] + '<>"")*ISNA(MATCH(' + v[f] + ',' + dst + ',0)),"' + lab[f] + ' """&' + v[f] + '&""" chưa khai; ","")');
  });
  // gốc + lãi = số tiền: Trả nợ/Thu nợ khi có tách gốc/lãi; Bán tài sản luôn
  m.push('IF(IFERROR((((c_type="Trả nợ")+(c_type="Thu nợ"))*((c_principal<>"")+(c_interest<>"")>0)+(c_type="Bán tài sản"))' +
    '*(ABS(p_v+i_v-c_amount)>0.5),FALSE),"Phần gốc + Phần lãi ("&(p_v+i_v)&") khác Số tiền; ","")');

  var tg = schemaTab_('targets');
  var tDim = rng('targets', 'dimension'), tPct = rng('targets', 'target_pct');

  return '=ARRAYFORMULA(LET(' + defs.join(',') + ',' +
    'rn,ROW(c_txn_id),' +
    'used,(LEN(c_txn_id)+LEN(c_date)+LEN(c_type)+LEN(c_amount))>0,' +
    'ok_type,ISNUMBER(MATCH(c_type,' + fxList_(MONYZ_ENUMS.txnType) + ',0)),' +
    'p_v,IF(ISNUMBER(c_principal),c_principal,0),i_v,IF(ISNUMBER(c_interest),c_interest,0),' +
    'msg,REGEXREPLACE(' + m.join('&') + ',"; $",""),' +
    'tx,FILTER({IF(rn,"' + tx.name + '"),rn,c_txn_id&"",msg},used,msg<>""),' +
    'dims,' + fxList_(MONYZ_ENUMS.targetDimension).replace(/,/g, ';') + ',' +
    'sm,SUMIF(' + tDim + ',dims,' + tPct + '),cnt,COUNTIF(' + tDim + ',dims),' +
    'tgt,FILTER({IF(cnt,"' + tg.name + '"),IF(cnt,""),dims,"tổng Tỉ lệ mong muốn = "&ROUND(sm*100,2)&"%, cần 100%"},cnt>0,ABS(sm-1)>0.0001),' +
    'stk,VSTACK(tx,tgt),' +
    'IFERROR(FILTER(stk,NOT(ISERROR(CHOOSECOLS(stk,1)))),"")))';
}

/** Tạo / dựng lại tab Kiểm tra (gọi từ setup()). */
function ensureCheckTab_(ss) {
  var sh = ss.getSheetByName(MONYZ_CHECK_TAB);
  if (!sh) { sh = ss.insertSheet(MONYZ_CHECK_TAB, ss.getSheets().length); }
  sh.setTabColor(MONYZ_COLORS.gold600);
  sh.getProtections(SpreadsheetApp.ProtectionType.SHEET).forEach(function (p) { p.remove(); });
  sh.clear();
  var cols = {};
  var colOf = function (tabKey, label) {
    if (!cols[tabKey]) { var s = ss.getSheetByName(schemaTab_(tabKey).name); cols[tabKey] = s ? headerIndex_(s) : {}; }
    return cols[tabKey][label] || 0;
  };
  var F = MONYZ_CHECK_FIRST_ROW;
  sh.getRange('A1').setValue('Số dòng lỗi').setFontWeight('bold');
  sh.getRange('B1').setFontWeight('bold').setFontSize(14);
  sh.getRange('A2').setValue('Tự tính bằng công thức, không sửa tay. Sửa ở tab gốc (cột Dòng = số dòng trên tab đó) thì bảng tự cập nhật.')
    .setFontColor('#666666').setFontStyle('italic');
  sh.getRange(F - 1, 1, 1, 4).setValues([['Tab', 'Dòng', 'Mã', 'Lỗi']])
    .setFontWeight('bold').setBackground(MONYZ_COLORS.teal800).setFontColor('#ffffff');
  setFormulasEn_(ss, [
    [sh.getRange('B1'), '=COUNTIF(D' + F + ':D,"?*")'],
    [sh.getRange('C1'), '=IF(B1=0,"Không thấy lỗi","Có "&B1&" dòng cần sửa: xem bảng dưới")'],
    [sh.getRange(F, 1), checkFormula_(colOf)]
  ]);
  sh.setColumnWidth(1, 130); sh.setColumnWidth(2, 60); sh.setColumnWidth(3, 110); sh.setColumnWidth(4, 520);
  sh.setFrozenRows(F - 1);
  var red = SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied('=$B$1>0').setFontColor('#c62828')
    .setRanges([sh.getRange('B1:C1')]).build();
  var green = SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied('=$B$1=0').setFontColor('#2e7d32')
    .setRanges([sh.getRange('B1:C1')]).build();
  sh.setConditionalFormatRules([red, green]);
  sh.protect().setDescription('monyz: kiểm tra tự tính').setWarningOnly(true);
}

function checkDataFromMenu() {
  var issues = checkData();
  var ui = SpreadsheetApp.getUi();
  if (!issues.length) { ui.alert('monyz: kiểm tra dữ liệu', 'Không thấy lỗi.', ui.ButtonSet.OK); return; }
  var lines = issues.slice(0, 40).map(function (x) {
    return x.tab + (x.row ? ' dòng ' + x.row : '') + (x.id ? ' (' + x.id + ')' : '') + ': ' + x.msg;
  });
  if (issues.length > 40) lines.push('... và ' + (issues.length - 40) + ' lỗi khác');
  ui.alert('monyz: ' + issues.length + ' lỗi', lines.join('\n'), ui.ButtonSet.OK);
}
