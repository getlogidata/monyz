/**
 * monyz - Tab Dashboard (T215 / S3): KPI + biểu đồ, dựng lại mỗi lần "Cập nhật báo cáo" (ReportsSheet.gs).
 * Số lấy từ kết quả computeReports() (Reports.gs). Bảng số cho biểu đồ nằm ở cột J trở đi của chính tab.
 */

var DB_TAB = 'Dashboard';
var DB_DATA_COL = 10; // cột J: bảng số nguồn của biểu đồ

/** Phần thuần (test được bằng node): các con số và bảng của Dashboard. */
function dbModel_(r) {
  var t = r.totals, M = r.monthly;
  var cur = rpMonthOf_(r.day);
  // tháng này; chưa có số liệu thì lấy tháng gần nhất có Thu hoặc phân bổ
  var month = M.rows[cur] ? cur : null;
  if (!month) for (var i = M.months.length - 1; i >= 0; i--) if (M.months[i] <= cur) { month = M.months[i]; break; }
  var mr = month ? M.rows[month] : null;

  // quỹ dự phòng đủ bao nhiêu tháng chi tiêu: TB 6 tháng đầy đủ trước tháng hiện tại;
  // tháng hiện tại chưa có số liệu thì 6 tháng tính tới tháng gần nhất có số liệu
  var ms = [], m = month && month !== cur ? (month % 100 === 12 ? month + 89 : month + 1) : cur;
  for (var k = 0; k < 6; k++) { m = m % 100 === 1 ? m - 89 : m - 1; ms.push(m); }
  var avg = rpSum_(ms, function (x) { return M.rows[x] ? M.rows[x].consume : 0; }) / 6;

  var A = r.allocation;
  var tiers = A.tiers.rows.map(function (q) {
    return [q.key, Math.round(q.value), q.target !== null ? Math.round(q.target * A.tiers.total) : 0, q.share || 0, q.target || 0];
  });
  var last12 = M.months.filter(function (x) { return x <= cur; }).slice(-12);
  var flows = last12.map(function (x) {
    var q = M.rows[x];
    return [dbMonthLabel_(x), Math.round(q.income), Math.round(q.consume), Math.round(q['Dự phòng'] + q['Đầu tư']), Math.round(q.repay)];
  });
  var growth = r.growth.slice(-24).map(function (g) {
    return [dbMonthLabel_(g.month), Math.round(g.base), Math.round(g.equity), Math.round(g.asset)];
  });
  var types = A.types.rows.filter(function (q) { return q.value > 0; }).map(function (q) { return [q.key, Math.round(q.value)]; });

  return {
    month: month,
    kpi1: [
      ['Tài sản ròng', t.net_worth, 'vnd'], ['Tổng tài sản', t.total_assets, 'vnd'], ['Tổng dư nợ', t.total_debt, 'vnd'],
      ['D/E tổng', t.de_total, 'ratio'], ['Vốn chủ đầu tư', t.invest_equity, 'vnd'],
      ['Dự phòng đủ (tháng chi)', avg > 0 ? t.reserve / avg : null, 'months']
    ],
    kpi2: [
      ['Thu', mr ? mr.income : null, 'vnd'], ['Chi tiêu (4 nhóm hũ)', mr ? mr.consume : null, 'vnd'],
      ['Tích luỹ (Dự phòng + Đầu tư)', mr ? mr['Dự phòng'] + mr['Đầu tư'] : null, 'vnd'], ['Trả nợ', mr ? mr.repay : null, 'vnd'],
      ['Tỉ lệ tiết kiệm thực', mr ? mr.saving_ratio : null, 'pct'], ['Cảnh báo', r.alerts.length, 'int']
    ],
    tiers: tiers, flows: flows, growth: growth, types: types
  };
}

function dbMonthLabel_(ym) {
  var m = ym % 100;
  return (m < 10 ? '0' : '') + m + '/' + Math.floor(ym / 100);
}

var DB_FMT = { vnd: '#,##0;-#,##0', ratio: '0.00', pct: '0.0%', months: '0.0 "tháng"', int: '0' };

/** Ghi tab Dashboard (gọi từ refreshReports). alertsTotal: số cảnh báo kể cả lỗi Kiểm tra dữ liệu. */
function dbWrite_(ss, r, subtitle, alertsTotal) {
  var d = dbModel_(r);
  if (alertsTotal !== undefined) d.kpi2[5][1] = alertsTotal;
  var sh = ss.getSheetByName(DB_TAB);
  var isNew = !sh;
  if (isNew) { sh = ss.insertSheet(DB_TAB, 0); sh.setTabColor('#0b8043'); }
  sh.getProtections(SpreadsheetApp.ProtectionType.SHEET).forEach(function (p) { p.remove(); });
  sh.getCharts().forEach(function (c) { sh.removeChart(c); });
  sh.clear();
  sh.setHiddenGridlines(true);
  if (sh.getMaxColumns() < DB_DATA_COL + 6) sh.insertColumnsAfter(sh.getMaxColumns(), DB_DATA_COL + 6 - sh.getMaxColumns());
  if (sh.getMaxRows() < 60) sh.insertRowsAfter(sh.getMaxRows(), 60 - sh.getMaxRows());

  sh.getRange(1, 1).setValue('Tổng quan tài chính').setFontSize(18).setFontWeight('bold');
  sh.getRange(2, 1).setValue(subtitle).setFontColor('#666666').setFontStyle('italic');

  var cards = function (row, title, items) {
    sh.getRange(row, 1).setValue(title).setFontWeight('bold').setFontColor('#0b8043');
    sh.getRange(row + 1, 1, 1, items.length).setValues([items.map(function (x) { return x[0]; })])
      .setFontColor('#666666').setFontSize(9).setWrap(true).setVerticalAlignment('bottom');
    sh.getRange(row + 2, 1, 1, items.length).setValues([items.map(function (x) {
      return x[1] === null || x[1] === undefined || !isFinite(x[1]) ? '-' : (x[2] === 'vnd' ? Math.round(x[1]) : x[1]);
    })]).setNumberFormats([items.map(function (x) { return DB_FMT[x[2]]; })])
      .setFontSize(15).setFontWeight('bold').setHorizontalAlignment('left');
    sh.getRange(row + 1, 1, 2, items.length).setBackground('#f1f8e9')
      .setBorder(true, true, true, true, true, false, '#ffffff', SpreadsheetApp.BorderStyle.SOLID_THICK);
  };
  cards(4, 'Tài sản và nợ (hôm nay)', d.kpi1);
  cards(8, d.month ? 'Tháng ' + dbMonthLabel_(d.month) + (d.month === rpMonthOf_(r.day) ? '' : ' (tháng gần nhất có số liệu)') : 'Tháng này: chưa có số liệu', d.kpi2);
  // tài sản ròng âm / tỉ lệ tiết kiệm dưới mục tiêu: tô đỏ
  if (r.totals.net_worth < 0) sh.getRange(6, 1).setFontColor('#c62828');
  var mr = d.month ? r.monthly.rows[d.month] : null;
  if (mr && mr.saving_ok === false) sh.getRange(10, 5).setFontColor('#c62828');
  if (mr && mr.saving_ok === true) sh.getRange(10, 5).setFontColor('#2e7d32');
  for (var c = 1; c <= 6; c++) sh.setColumnWidth(c, 165);
  sh.setColumnWidth(7, 20); sh.setColumnWidth(8, 20); sh.setColumnWidth(9, 20);
  sh.setRowHeight(6, 34); sh.setRowHeight(10, 34);

  // Bảng số nguồn cho biểu đồ (cột J+)
  var col = DB_DATA_COL, row = 13; // dưới vùng thẻ KPI để không bị giãn dòng theo thẻ
  var put = function (title, header, rows, fmts) {
    sh.getRange(row, col).setValue(title).setFontWeight('bold').setFontColor('#666666');
    var data = [header].concat(rows.length ? rows : [header.map(function (h, i) { return i === 0 ? '(trống)' : 0; })]);
    var rg = sh.getRange(row + 1, col, data.length, header.length);
    rg.setValues(data);
    sh.getRange(row + 1, col, 1, header.length).setFontWeight('bold').setBackground('#eceff1');
    if (fmts) sh.getRange(row + 2, col, data.length - 1, header.length).setNumberFormats(
      data.slice(1).map(function () { return fmts; }));
    var out = rg;
    row += data.length + 3;
    return out;
  };
  var rTier = put('Tháp tài sản', ['Lớp', 'Hiện tại', 'Mong muốn'], d.tiers.map(function (x) { return x.slice(0, 3); }),
    ['@', DB_FMT.vnd, DB_FMT.vnd]);
  var rFlow = put('Thu chi 12 tháng', ['Tháng', 'Thu', 'Chi tiêu', 'Tích luỹ', 'Trả nợ'], d.flows,
    ['@', DB_FMT.vnd, DB_FMT.vnd, DB_FMT.vnd, DB_FMT.vnd]);
  var rGrowth = put('Tăng trưởng 24 tháng', ['Tháng', 'Vốn gốc', 'Vốn chủ', 'Giá trị danh mục'], d.growth,
    ['@', DB_FMT.vnd, DB_FMT.vnd, DB_FMT.vnd]);
  var rType = put('Phân bổ theo loại', ['Loại', 'Giá trị'], d.types, ['@', DB_FMT.vnd]);
  for (var cc = DB_DATA_COL; cc < DB_DATA_COL + 5; cc++) sh.setColumnWidth(cc, 115);

  // Biểu đồ (vùng A12:F60)
  var chart = function (type, range, r0, c0, title, opts) {
    var b = sh.newChart().setChartType(type).addRange(range).setNumHeaders(1).setPosition(r0, c0, 5, 5)
      .setOption('title', title).setOption('width', 490).setOption('height', 300).setOption('legend', { position: 'bottom' });
    Object.keys(opts || {}).forEach(function (k) { b = b.setOption(k, opts[k]); });
    sh.insertChart(b.build());
  };
  chart(Charts.ChartType.COLUMN, rTier, 13, 1, 'Tháp tài sản: hiện tại so với mong muốn', { colors: ['#3d85c6', '#b7b7b7'] });
  chart(Charts.ChartType.COLUMN, rFlow, 13, 4, 'Thu và phân bổ 12 tháng', { colors: ['#6aa84f', '#e06666', '#3d85c6', '#999999'] });
  chart(Charts.ChartType.LINE, rGrowth, 30, 1, 'Vốn gốc, vốn chủ và giá trị danh mục đầu tư', { colors: ['#999999', '#0b8043', '#3d85c6'] });
  chart(Charts.ChartType.PIE, rType, 30, 4, 'Phân bổ theo loại tài sản', { pieHole: 0.4 });

  sh.protect().setDescription('monyz: dashboard tự tính').setWarningOnly(true);
  if (isNew) { ss.setActiveSheet(sh); ss.moveActiveSheet(1); }
}
