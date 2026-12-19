// Kiểm chọn tư thế nhân vật + SVG nhúng (không cần Google): node tests/test_brand.js
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('assert');

const LIB = path.join(__dirname, '..', 'apps_script', 'library');
const ctx = {};
vm.createContext(ctx);
for (const f of ['MascotSvg.gs', 'Brand.gs']) vm.runInContext(fs.readFileSync(path.join(LIB, f), 'utf8'), ctx);
const { mascotPose_, mascotLine_, mascotSvg_, mascotUrl_ } = ctx;

// Ưu tiên: sổ trống > lỗi dữ liệu > cảnh báo > ổn
assert.strictEqual(mascotPose_({ txCount: 0, errors: 3, alerts: 2 }), 'chao');
assert.strictEqual(mascotPose_({}), 'chao');
assert.strictEqual(mascotPose_({ txCount: 5, errors: 1, alerts: 2 }), 'nghi');
assert.strictEqual(mascotPose_({ txCount: 5, errors: 0, alerts: 2 }), 'nhac');
assert.strictEqual(mascotPose_({ txCount: 5, errors: 0, alerts: 0 }), 'vui');

assert.ok(mascotLine_('nghi', { errors: 4 }).includes('4 dòng'));
assert.ok(mascotLine_('nhac', { alerts: 2 }).includes('2 điều'));

for (const p of ctx.MONYZ_POSES) {
  assert.ok(/^<svg [^>]*viewBox=/.test(mascotSvg_(p)), 'SVG ' + p);
  assert.ok(!/width="\d/.test(mascotSvg_(p).slice(0, 120)), 'SVG ' + p + ' không cố định cỡ');
  assert.ok(mascotUrl_(p).endsWith('/monyz-' + p + '.png'));
}
console.log('test_brand: ok');
