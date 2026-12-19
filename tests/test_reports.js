// Kiểm bộ tính báo cáo apps_script/library/Reports.gs (không cần Google): node tests/test_reports.js
// So từng chỉ số với bản tham chiếu Python (Engine của scripts/monyz_ref.py) trên:
//   samples/ (dữ liệu giả, luôn có) và mỗi thư mục con của data/ nếu có (sổ thật của bạn, không commit: .gitignore).
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('assert');
const { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const ctx = {};
vm.createContext(ctx);
for (const f of ['MascotSvg.gs', 'Brand.gs']) vm.runInContext(fs.readFileSync(path.join(ROOT, 'apps_script/library', f), 'utf8'), ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'apps_script/library/Reports.gs'), 'utf8'), ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'apps_script/library/Dashboard.gs'), 'utf8'), ctx);
const { computeReports } = ctx;

// ---- đọc CSV (có ngoặc kép) thành object theo key cột
function parseCsv(text) {
  text = text.replace(/^﻿/, '');
  const rows = [];
  let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  const head = rows.shift();
  return rows.filter(r => r.some(x => x !== '')).map(r => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
}

const DATE_KEYS = ['date', 'period', 'open_date', 'maturity_date', 'start_date', 'due_date', 'month'];
const toDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };

function loadBook(dir) {
  const rd = k => fs.existsSync(path.join(dir, k + '.csv')) ? parseCsv(fs.readFileSync(path.join(dir, k + '.csv'), 'utf8')) : [];
  const raw = {};
  for (const k of ['jars', 'accounts', 'transactions', 'assets', 'valuations', 'loans', 'loan_periods', 'jar_plans', 'targets']) {
    raw[k] = rd(k).map(r => { for (const dk of DATE_KEYS) if (r[dk]) r[dk] = toDate(r[dk]); return r; });
  }
  raw.settings = {};
  rd('settings').forEach(r => { raw.settings[r.key] = r.key === 'invest_start' && r.value ? toDate(r.value) : r.value; });
  return raw;
}

function latestDay(raw) {
  const ds = raw.transactions.map(t => t.date).concat(raw.valuations.map(v => v.date)).filter(Boolean);
  const m = new Date(Math.max(...ds.map(d => d.getTime())));
  return m;
}
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

let n = 0;
const near = (a, b, msg) => { assert.ok(Math.abs((a || 0) - (b || 0)) <= 1, `${msg}: JS ${a} ≠ Python ${b}`); n++; };

const TOTAL_KEYS = {
  'Vốn đầu tư': 'invest_cost', 'Tài sản đầu tư': 'invest_assets', 'Dư nợ đầu tư': 'invest_debt',
  'Vốn đầu tư (trừ nợ)': 'invest_cost_net', 'Vốn chủ đầu tư': 'invest_equity', 'Dự phòng': 'reserve',
  'Tổng tài sản': 'total_assets', 'Tổng dư nợ': 'total_debt', 'Tài sản ròng': 'net_worth'
};
const MONTH_KEYS = { 'Thu': 'income', 'Trả nợ': 'repay', '_Trả nợ gốc': 'repay_principal' };

function compare(name, dir) {
  if (!fs.existsSync(path.join(dir, 'transactions.csv'))) { console.log(`- bỏ qua ${name}: không có dữ liệu`); return; }
  const raw = loadBook(dir);
  const d = latestDay(raw);
  const ref = JSON.parse(execFileSync('python', [path.join(__dirname, 'reports_ref.py'), dir, iso(d)], { encoding: 'utf8' }));
  const r = computeReports(raw, d);
  const n0 = n;

  for (const [k, js] of Object.entries(TOTAL_KEYS)) near(r.totals[js], ref.totals[k], `${name} tổng: ${k}`);
  for (const [aid, st] of Object.entries(ref.status)) { assert.strictEqual(r.status[aid], st, `${name} trạng thái ${aid}`); n++; }
  for (const [aid, v] of Object.entries(ref.asset_value)) {
    const st = r.totals._states[aid];
    near(st.closed ? 0 : ctx.rpAssetValue_(r.book, aid, r.day, st), v, `${name} giá trị ${aid}`);
  }
  for (const [acc, v] of Object.entries(ref.balances)) near(ctx.rpAccountBalance_(r.book, acc, r.day), v, `${name} số dư ${acc}`);
  const loanById = Object.fromEntries(r.debt.loans.map(s => [s.loan_id, s]));
  for (const [lid, v] of Object.entries(ref.loans)) near(loanById[lid].outstanding, v, `${name} dư nợ ${lid}`);
  for (const [lid, v] of Object.entries(ref.loan_interest)) near(loanById[lid].interest_outstanding, v, `${name} dư nợ lãi ${lid}`);

  // §6.2 theo tháng: mọi cột Python có
  const months = new Set(Object.keys(ref.monthly).concat(r.monthly.months.map(String)));
  for (const m of months) {
    const p = ref.monthly[m] || {}, j = r.monthly.rows[m] || {};
    for (const k of new Set(Object.keys(p).concat(['Thu', 'Chi tiêu', 'Hưởng thụ', 'Phát triển', 'Cho đi', 'Dự phòng', 'Đầu tư', 'Trả nợ']))) {
      near(j[MONTH_KEYS[k] || k], p[k], `${name} tháng ${m} ${k}`);
    }
  }
  // §6.7 tháp
  const tierJs = Object.fromEntries(r.allocation.tiers.rows.map(x => [x.key, x.value]));
  for (const t of new Set(Object.keys(ref.tiers).concat(Object.keys(tierJs)))) near(tierJs[t], ref.tiers[t], `${name} tháp ${t}`);

  // Bất biến nội bộ (không có bản Python)
  const g = r.growth;
  if (g.length) {
    const last = g[g.length - 1];
    near(last.equity, r.totals.invest_equity, `${name} tăng trưởng: vốn chủ tháng cuối = Vốn chủ đầu tư`);
    near(last.debt, r.totals.invest_debt, `${name} tăng trưởng: nợ tháng cuối = Dư nợ đầu tư`);
    near(last.base, g.reduce((s, x) => s + x.flow, 0), `${name} tăng trưởng: Vốn gốc = Σ vốn bỏ thêm`);
  }
  near(r.allocation.tiers.total, Object.values(ref.tiers).reduce((s, x) => s + x, 0), `${name} tổng tháp`);
  near(r.holdings.reduce((s, h) => s + h.value, 0),
    r.totals.invest_value_assets + r.totals.reserve_value_assets +
    r.book.assets.filter(a => !r.book.investJars.includes(a.jar_id) && !r.book.reserveJars.includes(a.jar_id) && !r.totals._states[a.asset_id].closed)
      .reduce((s, a) => s + ctx.rpAssetValue_(r.book, a.asset_id, r.day), 0), `${name} Σ Danh mục = giá trị tài sản đang giữ`);
  if (r.totals.net_worth) near(r.totals.de_total * 1e6, r.totals.total_debt / r.totals.net_worth * 1e6, `${name} D/E tổng`);
  // Dashboard (T215): KPI = đúng số báo cáo; tháp hiện tại + mong muốn cộng đủ tổng
  const db = ctx.dbModel_(r);
  near(db.kpi1[0][1], r.totals.net_worth, `${name} dashboard: tài sản ròng`);
  near(db.kpi1[2][1], r.totals.total_debt, `${name} dashboard: tổng dư nợ`);
  if (db.month) near(db.kpi2[0][1], r.monthly.rows[db.month].income, `${name} dashboard: thu tháng`);
  near(db.tiers.reduce((s, x) => s + x[1], 0), Math.round(r.allocation.tiers.total), `${name} dashboard: Σ tháp`);
  const tsum = r.book.targets.filter(t => t.dimension === 'Lớp tài sản').reduce((s, t) => s + t.target_pct, 0);
  if (Math.abs(tsum - 1) < 1e-9) assert.ok(Math.abs(db.tiers.reduce((s, x) => s + x[2], 0) - r.allocation.tiers.total) <= 4, `${name} dashboard: Σ mong muốn = tổng`), n++;
  assert.ok(db.flows.length <= 12 && db.growth.length <= 24); n++;
  // Dashboard HTML (T310): cùng số với báo cáo, dữ liệu gửi được qua google.script.run (không Date/NaN)
  const pg = ctx.dbPageModel_(r, 0);
  const plain = (v, at) => {
    if (v === null || typeof v === 'string' || typeof v === 'boolean') return;
    if (typeof v === 'number') { assert.ok(isFinite(v), `${name} trang: ${at} không hữu hạn`); return; }
    assert.ok(typeof v === 'object' && Object.prototype.toString.call(v) !== '[object Date]', `${name} trang: ${at} kiểu ${typeof v}`);
    for (const k of Object.keys(v)) plain(v[k], at + '.' + k);
  };
  plain(pg, 'model'); n++;
  assert.ok(ctx.MONYZ_POSES.includes(pg.mascot.pose) && pg.mascot.line, `${name} trang: nhân vật`); n++;
  assert.strictEqual(pg.months.length, 12); assert.strictEqual(pg.months[11], pg.data_month || pg.month); n++;
  near(pg.kpi.net_worth, r.totals.net_worth, `${name} trang: tài sản ròng`);
  if (pg.months[11] === pg.month) near(pg.net_worth[11].net_worth, r.totals.net_worth, `${name} trang: điểm cuối biểu đồ = tài sản ròng hôm nay`);
  // sổ ngừng ghi: xem lại một năm sau, khung 12 tháng vẫn kết thúc ở tháng cuối có số liệu
  { const later = new Date(d.getFullYear() + 1, d.getMonth(), d.getDate()); const p2 = ctx.dbPageModel_(computeReports(raw, later), 0);
    assert.strictEqual(p2.months[11], pg.data_month || pg.month, `${name} trang: sổ ngừng ghi vẫn hiện tháng có số liệu`); assert.ok(Object.keys(p2.jars).length > 0); n++; }
  for (const k of Object.keys(pg.jars)) {
    const g = pg.monthly[k] ? Object.values(pg.monthly[k].groups).reduce((s, x) => s + x, 0) : 0;
    assert.ok(Math.abs(pg.jars[k].reduce((s, j) => s + j.actual, 0) - g) <= pg.jars[k].length + 6, `${name} trang ${k}: Σ hũ thực tế = Σ nhóm`); n++;
  }
  assert.ok(pg.upcoming.every((u, i, a) => u.days > 0 && (!i || a[i - 1].date <= u.date)), `${name} trang: kì sắp tới sau hôm nay, theo ngày`); n++;
  near(pg.debts.filter(x => x.direction === 'Đi vay').reduce((s, x) => s + x.outstanding, 0), r.totals.total_debt, `${name} trang: Σ dư nợ`);
  console.log(`OK ${name} (${iso(d)}): ${n - n0} phép so; tài sản ròng ${Math.round(r.totals.net_worth).toLocaleString('vi-VN')}, ` +
    `${r.growth.length} tháng tăng trưởng, ${r.holdings.length} tài sản đang giữ, ${r.alerts.length} cảnh báo`);
}

compare('samples', path.join(ROOT, 'samples'));
const DATA = path.join(ROOT, 'data');
if (fs.existsSync(DATA)) for (const d of fs.readdirSync(DATA).sort()) {
  const p = path.join(DATA, d);
  if (fs.statSync(p).isDirectory() && fs.existsSync(path.join(p, 'transactions.csv'))) compare(d, p);
}

// ---- trường hợp nhỏ dựng tay: chi lớn trong hũ đã phân bổ không cộng lần nữa; Trả nợ trống gốc/lãi = toàn bộ gốc
{
  const D = (y, m, d) => new Date(y, m - 1, d);
  const raw = {
    settings: { saving_rate_target: 0.3, emergency_months_target: 6, due_alert_days: 30 },
    jars: [{ jar_id: 'TY', name: 'Thiết yếu', group: 'Chi tiêu', nature: 'Tiêu dùng' },
      { jar_id: 'DT', name: 'Đầu tư', group: 'Đầu tư', nature: 'Tích luỹ' }],
    accounts: [{ account_id: 'BANK', track_balance: 'TRUE' }, { account_id: 'FM', jar_id: 'DT', track_balance: 'TRUE' }],
    transactions: [
      { date: D(2026, 1, 5), type: 'Thu', amount: 100, to_account: 'BANK' },
      { date: D(2026, 1, 6), type: 'Phân bổ', amount: 40, from_account: 'BANK', jar_id: 'TY' },
      { date: D(2026, 1, 6), type: 'Phân bổ', amount: 30, from_account: 'BANK', to_account: 'FM', jar_id: 'DT' },
      { date: D(2026, 1, 20), type: 'Chi', amount: 25, from_account: 'BANK', jar_id: 'TY', category: 'Sửa xe' },
      { date: D(2026, 2, 3), type: 'Chi', amount: 10, from_account: 'BANK', jar_id: 'TY', category: 'Thẳng' },
      { date: D(2026, 2, 3), type: 'Đi vay', amount: 50, to_account: 'BANK', loan_id: 'V1' },
      { date: D(2026, 2, 10), type: 'Trả nợ', amount: 20, from_account: 'BANK', loan_id: 'V1' },
      { date: D(2026, 2, 11), type: 'Mua tài sản', amount: 30, from_account: 'FM', asset_id: 'X', quantity: 3 }
    ],
    assets: [{ asset_id: 'X', name: 'X', asset_type: 'CCQ', tier: 'Tăng trưởng', jar_id: 'DT', unit: 'ccq' }],
    valuations: [{ date: D(2026, 2, 28), asset_id: 'X', value: 36, source: 'zaca' }, { date: D(2026, 2, 28), asset_id: 'X', value: 33, source: 'Tay' }],
    loans: [{ loan_id: 'V1', direction: 'Đi vay', counterparty: 'A', start_date: D(2026, 2, 3), principal: 50, purpose: 'Chi tiêu' }],
    loan_periods: [], jar_plans: [{ month: D(2026, 1, 1), jar_id: '_THU', expected_income: 100 }, { month: D(2026, 1, 1), jar_id: 'TY', planned_pct: 0.5 }],
    targets: []
  };
  const r = computeReports(raw, D(2026, 3, 1));
  near(r.monthly.rows[202601]['Chi tiêu'], 40, 'chi lớn trong hũ đã phân bổ không cộng thêm');
  near(r.monthly.rows[202602]['Chi tiêu'], 10, 'chi thẳng (chưa phân bổ) tính vào nhóm hũ');
  near(r.debt.loans[0].outstanding, 30, 'Trả nợ trống gốc/lãi = toàn bộ là gốc');
  near(ctx.rpAccountBalance_(r.book, 'BANK', r.day), 100 - 70 - 35 + 50 - 20, 'số dư BANK');
  near(r.totals.invest_assets, 33, 'cùng ngày: định giá Tay ưu tiên hơn zaca; TK FM = 0');
  const p = r.plan.find(x => x.month === 202601 && x.jar_id === 'TY');
  near(p.planned, 50, 'kế hoạch = tỉ lệ × Thu dự kiến'); near(p.actual, 40, 'thực tế = phân bổ'); near(p.expense, 25, 'chi lớn đã ghi');
  near(r.growth.find(x => x.month === 202601).base, 30, 'vốn gốc tháng 1 = phân bổ hũ Đầu tư');
  console.log('OK trường hợp dựng tay');
}
// Dashboard bố cục cũ (trước T290) để lại nửa bảng số dưới dòng 24: nhận ra bằng dòng chú thích dbWrite_ ở A25
{
  assert.ok(ctx.dbLowerIsCurrent_(ctx.DB_LOWER_MARK + 'Ngày báo cáo 19/12/2026'), 'phần dưới bố cục mới'); n++;
  assert.ok(!ctx.dbLowerIsCurrent_('') && !ctx.dbLowerIsCurrent_('03/2026') && !ctx.dbLowerIsCurrent_(null), 'phần dưới bố cục cũ / trống'); n++;
}
console.log(`OK ${n} kiểm tra`);
