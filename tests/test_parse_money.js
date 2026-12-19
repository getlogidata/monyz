// Kiểm parseMoneyVnd của apps_script/library/WebApp.gs (ô "Giá trị mới" của báo cáo Danh mục): node tests/test_parse_money.js
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('assert');
const ctx = {};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '../apps_script/library/WebApp.gs'), 'utf8'), ctx);
const { parseMoneyVnd } = ctx;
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

console.log('OK ' + n + ' kiểm tra');
