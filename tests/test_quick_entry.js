// Kiểm phần thuần của apps_script/library/QuickEntry.gs (không cần Google): node tests/test_quick_entry.js
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('assert');
const ctx = {};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '../apps_script/library/QuickEntry.gs'), 'utf8'), ctx);
const { parseMoneyVnd, qeBuild_ } = ctx;
let n = 0;
const plain = x => x === undefined ? x : JSON.parse(JSON.stringify(x)); // mảng trong vm khác realm
const eq = (a, b, m) => { assert.deepStrictEqual(plain(a), plain(b), m); n++; };

// Số tiền kiểu người Việt gõ
[['45k', 45000], ['45K', 45000], ['1.2tr', 1200000], ['1,2tr', 1200000], ['1tr2', 1200000], ['1tr250', 1250000],
 ['1k5', 1500], ['2 tỷ', 2e9], ['1,5 tỉ', 1.5e9], ['2ty', 2e9], ['120.000.000', 120000000], ['1,500,000', 1500000],
 ['500000', 500000], ['500.000đ', 500000], ['35 triệu', 35000000], ['3m', 3000000], [' 12 tr ', 12000000], [42, 42],
 ['25.5k', 25500], ['1.500', 1500]
].forEach(([s, v]) => eq(parseMoneyVnd(s), v, s));
// Không đoán khi không rõ nghĩa
['', '0', 'abc', '1,5', '1.2.3tr', '1.5tr2', '12xyz', '-5k', '1.50.000', '1.500,000', null, -3, 0].forEach(s => eq(parseMoneyVnd(s), null, String(s)));

const C = {
  accounts: { NH_LUONG: { name: 'NH nhận lương' }, NH_CHI: { name: 'NH chi tiêu' }, QUY_CCQ: { name: 'Quỹ CCQ' } },
  jars: { THIET_YEU: { name: 'Thiết yếu', default_account: 'NH_CHI' }, DAU_TU: { name: 'Đầu tư', default_account: 'QUY_CCQ' },
    CHO_DI: { name: 'Cho đi', default_account: 'NH_LUONG' } },
  loans: { V003: { direction: 'Đi vay', counterparty: 'A' }, V020: { direction: 'Cho vay', counterparty: 'B' } },
  assets: { VANG_01: { name: 'Vàng' } },
  members: ['An', 'Bình']
};

// Phân bổ: tháng khác tháng của Ngày -> Tháng tính; hũ có TK mặc định trùng TK nguồn -> Đến TK trống; hũ 0 bỏ qua
let r = qeBuild_({ kind: 'allocate', date: '2026-11-28', month: '2026-12', from: 'NH_LUONG',
  income: { record: true, amount: '35tr', member: 'An', category: '' },
  rows: [{ jar: 'THIET_YEU', amount: 10000000 }, { jar: 'DAU_TU', amount: '8tr' }, { jar: 'CHO_DI', amount: '1tr' }, { jar: 'DAU_TU', amount: 0 }] }, C);
eq(r.tab, 'transactions');
eq(r.rows.map(x => [x.type, x.amount, x.from_account || '', x.to_account || '', x.jar_id || '']),
  [['Thu', 35000000, '', 'NH_LUONG', ''], ['Phân bổ', 10000000, 'NH_LUONG', 'NH_CHI', 'THIET_YEU'],
   ['Phân bổ', 8000000, 'NH_LUONG', 'QUY_CCQ', 'DAU_TU'], ['Phân bổ', 1000000, 'NH_LUONG', '', 'CHO_DI']]);
eq(r.rows[0].category, 'Lương');
eq(r.rows.every(x => Object.prototype.toString.call(x.period) === '[object Date]' && x.period.getMonth() === 11 && x.period.getDate() === 1), true);
eq(r.rows[1].date.getDate(), 28);
// cùng tháng -> Tháng tính trống
r = qeBuild_({ kind: 'allocate', date: '2026-12-05', month: '2026-12', from: 'NH_LUONG', rows: [{ jar: 'THIET_YEU', amount: 1 }] }, C);
eq(r.rows.length, 1); eq(r.rows[0].period, '');
assert.throws(() => qeBuild_({ kind: 'allocate', date: '2026-12-05', month: '2026-12', from: 'NH_LUONG', rows: [{ jar: 'THIET_YEU', amount: 0 }] }, C), /Chưa có hũ/); n++;
assert.throws(() => qeBuild_({ kind: 'allocate', date: '2026-12-05', month: '2026-12', from: 'NH_LUONG', income: { record: true, amount: '1tr', member: 'Lan' }, rows: [{ jar: 'THIET_YEU', amount: 5 }] }, C), /Thành viên/); n++;
assert.throws(() => qeBuild_({ kind: 'allocate', date: '2026-12-05', month: '2026-12', from: 'XX', rows: [{ jar: 'THIET_YEU', amount: 5 }] }, C), /chưa khai/); n++;

// Chi lớn
r = qeBuild_({ kind: 'expense', date: '2026-12-16', amount: '12tr', jar: 'THIET_YEU', category: ' Học phí ', from: 'NH_CHI' }, C);
eq([r.rows[0].type, r.rows[0].amount, r.rows[0].from_account, r.rows[0].jar_id, r.rows[0].category], ['Chi', 12000000, 'NH_CHI', 'THIET_YEU', 'Học phí']);
assert.throws(() => qeBuild_({ kind: 'expense', date: '2026-12-16', amount: '12tr', jar: 'THIET_YEU', category: '', from: 'NH_CHI' }, C), /danh mục/); n++;
assert.throws(() => qeBuild_({ kind: 'expense', date: '2026-12-16', amount: '1,5', jar: 'THIET_YEU', category: 'x', from: 'NH_CHI' }, C), /không đọc được/); n++;

// Trả nợ (Đi vay): tách gốc/lãi, Từ TK tuỳ chọn; Thu nợ (Cho vay): Đến TK bắt buộc
r = qeBuild_({ kind: 'loan', date: '2026-12-16', loan: 'V003', amount: '5tr', interest: '500k', account: '' }, C);
eq([r.rows[0].type, r.rows[0].principal, r.rows[0].interest, r.rows[0].from_account], ['Trả nợ', 4500000, 500000, '']);
eq(r.rows[0].principal + r.rows[0].interest, r.rows[0].amount);
r = qeBuild_({ kind: 'loan', date: '2026-12-16', loan: 'V020', amount: '2tr', interest: '', account: 'NH_LUONG' }, C);
eq([r.rows[0].type, r.rows[0].principal, r.rows[0].interest, r.rows[0].to_account, r.rows[0].from_account], ['Thu nợ', 2000000, 0, 'NH_LUONG', undefined]);
assert.throws(() => qeBuild_({ kind: 'loan', date: '2026-12-16', loan: 'V020', amount: '2tr', account: '' }, C), /tài khoản nhận/); n++;
assert.throws(() => qeBuild_({ kind: 'loan', date: '2026-12-16', loan: 'V003', amount: '2tr', interest: '3tr' }, C), /lãi lớn hơn/); n++;

// Định giá: Giá trị trực tiếp, hoặc Số lượng × Đơn giá; Nguồn = Tay
r = qeBuild_({ kind: 'valuation', date: '2026-12-16', asset: 'VANG_01', value: '1.1 tỷ' }, C);
eq([r.tab, r.rows[0].value, r.rows[0].source, r.rows[0].note], ['valuations', 1100000000, 'Tay', 'qua Web App']);
r = qeBuild_({ kind: 'valuation', date: '2026-12-16', asset: 'VANG_01', value: '', quantity: '2,5', unit_price: '15.2tr', note: 'giá tiệm vàng' }, C);
eq([r.rows[0].value, r.rows[0].quantity, r.rows[0].unit_price, r.rows[0].note], [38000000, 2.5, 15200000, 'giá tiệm vàng (qua Web App)']);
r = qeBuild_({ kind: 'valuation', date: '2026-12-16', asset: 'VANG_01', value: '0' }, C);
eq(r.rows[0].value, 0);
assert.throws(() => qeBuild_({ kind: 'valuation', date: '2026-12-16', asset: 'VANG_01', value: '' }, C), /Số lượng/); n++;
assert.throws(() => qeBuild_({ kind: 'expense', date: '16/12/2026', amount: 1, jar: 'THIET_YEU', category: 'x', from: 'NH_CHI' }, C), /Ngày/); n++;

console.log('OK ' + n + ' kiểm tra');
