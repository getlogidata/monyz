/**
 * monyz - Tab Dashboard (T215 / S3, T290).
 *  - Dòng 1..DB_TOP: số chính bằng CÔNG THỨC (dbEnsureFormulaZone_, dựng khi setup()), tự tính không cần Apps Script.
 *  - Từ dòng DB_TOP + 1: thẻ tháng + biểu đồ, dựng lại mỗi lần "Cập nhật báo cáo" (dbWrite_, ReportsSheet.gs).
 *    Số lấy từ computeReports() (Reports.gs). Bảng số cho biểu đồ nằm ở cột J..P của chính tab.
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

/** Ghi phần dưới tab Dashboard (gọi từ refreshReports). alertsTotal: số cảnh báo kể cả lỗi Kiểm tra dữ liệu. */
function dbWrite_(ss, r, subtitle, alertsTotal) {
  var d = dbModel_(r);
  if (alertsTotal !== undefined) d.kpi2[5][1] = alertsTotal;
  var sh = ss.getSheetByName(DB_TAB);
  var isNew = !sh;
  if (isNew) { dbEnsureFormulaZone_(ss); sh = ss.getSheetByName(DB_TAB); }
  sh.getProtections(SpreadsheetApp.ProtectionType.SHEET).forEach(function (p) { p.remove(); });
  sh.getCharts().forEach(function (c) { sh.removeChart(c); });
  var O = DB_TOP; // phần này bắt đầu từ dòng O + 1
  if (sh.getMaxColumns() < DB_DATA_COL + 6) sh.insertColumnsAfter(sh.getMaxColumns(), DB_DATA_COL + 6 - sh.getMaxColumns());
  if (sh.getMaxRows() < O + 60) sh.insertRowsAfter(sh.getMaxRows(), O + 60 - sh.getMaxRows());
  // chỉ xoá phần của mình: dưới vùng công thức, cột A..P (bảng tính phụ của vùng công thức ở cột T trở đi)
  sh.getRange(O + 1, 1, sh.getMaxRows() - O, DB_DATA_COL + 6).clear();

  sh.getRange(O + 1, 1).setValue(DB_LOWER_MARK + subtitle).setFontColor('#666666').setFontStyle('italic');

  var cards = function (row, title, items) {
    sh.getRange(row, 1).setValue(title).setFontWeight('bold').setFontColor(MONYZ_COLORS.teal800);
    sh.getRange(row + 1, 1, 1, items.length).setValues([items.map(function (x) { return x[0]; })])
      .setFontColor('#666666').setFontSize(9).setWrap(true).setVerticalAlignment('bottom');
    sh.getRange(row + 2, 1, 1, items.length).setValues([items.map(function (x) {
      return x[1] === null || x[1] === undefined || !isFinite(x[1]) ? '-' : (x[2] === 'vnd' ? Math.round(x[1]) : x[1]);
    })]).setNumberFormats([items.map(function (x) { return DB_FMT[x[2]]; })])
      .setFontSize(15).setFontWeight('bold').setHorizontalAlignment('left');
    sh.getRange(row + 1, 1, 2, items.length).setBackground(MONYZ_COLORS.teal100)
      .setBorder(true, true, true, true, true, false, '#ffffff', SpreadsheetApp.BorderStyle.SOLID_THICK);
  };
  var kRow = O + 3;
  cards(kRow, d.month ? 'Tháng ' + dbMonthLabel_(d.month) + (d.month === rpMonthOf_(r.day) ? '' : ' (tháng gần nhất có số liệu)') : 'Tháng này: chưa có số liệu', d.kpi2);
  // tỉ lệ tiết kiệm dưới / đạt mục tiêu: đỏ / xanh
  var mr = d.month ? r.monthly.rows[d.month] : null;
  if (mr && mr.saving_ok === false) sh.getRange(kRow + 2, 5).setFontColor('#c62828');
  if (mr && mr.saving_ok === true) sh.getRange(kRow + 2, 5).setFontColor('#2e7d32');
  sh.setRowHeight(kRow + 2, 34);

  // Bảng số nguồn cho biểu đồ (cột J+)
  var col = DB_DATA_COL, row = kRow + 5;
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

  // Biểu đồ (vùng A..F, dưới thẻ tháng)
  var chart = function (type, range, r0, c0, title, opts) {
    var b = sh.newChart().setChartType(type).addRange(range).setNumHeaders(1).setPosition(r0, c0, 5, 5)
      .setOption('title', title).setOption('width', 490).setOption('height', 300).setOption('legend', { position: 'bottom' });
    Object.keys(opts || {}).forEach(function (k) { b = b.setOption(k, opts[k]); });
    sh.insertChart(b.build());
  };
  var c1 = kRow + 5, c2 = c1 + 17;
  chart(Charts.ChartType.COLUMN, rTier, c1, 1, 'Tháp tài sản: hiện tại so với mong muốn', { colors: ['#3d85c6', '#b7b7b7'] });
  chart(Charts.ChartType.COLUMN, rFlow, c1, 4, 'Thu và phân bổ 12 tháng', { colors: ['#6aa84f', '#e06666', '#3d85c6', '#999999'] });
  chart(Charts.ChartType.LINE, rGrowth, c2, 1, 'Vốn gốc, vốn chủ và giá trị danh mục đầu tư', { colors: ['#999999', MONYZ_COLORS.teal600, '#3d85c6'] });
  chart(Charts.ChartType.PIE, rType, c2, 4, 'Phân bổ theo loại tài sản', { pieHole: 0.4 });

  sh.getRange(15, DB_HELP_COL + 1).setValue(r.alerts.length); // nhân vật ở H1 đổi sang tư thế nhắc khi có cảnh báo
  sh.protect().setDescription('monyz: dashboard tự tính').setWarningOnly(true);
  if (isNew) { ss.setActiveSheet(sh); ss.moveActiveSheet(1); }
}

// ---------------------------------------------------------------------------
// Vùng số chính bằng CÔNG THỨC (T290): dòng 1..DB_TOP của tab Dashboard. Ai chưa cấp quyền Apps Script (sổ copy từ
// template, ghi qua AI) vẫn thấy tài sản ròng, số dư tài khoản, dư nợ, dự phòng đủ mấy tháng, số dòng lỗi.
// Cùng công thức với Reports.gs (rpTotals_, dbModel_) tại ngày hôm nay. Bảng tính phụ ở cột T trở đi.
// dbWrite_ (Cập nhật báo cáo) chỉ ghi từ dòng DB_TOP + 1 nên không đụng vùng này.
// ---------------------------------------------------------------------------

var DB_TOP = 24;          // vùng công thức: dòng 1..24
var DB_TABLE_ROWS = 14;   // bảng Số dư tài khoản / Dư nợ: tối đa 14 dòng (dòng 10..23)
var DB_HELP_COL = 20;     // cột T: bảng tính phụ

/**
 * Công thức vùng số chính: { 'A6': '=...', ... }. ref(tabKey, key) → vùng cột từ dòng 2 (colRange_, Setup.gs). Thuần (không gọi Sheets).
 * Cú pháp en_US (dấu phẩy ngăn đối số); ghi bằng setFormulasEn_ (Setup.gs) để đúng ở mọi locale.
 */
function dbFormulas_(ref) {
  var R = function (tab, keys) { var o = {}; keys.forEach(function (k) { o[k] = ref(tab, k); }); return o; };
  var T = R('transactions', ['date', 'period', 'type', 'amount', 'from_account', 'to_account', 'jar_id', 'asset_id',
    'quantity', 'loan_id', 'principal', 'interest']);
  var A = R('accounts', ['account_id', 'jar_id', 'track_balance', 'held_for']);
  var S = R('assets', ['asset_id', 'asset_type', 'jar_id', 'unit', 'open_date', 'rate']);
  var V = R('valuations', ['date', 'asset_id', 'value', 'source']);
  var L = R('loans', ['loan_id', 'counterparty', 'direction', 'internal', 'purpose', 'jar_id']);
  var J = R('jars', ['jar_id', 'group']);
  var grp = function (jarRange) { return 'IFERROR(VLOOKUP(' + jarRange + ',{' + J.jar_id + ',' + J.group + '},2,FALSE),"")'; };
  var le = T.date + ',"<="&d';
  var sif = function (sum, crit) { return 'SUMIFS(' + sum + ',' + crit + ',' + le + ')'; };
  var cif = function (crit) { return 'COUNTIFS(' + crit + ',' + le + ')'; };
  var f = {};

  // Lưu ý: SUMIFS/COUNTIFS KHÔNG tự trải theo mảng trong ARRAYFORMULA (chỉ tính cho phần tử đầu) → tính từng mã bằng
  // MAP(…, LAMBDA(a, …SUMIFS(…a…))). VLOOKUP / so sánh thì trải mảng bình thường.

  // Bảng phụ tài khoản (AI..AK): Mã TK | Nhóm hũ | Số dư — chỉ TK theo dõi số dư, không giữ hộ
  f.AI3 = '=ARRAYFORMULA(LET(d,TODAY(),id,' + A.account_id + ',tr,' + A.track_balance + ',' +
    'ok,(id<>"")*(((tr&"")="")+(UPPER(tr&"")="TRUE"))*(' + A.held_for + '=""),' +
    'bal,MAP(id,LAMBDA(a,IF(a="",0,' + sif(T.amount, T.to_account + ',a') + '-' + sif(T.amount, T.from_account + ',a') + '))),' +
    'IFERROR(FILTER({id,' + grp(A.jar_id) + ',bal},ok),"")))';

  // Bảng phụ tài sản (W..Y): Mã TS | Nhóm hũ | Giá trị (đã đóng = 0; định giá mới nhất; tiền gửi cộng lãi; còn lại = vốn)
  var byA = function (type) { return T.asset_id + ',a,' + T.type + ',"' + type + '"'; };
  f.W3 = '=ARRAYFORMULA(LET(d,TODAY(),id,' + S.asset_id + ',' +
    'val,MAP(id,' + S.asset_type + ',' + S.unit + ',' + S.open_date + ',' + S.rate + ',LAMBDA(a,ty,un,op,rt,IF(a="","",LET(' +
    'cost,' + sif(T.amount, byA('Mua tài sản')) + '-' + sif(T.principal, byA('Bán tài sản')) + '-' +
    sif(T.amount, byA('Ghi nhận mất vốn')) + ',' +
    'ev,' + cif(byA('Bán tài sản')) + '+' + cif(byA('Ghi nhận mất vốn')) + ',' +
    'nq,' + cif(byA('Mua tài sản') + ',' + T.quantity + ',""') + '+' + cif(byA('Bán tài sản') + ',' + T.quantity + ',""') + ',' +
    'bq,' + sif(T.quantity, byA('Mua tài sản')) + ',q,bq-' + sif(T.quantity, byA('Bán tài sản')) + ',' +
    'emp,IF(AND(un<>"",nq=0),q<=' + RP_QTY_TOL + '*bq,cost<=0.5),' +
    'md,MAXIFS(' + V.date + ',' + V.asset_id + ',a,' + V.date + ',"<="&d,' + V.value + ',"<>"),' +
    'vv,IF(md=0,"",INDEX(SORT(FILTER({(' + V.source + '="Tay")*1000000+ROW(' + V.value + '),' + V.value + '},' +
    V.asset_id + '=a,' + V.date + '=md,' + V.value + '<>""),1,FALSE),1,2)),' +
    'IF(AND(ev>0,emp),0,IF(vv<>"",vv,IF(AND(ty="Tiền gửi",ISNUMBER(rt),rt<>0,ISNUMBER(op)),cost*(1+rt*(d-op)/365),cost))))))),' +
    'IFERROR(FILTER({id,' + grp(S.jar_id) + ',val},id<>""),"")))';

  // Bảng phụ khoản vay (AA..AG): Mã | Đối tác | Chiều | Nội bộ | Mục đích | Nhóm hũ | Dư nợ gốc
  // Trả nợ / Thu nợ trống cả Phần gốc lẫn Phần lãi: cả Số tiền là gốc (như rpPrepare_)
  var byL = function (type) { return T.loan_id + ',a,' + T.type + ',"' + type + '"'; };
  var whole = function (type) { return sif(T.amount, byL(type) + ',' + T.principal + ',"",' + T.interest + ',""'); };
  f.AA3 = '=ARRAYFORMULA(LET(d,TODAY(),id,' + L.loan_id + ',' +
    'out,MAP(id,LAMBDA(a,IF(a="",0,' + sif(T.amount, byL('Đi vay')) + '+' + sif(T.amount, byL('Cho vay')) + '-' +
    sif(T.principal, byL('Trả nợ')) + '-' + sif(T.principal, byL('Thu nợ')) + '-' + whole('Trả nợ') + '-' + whole('Thu nợ') + '))),' +
    'IFERROR(FILTER({id,' + L.counterparty + ',' + L.direction + ',UPPER(' + L.internal + '&"")="TRUE",' + L.purpose + ',' +
    grp(L.jar_id) + ',out},id<>""),"")))';

  // Chi tiêu trung bình 6 tháng (dbModel_): 6 tháng trước tháng này, hoặc 6 tháng tới tháng gần nhất có số liệu.
  // Chi tiêu = Phân bổ vào hũ nhóm tiêu dùng + Chi thẳng (hũ chưa được phân bổ đủ trong tháng).
  f.U12 = '=ARRAYFORMULA(LET(d,TODAY(),dt,' + T.date + ',per,' + T.period + ',ty,' + T.type + ',amt,' + T.amount + ',jr,' + T.jar_id + ',' +
    'ok,ISNUMBER(dt)*(dt<=d)*(ty<>""),' +
    'mn,IF(ISNUMBER(per),YEAR(per)*12+MONTH(per)-1,IF(ISNUMBER(dt),YEAR(dt)*12+MONTH(dt)-1,-1)),' +
    'cur,YEAR(d)*12+MONTH(d)-1,kind,ok*((ty="Thu")+(ty="Phân bổ")+(ty="Chi")+(ty="Trả nợ")),' +
    'e,IF(SUM(kind*(mn=cur))>0,cur-1,MAX(IF(kind*(mn<=cur),mn,-1))),' +
    'cons,ISNUMBER(MATCH(' + grp('jr') + ',' + fxList_(RP_CONSUME_GROUPS) + ',0)),' +
    'inw,ok*cons*(mn>=e-5)*(mn<=e)*((ty="Phân bổ")+(ty="Chi")),' +
    'wt,FILTER(ty,inw),wa,FILTER(amt,inw),wj,FILTER(jr,inw),wm,FILTER(mn,inw),' +
    'dc,MAP(wt,wa,wj,wm,LAMBDA(t,a,j,m,IF(t="Chi",IF(SUM((wt="Phân bổ")*(wj=j)*(wm=m)*wa)<a-' + RP_TOL + ',a,0),0))),' +
    'IFERROR((SUM((wt="Phân bổ")*wa)+SUM(dc))/6,0)))';

  // Số tổng (cột U), theo rpTotals_
  f.U3 = '=SUMIFS(Y3:Y,X3:X,"Đầu tư")';                                     // giá trị tài sản hũ Đầu tư
  f.U4 = '=SUMIFS(Y3:Y,X3:X,"Dự phòng")';                                   // giá trị tài sản hũ Dự phòng
  f.U5 = '=SUMIFS(AG3:AG,AC3:AC,"Cho vay",AD3:AD,FALSE,AF3:AF,"Đầu tư")';   // cho vay từ hũ Đầu tư
  f.U6 = '=SUMIFS(AG3:AG,AC3:AC,"Cho vay",AD3:AD,FALSE,AF3:AF,"Dự phòng")'; // cho vay từ hũ Dự phòng
  f.U7 = '=SUM(AK3:AK)';                                                    // số dư mọi TK theo dõi
  f.U8 = '=SUMIFS(AK3:AK,AJ3:AJ,"Đầu tư")';
  f.U9 = '=SUMIFS(AK3:AK,AJ3:AJ,"Dự phòng")';
  f.U10 = '=SUMIFS(AG3:AG,AC3:AC,"Đi vay",AD3:AD,FALSE)';                   // tổng dư nợ
  f.U11 = '=SUMIFS(AG3:AG,AC3:AC,"Đi vay",AD3:AD,FALSE,AE3:AE,"Đầu tư")';   // nợ vay đầu tư

  // Thẻ KPI (dòng 6)
  f.B6 = '=U3+U4+U5+U6+U7';
  f.A6 = '=B6-U10';
  f.C6 = '=U10';
  f.D6 = '=IF(A6=0,"-",C6/A6)';
  f.E6 = '=U3+U5+U8-U11';
  f.F6 = '=IF(U12>0,(U4+U6+U9)/U12,"-")';
  f.G6 = "=IFERROR('" + MONYZ_CHECK_TAB + "'!B1,\"-\")";
  f.A2 = '="Tự tính bằng công thức tới hôm nay "&TEXT(TODAY(),"dd/mm/yyyy")&". Biểu đồ và báo cáo tháng: menu monyz → Cập nhật báo cáo."';

  // Nhân vật monyz (P29): tư thế ở U14 (bảng phụ), ảnh ở H1 (ô gộp H1:H6), câu nói ở A3. Thuần công thức nên sổ chưa
  // cấp quyền Apps Script vẫn thấy. Cùng thứ tự ưu tiên với mascotPose_ (Brand.gs): trống → chào · lỗi → nghĩ ·
  // tài sản ròng âm hoặc dự phòng dưới mục tiêu → nhắc · còn lại → vui. Câu chào/vui lấy từ mascotLine_.
  var st = schemaTab_('settings'), tgLabel = null;
  st.rows.forEach(function (r) { if (r[1] === 'emergency_months_target') tgLabel = r[0]; });
  var tg = 'IFERROR(VALUE(VLOOKUP("' + tgLabel + '",\'' + st.name + '\'!A:B,2,FALSE)),6)';
  var q = function (t) { return '"' + t.replace(/"/g, '""') + '"'; };
  // Tên biến LET không phân biệt hoa thường: đừng đặt trùng tên hàm (vd. n che mất N()).
  // U15 = số cảnh báo của lần Cập nhật báo cáo gần nhất (dbWrite_ ghi; công thức không tự tính được cảnh báo).
  f.U14 = '=LET(cnt,COUNT(' + T.date + '),err,N(G6),tg,' + tg + ',IF(cnt=0,"chao",IF(err>0,"nghi",' +
    'IF(OR(N(U15)>0,AND(ISNUMBER(A6),A6<0),AND(ISNUMBER(F6),F6<tg)),"nhac","vui"))))';
  // Ảnh: chọn trong 4 ảnh-trong-ô U16:U19 (lưu sẵn trong sổ). Không dùng =IMAGE(url): Google sẽ hiện thanh cảnh báo
  // "formulas are trying to send and receive data from external parties" trên mọi bản sao.
  f.H1 = '=INDEX(U16:U19,MATCH(U14,T16:T19,0))';
  f.A3 = '=LET(tg,' + tg + ',SWITCH(U14,"chao",' + q(mascotLine_('chao')) + ',' +
    '"nghi","Có "&G6&" dòng mình chưa hiểu, xem ở tab ' + MONYZ_CHECK_TAB + ' nha. Mình hơi kỹ chuyện số, bạn thông cảm.",' +
    '"nhac",IF(N(U15)>0,"Có "&U15&" điều cần để ý, xem ở tab ' + RP_TABS.alerts + ' nhé.",IF(AND(ISNUMBER(A6),A6<0),"Tài sản ròng đang âm. Mình cùng xem khoản nào nên trả trước nhé.",' +
    '"Quỹ dự phòng mới đủ "&TEXT(F6,"0.0")&" trên "&tg&" tháng chi tiêu mục tiêu. Mình cùng tính cách bù dần nhé.")),' +
    q(mascotLine_('vui')) + '))';

  // Bảng hiển thị (dòng 10..23)
  var N = DB_TABLE_ROWS;
  f.A10 = '=IFERROR(ARRAY_CONSTRAIN(FILTER({AI3:AI,AK3:AK},AI3:AI<>""),' + N + ',2),"(chưa có tài khoản theo dõi số dư)")';
  f.D10 = '=IFERROR(ARRAY_CONSTRAIN(FILTER({AA3:AA,AB3:AB,AG3:AG},AC3:AC="Đi vay",AD3:AD=FALSE,ABS(AG3:AG)>' + RP_TOL + '),' + N +
    ',3),"(không có khoản đang vay)")';
  return f;
}

var DB_KPI_FORMULA = [
  ['Tài sản ròng', 'vnd'], ['Tổng tài sản', 'vnd'], ['Tổng dư nợ', 'vnd'], ['D/E tổng', 'ratio'],
  ['Vốn chủ đầu tư', 'vnd'], ['Dự phòng đủ (tháng chi)', 'months'], ['Số dòng lỗi (tab Kiểm tra)', 'int']
];

/** Dựng vùng số chính trên tab Dashboard (gọi từ setup()). Không đụng phần dbWrite_ ghi bên dưới. */
function dbEnsureFormulaZone_(ss) {
  var sh = ss.getSheetByName(DB_TAB);
  if (!sh) sh = ss.insertSheet(DB_TAB, 0);
  sh.setTabColor(MONYZ_COLORS.teal800);
  sh.getProtections(SpreadsheetApp.ProtectionType.SHEET).forEach(function (p) { p.remove(); });
  var needCols = DB_HELP_COL + 18;
  if (sh.getMaxColumns() < needCols) sh.insertColumnsAfter(sh.getMaxColumns(), needCols - sh.getMaxColumns());
  if (sh.getMaxRows() < 60) sh.insertRowsAfter(sh.getMaxRows(), 60 - sh.getMaxRows());
  // Bố cục cũ (trước T290: thẻ KPI + biểu đồ + bảng số từ dòng 4) tràn qua dòng DB_TOP. Chỉ xoá dòng 1..DB_TOP thì
  // phần dưới còn sót nửa bảng số (mất tiêu đề + mấy tháng đầu) và biểu đồ trỏ vùng cũ. Nhận ra bố cục mới bằng dòng
  // chú thích dbWrite_ ghi ở A(DB_TOP+1); không có thì dọn cả phần dưới + mọi biểu đồ, Cập nhật báo cáo vẽ lại.
  var lowerReset = !dbLowerIsCurrent_(sh.getRange(DB_TOP + 1, 1).getDisplayValue());
  var lowerHadContent = false;
  if (lowerReset) {
    var lower = sh.getRange(DB_TOP + 1, 1, sh.getMaxRows() - DB_TOP, DB_DATA_COL + 6);
    lowerHadContent = sh.getCharts().length > 0 || lower.getValues().some(function (r) { return r.some(function (v) { return v !== ''; }); });
    sh.getCharts().forEach(function (c) { sh.removeChart(c); });
    lower.breakApart().clear();
    sh.getRange(DB_TOP + 1, 1).setValue(DB_LOWER_MARK + 'chưa có, chọn menu ' + MONYZ_MENU + ' → Cập nhật báo cáo để vẽ.')
      .setFontColor('#666666').setFontStyle('italic');
  } else {
    sh.getCharts().forEach(function (c) { if (c.getContainerInfo().getAnchorRow() <= DB_TOP) sh.removeChart(c); });
  }
  sh.getRange(1, 1, DB_TOP, DB_DATA_COL + 6).clear();
  sh.getRange(1, DB_HELP_COL, sh.getMaxRows(), needCols - DB_HELP_COL + 1).clear();
  sh.setHiddenGridlines(true);

  var cols = {};
  var ref = function (tabKey, key) {
    var t = schemaTab_(tabKey), label = null;
    t.columns.forEach(function (c) { if (c[1] === key) label = c[0]; });
    if (!cols[tabKey]) { var s = ss.getSheetByName(t.name); cols[tabKey] = s ? headerIndex_(s) : {}; }
    var n = cols[tabKey][label];
    if (!n) throw new Error('monyz: tab ' + t.name + ' thiếu cột ' + label);
    return colRange_(t.name, colLetter_(n));
  };
  var f = dbFormulas_(ref);

  sh.getRange('A1').setValue('Tổng quan tài chính').setFontSize(18).setFontWeight('bold');
  sh.getRange('A2').setFontColor('#666666').setFontStyle('italic');
  // Nhân vật monyz: ô gộp H1:H6 chứa =IMAGE(), câu nói ở A3 (công thức ở dbFormulas_)
  sh.getRange('H1:H6').merge().setHorizontalAlignment('center').setVerticalAlignment('middle');
  sh.setColumnWidth(8, 150);
  sh.getRange('A3').setFontColor(MONYZ_COLORS.teal800).setFontWeight('bold').setWrap(false);
  sh.getRange(14, DB_HELP_COL).setValue('Tư thế monyz').setFontColor('#999999');
  sh.getRange(14, DB_HELP_COL + 1).setFontColor('#999999');
  sh.getRange(15, DB_HELP_COL).setValue('Cảnh báo (lần Cập nhật báo cáo gần nhất)').setFontColor('#999999');
  sh.getRange(15, DB_HELP_COL + 1).setFontColor('#999999');
  sh.getRange(16, DB_HELP_COL, MONYZ_POSES.length, 1).setValues(MONYZ_POSES.map(function (p) { return [p]; })).setFontColor('#999999');
  MONYZ_POSES.forEach(function (p, i) {
    sh.getRange(16 + i, DB_HELP_COL + 1).setValue(SpreadsheetApp.newCellImage()
      .setSourceUrl(MONYZ_MASCOT_PNG[p]).setAltTextTitle('monyz').setAltTextDescription('Nhân vật monyz: ' + p).build());
  });
  sh.getRange('A4').setValue('Tài sản và nợ (hôm nay)').setFontWeight('bold').setFontColor(MONYZ_COLORS.teal800);
  var K = DB_KPI_FORMULA.length;
  sh.getRange(5, 1, 1, K).setValues([DB_KPI_FORMULA.map(function (x) { return x[0]; })])
    .setFontColor('#666666').setFontSize(9).setWrap(true).setVerticalAlignment('bottom');
  sh.getRange(6, 1, 1, K).setNumberFormats([DB_KPI_FORMULA.map(function (x) { return DB_FMT[x[1]]; })])
    .setFontSize(15).setFontWeight('bold').setHorizontalAlignment('left');
  sh.getRange(5, 1, 2, K).setBackground(MONYZ_COLORS.teal100)
    .setBorder(true, true, true, true, true, false, '#ffffff', SpreadsheetApp.BorderStyle.SOLID_THICK);
  sh.getRange('A8').setValue('Số dư tài khoản').setFontWeight('bold').setFontColor(MONYZ_COLORS.teal800);
  sh.getRange('D8').setValue('Dư nợ đang vay').setFontWeight('bold').setFontColor(MONYZ_COLORS.teal800);
  sh.getRange('A9:B9').setValues([['Tài khoản', 'Số dư']]).setFontWeight('bold').setBackground('#eceff1');
  sh.getRange('D9:F9').setValues([['Khoản vay', 'Đối tác', 'Dư nợ gốc']]).setFontWeight('bold').setBackground('#eceff1');
  sh.getRange(10, 2, DB_TABLE_ROWS, 1).setNumberFormat(DB_FMT.vnd);
  sh.getRange(10, 6, DB_TABLE_ROWS, 1).setNumberFormat(DB_FMT.vnd);

  var H = DB_HELP_COL;
  sh.getRange(1, H).setValue('Bảng tính phụ cho vùng số chính (tự tính, không sửa)').setFontColor('#999999').setFontStyle('italic');
  var labels = [['Tài sản hũ Đầu tư'], ['Tài sản hũ Dự phòng'], ['Cho vay từ hũ Đầu tư'], ['Cho vay từ hũ Dự phòng'],
    ['Số dư TK theo dõi'], ['  trong đó hũ Đầu tư'], ['  trong đó hũ Dự phòng'], ['Tổng dư nợ'], ['Nợ vay đầu tư'],
    ['Chi tiêu TB 6 tháng']];
  sh.getRange(3, H, labels.length, 1).setValues(labels).setFontColor('#999999');
  sh.getRange(3, H + 1, labels.length, 1).setNumberFormat(DB_FMT.vnd).setFontColor('#999999');
  sh.getRange(2, 23, 1, 3).setValues([['Mã TS', 'Nhóm hũ', 'Giá trị']]);
  sh.getRange(2, 27, 1, 7).setValues([['Mã khoản vay', 'Đối tác', 'Chiều', 'Nội bộ', 'Mục đích', 'Nhóm hũ', 'Dư nợ gốc']]);
  sh.getRange(2, 35, 1, 3).setValues([['Mã TK', 'Nhóm hũ', 'Số dư']]);
  sh.getRange(2, 23, 1, 15).setFontWeight('bold').setFontColor('#999999');
  sh.getRange(3, 25, sh.getMaxRows() - 2, 1).setNumberFormat(DB_FMT.vnd);
  sh.getRange(3, 33, sh.getMaxRows() - 2, 1).setNumberFormat(DB_FMT.vnd);
  sh.getRange(3, 37, sh.getMaxRows() - 2, 1).setNumberFormat(DB_FMT.vnd);

  setFormulasEn_(ss, Object.keys(f).map(function (a1) { return [sh.getRange(a1), f[a1]]; }));

  var red = function (rg, cond) {
    return SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied(cond).setFontColor('#c62828').setRanges([sh.getRange(rg)]).build();
  };
  var keep = sh.getConditionalFormatRules().filter(function (r) {
    return !r.getRanges().some(function (g) { return g.getRow() <= 6 && g.getColumn() <= K; });
  });
  sh.setConditionalFormatRules(keep.concat([red('A6', '=AND(ISNUMBER($A$6),$A$6<0)'), red('G6', '=AND(ISNUMBER($G$6),$G$6>0)')]));
  for (var c = 1; c <= K; c++) sh.setColumnWidth(c, 150);
  sh.setRowHeight(6, 34);
  sh.protect().setDescription('monyz: dashboard tự tính').setWarningOnly(true);
  return { lowerReset: lowerReset && lowerHadContent };
}

/** Dòng chú thích dbWrite_ ghi ở đầu phần dưới (A(DB_TOP+1)); có nó = phần dưới đã theo bố cục mới. Thuần. */
var DB_LOWER_MARK = 'Biểu đồ và tháng: ';
function dbLowerIsCurrent_(a) {
  return String(a || '').indexOf(DB_LOWER_MARK) === 0;
}

// ---------------------------------------------------------------------------
// Dashboard HTML (T310): trang xem chính, mở qua Web App chung (?id=<mã sổ>) hoặc menu "Xem dashboard".
// Tính lúc mở từ dữ liệu mới nhất (computeReports), không ghi gì vào sổ, không cần "Cập nhật báo cáo".
// dbPageModel_ thuần (test bằng node: tests/test_reports.js); trang DashboardPage.html chỉ vẽ.
// ---------------------------------------------------------------------------

var DB_PAGE_MONTHS = 12;      // số tháng gần nhất cho bộ lọc tháng + biểu đồ tài sản ròng
var DB_UPCOMING_DAYS = 60;    // kì vay / đáo hạn trong số ngày tới (tối thiểu; lấy max với Số ngày cảnh báo đáo hạn)

function dbIso_(day) {
  if (!day) return '';
  var s = String(day);
  return s.slice(0, 4) + '-' + s.slice(4, 6) + '-' + s.slice(6, 8);
}

function dbPrevMonth_(ym) { return ym % 100 === 1 ? ym - 89 : ym - 1; }

/**
 * Dữ liệu cho trang dashboard từ kết quả computeReports(). Chỉ kiểu đơn giản (google.script.run không truyền Date).
 * Tháng dạng 'yyyy-mm', ngày 'yyyy-mm-dd', tiền làm tròn đồng. checkErrors: số dòng lỗi tab Kiểm tra (null = không có tab).
 */
function dbPageModel_(r, checkErrors) {
  var b = r.book, d = r.day, t = r.totals, M = r.monthly;
  var cur = rpMonthOf_(d);
  var R = function (x) { return x === null || x === undefined || !isFinite(x) ? null : Math.round(x); };
  var ymStr = function (ym) { return Math.floor(ym / 100) + '-' + ('0' + (ym % 100)).slice(-2); };
  var base = dbModel_(r);

  // 12 tháng tính tới tháng gần nhất có số liệu (tháng này nếu đã có; sổ bỏ ghi vài tháng thì lùi về tháng cuối có
  // số liệu để bộ lọc tháng + hũ không trống), đủ cả tháng trống ở giữa để biểu đồ liền mạch. KPI vẫn tính tới hôm nay.
  var end = base.month || cur;
  var months = [];
  for (var m = end, i = 0; i < DB_PAGE_MONTHS; i++, m = dbPrevMonth_(m)) months.unshift(m);

  var monthly = {};
  months.forEach(function (ym) {
    var q = M.rows[ym];
    if (!q) return;
    var g = {};
    RP_CONSUME_GROUPS.concat(RP_SAVE_GROUPS).forEach(function (k) { g[k] = R(q[k]); });
    monthly[ymStr(ym)] = { income: R(q.income), consume: R(q.consume), save: R(q['Dự phòng'] + q['Đầu tư']),
      repay: R(q.repay), groups: g, saving_ratio: q.saving_ratio, saving_ok: q.saving_ok, need_saving: R(q.need_saving) };
  });

  var jars = {};
  r.plan.forEach(function (p) {
    if (months.indexOf(p.month) < 0) return;
    var k = ymStr(p.month), j = b.jar[p.jar_id] || {};
    (jars[k] = jars[k] || []).push({ id: p.jar_id, name: p.jar_name || p.jar_id, group: j.group || '', nature: j.nature || '',
      planned: R(p.planned), actual: R(p.actual), expense: R(p.expense), left: R(p.jar_left) });
  });

  // tài sản ròng cuối mỗi tháng (tháng này: tới hôm nay)
  var netWorth = months.map(function (ym) {
    var day = Math.min(rpMonthEnd_(ym), d);
    var tt = ym === cur ? t : rpTotals_(b, day);
    return { month: ymStr(ym), net_worth: R(tt.net_worth), assets: R(tt.total_assets), debt: R(tt.total_debt) };
  });

  var tiers = r.allocation.tiers.rows.map(function (q) {
    return { key: q.key, value: R(q.value), share: q.share, target: q.target,
      target_value: q.target !== null ? R(q.target * r.allocation.tiers.total) : null };
  });

  var debts = r.debt.loans.filter(function (s) { return !s.internal && Math.abs(s.outstanding) > RP_TOL; }).map(function (s) {
    return { id: s.loan_id, party: s.counterparty, direction: s.direction, purpose: s.purpose || '',
      outstanding: R(s.outstanding), disbursed: R(s.disbursed), paid: R(s.paid_principal),
      interest_outstanding: R(s.interest_outstanding), next_due: dbIso_(s.next_due_day), next_interest: R(s.next_due_interest),
      rate: (b.loan[s.loan_id] || {}).rate };
  }).sort(function (x, y) { return (x.direction === y.direction ? 0 : x.direction === 'Đi vay' ? -1 : 1) || y.outstanding - x.outstanding; });

  // kì vay + tài sản đáo hạn sắp tới
  var days = rpNum_(b.settings.due_alert_days);
  var horizonDays = Math.max(DB_UPCOMING_DAYS, days || 0);
  var horizon = rpDay_(new Date(rpDayToDate_(d).getTime() + horizonDays * 86400000));
  var upcoming = [];
  b.loans.forEach(function (L) {
    if (L.internal) return;
    var s = r.debt.loans.filter(function (x) { return x.loan_id === L.loan_id; })[0];
    if (!s || s.done) return;
    rpLoanSchedule_(b, L).forEach(function (p) {
      if (!p.due_day || p.due_day <= d || p.due_day > horizon) return;
      upcoming.push({ date: dbIso_(p.due_day), kind: L.direction === 'Đi vay' ? 'Trả nợ' : 'Thu nợ', id: L.loan_id,
        name: L.counterparty, principal: R(p.principal_due), interest: R(p.interest), days: rpDaysBetween_(d, p.due_day) });
    });
  });
  b.assets.forEach(function (a) {
    if (t._states[a.asset_id].closed || !a.maturity_day || a.maturity_day <= d || a.maturity_day > horizon) return;
    upcoming.push({ date: dbIso_(a.maturity_day), kind: 'Đáo hạn', id: a.asset_id, name: a.name, principal: null, interest: null,
      days: rpDaysBetween_(d, a.maturity_day) });
  });
  upcoming.sort(function (x, y) { return x.date < y.date ? -1 : x.date > y.date ? 1 : 0; });

  var kpi = {};
  base.kpi1.forEach(function (k) { kpi[k[0]] = k[1]; });
  var heldTotal = rpSum_(Object.keys(t.held_for), function (k) { return t.held_for[k]; });

  return {
    book: rpStr_(b.settings.book_name) || 'Sổ monyz',
    day: dbIso_(d),
    month: ymStr(cur),
    data_month: base.month ? ymStr(base.month) : null,
    months: months.map(ymStr),
    kpi: { net_worth: R(t.net_worth), total_assets: R(t.total_assets), total_debt: R(t.total_debt), de_total: t.de_total,
      invest_equity: R(t.invest_equity), reserve: R(t.reserve), reserve_months: kpi['Dự phòng đủ (tháng chi)'],
      reserve_target: rpNum_(b.settings.emergency_months_target), held_for: R(heldTotal),
      saving_target: rpNum_(b.settings.saving_rate_target) },
    monthly: monthly, jars: jars, net_worth: netWorth, tiers: tiers, debts: debts, upcoming: upcoming,
    alerts: r.alerts.map(function (a) { return { kind: a.kind, msg: a.msg, date: dbIso_(a.day) }; }),
    check_errors: checkErrors === undefined ? null : checkErrors,
    mascot: (function () { // nhân vật monyz ở đầu trang (P29), cùng quy tắc với tab Dashboard / hộp thoại
      var s = { txCount: b.tx.length, errors: checkErrors || 0, alerts: r.alerts.length };
      var pose = mascotPose_(s);
      return { pose: pose, line: mascotLine_(pose, s) };
    })()
  };
}

/** Số dòng lỗi ở tab Kiểm tra (công thức), null nếu sổ chưa có tab. Rẻ hơn checkData(). */
function dbCheckErrors_(ss) {
  var sh = ss.getSheetByName(MONYZ_CHECK_TAB);
  if (!sh) return null;
  var v = sh.getRange('B1').getValue();
  return typeof v === 'number' ? v : null;
}

/** Dữ liệu trang (Web App + nút Tải lại gọi qua google.script.run). id = mã file sổ ('' = file đang mở). */
function dashboardData(id) {
  var ss = qeSs_(id);
  var r = computeReports(rpReadBook_(ss), new Date());
  var m = dbPageModel_(r, dbCheckErrors_(ss));
  m.ss_id = ss.getId();
  m.sheet_url = ss.getUrl();
  m.updated = Utilities.formatDate(new Date(), ss.getSpreadsheetTimeZone(), 'HH:mm dd/MM/yyyy');
  return m;
}

function dbTemplate_(mode, ssId) {
  var t = HtmlService.createTemplateFromFile('DashboardPage');
  t.mode = mode;
  var data;
  try { data = { ok: true, data: dashboardData(ssId) }; } catch (e) { data = { ok: false, error: String(e.message || e) }; }
  t.ssIdJson = JSON.stringify(ssId || '');
  t.mascotJson = JSON.stringify(MONYZ_MASCOT_SVG).replace(/</g, '\\u003c');
  t.phoneJson = JSON.stringify(data.ok ? qeWebAppUrl_(data.data.ss_id) : '').replace(/</g, '\\u003c');
  t.initJson = JSON.stringify(data).replace(/</g, '\\u003c').replace(/[\u2028\u2029]/g, ' ');
  return t.evaluate();
}

/** Trang dashboard cho Web App. ssId trống = file đang mở. */
function dashboardPage(ssId) {
  return dbTemplate_('web', ssId || '')
    .setTitle('monyz')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover')
    .addMetaTag('mobile-web-app-capable', 'yes')
    .addMetaTag('apple-mobile-web-app-capable', 'yes');
}

/** Menu "monyz → Xem dashboard": hộp thoại lớn ngay trong Sheets (có nút mở trên điện thoại). */
function dashboardFromMenu() {
  SpreadsheetApp.getUi().showModelessDialog(dbTemplate_('dialog', '').setWidth(980).setHeight(720), 'monyz - dashboard');
}
