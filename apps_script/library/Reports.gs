/**
 * monyz - Bộ tính báo cáo (T214 / S2). Phần THUẦN: không gọi SpreadsheetApp, chạy được trong node để kiểm
 * (tests/test_reports.js so với bản tham chiếu Python scripts/monyz_ref.py). Phần đọc/ghi tab: ReportsSheet.gs.
 *
 * Công thức: docs/data_model.md §5 (công thức nền) và §6 (báo cáo). Sửa công thức ở đây thì sửa spec
 * và scripts/monyz_ref.py cùng lúc: hai bản phải ra cùng số.
 *
 * Đầu vào `book` (rpPrepare_): { settings: {key: value}, jars, accounts, transactions, assets, valuations, loans,
 * loan_periods, jar_plans, targets } - mỗi bảng là mảng object theo key cột của spec; ngày là Date, số là number
 * (ô trống = '' hoặc null).
 */

var RP_TOL = 1;            // VND: chênh ≤ 1đ coi như 0
var RP_QTY_TOL = 0.001;    // số lượng còn ≤ 0,1% số đã mua coi như hết (sai số làm tròn của nền tảng)
var RP_CONSUME_GROUPS = ['Chi tiêu', 'Hưởng thụ', 'Phát triển', 'Cho đi'];
var RP_SAVE_GROUPS = ['Dự phòng', 'Đầu tư'];
var RP_TIERS = ['Bảo vệ', 'Thu nhập', 'Tăng trưởng', 'Rủi ro'];
var RP_LEND_TYPE = 'Cho vay'; // loại "tài sản" của khoản Cho vay ở báo cáo phân bổ theo loại (khớp Mục tiêu phân bổ)
/** Chu kì định giá mặc định theo loại tài sản (spec §3.5); null = không cảnh báo. */
var RP_VALUATION_DAYS = { 'CCQ': 30, 'Cổ phiếu': 30, 'Crypto': 30, 'Vàng/bạc': 30, 'Kinh doanh': 90,
  'Bất động sản': 180, 'Bảo hiểm': 180, 'Tiền gửi': null };

// ---------------------------------------------------------------------------
// Tiện ích ngày / số
// ---------------------------------------------------------------------------

function rpNum_(v) {
  if (v === '' || v === null || v === undefined) return null;
  var n = Number(v);
  return isNaN(n) ? null : n;
}

function rpBool_(v) {
  return v === true || String(v).toUpperCase() === 'TRUE';
}

function rpStr_(v) {
  return v === null || v === undefined ? '' : String(v).trim();
}

/** Date (hoặc chuỗi yyyy-mm-dd) -> số yyyymmdd (theo giờ địa phương của script). Không phải ngày -> null. */
function rpDay_(d) {
  if (typeof d === 'string') {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d.trim());
    return m ? Number(m[1]) * 10000 + Number(m[2]) * 100 + Number(m[3]) : null;
  }
  if (Object.prototype.toString.call(d) !== '[object Date]') return null;
  if (isNaN(d.getTime())) return null;
  return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
}

/** yyyymmdd -> yyyymm */
function rpMonthOf_(day) {
  return Math.floor(day / 100);
}

function rpDayToDate_(day) {
  return new Date(Math.floor(day / 10000), Math.floor(day / 100) % 100 - 1, day % 100);
}

function rpMonthToDate_(ym) {
  return new Date(Math.floor(ym / 100), ym % 100 - 1, 1);
}

function rpNextMonth_(ym) {
  var y = Math.floor(ym / 100), m = ym % 100;
  return m === 12 ? (y + 1) * 100 + 1 : ym + 1;
}

/** Ngày cuối của tháng yyyymm, dạng yyyymmdd. */
function rpMonthEnd_(ym) {
  var d = new Date(Math.floor(ym / 100), ym % 100, 0);
  return rpDay_(d);
}

function rpDaysBetween_(a, b) { // a, b: yyyymmdd; trả b - a (ngày)
  return Math.round((rpDayToDate_(b).getTime() - rpDayToDate_(a).getTime()) / 86400000);
}

function rpAddMonthsDay_(day, months) {
  var d = rpDayToDate_(day);
  return rpDay_(new Date(d.getFullYear(), d.getMonth() + months, d.getDate()));
}

function rpMonthsBetween_(fromDay, toDay) {
  var a = rpDayToDate_(fromDay), b = rpDayToDate_(toDay);
  return (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth());
}

function rpSum_(arr, f) {
  var s = 0;
  for (var i = 0; i < arr.length; i++) s += f ? (f(arr[i]) || 0) : (arr[i] || 0);
  return s;
}

function rpDiv_(a, b) {
  return b ? a / b : null;
}

// ---------------------------------------------------------------------------
// Chuẩn bị dữ liệu
// ---------------------------------------------------------------------------

/** Chuẩn hoá bảng thô thành sổ có chỉ mục. */
function rpPrepare_(raw) {
  var b = { settings: raw.settings || {}, raw: raw };
  b.jars = (raw.jars || []).filter(function (j) { return rpStr_(j.jar_id); }).map(function (j) {
    return { jar_id: rpStr_(j.jar_id), name: rpStr_(j.name), group: rpStr_(j.group), nature: rpStr_(j.nature) };
  });
  b.jar = {};
  b.jars.forEach(function (j) { b.jar[j.jar_id] = j; });
  b.investJars = b.jars.filter(function (j) { return j.group === 'Đầu tư'; }).map(function (j) { return j.jar_id; });
  b.reserveJars = b.jars.filter(function (j) { return j.group === 'Dự phòng'; }).map(function (j) { return j.jar_id; });

  b.accounts = (raw.accounts || []).filter(function (a) { return rpStr_(a.account_id); }).map(function (a) {
    return { account_id: rpStr_(a.account_id), name: rpStr_(a.name), jar_id: rpStr_(a.jar_id),
      track_balance: a.track_balance === '' || a.track_balance === null || a.track_balance === undefined ? true : rpBool_(a.track_balance),
      held_for: rpStr_(a.held_for) };
  });
  b.account = {};
  b.accounts.forEach(function (a) { b.account[a.account_id] = a; });

  b.tx = (raw.transactions || []).map(function (t, i) {
    var day = rpDay_(t.date);
    var per = rpDay_(t.period);
    var o = { txn_id: rpStr_(t.txn_id), day: day, month: per ? rpMonthOf_(per) : (day ? rpMonthOf_(day) : null),
      type: rpStr_(t.type), amount: rpNum_(t.amount) || 0, from: rpStr_(t.from_account), to: rpStr_(t.to_account),
      jar_id: rpStr_(t.jar_id), category: rpStr_(t.category), asset_id: rpStr_(t.asset_id),
      quantity: rpNum_(t.quantity), loan_id: rpStr_(t.loan_id), principal: rpNum_(t.principal),
      interest: rpNum_(t.interest), note: rpStr_(t.note), _i: i, _row: t._row };
    // Trả nợ / Thu nợ trống cả gốc và lãi: coi toàn bộ là gốc (§3.4)
    if ((o.type === 'Trả nợ' || o.type === 'Thu nợ') && o.principal === null && o.interest === null) o.principal = o.amount;
    return o;
  }).filter(function (t) { return t.day && t.type; });
  b.tx.sort(function (x, y) { return x.day - y.day || x._i - y._i; });

  b.assets = (raw.assets || []).filter(function (a) { return rpStr_(a.asset_id); }).map(function (a) {
    return { asset_id: rpStr_(a.asset_id), name: rpStr_(a.name), asset_type: rpStr_(a.asset_type), tier: rpStr_(a.tier),
      jar_id: rpStr_(a.jar_id), custodian: rpStr_(a.custodian), unit: rpStr_(a.unit), open_day: rpDay_(a.open_date),
      rate: rpNum_(a.rate), maturity_day: rpDay_(a.maturity_date), valuation_every_days: rpNum_(a.valuation_every_days),
      target_price: rpNum_(a.target_price), stop_price: rpNum_(a.stop_price), sector: rpStr_(a.sector), _row: a._row };
  });
  b.asset = {};
  b.assets.forEach(function (a) { b.asset[a.asset_id] = a; });

  b.valuations = (raw.valuations || []).map(function (v, i) {
    return { day: rpDay_(v.date), asset_id: rpStr_(v.asset_id), quantity: rpNum_(v.quantity), unit_price: rpNum_(v.unit_price),
      value: rpNum_(v.value), source: rpStr_(v.source), _i: i };
  }).filter(function (v) { return v.day && v.asset_id && v.value !== null; });

  b.loans = (raw.loans || []).filter(function (L) { return rpStr_(L.loan_id); }).map(function (L) {
    var start = rpDay_(L.start_date), term = rpNum_(L.term_months), mat = rpDay_(L.maturity_date);
    if (!mat && start && term) mat = rpAddMonthsDay_(start, term);
    return { loan_id: rpStr_(L.loan_id), direction: rpStr_(L.direction), counterparty: rpStr_(L.counterparty),
      internal: rpBool_(L.internal), start_day: start, principal: rpNum_(L.principal), rate: rpNum_(L.rate),
      term_months: term, purpose: rpStr_(L.purpose), jar_id: rpStr_(L.jar_id), tier: rpStr_(L.tier), maturity_day: mat };
  });
  b.loan = {};
  b.loans.forEach(function (L) { b.loan[L.loan_id] = L; });
  b.periods = (raw.loan_periods || []).map(function (p) {
    return { loan_id: rpStr_(p.loan_id), period_no: rpNum_(p.period_no), due_day: rpDay_(p.due_date), rate: rpNum_(p.rate),
      principal_due: rpNum_(p.principal_due), interest_due: rpNum_(p.interest_due) };
  }).filter(function (p) { return p.loan_id; });

  b.plans = (raw.jar_plans || []).map(function (p) {
    var d = rpDay_(p.month);
    return { month: d ? rpMonthOf_(d) : null, jar_id: rpStr_(p.jar_id), planned_amount: rpNum_(p.planned_amount),
      planned_pct: rpNum_(p.planned_pct), expected_income: rpNum_(p.expected_income) };
  }).filter(function (p) { return p.month && p.jar_id; });
  b.targets = (raw.targets || []).map(function (t) {
    return { dimension: rpStr_(t.dimension), key: rpStr_(t.key), target_pct: rpNum_(t.target_pct) || 0 };
  });

  // Chỉ mục giao dịch theo tài sản / khoản vay / tài khoản
  b.txByAsset = {}; b.txByLoan = {}; b.txByAccount = {};
  b.tx.forEach(function (t) {
    if (t.asset_id) (b.txByAsset[t.asset_id] = b.txByAsset[t.asset_id] || []).push(t);
    if (t.loan_id) (b.txByLoan[t.loan_id] = b.txByLoan[t.loan_id] || []).push(t);
    if (t.from) (b.txByAccount[t.from] = b.txByAccount[t.from] || []).push(t);
    if (t.to && t.to !== t.from) (b.txByAccount[t.to] = b.txByAccount[t.to] || []).push(t);
  });
  b.valByAsset = {};
  b.valuations.forEach(function (v) { (b.valByAsset[v.asset_id] = b.valByAsset[v.asset_id] || []).push(v); });
  b.periodsByLoan = {};
  b.periods.forEach(function (p) { (b.periodsByLoan[p.loan_id] = b.periodsByLoan[p.loan_id] || []).push(p); });
  return b;
}

// ---------------------------------------------------------------------------
// Công thức nền §5 (tại ngày d = yyyymmdd)
// ---------------------------------------------------------------------------

function rpAccountBalance_(b, acc, d) {
  var s = 0;
  (b.txByAccount[acc] || []).forEach(function (t) {
    if (t.day > d) return;
    if (t.to === acc) s += t.amount;
    if (t.from === acc) s -= t.amount;
  });
  return s;
}

/** Vốn còn lại, số lượng còn lại, trạng thái, lãi đã thực hiện của tài sản tại d. */
function rpAssetState_(b, aid, d) {
  var cost = 0, qty = 0, bought = 0, hasQty = true, closedEvt = false, realized = 0, fees = 0;
  (b.txByAsset[aid] || []).forEach(function (t) {
    if (t.day > d) return;
    switch (t.type) {
      case 'Mua tài sản':
        cost += t.amount;
        if (t.quantity === null) hasQty = false; else { qty += t.quantity; bought += t.quantity; }
        break;
      case 'Bán tài sản':
        cost -= t.principal || 0;
        realized += t.interest || 0;
        closedEvt = true;
        if (t.quantity === null) hasQty = false; else qty -= t.quantity;
        break;
      case 'Ghi nhận mất vốn':
        cost -= t.amount;
        realized -= t.amount;
        closedEvt = true;
        break;
      case 'Thu lãi tài sản': realized += t.amount; break;
      case 'Chi phí đầu tư': realized -= t.amount; fees += t.amount; break;
    }
  });
  var a = b.asset[aid];
  var unitMode = !!(a && a.unit) && hasQty;
  var empty = unitMode ? qty <= RP_QTY_TOL * bought : cost <= 0.5;
  return { cost: cost, qty: unitMode ? qty : null, closed: closedEvt && empty, realized: realized, fees: fees };
}

/** Định giá mới nhất ≤ d (cùng ngày: dòng Tay ưu tiên, rồi dòng ghi sau). */
function rpLatestValuation_(b, aid, d) {
  var best = null;
  (b.valByAsset[aid] || []).forEach(function (v) {
    if (v.day > d) return;
    if (!best || v.day > best.day || (v.day === best.day && ((v.source === 'Tay') > (best.source === 'Tay') ||
      ((v.source === 'Tay') === (best.source === 'Tay') && v._i > best._i)))) best = v;
  });
  return best;
}

/** Giá trị tài sản tại d (§5). st = rpAssetState_ nếu đã tính. */
function rpAssetValue_(b, aid, d, st) {
  st = st || rpAssetState_(b, aid, d);
  if (st.closed) return 0;
  var v = rpLatestValuation_(b, aid, d);
  if (v) return v.value;
  var a = b.asset[aid];
  if (a && a.asset_type === 'Tiền gửi' && a.rate && a.open_day) {
    return st.cost * (1 + a.rate * rpDaysBetween_(a.open_day, d) / 365);
  }
  return st.cost;
}

function rpLoanOutstanding_(b, lid, d) {
  var s = 0;
  (b.txByLoan[lid] || []).forEach(function (t) {
    if (t.day > d) return;
    if (t.type === 'Đi vay' || t.type === 'Cho vay') s += t.amount;
    else if (t.type === 'Trả nợ' || t.type === 'Thu nợ') s -= t.principal || 0;
  });
  return s;
}

function rpLoanPaidPrincipal_(b, lid, d) {
  return rpSum_((b.txByLoan[lid] || []).filter(function (t) {
    return t.day <= d && (t.type === 'Trả nợ' || t.type === 'Thu nợ');
  }), function (t) { return t.principal; });
}

function rpLoanDisbursed_(b, lid, d) {
  return rpSum_((b.txByLoan[lid] || []).filter(function (t) {
    return t.day <= d && (t.type === 'Đi vay' || t.type === 'Cho vay');
  }), function (t) { return t.amount; });
}

function rpLoanInterestPaid_(b, lid, d) {
  return rpSum_((b.txByLoan[lid] || []).filter(function (t) {
    return t.day <= d && (t.type === 'Trả nợ' || t.type === 'Thu nợ');
  }), function (t) { return t.interest; });
}

/** Lãi theo kì (§3.8): interest_due, hoặc dư nợ gốc đầu kì × lãi suất × số tháng của kì / 12. */
function rpPeriodInterest_(b, L, p, prevDay) {
  if (p.interest_due !== null) return p.interest_due;
  var rate = p.rate !== null ? p.rate : L.rate;
  if (!rate || !p.due_day || !prevDay) return 0;
  var base = rpLoanOutstanding_(b, L.loan_id, prevDay) || L.principal || 0;
  return base * rate * rpMonthsBetween_(prevDay, p.due_day) / 12;
}

/** Lịch lãi của khoản vay: [{due_day, interest}] (không có Lịch kì vay = một kì ở ngày đáo hạn). */
function rpLoanSchedule_(b, L) {
  var ps = (b.periodsByLoan[L.loan_id] || []).slice().sort(function (x, y) { return (x.due_day || 0) - (y.due_day || 0); });
  if (ps.length) {
    var prev = L.start_day;
    return ps.map(function (p) {
      var r = { due_day: p.due_day, interest: rpPeriodInterest_(b, L, p, prev), principal_due: p.principal_due };
      prev = p.due_day || prev;
      return r;
    });
  }
  if (L.maturity_day && L.rate && L.term_months && L.principal) {
    return [{ due_day: L.maturity_day, interest: L.principal * L.rate * L.term_months / 12, principal_due: L.principal }];
  }
  if (L.maturity_day) return [{ due_day: L.maturity_day, interest: 0, principal_due: L.principal }];
  return [];
}

function rpLoanStats_(b, L, d) {
  var sch = rpLoanSchedule_(b, L);
  var out = rpLoanOutstanding_(b, L.loan_id, d);
  var paidInt = rpLoanInterestPaid_(b, L.loan_id, d);
  var expected = rpSum_(sch, function (s) { return s.interest; });
  var due = rpSum_(sch.filter(function (s) { return s.due_day && s.due_day <= d; }), function (s) { return s.interest; });
  var next = sch.filter(function (s) { return s.due_day && s.due_day > d; })[0] || null;
  var intOut = due - paidInt;
  var r = {
    loan_id: L.loan_id, counterparty: L.counterparty, direction: L.direction, internal: L.internal, start_day: L.start_day,
    purpose: L.purpose, jar_id: L.jar_id, principal: L.principal, disbursed: rpLoanDisbursed_(b, L.loan_id, d),
    paid_principal: rpLoanPaidPrincipal_(b, L.loan_id, d), outstanding: out, interest_expected: expected,
    interest_due: due, interest_paid: paidInt, interest_outstanding: intOut,
    interest_outstanding_expected: expected - paidInt, next_due_day: next ? next.due_day : null,
    next_due_interest: next ? next.interest : null, maturity_day: L.maturity_day
  };
  r.total_remaining = out + Math.max(0, r.interest_outstanding_expected);
  r.done = Math.abs(out) <= RP_TOL && intOut <= RP_TOL;
  r.status = r.done ? 'Đã hoàn thành' : 'Chưa hoàn thành';
  return r;
}

function rpLoansWhere_(b, f) {
  return b.loans.filter(f).map(function (L) { return L.loan_id; });
}

function rpIn_(arr, x) {
  return arr.indexOf(x) >= 0;
}

// ---------------------------------------------------------------------------
// §6.1 Tổng tài sản (tại d)
// ---------------------------------------------------------------------------

function rpTotals_(b, d) {
  var states = {};
  b.assets.forEach(function (a) { states[a.asset_id] = rpAssetState_(b, a.asset_id, d); });
  var held = function (jars) {
    return b.assets.filter(function (a) { return !states[a.asset_id].closed && rpIn_(jars, a.jar_id); });
  };
  var lend = function (jars) {
    return rpSum_(rpLoansWhere_(b, function (L) { return L.direction === 'Cho vay' && !L.internal && rpIn_(jars, L.jar_id); }),
      function (l) { return rpLoanOutstanding_(b, l, d); });
  };
  var jarAcc = function (jars) {
    var o = {};
    b.accounts.forEach(function (a) {
      if (rpIn_(jars, a.jar_id) && a.track_balance && !a.held_for) o[a.account_id] = rpAccountBalance_(b, a.account_id, d);
    });
    return o;
  };
  var sumObj = function (o) { return rpSum_(Object.keys(o), function (k) { return o[k]; }); };
  var inv = held(b.investJars), dp = held(b.reserveJars);
  var lendInv = lend(b.investJars), lendDp = lend(b.reserveJars);
  var accInv = jarAcc(b.investJars), accDp = jarAcc(b.reserveJars);
  var r = {};
  r.invest_cost_assets = rpSum_(inv, function (a) { return states[a.asset_id].cost; });
  r.invest_value_assets = rpSum_(inv, function (a) { return rpAssetValue_(b, a.asset_id, d, states[a.asset_id]); });
  r.reserve_value_assets = rpSum_(dp, function (a) { return rpAssetValue_(b, a.asset_id, d, states[a.asset_id]); });
  r.lend_invest = lendInv;
  r.lend_reserve = lendDp;
  r.acc_invest = accInv;
  r.acc_reserve = accDp;
  r.invest_cost = r.invest_cost_assets + lendInv;
  r.invest_assets = r.invest_value_assets + lendInv + sumObj(accInv);
  r.invest_debt = rpSum_(rpLoansWhere_(b, function (L) { return L.direction === 'Đi vay' && !L.internal && L.purpose === 'Đầu tư'; }),
    function (l) { return rpLoanOutstanding_(b, l, d); });
  r.invest_cost_net = r.invest_cost - r.invest_debt;
  r.invest_equity = r.invest_assets - r.invest_debt;
  r.reserve = r.reserve_value_assets + lendDp + sumObj(accDp);
  var other = {};
  b.accounts.forEach(function (a) {
    if (a.track_balance && !a.held_for && !rpIn_(b.investJars, a.jar_id) && !rpIn_(b.reserveJars, a.jar_id)) {
      other[a.account_id] = rpAccountBalance_(b, a.account_id, d);
    }
  });
  r.acc_other = other;
  r.total_assets = r.invest_assets + r.reserve + sumObj(other);
  r.total_debt = rpSum_(rpLoansWhere_(b, function (L) { return L.direction === 'Đi vay' && !L.internal; }),
    function (l) { return rpLoanOutstanding_(b, l, d); });
  r.net_worth = r.total_assets - r.total_debt;
  r.de_total = rpDiv_(r.total_debt, r.net_worth);
  r.de_invest = rpDiv_(r.invest_debt, r.invest_equity);
  // Tiền giữ hộ theo người (không cộng vào chỉ số nào ở trên)
  r.held_for = {};
  b.accounts.forEach(function (a) {
    if (a.held_for) r.held_for[a.held_for] = (r.held_for[a.held_for] || 0) + rpAccountBalance_(b, a.account_id, d);
  });
  // Dư nợ nội bộ theo hũ cho vay
  r.internal_debt = {};
  b.loans.forEach(function (L) {
    if (!L.internal) return;
    var o = rpLoanOutstanding_(b, L.loan_id, d);
    if (Math.abs(o) > RP_TOL) r.internal_debt[L.jar_id || '(không hũ)'] = (r.internal_debt[L.jar_id || '(không hũ)'] || 0) + o;
  });
  r._states = states;
  return r;
}

// ---------------------------------------------------------------------------
// §6.2 Thu chi tháng + §6.3 Kế hoạch so với thực tế hũ
// ---------------------------------------------------------------------------

/**
 * Trả { months: [yyyymm...], rows: {yyyymm: {...}}, jarActual: {yyyymm: {jar: {allocated, direct, expense}}} }.
 * Chi lớn gắn hũ đã được Phân bổ trong tháng thì không cộng chi lần nữa; chưa phân bổ (chi thẳng) thì cộng vào nhóm hũ.
 */
function rpMonthly_(b, d) {
  var rows = {}, jarActual = {}, allocated = {};
  var saving = rpNum_(b.settings.saving_rate_target);
  var row = function (m) {
    if (!rows[m]) {
      rows[m] = { month: m, income: 0, repay: 0, repay_principal: 0 };
      RP_CONSUME_GROUPS.concat(RP_SAVE_GROUPS).forEach(function (g) { rows[m][g] = 0; });
    }
    return rows[m];
  };
  var ja = function (m, j) {
    jarActual[m] = jarActual[m] || {};
    return (jarActual[m][j] = jarActual[m][j] || { allocated: 0, direct: 0, expense: 0 });
  };
  b.tx.forEach(function (t) {
    if (t.day > d) return;
    var m = t.month, jar = b.jar[t.jar_id];
    if (t.type === 'Thu') row(m).income += t.amount;
    else if (t.type === 'Phân bổ') {
      if (jar) row(m)[jar.group] = (row(m)[jar.group] || 0) + t.amount;
      allocated[m + '|' + t.jar_id] = (allocated[m + '|' + t.jar_id] || 0) + t.amount;
      if (t.jar_id) ja(m, t.jar_id).allocated += t.amount;
    } else if (t.type === 'Chi') {
      if (t.jar_id) ja(m, t.jar_id).expense += t.amount;
      if ((allocated[m + '|' + t.jar_id] || 0) < t.amount - RP_TOL) { // chi thẳng, chưa phân bổ
        if (jar) row(m)[jar.group] = (row(m)[jar.group] || 0) + t.amount;
        if (t.jar_id) ja(m, t.jar_id).direct += t.amount;
      }
    } else if (t.type === 'Trả nợ') {
      var L = b.loan[t.loan_id];
      if (!L || !L.internal) {
        row(m).repay += t.amount;
        row(m).repay_principal += t.principal || 0;
      }
    }
  });
  var months = Object.keys(rows).map(Number).sort(function (x, y) { return x - y; });
  months.forEach(function (m) {
    var r = rows[m];
    r.consume = rpSum_(RP_CONSUME_GROUPS, function (g) { return r[g]; });
    r.need_saving = saving !== null ? r.income * saving : null;
    r.spend_ratio = rpDiv_(r['Chi tiêu'], r.income);
    r.saving_ratio = rpDiv_(r['Dự phòng'] + r['Đầu tư'] + r.repay_principal, r.income);
    r.saving_ok = saving !== null && r.saving_ratio !== null ? r.saving_ratio >= saving - 1e-9 : null;
  });
  return { months: months, rows: rows, jarActual: jarActual };
}

/** §6.3: dòng tháng × hũ. Gồm mọi tháng có Kế hoạch hũ và các tháng có phân bổ trong `recentMonths` tháng gần nhất. */
function rpPlanVsActual_(b, monthly, d, recentMonths) {
  var plan = {}, income = {};
  b.plans.forEach(function (p) {
    if (p.jar_id === '_THU') { income[p.month] = (income[p.month] || 0) + (p.expected_income || p.planned_amount || 0); return; }
    plan[p.month] = plan[p.month] || {};
    plan[p.month][p.jar_id] = p;
  });
  var cur = rpMonthOf_(d);
  var minRecent = cur;
  for (var i = 1; i < (recentMonths || 12); i++) minRecent = minRecent % 100 === 1 ? minRecent - 89 : minRecent - 1;
  var months = {};
  Object.keys(plan).forEach(function (m) { months[m] = true; });
  Object.keys(monthly.jarActual).forEach(function (m) { if (Number(m) >= minRecent && Number(m) <= cur) months[m] = true; });
  var out = [];
  Object.keys(months).map(Number).sort(function (x, y) { return y - x; }).forEach(function (m) {
    var jars = {};
    Object.keys(plan[m] || {}).forEach(function (j) { jars[j] = true; });
    Object.keys(monthly.jarActual[m] || {}).forEach(function (j) { jars[j] = true; });
    b.jars.forEach(function (j) {
      if (!jars[j.jar_id]) return;
      var p = (plan[m] || {})[j.jar_id];
      var planned = null;
      if (p) planned = p.planned_amount !== null ? p.planned_amount : (p.planned_pct !== null && income[m] ? p.planned_pct * income[m] : null);
      var a = (monthly.jarActual[m] || {})[j.jar_id] || { allocated: 0, direct: 0, expense: 0 };
      var actual = a.allocated + a.direct;
      out.push({ month: m, jar_id: j.jar_id, jar_name: j.name, planned: planned, actual: actual,
        diff: planned !== null ? actual - planned : null, pct: planned ? actual / planned : null, expense: a.expense,
        jar_left: a.allocated - a.expense + a.direct });
    });
  });
  return out;
}

// ---------------------------------------------------------------------------
// §6.4 Dòng tiền đầu tư + §6.5 Tăng trưởng
// ---------------------------------------------------------------------------

/** Vốn bỏ thêm vào hũ Đầu tư theo tháng (§6.4). */
function rpInvestFlows_(b, d) {
  var invAcc = {};
  b.accounts.forEach(function (a) { if (rpIn_(b.investJars, a.jar_id)) invAcc[a.account_id] = true; });
  var flows = {};
  var add = function (m, k, v) {
    flows[m] = flows[m] || { allocate: 0, capital_in: 0, transfer: 0, adjust: 0 };
    flows[m][k] += v;
  };
  b.tx.forEach(function (t) {
    if (t.day > d) return;
    var m = t.month;
    if (t.type === 'Phân bổ' && rpIn_(b.investJars, t.jar_id)) add(m, 'allocate', t.amount);
    else if (t.type === 'Góp vốn chủ') add(m, 'capital_in', t.amount);
    else if (t.type === 'Chuyển') {
      var fi = !!invAcc[t.from], ti = !!invAcc[t.to];
      if (!fi && ti) add(m, 'transfer', t.amount);
      else if (fi && !ti) add(m, 'transfer', -t.amount);
    } else if (t.type === 'Điều chỉnh') {
      // số dư đầu kì của hũ Đầu tư nhập khi chuyển đổi (vd. "Vốn gốc đầu kì")
      var toInv = t.to ? !!invAcc[t.to] : (rpIn_(b.investJars, t.jar_id) && !t.from);
      var fromInv = t.from ? !!invAcc[t.from] || (!t.to && rpIn_(b.investJars, t.jar_id)) : false;
      if (toInv && !fromInv) add(m, 'adjust', t.amount);
      else if (fromInv && !toInv) add(m, 'adjust', -t.amount);
    }
  });
  Object.keys(flows).forEach(function (m) {
    var f = flows[m];
    f.total = f.allocate + f.capital_in + f.transfer + f.adjust;
  });
  return flows;
}

/** Một dòng mỗi tháng từ tháng đầu tiên có dòng tiền đầu tư (hoặc invest_start) đến tháng của d. */
function rpGrowth_(b, d) {
  var flows = rpInvestFlows_(b, d);
  var startDay = rpDay_(b.settings.invest_start);
  var months = Object.keys(flows).map(Number).sort(function (x, y) { return x - y; });
  if (!months.length) return [];
  var first = startDay ? Math.min(rpMonthOf_(startDay), months[0]) : months[0];
  var last = rpMonthOf_(d);
  var out = [], base = 0;
  for (var m = first; m <= last; m = rpNextMonth_(m)) {
    var f = flows[m] || { allocate: 0, capital_in: 0, transfer: 0, adjust: 0, total: 0 };
    base += f.total;
    var day = Math.min(rpMonthEnd_(m), d);
    var tot = rpTotals_(b, day);
    // ước tính: có tài sản đầu tư đang giữ (không phải tiền gửi) chưa có định giá trong tháng
    var estimated = b.assets.some(function (a) {
      if (!rpIn_(b.investJars, a.jar_id) || tot._states[a.asset_id].closed || a.asset_type === 'Tiền gửi') return false;
      if (Math.abs(tot._states[a.asset_id].cost) <= RP_TOL) return false;
      var v = rpLatestValuation_(b, a.asset_id, day);
      return !v || rpMonthOf_(v.day) !== m;
    });
    var nMonths = startDay ? rpMonthsBetween_(startDay, day) + (rpDayToDate_(day).getDate() >= rpDayToDate_(startDay).getDate() ? 0 : -1) : null;
    var equity = tot.invest_equity;
    var gain = equity - base;
    var ret = rpDiv_(gain, base);
    out.push({
      month: m, day: day, flow: f.total, flow_allocate: f.allocate, flow_capital_in: f.capital_in,
      flow_transfer: f.transfer, flow_adjust: f.adjust, base: base, asset: tot.invest_assets, debt: tot.invest_debt,
      equity: equity, gain: gain, ret: ret, months: nMonths,
      annual: ret !== null && nMonths > 0 ? ret / nMonths * 12 : null,
      cagr: base > 0 && equity > 0 && nMonths > 0 ? Math.pow(equity / base, 12 / nMonths) - 1 : null,
      estimated: estimated
    });
  }
  return out;
}

// ---------------------------------------------------------------------------
// §6.6 Vay nợ
// ---------------------------------------------------------------------------

function rpDebt_(b, d) {
  var loans = b.loans.map(function (L) { return rpLoanStats_(b, L, d); });
  var parties = {};
  loans.forEach(function (s) {
    if (s.internal) return;
    var p = parties[s.counterparty] = parties[s.counterparty] ||
      { counterparty: s.counterparty, borrowed: 0, repaid: 0, owe: 0, lent: 0, collected: 0, receivable: 0 };
    if (s.direction === 'Đi vay') { p.borrowed += s.disbursed; p.repaid += s.paid_principal; p.owe += s.outstanding; }
    else { p.lent += s.disbursed; p.collected += s.paid_principal; p.receivable += s.outstanding; }
  });
  var ext = loans.filter(function (s) { return !s.internal && s.direction === 'Đi vay'; });
  var lend = loans.filter(function (s) { return !s.internal && s.direction === 'Cho vay'; });
  return {
    loans: loans,
    parties: Object.keys(parties).sort().map(function (k) { return parties[k]; }),
    total: {
      borrowed: rpSum_(ext, function (s) { return s.disbursed; }), repaid: rpSum_(ext, function (s) { return s.paid_principal; }),
      outstanding: rpSum_(ext, function (s) { return s.outstanding; }),
      interest_outstanding: rpSum_(ext, function (s) { return s.interest_outstanding; }),
      lent: rpSum_(lend, function (s) { return s.disbursed; }), collected: rpSum_(lend, function (s) { return s.paid_principal; }),
      receivable: rpSum_(lend, function (s) { return s.outstanding; })
    },
    internal: loans.filter(function (s) { return s.internal; })
  };
}

// ---------------------------------------------------------------------------
// §6.7 Tháp tài sản + phân bổ theo loại + hiệu quả theo loại
// ---------------------------------------------------------------------------

function rpAllocation_(b, d, tot) {
  tot = tot || rpTotals_(b, d);
  var jars = b.investJars.concat(b.reserveJars);
  var byTier = {}, byType = {}, perf = {};
  var pf = function (k) { return (perf[k] = perf[k] || { type: k, cost: 0, value: 0, unrealized: 0, realized: 0 }); };
  b.assets.forEach(function (a) {
    if (!rpIn_(jars, a.jar_id)) return;
    var st = tot._states[a.asset_id];
    pf(a.asset_type).realized += st.realized;
    if (st.closed) return;
    var v = rpAssetValue_(b, a.asset_id, d, st);
    byTier[a.tier] = (byTier[a.tier] || 0) + v;
    byType[a.asset_type] = (byType[a.asset_type] || 0) + v;
    var p = pf(a.asset_type);
    p.cost += st.cost;
    p.value += v;
    p.unrealized += v - st.cost;
  });
  b.loans.forEach(function (L) {
    if (L.direction !== 'Cho vay' || L.internal) return;
    var v = rpLoanOutstanding_(b, L.loan_id, d);
    if (Math.abs(v) <= RP_TOL) return;
    if (L.tier) byTier[L.tier] = (byTier[L.tier] || 0) + v;
    byType[RP_LEND_TYPE] = (byType[RP_LEND_TYPE] || 0) + v;
    var p = pf(RP_LEND_TYPE);
    p.cost += v; p.value += v;
    p.realized += rpLoanInterestPaid_(b, L.loan_id, d);
  });
  var target = function (dim) {
    var o = {};
    b.targets.forEach(function (t) { if (t.dimension === dim) o[t.key] = t.target_pct; });
    return o;
  };
  var planned = rpNum_(b.settings.planned_financial_assets);
  var mk = function (vals, tg, order) {
    var total = rpSum_(Object.keys(vals), function (k) { return vals[k]; });
    var keys = order.slice();
    Object.keys(vals).concat(Object.keys(tg)).forEach(function (k) { if (keys.indexOf(k) < 0) keys.push(k); });
    return { total: total, rows: keys.filter(function (k) { return vals[k] || tg[k]; }).map(function (k) {
      var v = vals[k] || 0, t = tg[k] !== undefined ? tg[k] : null;
      return { key: k, value: v, share: rpDiv_(v, total), target: t, gap: t !== null ? t * total - v : null,
        planned_value: t !== null && planned ? t * planned : null, planned_gap: t !== null && planned ? t * planned - v : null };
    }) };
  };
  return {
    tiers: mk(byTier, target('Lớp tài sản'), RP_TIERS),
    types: mk(byType, target('Loại tài sản'), []),
    perf: Object.keys(perf).sort().map(function (k) {
      var p = perf[k];
      p.pct = rpDiv_(p.unrealized + p.realized, p.cost);
      return p;
    }).filter(function (p) { return p.cost || p.value || p.realized; })
  };
}

// ---------------------------------------------------------------------------
// §6.8 Danh mục đang giữ
// ---------------------------------------------------------------------------

function rpHoldings_(b, d, tot) {
  tot = tot || rpTotals_(b, d);
  var rows = [];
  b.assets.forEach(function (a) {
    var st = tot._states[a.asset_id];
    if (st.closed) return;
    var v = rpLatestValuation_(b, a.asset_id, d);
    var value = rpAssetValue_(b, a.asset_id, d, st);
    var r = { asset_id: a.asset_id, name: a.name, tier: a.tier, asset_type: a.asset_type, jar_id: a.jar_id,
      custodian: a.custodian, qty: st.qty, cost: st.cost, value: value, val_day: v ? v.day : null,
      unrealized: value - st.cost, pct: rpDiv_(value - st.cost, st.cost), maturity_day: a.maturity_day, warn: '' };
    if (a.asset_type === 'Cổ phiếu') {
      var price = v && v.unit_price !== null ? v.unit_price : (v && v.quantity ? v.value / v.quantity : null);
      var avg = st.qty ? st.cost / st.qty : null;
      r.price = price;
      r.target_pct = price !== null && avg !== null && a.target_price && a.target_price !== avg ? (price - avg) / (a.target_price - avg) : null;
      r.below_stop = price !== null && a.stop_price ? price < a.stop_price : null;
    }
    rows.push(r);
  });
  var total = rpSum_(rows, function (r) { return r.value; });
  rows.forEach(function (r) { r.share = rpDiv_(r.value, total); });
  rows.sort(function (x, y) { return (x.jar_id < y.jar_id ? -1 : x.jar_id > y.jar_id ? 1 : 0) || y.value - x.value; });
  return rows;
}

// ---------------------------------------------------------------------------
// §6.9 Cảnh báo (không gồm "thiếu dữ liệu": lớp sheet ghép thêm checkData())
// ---------------------------------------------------------------------------

function rpAlerts_(b, d, tot, monthly) {
  tot = tot || rpTotals_(b, d);
  var out = [];
  var days = rpNum_(b.settings.due_alert_days);
  if (days === null) days = 30;
  var horizon = rpDay_(new Date(rpDayToDate_(d).getTime() + days * 86400000));
  var add = function (kind, obj, msg, day) { out.push({ kind: kind, object: obj, msg: msg, day: day || null }); };

  // Đáo hạn
  b.assets.forEach(function (a) {
    if (tot._states[a.asset_id].closed || !a.maturity_day) return;
    if (a.maturity_day < d) add('Đáo hạn', a.asset_id, a.name + ': đã quá ngày đáo hạn, chưa ghi tất toán', a.maturity_day);
    else if (a.maturity_day <= horizon) add('Đáo hạn', a.asset_id, a.name + ': đáo hạn trong ' + rpDaysBetween_(d, a.maturity_day) + ' ngày', a.maturity_day);
  });
  b.loans.forEach(function (L) {
    var s = rpLoanStats_(b, L, d);
    if (s.done) return;
    if (s.next_due_day && s.next_due_day <= horizon) {
      add('Đáo hạn', L.loan_id, L.direction + ' ' + L.counterparty + ': kì đến hạn trong ' + rpDaysBetween_(d, s.next_due_day) +
        ' ngày' + (s.next_due_interest ? ' (lãi ' + Math.round(s.next_due_interest).toLocaleString('vi-VN') + ')' : ''), s.next_due_day);
    }
    if (s.interest_outstanding > RP_TOL) {
      add('Đáo hạn', L.loan_id, L.direction + ' ' + L.counterparty + ': lãi đến hạn chưa ' + (L.direction === 'Đi vay' ? 'trả ' : 'thu ') +
        Math.round(s.interest_outstanding).toLocaleString('vi-VN'), null);
    }
  });

  // Định giá cũ
  b.assets.forEach(function (a) {
    var st = tot._states[a.asset_id];
    if (st.closed) return;
    var every = a.valuation_every_days !== null ? a.valuation_every_days :
      (a.asset_type in RP_VALUATION_DAYS ? RP_VALUATION_DAYS[a.asset_type] : 30);
    if (!every) return;
    var v = rpLatestValuation_(b, a.asset_id, d);
    if (!v) add('Định giá cũ', a.asset_id, a.name + ': chưa từng định giá (đang tính theo vốn còn lại)', null);
    else if (rpDaysBetween_(v.day, d) > every) {
      add('Định giá cũ', a.asset_id, a.name + ': định giá cách đây ' + rpDaysBetween_(v.day, d) + ' ngày (chu kì ' + every + ')', v.day);
    }
  });

  // Quỹ dự phòng so với chi tiêu tiêu dùng trung bình 6 tháng đầy đủ gần nhất
  var target = rpNum_(b.settings.emergency_months_target);
  if (target) {
    monthly = monthly || rpMonthly_(b, d);
    var cur = rpMonthOf_(d), ms = [], m = cur;
    for (var i = 0; i < 6; i++) { m = m % 100 === 1 ? m - 89 : m - 1; ms.push(m); }
    var avg = rpSum_(ms, function (x) { return monthly.rows[x] ? monthly.rows[x].consume : 0; }) / 6;
    if (avg > 0) {
      var cover = tot.reserve / avg;
      if (cover < target) {
        add('Quỹ dự phòng', 'Dự phòng', 'Quỹ dự phòng đủ ' + (Math.round(cover * 10) / 10) + ' tháng chi tiêu, mục tiêu ' + target + ' tháng', null);
      }
    }
  }

  // Tài sản mâu thuẫn (§3.5.1)
  b.assets.forEach(function (a) {
    var st = tot._states[a.asset_id];
    var v = rpLatestValuation_(b, a.asset_id, d);
    if (!st.closed && v && v.value === 0 && Math.abs(st.cost) > RP_TOL) {
      add('Tài sản mâu thuẫn', a.asset_id, a.name + ': định giá = 0 nhưng vẫn Đang giữ (ghi Bán hoặc Ghi nhận mất vốn để đóng)', v.day);
    }
    if (st.cost < -RP_TOL) add('Tài sản mâu thuẫn', a.asset_id, a.name + ': vốn còn lại âm (bán nhiều hơn mua)', null);
  });
  Object.keys(b.txByAsset).forEach(function (aid) {
    if (!b.asset[aid]) add('Tài sản mâu thuẫn', aid, 'Mã tài sản ' + aid + ' có giao dịch nhưng chưa khai ở tab Tài sản', null);
  });
  return out;
}

// ---------------------------------------------------------------------------
// Tổng hợp
// ---------------------------------------------------------------------------

/** Tính toàn bộ báo cáo tại ngày d (Date). raw: xem đầu file. */
function computeReports(raw, date) {
  var b = rpPrepare_(raw);
  var d = rpDay_(date);
  var tot = rpTotals_(b, d);
  var monthly = rpMonthly_(b, d);
  var status = {};
  b.assets.forEach(function (a) { status[a.asset_id] = tot._states[a.asset_id].closed ? 'Đã đóng' : 'Đang giữ'; });
  return {
    day: d,
    totals: tot,
    monthly: monthly,
    plan: rpPlanVsActual_(b, monthly, d, 12),
    growth: rpGrowth_(b, d),
    debt: rpDebt_(b, d),
    allocation: rpAllocation_(b, d, tot),
    holdings: rpHoldings_(b, d, tot),
    alerts: rpAlerts_(b, d, tot, monthly),
    status: status,
    book: b
  };
}
