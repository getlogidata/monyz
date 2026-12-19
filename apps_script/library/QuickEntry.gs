/**
 * monyz - Nhập nhanh (T216 / S4): Web App trên điện thoại + sidebar trong Sheets.
 * Spec: docs/data_model.md v1.2 §3.4 (Giao dịch), §3.6 (Định giá), §3.9 (Kế hoạch hũ), §4 (quy tắc Từ/Đến).
 *
 * 4 mục, theo quyết định Q3 (không ghi chi nhỏ):
 *  - Phân bổ lương: đọc Kế hoạch hũ của tháng, 1 chạm sinh nhiều dòng "Phân bổ" (+ tuỳ chọn dòng "Thu").
 *  - Chi lớn: một dòng "Chi" gắn hũ.
 *  - Trả nợ / Thu nợ: theo chiều khoản vay (Đi vay -> Trả nợ, Cho vay -> Thu nợ), tách gốc/lãi.
 *  - Cập nhật giá: thêm một dòng Định giá (Nguồn = Tay), không sửa dòng cũ.
 *
 * Kiến trúc: HTML và logic ở thư viện. google.script.run của trang chỉ gọi được hàm của project chứa (shim),
 * nên shim có các hàm chuyển tiếp cùng tên: doGet, qeBootstrap, qeSubmit, qeUndo (apps_script/shim/Shim.gs).
 * Phần "thuần" (parseMoneyVnd, qeBuild_) không gọi dịch vụ Google: kiểm được bằng node (scripts/test_quick_entry.js).
 */

var QE_SOURCE = 'Web App';
var QE_VAL_NOTE = 'qua Web App';
var QE_UNDO_MINUTES = 15;

// ---------------------------------------------------------------------------
// Phần thuần (không gọi dịch vụ Google)
// ---------------------------------------------------------------------------

/**
 * Đọc số tiền kiểu người Việt gõ: 45k, 1.2tr, 1,2tr, 1tr2, 1k5, 2 tỷ, 120.000.000, 500000.
 * Trả số nguyên VND > 0, hoặc null nếu không hiểu. Hàm này được chép nguyên văn sang trang (xem trước khi ghi).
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

/** 'yyyy-MM-dd' -> Date (0 giờ theo múi giờ của script). */
function qeDate_(s) {
  var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
  if (!m) throw new Error('Ngày không hợp lệ: ' + s);
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

/** 'yyyy-MM' -> Date mùng 1. */
function qeMonth_(s) {
  var m = /^(\d{4})-(\d{2})$/.exec(String(s || ''));
  if (!m) throw new Error('Tháng không hợp lệ: ' + s);
  return new Date(Number(m[1]), Number(m[2]) - 1, 1);
}

function qeAmount_(v, label) {
  var n = parseMoneyVnd(v);
  if (n === null) throw new Error(label + ': không đọc được số tiền "' + v + '" (vd. 45k, 1.2tr, 2 tỷ).');
  return n;
}

/**
 * Dựng các dòng cần ghi từ dữ liệu trang gửi lên. Không ghi gì.
 * ctx = {accounts: {id: {...}}, jars: {id: {...}}, loans: {id: {direction, ...}}, assets: {id: {...}}, members: []}
 * Trả {tab: 'transactions'|'valuations', rows: [object theo key cột], summary: chuỗi cho người dùng}.
 */
function qeBuild_(p, ctx) {
  if (!p || !p.kind) throw new Error('Thiếu loại thao tác.');
  var date = qeDate_(p.date);
  var note = String(p.note || '').trim();
  var needAcc = function (id, label, optional) {
    if (!id) { if (optional) return ''; throw new Error('Chọn ' + label + '.'); }
    if (!ctx.accounts[id]) throw new Error(label + ' "' + id + '" chưa khai ở tab Tài khoản.');
    return id;
  };
  var needJar = function (id) {
    if (!id) throw new Error('Chọn hũ.');
    if (!ctx.jars[id]) throw new Error('Hũ "' + id + '" chưa khai ở tab Hũ.');
    return id;
  };
  var fmt = function (n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); };

  if (p.kind === 'allocate') {
    var month = qeMonth_(p.month);
    var period = (month.getFullYear() === date.getFullYear() && month.getMonth() === date.getMonth()) ? '' : month;
    var from = needAcc(p.from, 'tài khoản nhận lương');
    var mm = ('0' + (month.getMonth() + 1)).slice(-2) + '/' + month.getFullYear();
    var rows = [];
    var inc = p.income || {};
    if (inc.record) {
      var member = String(inc.member || '').trim();
      if (member && ctx.members.length && ctx.members.indexOf(member) < 0) throw new Error('Người "' + member + '" không có trong Cài đặt → Thành viên.');
      rows.push({ date: date, period: period, type: 'Thu', amount: qeAmount_(inc.amount, 'Thu nhập'), to_account: from,
        category: String(inc.category || 'Lương').trim() || 'Lương', member: member, note: note });
    }
    var total = 0;
    (p.rows || []).forEach(function (r) {
      if (r.amount === '' || r.amount === null || r.amount === undefined || Number(r.amount) === 0) return;
      var jar = needJar(r.jar);
      var amt = qeAmount_(r.amount, 'Hũ ' + ctx.jars[jar].name);
      var to = ctx.jars[jar].default_account && ctx.accounts[ctx.jars[jar].default_account] ? ctx.jars[jar].default_account : '';
      if (to === from) to = '';
      total += amt;
      rows.push({ date: date, period: period, type: 'Phân bổ', amount: amt, from_account: from, to_account: to,
        jar_id: jar, note: note || ('Phân bổ lương ' + mm) });
    });
    if (!rows.some(function (r) { return r.type === 'Phân bổ'; })) throw new Error('Chưa có hũ nào có số tiền.');
    return { tab: 'transactions', rows: rows,
      summary: 'Đã phân bổ ' + fmt(total) + ' đ vào ' + rows.filter(function (r) { return r.type === 'Phân bổ'; }).length + ' hũ (tháng ' + mm + ')' };
  }

  if (p.kind === 'expense') {
    var amount = qeAmount_(p.amount, 'Số tiền');
    var jarE = needJar(p.jar);
    var cat = String(p.category || '').trim();
    if (!cat) throw new Error('Nhập danh mục (vd. Học phí, Sửa xe).');
    return { tab: 'transactions', summary: 'Đã ghi chi ' + fmt(amount) + ' đ - ' + cat + ' (' + ctx.jars[jarE].name + ')',
      rows: [{ date: date, type: 'Chi', amount: amount, from_account: needAcc(p.from, 'tài khoản chi'), jar_id: jarE,
        category: cat, note: note }] };
  }

  if (p.kind === 'loan') {
    var loan = ctx.loans[p.loan];
    if (!loan) throw new Error('Chọn khoản vay.');
    var amt2 = qeAmount_(p.amount, 'Số tiền');
    var interest = (p.interest === '' || p.interest === null || p.interest === undefined || String(p.interest).trim() === '0')
      ? 0 : qeAmount_(p.interest, 'Phần lãi');
    if (interest > amt2) throw new Error('Phần lãi lớn hơn tổng số tiền.');
    var collect = loan.direction === 'Cho vay';
    var row = { date: date, type: collect ? 'Thu nợ' : 'Trả nợ', amount: amt2, loan_id: p.loan,
      principal: amt2 - interest, interest: interest, note: note };
    if (collect) row.to_account = needAcc(p.account, 'tài khoản nhận tiền');
    else row.from_account = needAcc(p.account, 'tài khoản trả', true); // spec §4: Trả nợ không bắt buộc Từ TK
    return { tab: 'transactions', rows: [row],
      summary: (collect ? 'Đã ghi thu nợ ' : 'Đã ghi trả nợ ') + fmt(amt2) + ' đ - ' + loan.counterparty +
        (interest ? ' (gốc ' + fmt(amt2 - interest) + ', lãi ' + fmt(interest) + ')' : '') };
  }

  if (p.kind === 'valuation') {
    var asset = ctx.assets[p.asset];
    if (!asset) throw new Error('Chọn tài sản.');
    var qty = (p.quantity === '' || p.quantity === null || p.quantity === undefined) ? '' : Number(String(p.quantity).replace(',', '.'));
    if (qty !== '' && !(qty >= 0)) throw new Error('Số lượng không hợp lệ.');
    var price = (p.unit_price === '' || p.unit_price === null || p.unit_price === undefined) ? '' : qeAmount_(p.unit_price, 'Đơn giá');
    var value;
    if (p.value !== '' && p.value !== null && p.value !== undefined && String(p.value).trim() !== '') {
      value = String(p.value).trim() === '0' ? 0 : qeAmount_(p.value, 'Giá trị');
    } else if (qty !== '' && price !== '') {
      value = Math.round(qty * price);
    } else {
      throw new Error('Nhập Giá trị, hoặc Số lượng và Đơn giá.');
    }
    return { tab: 'valuations', summary: 'Đã cập nhật giá ' + asset.name + ': ' + fmt(value) + ' đ',
      rows: [{ date: date, asset_id: p.asset, quantity: qty, unit_price: price, value: value, source: 'Tay',
        note: note ? note + ' (' + QE_VAL_NOTE + ')' : QE_VAL_NOTE }] };
  }

  throw new Error('Loại thao tác không hỗ trợ: ' + p.kind);
}

// ---------------------------------------------------------------------------
// Đọc dữ liệu cho trang
// ---------------------------------------------------------------------------

/**
 * File sổ để đọc/ghi. Web App chung (thư viện triển khai một lần) nhận mã file qua ?id=; trang gửi lại mã đó
 * ở mọi lượt gọi. Không có mã (shim cũ ≤ v5 gọi từ trong file) thì dùng file đang mở.
 */
function qeSs_(id) {
  if (id) {
    id = String(id).trim();
    if (!/^[A-Za-z0-9_-]{25,}$/.test(id)) throw new Error('Link sai: mã file sổ không hợp lệ. Mở lại từ menu monyz → Nhập nhanh trong file Sheets.');
    var book;
    try { book = SpreadsheetApp.openById(id); } catch (e) {
      throw new Error('Không mở được file sổ. Tài khoản Google đang dùng cần có quyền sửa file này; nếu trình duyệt đăng nhập ' +
        'nhiều tài khoản, hãy mở link trong cửa sổ ẩn danh rồi đăng nhập đúng tài khoản.');
    }
    if (!book.getSheetByName(schemaTab_('transactions').name)) {
      throw new Error('File "' + book.getName() + '" chưa phải sổ monyz (thiếu tab ' + schemaTab_('transactions').name + ').');
    }
    return book;
  }
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('Link thiếu mã file sổ. Mở lại từ menu monyz → Nhập nhanh trong file Sheets.');
  return ss;
}

/** Lỗi ghi do chỉ có quyền xem → câu dễ hiểu. */
function qeWriteError_(e) {
  var m = String((e && e.message) || e);
  if (/permission|quyền|access denied/i.test(m)) {
    return new Error('Tài khoản Google đang dùng chỉ có quyền xem file sổ này, không ghi được. Nhờ chủ sổ chia sẻ quyền chỉnh sửa.');
  }
  return e;
}

/** Link Web App chung cho một file sổ; '' nếu thư viện chưa được triển khai Web App. */
function qeWebAppUrl_(id) {
  return MONYZ_WEBAPP_URL ? MONYZ_WEBAPP_URL + '?id=' + encodeURIComponent(id) : '';
}

function qeKey_(d, tz, pattern) {
  return isDate_(d) ? Utilities.formatDate(d, tz, pattern) : '';
}

/** Gom dữ liệu tra cứu (tài khoản, hũ, khoản vay, tài sản) thành map theo mã. */
function qeContext_(ss) {
  var byId = function (rows, key, keep) {
    var o = {};
    rows.forEach(function (r) { if (r[key] !== '' && (!keep || keep(r))) o[String(r[key])] = r; });
    return o;
  };
  var notInactive = function (r) { return r.active !== false; };
  return {
    accounts: byId(readTab('accounts', ss), 'account_id', notInactive),
    jars: byId(readTab('jars', ss), 'jar_id', notInactive),
    loans: byId(readTab('loans', ss), 'loan_id'),
    assets: byId(readTab('assets', ss), 'asset_id'),
    members: getMembers_(ss)
  };
}

/** Dữ liệu ban đầu của trang. Chỉ trả kiểu đơn giản (google.script.run không truyền được Date). */
function qeBootstrap(id) {
  var ss = qeSs_(id);
  var tz = ss.getSpreadsheetTimeZone();
  var ctx = qeContext_(ss);
  var txns = readTab('transactions', ss);
  var now = new Date();

  var accounts = Object.keys(ctx.accounts).map(function (id) {
    var a = ctx.accounts[id];
    return { id: id, name: String(a.name || id), type: a.type, jar: a.jar_id, held: a.held_for };
  });
  var jars = Object.keys(ctx.jars).map(function (id) {
    var j = ctx.jars[id];
    return { id: id, name: String(j.name || id), group: j.group, nature: j.nature, acct: j.default_account || '',
      pct: j.default_pct === '' ? null : Number(j.default_pct) };
  });

  // Kế hoạch hũ theo tháng (spec §3.9): Số tiền kế hoạch, hoặc Tỉ lệ × Thu dự kiến (dòng _THU).
  var plans = {};
  readTab('jar_plans', ss).forEach(function (r) {
    var k = qeKey_(r.month, tz, 'yyyy-MM');
    if (!k) return;
    var p = plans[k] || (plans[k] = { income: 0, rows: [] });
    if (String(r.jar_id) === '_THU') { p.income = Number(r.expected_income || r.planned_amount || 0); return; }
    if (!ctx.jars[String(r.jar_id)]) return;
    p.rows.push({ jar: String(r.jar_id), amount: r.planned_amount === '' ? null : Number(r.planned_amount),
      pct: r.planned_pct === '' ? null : Number(r.planned_pct) });
  });

  // Đã phân bổ tháng nào (cảnh báo bấm hai lần), tài khoản nguồn hay dùng, danh mục chi lớn hay dùng.
  var allocated = {}, incomes = {}, lastFrom = '', lastExpenseFrom = '', catCount = {}, loanBal = {};
  txns.forEach(function (t) {
    var k = qeKey_(isDate_(t.period) ? t.period : t.date, tz, 'yyyy-MM');
    if (t.type === 'Thu') incomes[k] = (incomes[k] || 0) + Number(t.amount || 0);
    if (t.type === 'Phân bổ') {
      var a = allocated[k] || (allocated[k] = { count: 0, sum: 0 });
      a.count++; a.sum += Number(t.amount || 0);
      if (t.from_account) lastFrom = String(t.from_account);
    } else if (t.type === 'Chi') {
      if (t.from_account) lastExpenseFrom = String(t.from_account);
      if (t.category) catCount[t.category] = (catCount[t.category] || 0) + 1;
    }
    if (t.loan_id !== '') {
      var id = String(t.loan_id), amt = Number(t.amount || 0);
      if (t.type === 'Đi vay' || t.type === 'Cho vay') loanBal[id] = (loanBal[id] || 0) + amt;
      if (t.type === 'Trả nợ' || t.type === 'Thu nợ') {
        var princ = (t.principal === '' && t.interest === '') ? amt : Number(t.principal || 0);
        loanBal[id] = (loanBal[id] || 0) - princ;
      }
    }
  });
  var categories = Object.keys(catCount).sort(function (a, b) { return catCount[b] - catCount[a]; }).slice(0, 8);

  var loans = Object.keys(ctx.loans).map(function (id) {
    var l = ctx.loans[id];
    return { id: id, party: String(l.counterparty || ''), direction: l.direction, internal: l.internal === true,
      outstanding: Math.round(loanBal[id] || 0) };
  }).filter(function (l) { return l.outstanding > 0; })
    .sort(function (a, b) { return a.direction === b.direction ? (a.id < b.id ? -1 : 1) : (a.direction === 'Đi vay' ? -1 : 1); });

  var lastVal = {};
  readTab('valuations', ss).forEach(function (v) {
    var id = String(v.asset_id);
    if (!isDate_(v.date)) return;
    if (!lastVal[id] || v.date >= lastVal[id].d) lastVal[id] = { d: v.date, value: v.value, qty: v.quantity, price: v.unit_price };
  });
  var assets = Object.keys(ctx.assets).filter(function (id) { return ctx.assets[id].status !== 'Đã đóng'; }).map(function (id) {
    var a = ctx.assets[id], lv = lastVal[id];
    return { id: id, name: String(a.name || id), type: a.asset_type, unit: String(a.unit || ''),
      lastDate: lv ? qeKey_(lv.d, tz, 'dd/MM/yyyy') : '', lastValue: lv && lv.value !== '' ? Number(lv.value) : null,
      lastQty: lv && lv.qty !== '' ? Number(lv.qty) : null, lastPrice: lv && lv.price !== '' ? Number(lv.price) : null };
  }).sort(function (a, b) { return a.name < b.name ? -1 : 1; });

  var recent = txns.slice(-8).reverse().map(function (t) {
    return { id: String(t.txn_id), date: qeKey_(t.date, tz, 'dd/MM'), type: t.type, amount: Number(t.amount || 0),
      jar: t.jar_id ? (ctx.jars[t.jar_id] ? ctx.jars[t.jar_id].name : String(t.jar_id)) : '',
      text: String(t.category || t.note || '') };
  });

  var bank = accounts.filter(function (a) { return !a.held && a.type === 'Ngân hàng'; })[0];
  return {
    book: String(getSetting('book_name', ss) || 'monyz'),
    today: Utilities.formatDate(now, tz, 'yyyy-MM-dd'),
    thisMonth: Utilities.formatDate(now, tz, 'yyyy-MM'),
    members: ctx.members,
    accounts: accounts, jars: jars, plans: plans, allocated: allocated, incomes: incomes,
    defaultFrom: lastFrom || (bank ? bank.id : (accounts[0] ? accounts[0].id : '')),
    defaultExpenseFrom: lastExpenseFrom || lastFrom || (bank ? bank.id : ''),
    categories: categories, loans: loans, assets: assets, recent: recent
  };
}

// ---------------------------------------------------------------------------
// Ghi
// ---------------------------------------------------------------------------

function qeLock_() {
  var lock = LockService.getDocumentLock() || LockService.getScriptLock();
  lock.waitLock(20000);
  return lock;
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

/** Nhận dữ liệu từ trang, ghi vào Giao dịch hoặc Định giá. Trả {ok, summary, ids, undo, data}. */
function qeSubmit(p) {
  var t0 = Date.now();
  var ss = qeSs_(p && p.ssId);
  var built = qeBuild_(p, qeContext_(ss));
  var t1 = Date.now();
  var sh = getTab(built.tab, ss);
  if (!sh) throw new Error('Thiếu tab ' + schemaTab_(built.tab).name + ': chạy monyz → Cài đặt / cập nhật cấu trúc sổ.');
  var lock = qeLock_();
  var undo, ids = [];
  try {
    if (built.tab === 'transactions') {
      var idx = headerIndex_(sh);
      var next = nextTxnNumber_(sh, idx['Mã GD']);
      var now = new Date();
      built.rows.forEach(function (r) {
        r.txn_id = formatTxnId_(next++);
        r.source = QE_SOURCE;
        r.created_at = now;
        ids.push(r.txn_id);
      });
      qeAppend_(sh, 'transactions', built.rows);
      undo = { tab: 'transactions', ids: ids };
    } else {
      var row = qeAppend_(sh, 'valuations', built.rows);
      undo = { tab: 'valuations', row: row, asset: built.rows[0].asset_id, value: built.rows[0].value };
    }
    SpreadsheetApp.flush();
  } catch (e) {
    throw qeWriteError_(e);
  } finally {
    lock.releaseLock();
  }
  // Không kèm dữ liệu mới: trang tự gọi qeBootstrap ở nền sau khi báo "Đã ghi", để người dùng khỏi chờ thêm
  // một lượt đọc cả sổ. ms = thời gian từng bước phía server (đọc tra cứu / ghi), xem ở console trình duyệt.
  return { ok: true, summary: built.summary, ids: ids, undo: undo, ms: { read: t1 - t0, write: Date.now() - t1 } };
}

/**
 * Hoàn tác lần ghi vừa rồi: chỉ xoá dòng do Web App ghi trong QE_UNDO_MINUTES phút gần đây,
 * và chỉ khi dòng vẫn khớp (không xoá nhầm dòng người khác đã sửa).
 */
function qeUndo(u) {
  var ss = qeSs_(u && u.ssId);
  if (!u || !u.tab) throw new Error('Không có gì để hoàn tác.');
  var lock = qeLock_();
  var removed = 0;
  try {
    if (u.tab === 'transactions') {
      var sh = getTab('transactions', ss);
      var want = {};
      (u.ids || []).forEach(function (id) { want[id] = true; });
      var limit = Date.now() - QE_UNDO_MINUTES * 60000;
      var rows = readTab('transactions', ss).filter(function (t) {
        return want[String(t.txn_id)] && t.source === QE_SOURCE && isDate_(t.created_at) && t.created_at.getTime() >= limit;
      });
      if (rows.length !== (u.ids || []).length) throw new Error('Quá ' + QE_UNDO_MINUTES + ' phút hoặc dòng đã bị sửa: hãy xoá tay ở tab Giao dịch.');
      rows.map(function (t) { return t._row; }).sort(function (a, b) { return b - a; })
        .forEach(function (r) { sh.deleteRow(r); removed++; });
    } else if (u.tab === 'valuations') {
      var shv = getTab('valuations', ss);
      var v = readTab('valuations', ss).filter(function (r) { return r._row === u.row; })[0];
      if (!v || String(v.asset_id) !== String(u.asset) || Number(v.value) !== Number(u.value) || String(v.note).indexOf(QE_VAL_NOTE) < 0) {
        throw new Error('Dòng định giá đã thay đổi: hãy xoá tay ở tab Định giá.');
      }
      shv.deleteRow(u.row);
      removed = 1;
    }
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
  return { ok: true, summary: 'Đã hoàn tác ' + removed + ' dòng.' };
}

// ---------------------------------------------------------------------------
// Trang
// ---------------------------------------------------------------------------

function qeTemplate_(mode, ssId) {
  var t = HtmlService.createTemplateFromFile('QuickEntryPage');
  t.mode = mode;
  t.parser = parseMoneyVnd.toString();
  var data, phoneUrl = '';
  try {
    data = { ok: true, data: qeBootstrap(ssId) };
    phoneUrl = qeWebAppUrl_(ssId || qeSs_().getId());
  } catch (e) { data = { ok: false, error: String(e.message || e) }; }
  t.ssIdJson = JSON.stringify(ssId || '');
  t.phoneUrl = phoneUrl;
  // Nhúng dữ liệu ban đầu vào trang để mở là dùng được ngay (không chờ thêm một lượt gọi server).
  t.initJson = JSON.stringify(data).replace(/</g, '\\u003c').replace(/[\u2028\u2029]/g, ' ');
  return t.evaluate();
}

/**
 * Web App chung: https://script.google.com/macros/s/<MONYZ_WEBAPP_URL>/exec?id=<mã file sổ>.
 * Từ T310 trả trang dashboard (chỉ xem); nhập liệu đi qua AI. ?page=nhap vẫn mở trang nhập nhanh cũ tới khi gỡ (T292).
 */
function doGet(e) {
  var p = (e && e.parameter) || {};
  if (p.page === 'nhap') return quickEntryPage(p.id || '');
  return dashboardPage(p.id || '');
}

/** Trang nhập nhanh. ssId trống = file đang mở (doGet của shim cũ ≤ v5 gọi không kèm mã). */
function quickEntryPage(ssId) {
  return qeTemplate_('web', ssId || '')
    .setTitle('monyz - nhập nhanh')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover')
    .addMetaTag('mobile-web-app-capable', 'yes')
    .addMetaTag('apple-mobile-web-app-capable', 'yes');
  // Apps Script chỉ cho addMetaTag: viewport, mobile-web-app-capable, apple-mobile-web-app-capable,
  // google-site-verification. Tên khi thêm ra màn hình chính lấy từ setTitle.
}

/**
 * Menu "monyz → Nhập nhanh": mở Web App chung ở tab mới, link ghép từ mã file (không dùng
 * ScriptApp.getService().getUrl() của shim: hay trả link không mở được; tham số shim truyền vào bị bỏ qua).
 * Apps Script không mở tab trực tiếp được: bật hộp thoại nhỏ gọi window.open rồi tự đóng; trình duyệt chặn
 * cửa sổ bật lên thì hộp thoại giữ nút mở để bấm tay.
 */
function quickEntryFromMenu() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var url = qeWebAppUrl_(ss.getId());
  if (!url) {
    // Thư viện chưa triển khai Web App: mở trang ngay trong hộp thoại.
    SpreadsheetApp.getUi().showModelessDialog(qeTemplate_('dialog', '').setWidth(480).setHeight(760), 'monyz - nhập nhanh');
    return;
  }
  var u = JSON.stringify(url).replace(/</g, '\\u003c');
  var html = '<!DOCTYPE html><html><head><base target="_blank"><style>' +
    'body{font:14px/1.45 -apple-system,"Segoe UI",Roboto,Arial,sans-serif;margin:12px;color:#1f2933}' +
    'a.btn{display:block;text-align:center;background:#1e6b52;color:#fff;text-decoration:none;padding:11px;border-radius:10px;font-weight:600}' +
    'p{margin:0 0 10px}</style></head><body>' +
    '<p id="m">Đang mở trang nhập nhanh ở tab mới...</p><a class="btn" id="go">Mở trang nhập nhanh</a>' +
    '<script>var u=' + u + ';var a=document.getElementById("go");a.href=u;' +
    'a.onclick=function(){setTimeout(function(){google.script.host.close();},400);};' +
    'var w=null;try{w=window.open(u,"_blank");}catch(e){}' +
    'if(w){setTimeout(function(){google.script.host.close();},600);}' +
    'else{document.getElementById("m").textContent="Trình duyệt chặn mở tab tự động. Bấm nút dưới để mở:";}' +
    '<\/script></body></html>';
  SpreadsheetApp.getUi().showModelessDialog(HtmlService.createHtmlOutput(html).setWidth(340).setHeight(130), 'monyz - nhập nhanh');
}
