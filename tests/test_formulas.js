// Kiểm bộ sinh công thức của tab Kiểm tra (Setup.gs checkFormula_) và vùng số chính Dashboard (Dashboard.gs dbFormulas_):
// sinh được với MONYZ_SCHEMA hiện tại (đổi tên/xoá cột mà quên sửa bộ sinh thì setup() sẽ lỗi trên Sheets) và cú pháp
// cân bằng (ngoặc, nháy kép, nháy đơn tên tab). Kết quả tính đúng đã đối chiếu tay trên Google Sheets thật (T290/T291):
// node tests/test_formulas.js
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('assert');

const ROOT = path.join(__dirname, '..');
const ctx = {};
vm.createContext(ctx);
for (const f of ['MascotSvg.gs', 'Brand.gs', 'Setup.gs', 'Reports.gs', 'Dashboard.gs', 'ReportsSheet.gs']) {
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'apps_script/library', f), 'utf8'), ctx);
}

const tab = key => ctx.MONYZ_SCHEMA.find(t => t.key === key);
const colOf = (key, label) => tab(key).columns.findIndex(c => c[0] === label) + 1;
const ref = (key, field) => {
  const t = tab(key), c = t.columns.find(x => x[1] === field);
  assert.ok(c, `tab ${t.name} không có cột ${field}`);
  return ctx.colRange_(t.name, ctx.colLetter_(colOf(key, c[0])));
};

function balanced(name, f) {
  assert.ok(f.startsWith('='), `${name}: phải bắt đầu bằng =`);
  let depth = 0, brace = 0, inStr = false;
  for (let i = 0; i < f.length; i++) {
    const c = f[i];
    if (inStr) { if (c === '"') { if (f[i + 1] === '"') i++; else inStr = false; } continue; }
    if (c === '"') inStr = true;
    else if (c === "'") { const j = f.indexOf("'", i + 1); assert.ok(j > i, `${name}: tên tab thiếu nháy đóng`); i = j; }
    else if (c === '(') depth++;
    else if (c === ')') { depth--; assert.ok(depth >= 0, `${name}: thừa ")" ở ký tự ${i}`); }
    else if (c === '{') brace++;
    else if (c === '}') brace--;
  }
  assert.ok(!inStr, `${name}: chuỗi chưa đóng`);
  assert.strictEqual(depth, 0, `${name}: ngoặc tròn lệch ${depth}`);
  assert.strictEqual(brace, 0, `${name}: ngoặc nhọn lệch ${brace}`);
}

let n = 0;
const chk = ctx.checkFormula_(colOf);
balanced('Kiểm tra', chk); n++;
const db = ctx.dbFormulas_(ref);
// T330: vùng hở dạng 'Tab'!X2:X bị Sheets dời thành X4:X khi AI append vào tab trống → cấm trong công thức sinh ra
for (const [name, f] of [['Kiểm tra', chk]].concat(Object.entries(db).map(([c, f]) => ['Dashboard!' + c, f]))) {
  const bad = f.match(/![A-Z]{1,3}\d+:[A-Z]{1,3}(?![\d])/);
  assert.ok(!bad, `${name}: còn vùng hở ${bad && bad[0]}, dùng colRange_`); n++;
}
for (const [cell, f] of Object.entries(db)) { balanced('Dashboard!' + cell, f); n++; }
// Nhân vật monyz (P29): đủ 4 tư thế, ảnh lấy theo U14, cùng thứ tự ưu tiên với mascotPose_
for (const p of ctx.MONYZ_POSES) assert.ok(db.U14.includes('"' + p + '"'), 'U14 thiếu tư thế ' + p);
assert.ok(db.U14.indexOf('"chao"') < db.U14.indexOf('"nghi"') && db.U14.indexOf('"nghi"') < db.U14.indexOf('"nhac"'));
assert.ok(!/IMAGE\(|https?:/i.test(Object.values(db).join('')), 'không gọi URL ngoài (Google cảnh báo external data)');
assert.ok(db.H1.includes('U16:U19') && db.H1.includes('U14'));
assert.ok(db.A3.includes('Kiểm tra') && !/undefined|null/.test(db.U14 + db.A3)); n += 4;
// Biến LET trùng tên hàm (không phân biệt hoa thường) làm Sheets báo "Invalid call to non-function"
for (const [cell, f] of Object.entries(db)) {
  const used = new Set((f.match(/\b[A-Z][A-Z0-9_.]*(?=\()/g) || []).map(x => x.toUpperCase()));
  for (const m of f.matchAll(/LET\(([^()]*)/g)) {
    const names = m[1].split(',').filter((_, i) => i % 2 === 0).map(x => x.trim().toUpperCase());
    for (const nm of names) assert.ok(!used.has(nm), `Dashboard!${cell}: biến LET ${nm} trùng tên hàm`);
  }
  n++;
}
// SUMIFS/COUNTIFS không trải mảng trong ARRAYFORMULA: chỉ được dùng bên trong LAMBDA (theo từng mã)
for (const [cell, f] of Object.entries(db)) {
  if (!/^=ARRAYFORMULA/.test(f) || !/(SUMIFS|COUNTIFS)\(/.test(f)) continue;
  const head = f.slice(0, f.indexOf('LAMBDA('));
  assert.ok(!/(SUMIFS|COUNTIFS)\(/.test(head), `Dashboard!${cell}: SUMIFS/COUNTIFS nằm ngoài LAMBDA`);
  n++;
}
// Thứ tự tab (orderTabs_): đủ mọi tab monyz tạo ra, không trùng; tab lạ giữ thứ tự cũ, xếp cuối
{
  const all = Array.from(ctx.MONYZ_SCHEMA).map(t => t.name).concat([ctx.MONYZ_CHECK_TAB, ctx.DB_TAB], Object.values(ctx.RP_TABS));
  const order = Array.from(ctx.MONYZ_TAB_ORDER);
  const miss = all.filter(x => !order.includes(x)); assert.strictEqual(miss.join(', '), '', 'MONYZ_TAB_ORDER thiếu tab'); n++;
  assert.strictEqual(new Set(order).size, order.length, 'MONYZ_TAB_ORDER trùng tên'); n++;
  const got = Array.from(ctx.tabOrder_(['Cài đặt', 'Ghi chú riêng', 'Hũ', 'Giao dịch', 'Trang tính1', 'Dashboard']));
  assert.strictEqual(got.join('|'), 'Dashboard|Giao dịch|Hũ|Cài đặt|Ghi chú riêng|Trang tính1'); n++;
}
console.log(`OK ${n} kiểm tra công thức`);
