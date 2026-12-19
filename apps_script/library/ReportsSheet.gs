/**
 * monyz - Ghi các tab báo cáo (T214 / S2). Bộ tính: Reports.gs (thuần, có test node).
 *
 * Menu monyz → Cập nhật báo cáo: đọc 10 tab dữ liệu, tính lại tại hôm nay, ghi đè tab Dashboard (Dashboard.gs) và 8 tab "BC ...":
 *   BC Tổng quan (§6.1), BC Thu chi tháng (§6.2), BC Kế hoạch hũ (§6.3), BC Tăng trưởng (§6.4 + §6.5),
 *   BC Vay nợ (§6.6), BC Phân bổ (§6.7), BC Danh mục (§6.8), BC Cảnh báo (§6.9).
 * Ghi kèm cột Trạng thái (tự tính) của tab Tài sản.
 * Tab báo cáo là số tĩnh (không công thức), khoá chế độ cảnh báo; riêng cột "Giá trị mới" của BC Danh mục cho nhập:
 * gõ số vào thì onEdit thêm một dòng Định giá (Ngày = hôm nay, Nguồn = Tay) rồi xoá ô (spec §3.6).
 */

var RP_TABS = {
  overview: 'BC Tổng quan', monthly: 'BC Thu chi tháng', plan: 'BC Kế hoạch hũ', growth: 'BC Tăng trưởng',
  debt: 'BC Vay nợ', allocation: 'BC Phân bổ', holdings: 'BC Danh mục', alerts: 'BC Cảnh báo'
};
var RP_NEW_VALUE_HEADER = 'Giá trị mới';
var RP_VAL_NOTE = 'nhập ở BC Danh mục';
var RP_FMT = { vnd: '#,##0;-#,##0', pct: '0.0%;-0.0%', ratio: '0.00', date: 'dd/mm/yyyy', month: 'mm/yyyy', num: '#,##0.####', text: '@' };
var RP_TAB_COLOR = '#1F9E89'; // teal-500 (tokens thương hiệu)

// ---------------------------------------------------------------------------
// Đọc sổ
// ---------------------------------------------------------------------------

function rpReadSettings_(ss) {
  var tab = schemaTab_('settings');
  var byLabel = {};
  tab.rows.forEach(function (r) { byLabel[r[0]] = r[1]; });
  var out = {};
  var sh = ss.getSheetByName(tab.name);
  if (!sh || sh.getLastRow() < 2) return out;
  sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues().forEach(function (r) {
    var k = byLabel[String(r[0]).trim()];
    if (k) out[k] = r[1];
  });
  return out;
}

function rpReadBook_(ss) {
  var raw = { settings: rpReadSettings_(ss) };
  ['jars', 'accounts', 'transactions', 'assets', 'valuations', 'loans', 'loan_periods', 'jar_plans', 'targets']
    .forEach(function (k) { raw[k] = readTab(k, ss); });
  return raw;
}

// ---------------------------------------------------------------------------
// Ghi một tab báo cáo từ các khối
// ---------------------------------------------------------------------------

/**
 * block = { title, cols: [[tiêu đề, kiểu]], rows: [[...]], note }
 * kiểu: vnd | pct | ratio | date | month | num | text. Ô ngày nhận số yyyymmdd (hoặc yyyymm với month).
 */
function rpCell_(v, type) {
  if (v === null || v === undefined || (typeof v === 'number' && !isFinite(v))) return '';
  if (type === 'date') return typeof v === 'number' ? rpDayToDate_(v) : v;
  if (type === 'month') return typeof v === 'number' ? rpMonthToDate_(v) : v;
  if (type === 'vnd' && typeof v === 'number') return Math.round(v);
  return v;
}

function rpWriteTab_(ss, name, title, subtitle, blocks, opts) {
  opts = opts || {};
  var sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name, ss.getSheets().length);
  sh.setTabColor(RP_TAB_COLOR);
  sh.getProtections(SpreadsheetApp.ProtectionType.SHEET).forEach(function (p) { p.remove(); });
  sh.clear();
  sh.setFrozenRows(0);
  var width = Math.max(2, Math.max.apply(null, blocks.map(function (b) { return b.cols.length; })));
  var grid = [], styles = [];
  var pad = function (r) { while (r.length < width) r.push(''); return r; };
  grid.push(pad([title])); grid.push(pad([subtitle])); grid.push(pad([]));
  blocks.forEach(function (b) {
    var r0 = grid.length + 1;
    grid.push(pad([b.title]));
    if (b.note) grid.push(pad([b.note]));
    var hRow = grid.length + 1;
    grid.push(pad(b.cols.map(function (c) { return c[0]; })));
    var rows = b.rows.length ? b.rows : [['(chưa có dữ liệu)']];
    rows.forEach(function (r) {
      grid.push(pad(b.cols.map(function (c, j) { return b.rows.length ? rpCell_(r[j], c[1]) : (j === 0 ? r[0] : ''); })));
    });
    styles.push({ title: r0, note: b.note ? r0 + 1 : null, header: hRow, first: hRow + 1, n: rows.length, cols: b.cols, b: b });
    grid.push(pad([]));
  });
  if (sh.getMaxRows() < grid.length) sh.insertRowsAfter(sh.getMaxRows(), grid.length - sh.getMaxRows());
  if (sh.getMaxColumns() < width) sh.insertColumnsAfter(sh.getMaxColumns(), width - sh.getMaxColumns());
  sh.getRange(1, 1, grid.length, width).setValues(grid);

  sh.getRange(1, 1).setFontSize(14).setFontWeight('bold');
  sh.getRange(2, 1).setFontColor('#666666').setFontStyle('italic');
  styles.forEach(function (s) {
    sh.getRange(s.title, 1).setFontWeight('bold').setFontSize(11).setFontColor('#674ea7');
    if (s.note) sh.getRange(s.note, 1).setFontColor('#666666').setFontStyle('italic');
    sh.getRange(s.header, 1, 1, s.cols.length).setFontWeight('bold').setBackground('#263238').setFontColor('#ffffff').setWrap(true)
      .setVerticalAlignment('middle');
    if (s.b.rows.length) {
      var fmts = [];
      for (var i = 0; i < s.n; i++) fmts.push(s.cols.map(function (c) { return RP_FMT[c[1]] || '@'; }));
      sh.getRange(s.first, 1, s.n, s.cols.length).setNumberFormats(fmts);
      if (s.b.bold) s.b.bold.forEach(function (i) { sh.getRange(s.first + i, 1, 1, s.cols.length).setFontWeight('bold'); });
      if (s.b.highlightCol !== undefined) {
        sh.getRange(s.first, s.b.highlightCol + 1, s.n, 1).setBackground('#fff2cc');
      }
    }
  });
  var widths = opts.widths || [];
  for (var c = 1; c <= width; c++) sh.setColumnWidth(c, widths[c - 1] || (c === 1 ? 170 : 115));
  if (opts.frozenCols) sh.setFrozenColumns(opts.frozenCols);

  // Khoá chế độ cảnh báo: số do Apps Script tính, sửa tay sẽ bị ghi đè lần cập nhật sau
  var p = sh.protect().setDescription('monyz: báo cáo tự tính').setWarningOnly(true);
  if (opts.unprotected) p.setUnprotectedRanges(opts.unprotected(sh, styles));
  return { sheet: sh, styles: styles };
}

// ---------------------------------------------------------------------------
// Dựng từng tab
// ---------------------------------------------------------------------------

function rpJarName_(b, id) {
  return b.jar[id] ? b.jar[id].name : id;
}

function rpBuildOverview_(r) {
  var t = r.totals, b = r.book;
  var cur = r.monthly.rows[rpMonthOf_(r.day)] || null;
  var rows = [
    ['Tổng tài sản', t.total_assets, 'Tài sản đầu tư + Dự phòng + số dư TK khác (không gồm tiền giữ hộ)'],
    ['Tổng dư nợ', t.total_debt, 'Dư nợ gốc các khoản đi vay, không gồm vay nội bộ giữa hũ'],
    ['Tài sản ròng', t.net_worth, 'Tổng tài sản − Tổng dư nợ'],
    ['D/E tổng', t.de_total, 'Tổng dư nợ / Tài sản ròng'],
    ['Vốn đầu tư', t.invest_cost, 'Vốn còn lại tài sản hũ Đầu tư + cho vay từ hũ Đầu tư'],
    ['Tài sản đầu tư', t.invest_assets, 'Giá trị tài sản hũ Đầu tư + cho vay + số dư TK gắn hũ Đầu tư'],
    ['Dư nợ đầu tư', t.invest_debt, 'Dư nợ gốc khoản đi vay mục đích Đầu tư'],
    ['Vốn đầu tư (trừ nợ)', t.invest_cost_net, 'Vốn đầu tư − Dư nợ đầu tư'],
    ['Vốn chủ đầu tư', t.invest_equity, 'Tài sản đầu tư − Dư nợ đầu tư'],
    ['D/E đầu tư', t.de_invest, 'Dư nợ đầu tư / Vốn chủ đầu tư'],
    ['Dự phòng', t.reserve, 'Tài sản + cho vay + số dư TK của hũ Dự phòng']
  ];
  var types = ['vnd', 'vnd', 'vnd', 'ratio', 'vnd', 'vnd', 'vnd', 'vnd', 'vnd', 'ratio', 'vnd'];
  var main = rows.map(function (x, i) { return [x[0], types[i] === 'ratio' ? x[1] : rpCell_(x[1], 'vnd'), x[2]]; });
  var blocks = [{
    title: 'Tài sản ròng và D/E', cols: [['Chỉ số', 'text'], ['Giá trị', 'num'], ['Cách tính', 'text']], rows: main, bold: [2, 8]
  }];
  if (cur) {
    blocks.push({ title: 'Tháng này (' + (cur.month % 100) + '/' + Math.floor(cur.month / 100) + ')',
      cols: [['Chỉ số', 'text'], ['Giá trị', 'vnd']],
      rows: [['Thu', cur.income], ['Chi tiêu tiêu dùng (4 nhóm)', cur.consume], ['Dự phòng + Đầu tư', cur['Dự phòng'] + cur['Đầu tư']],
        ['Trả nợ', cur.repay]] });
  }
  var accRows = b.accounts.filter(function (a) { return a.track_balance; }).map(function (a) {
    return [a.account_id, a.name, a.held_for ? 'Giữ hộ ' + a.held_for : rpJarName_(b, a.jar_id), rpAccountBalance_(b, a.account_id, r.day)];
  });
  blocks.push({ title: 'Số dư tài khoản (tính từ Giao dịch)', cols: [['Mã TK', 'text'], ['Tên', 'text'], ['Hũ / ghi chú', 'text'], ['Số dư', 'vnd']],
    rows: accRows, note: 'Số dư lệch với thực tế: thêm giao dịch Điều chỉnh. Tài khoản bỏ tích "Theo dõi số dư" không hiện ở đây.' });
  var held = Object.keys(t.held_for);
  if (held.length) blocks.push({ title: 'Tiền giữ hộ (không tính vào tài sản)', cols: [['Giữ hộ cho', 'text'], ['Số tiền', 'vnd']],
    rows: held.map(function (k) { return [k, t.held_for[k]]; }) });
  var internal = Object.keys(t.internal_debt);
  if (internal.length) blocks.push({ title: 'Dư nợ nội bộ giữa các hũ (không tính vào Tổng dư nợ)', cols: [['Hũ cho vay', 'text'], ['Dư nợ', 'vnd']],
    rows: internal.map(function (k) { return [rpJarName_(b, k), t.internal_debt[k]]; }) });
  return blocks;
}

function rpBuildMonthly_(r) {
  var M = r.monthly;
  var rows = M.months.slice().reverse().map(function (m) {
    var x = M.rows[m];
    return [m, x.income, x['Chi tiêu'], x['Hưởng thụ'], x['Phát triển'], x['Cho đi'], x['Dự phòng'], x['Đầu tư'], x.repay,
      x.need_saving, x.spend_ratio, x.saving_ratio, x.saving_ok === null ? '' : (x.saving_ok ? 'Đạt' : 'Chưa')];
  });
  return [{
    title: 'Thu chi theo tháng (theo Tháng tính)',
    note: 'Phân bổ vào hũ tiêu dùng tính là đã chi; chi lớn trong hũ đã phân bổ không cộng thêm. Tiết kiệm thực = (Dự phòng + Đầu tư + gốc trả nợ) / Thu.',
    cols: [['Tháng', 'month'], ['Thu', 'vnd'], ['Chi tiêu', 'vnd'], ['Hưởng thụ', 'vnd'], ['Phát triển', 'vnd'], ['Cho đi', 'vnd'],
      ['Dự phòng', 'vnd'], ['Đầu tư', 'vnd'], ['Trả nợ', 'vnd'], ['Cần tiết kiệm', 'vnd'], ['Tỉ lệ chi/thu', 'pct'],
      ['Tỉ lệ tiết kiệm thực', 'pct'], ['Đạt mục tiêu tiết kiệm', 'text']],
    rows: rows
  }];
}

function rpBuildPlan_(r) {
  return [{
    title: 'Kế hoạch so với thực tế theo hũ',
    note: 'Kế hoạch lấy từ tab Kế hoạch hũ (Số tiền, hoặc Tỉ lệ × Thu dự kiến ở dòng _THU). Thực tế = phân bổ + chi thẳng chưa phân bổ. 12 tháng gần nhất.',
    cols: [['Tháng', 'month'], ['Hũ', 'text'], ['Kế hoạch', 'vnd'], ['Thực tế', 'vnd'], ['Chênh lệch', 'vnd'], ['% thực hiện', 'pct'],
      ['Chi lớn đã ghi', 'vnd'], ['Còn lại trong hũ', 'vnd']],
    rows: r.plan.map(function (p) { return [p.month, p.jar_name, p.planned, p.actual, p.diff, p.pct, p.expense, p.jar_left]; })
  }];
}

function rpBuildGrowth_(r) {
  return [{
    title: 'Dòng tiền đầu tư và tăng trưởng vốn chủ (giá trị tại cuối tháng)',
    note: 'Vốn bỏ thêm = Phân bổ vào hũ Đầu tư + Góp vốn chủ + Chuyển vào/ra TK hũ Đầu tư + Điều chỉnh đầu kì. "Ước tính" = có tài sản chưa định giá trong tháng (tính theo vốn).',
    cols: [['Tháng', 'month'], ['Phân bổ', 'vnd'], ['Góp vốn chủ', 'vnd'], ['Chuyển + điều chỉnh', 'vnd'], ['Vốn bỏ thêm', 'vnd'],
      ['Vốn gốc', 'vnd'], ['Giá trị danh mục', 'vnd'], ['Tổng nợ', 'vnd'], ['Vốn chủ', 'vnd'], ['Chênh lệch', 'vnd'],
      ['Equity Return', 'pct'], ['Số tháng', 'num'], ['Lãi TB năm', 'pct'], ['CAGR', 'pct'], ['Ghi chú', 'text']],
    rows: r.growth.slice().reverse().map(function (g) {
      return [g.month, g.flow_allocate, g.flow_capital_in, g.flow_transfer + g.flow_adjust, g.flow, g.base, g.asset, g.debt, g.equity,
        g.gain, g.ret, g.months, g.annual, g.cagr, g.estimated ? 'ước tính' : ''];
    })
  }];
}

function rpBuildDebt_(r) {
  var D = r.debt;
  var cols = [['Mã', 'text'], ['Đối tác', 'text'], ['Chiều', 'text'], ['Ngày vay', 'date'], ['Mục đích', 'text'], ['Gốc ban đầu', 'vnd'],
    ['Gốc đã trả/thu', 'vnd'], ['Dư nợ gốc', 'vnd'], ['Lãi dự kiến', 'vnd'], ['Lãi đến hạn', 'vnd'], ['Lãi đã trả/thu', 'vnd'],
    ['Dư nợ lãi', 'vnd'], ['Dư nợ lãi dự kiến', 'vnd'], ['Tổng gốc lãi còn lại', 'vnd'], ['Kì đến hạn tiếp', 'date'], ['Tình trạng', 'text']];
  var row = function (s) {
    return [s.loan_id, s.counterparty, s.direction, s.start_day, s.purpose, s.disbursed, s.paid_principal, s.outstanding,
      s.interest_expected, s.interest_due, s.interest_paid, s.interest_outstanding, s.interest_outstanding_expected,
      s.total_remaining, s.next_due_day, s.status];
  };
  var ext = D.loans.filter(function (s) { return !s.internal; });
  ext.sort(function (a, b) { return (a.done - b.done) || (a.direction < b.direction ? 1 : a.direction > b.direction ? -1 : 0) || (a.loan_id < b.loan_id ? -1 : 1); });
  var blocks = [
    { title: 'Tổng', cols: [['Chỉ số', 'text'], ['Đi vay', 'vnd'], ['Cho vay', 'vnd']],
      rows: [['Tổng giải ngân', D.total.borrowed, D.total.lent], ['Đã trả / đã thu gốc', D.total.repaid, D.total.collected],
        ['Dư nợ gốc (còn nợ / còn phải thu)', D.total.outstanding, D.total.receivable], ['Dư nợ lãi đến hạn', D.total.interest_outstanding, '']],
      note: 'Không gồm khoản vay nội bộ giữa các hũ.', bold: [2] },
    { title: 'Theo đối tác', cols: [['Đối tác', 'text'], ['Đi vay', 'vnd'], ['Đã trả gốc', 'vnd'], ['Còn nợ', 'vnd'], ['Cho vay', 'vnd'],
      ['Đã thu gốc', 'vnd'], ['Còn phải thu', 'vnd']],
      rows: D.parties.map(function (p) { return [p.counterparty, p.borrowed, p.repaid, p.owe, p.lent, p.collected, p.receivable]; }) },
    { title: 'Theo khoản vay', cols: cols, rows: ext.map(row) }
  ];
  if (D.internal.length) blocks.push({ title: 'Vay nội bộ giữa các hũ', cols: cols, rows: D.internal.map(row) });
  return blocks;
}

function rpBuildAllocation_(r) {
  var A = r.allocation;
  var mk = function (x, planned) {
    return x.rows.map(function (q) {
      var base = [q.key, q.value, q.share, q.target, q.gap];
      return planned ? base.concat([q.planned_value, q.planned_gap]) : base;
    }).concat([planned ? ['Tổng', x.total, 1, '', '', '', ''] : ['Tổng', x.total, 1, '', '']]);
  };
  var head = [['', 'text'], ['Giá trị', 'vnd'], ['Tỉ lệ', 'pct'], ['Mong muốn', 'pct'], ['Cần thêm (+) / bớt (−)', 'vnd']];
  return [
    { title: 'Tháp tài sản theo lớp (hũ Đầu tư + Dự phòng, gồm cho vay)', note: 'Mong muốn lấy từ tab Mục tiêu phân bổ (Theo = Lớp tài sản).',
      cols: [['Lớp', 'text']].concat(head.slice(1)), rows: mk(A.tiers, false), bold: [A.tiers.rows.length] },
    { title: 'Phân bổ theo loại tài sản', note: 'Cột "theo dự kiến" = Mong muốn × Tổng tài sản tài chính dự kiến (tab Cài đặt).',
      cols: [['Loại', 'text']].concat(head.slice(1)).concat([['Giá trị mong muốn theo dự kiến', 'vnd'], ['Tăng/giảm theo dự kiến', 'vnd']]),
      rows: mk(A.types, true), bold: [A.types.rows.length] },
    { title: 'Hiệu quả theo loại tài sản', note: 'Lãi đã thực hiện gồm cả tài sản đã đóng (bán, thu lãi, trừ phí, mất vốn). % = (chưa thực hiện + đã thực hiện) / vốn còn lại.',
      cols: [['Loại', 'text'], ['Vốn còn lại', 'vnd'], ['Giá trị', 'vnd'], ['Lãi chưa thực hiện', 'vnd'], ['Lãi đã thực hiện', 'vnd'], ['%', 'pct']],
      rows: A.perf.map(function (p) { return [p.type, p.cost, p.value, p.unrealized, p.realized, p.pct]; }) }
  ];
}

function rpBuildHoldings_(r) {
  var b = r.book;
  return [{
    title: 'Tài sản đang giữ',
    note: 'Cập nhật giá: gõ giá trị (vd. 1,1 tỷ hoặc 350tr) vào cột "Giá trị mới" → tự thêm dòng Định giá hôm nay (Nguồn = Tay). Không sửa dòng Định giá cũ.',
    cols: [['Mã TS', 'text'], ['Tên', 'text'], ['Hũ', 'text'], ['Lớp', 'text'], ['Loại', 'text'], ['Nơi gửi', 'text'], ['Số lượng', 'num'],
      ['Vốn còn lại', 'vnd'], ['Giá trị', 'vnd'], ['Ngày định giá', 'date'], ['Lãi chưa thực hiện', 'vnd'], ['% lãi', 'pct'],
      ['Tỉ trọng', 'pct'], ['Ngày đáo hạn', 'date'], ['Giá hiện tại (CP)', 'vnd'], ['% đạt định giá (CP)', 'pct'], ['Dưới giá cắt lỗ', 'text'],
      ['Cảnh báo', 'text'], [RP_NEW_VALUE_HEADER, 'vnd']],
    rows: r.holdings.map(function (h) {
      var warn = r.alerts.filter(function (a) { return a.object === h.asset_id; }).map(function (a) { return a.kind; }).join(', ');
      return [h.asset_id, h.name, rpJarName_(b, h.jar_id), h.tier, h.asset_type, h.custodian, h.qty, h.cost, h.value, h.val_day,
        h.unrealized, h.pct, h.share, h.maturity_day, h.price, h.target_pct, h.below_stop === null || h.below_stop === undefined ? '' : (h.below_stop ? 'Có' : ''),
        warn, ''];
    }),
    highlightCol: 18
  }];
}

function rpBuildAlerts_(r, issues) {
  var rows = r.alerts.map(function (a) { return [a.kind, a.object, a.msg, a.day]; });
  issues.forEach(function (x) {
    rows.push(['Thiếu dữ liệu', (x.id || '') + (x.row ? ' (dòng ' + x.row + ')' : ''), x.tab + ': ' + x.msg, null]);
  });
  return [{ title: 'Cảnh báo (' + rows.length + ')', cols: [['Loại', 'text'], ['Đối tượng', 'text'], ['Nội dung', 'text'], ['Ngày', 'date']],
    rows: rows, note: 'Đáo hạn trong số ngày ở Cài đặt; định giá cũ theo chu kì của từng tài sản; quỹ dự phòng so với chi tiêu TB 6 tháng.' }];
}

// ---------------------------------------------------------------------------
// Cập nhật báo cáo
// ---------------------------------------------------------------------------

/** Tính lại và ghi mọi tab báo cáo. date mặc định = hôm nay. Trả tóm tắt. */
function refreshReports(ss, date) {
  ss = ss || SpreadsheetApp.getActiveSpreadsheet();
  var t0 = Date.now();
  var raw = rpReadBook_(ss);
  var r = computeReports(raw, date || new Date());
  var tz = ss.getSpreadsheetTimeZone();
  var sub = 'Ngày báo cáo ' + Utilities.formatDate(rpDayToDate_(r.day), tz, 'dd/MM/yyyy') + ' · cập nhật lúc ' +
    Utilities.formatDate(new Date(), tz, 'dd/MM/yyyy HH:mm') + ' · tính lại: menu monyz → Cập nhật báo cáo. Số tự tính, sửa tay sẽ bị ghi đè.';

  rpWriteTab_(ss, RP_TABS.overview, 'Tổng quan tài sản ròng', sub, rpBuildOverview_(r), { widths: [200, 130, 460] });
  rpWriteTab_(ss, RP_TABS.monthly, 'Thu chi theo tháng', sub, rpBuildMonthly_(r), { frozenCols: 1 });
  rpWriteTab_(ss, RP_TABS.plan, 'Kế hoạch hũ so với thực tế', sub, rpBuildPlan_(r), {});
  rpWriteTab_(ss, RP_TABS.growth, 'Dòng tiền đầu tư và tăng trưởng vốn chủ', sub, rpBuildGrowth_(r), { frozenCols: 1 });
  rpWriteTab_(ss, RP_TABS.debt, 'Vay nợ', sub, rpBuildDebt_(r), { widths: [190], frozenCols: 1 });
  rpWriteTab_(ss, RP_TABS.allocation, 'Phân bổ tài sản so với mục tiêu', sub, rpBuildAllocation_(r), {});
  rpWriteTab_(ss, RP_TABS.holdings, 'Danh mục đang giữ', sub, rpBuildHoldings_(r), {
    widths: [130, 200], frozenCols: 2,
    unprotected: function (sh, styles) {
      var s = styles[0];
      return s.b.rows.length ? [sh.getRange(s.first, s.cols.length, s.n, 1)] : [];
    }
  });
  var issues = [];
  try { issues = checkData(ss); } catch (e) { issues = [{ tab: '?', row: '', id: '', msg: 'không chạy được kiểm tra dữ liệu: ' + e.message }]; }
  rpWriteTab_(ss, RP_TABS.alerts, 'Cảnh báo', sub, rpBuildAlerts_(r, issues), { widths: [130, 170, 560, 100] });

  dbWrite_(ss, r, sub, r.alerts.length + issues.length);
  rpWriteAssetStatus_(ss, r.status);
  orderTabs_(ss); // tab BC mới tạo nằm cuối: đưa về đúng chỗ (Setup.gs, MONYZ_TAB_ORDER)
  return { day: r.day, seconds: Math.round((Date.now() - t0) / 100) / 10, alerts: r.alerts.length + issues.length,
    net_worth: Math.round(r.totals.net_worth), holdings: r.holdings.length,
    errors: issues.length, warnings: r.alerts.length, tx_count: (raw.transactions || []).length };
}

/** Ghi cột Trạng thái (tự tính) của tab Tài sản. */
function rpWriteAssetStatus_(ss, status) {
  var sh = getTab('assets', ss);
  if (!sh || sh.getLastRow() < 2) return;
  var idx = headerIndex_(sh);
  var cId = idx['Mã TS'], cSt = idx['Trạng thái'];
  if (!cId || !cSt) return;
  var n = sh.getLastRow() - 1;
  var ids = sh.getRange(2, cId, n, 1).getValues();
  var cur = sh.getRange(2, cSt, n, 1).getValues();
  var out = ids.map(function (r, i) { var id = String(r[0]).trim(); return [id && status[id] ? status[id] : cur[i][0]]; });
  sh.getRange(2, cSt, n, 1).setValues(out);
}

function refreshReportsFromMenu() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  ss.toast('Mình đang tính lại báo cáo, chờ chút nha...', MONYZ_MENU, 30);
  var s = refreshReports(ss);
  ss.setActiveSheet(ss.getSheetByName(DB_TAB));
  var pose = mascotPose_({ txCount: s.tx_count, errors: s.errors, alerts: s.warnings });
  var lines = ['Tài sản ròng: ' + s.net_worth.toLocaleString('vi-VN') + ' đ'];
  if (s.warnings) lines.push(s.warnings + ' cảnh báo (đáo hạn, vượt hũ, dự phòng...) ở tab ' + RP_TABS.alerts);
  if (s.errors) lines.push(s.errors + ' dòng dữ liệu cần sửa ở tab ' + MONYZ_CHECK_TAB);
  lines.push('Tính xong trong ' + s.seconds + ' giây.');
  if (!showMascotDialog_({ pose: pose, title: 'monyz: báo cáo đã cập nhật', lines: lines,
    errors: s.errors, alerts: s.warnings })) {
    ss.toast('Xong trong ' + s.seconds + ' giây. Tài sản ròng ' + s.net_worth.toLocaleString('vi-VN') + ', ' + s.alerts + ' cảnh báo.', MONYZ_MENU, 10);
  }
}

// ---------------------------------------------------------------------------
// onEdit: cột "Giá trị mới" của BC Danh mục → thêm dòng Định giá
// ---------------------------------------------------------------------------

function onEditReports_(e) {
  if (!e || !e.range) return;
  var sh = e.range.getSheet();
  if (sh.getName() !== RP_TABS.holdings) return;
  // tìm dòng tiêu đề của bảng (có ô "Mã TS" ở cột A) và cột Giá trị mới
  var top = Math.min(sh.getLastRow(), 10);
  var head = sh.getRange(1, 1, top, sh.getLastColumn()).getValues();
  var hRow = -1, cNew = -1, cVal = -1, cDay = -1;
  for (var i = 0; i < head.length; i++) {
    if (head[i][0] === 'Mã TS') {
      hRow = i + 1;
      cNew = head[i].indexOf(RP_NEW_VALUE_HEADER) + 1;
      cVal = head[i].indexOf('Giá trị') + 1;
      cDay = head[i].indexOf('Ngày định giá') + 1;
      break;
    }
  }
  if (hRow < 0 || cNew < 1) return;
  var c0 = e.range.getColumn(), c1 = c0 + e.range.getNumColumns() - 1;
  if (cNew < c0 || cNew > c1) return;
  var r0 = Math.max(e.range.getRow(), hRow + 1), r1 = e.range.getRow() + e.range.getNumRows() - 1;
  if (r1 < r0) return;
  var ss = sh.getParent();
  var vsh = getTab('valuations', ss);
  if (!vsh) return;
  var today = new Date(); today = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  var ids = sh.getRange(r0, 1, r1 - r0 + 1, 1).getValues();
  var news = sh.getRange(r0, cNew, r1 - r0 + 1, 1).getValues();
  var add = [], bad = [];
  for (var k = 0; k < ids.length; k++) {
    var raw = news[k][0];
    if (raw === '' || raw === null) continue;
    var id = String(ids[k][0]).trim();
    var v = typeof raw === 'number' ? (raw > 0 ? raw : null) : parseMoneyVnd(String(raw));
    if (!id || v === null) { bad.push((id || 'dòng ' + (r0 + k)) + ': "' + raw + '"'); continue; }
    add.push({ id: id, value: Math.round(v), row: r0 + k });
  }
  if (add.length) {
    qeAppend_(vsh, 'valuations', add.map(function (a) {
      return { date: today, asset_id: a.id, value: a.value, source: 'Tay', note: RP_VAL_NOTE };
    }));
    add.forEach(function (a) {
      sh.getRange(a.row, cNew).clearContent();
      if (cVal) sh.getRange(a.row, cVal).setValue(a.value);
      if (cDay) sh.getRange(a.row, cDay).setValue(today);
    });
    ss.toast('Đã thêm ' + add.length + ' dòng Định giá. Chọn ' + MONYZ_MENU + ' → Cập nhật báo cáo để tính lại các tab khác.', MONYZ_MENU, 8);
  }
  if (bad.length) ss.toast('Mình chưa hiểu số tiền: ' + bad.join('; ') + '. Bạn gõ kiểu 350tr, 1,1 tỷ hoặc 45000000 nha.', MONYZ_MENU, 12);
}
