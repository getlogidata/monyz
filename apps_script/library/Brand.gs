/**
 * Thương hiệu monyz trong sổ: màu, ảnh nhân vật, chọn tư thế theo tình trạng sổ, câu nói theo giọng monyz.
 * Nguồn màu: site/assets/brand/tokens.json (make_brand.py). SVG nhân vật: MascotSvg.gs (sinh tự động).
 * Giọng: mình – bạn, câu ngắn, kết quả trước; emoji tối đa một và chỉ ở tin vui; không phán xét.
 */

// Ảnh PNG cho =IMAGE() trong ô (Sheets không đọc SVG). Khi monyz.logidata.vn chạy thì đổi sang
// 'https://monyz.logidata.vn/assets/brand/' rồi chạy Cài đặt / cập nhật cấu trúc sổ để ghi lại công thức.
var MONYZ_ASSET_BASE = 'https://raw.githubusercontent.com/getlogidata/monyz/main/site/assets/brand/';

var MONYZ_COLORS = {
  ink: '#23302E', muted: '#5B6B68', teal800: '#0F5C55', teal600: '#127A6B', teal500: '#1F9E89',
  teal300: '#5CC4AE', teal100: '#DDF3EE', gold400: '#FFC24B', gold600: '#E0A12A', blush: '#FF9C8A',
  cream: '#FFF8EC', line: '#EAE3D4', bad: '#B42318', badSoft: '#FDECEC', warn: '#8A5300', warnSoft: '#FFF4E0'
};

var MONYZ_POSES = ['chao', 'nghi', 'nhac', 'vui'];

// Tên menu + tiêu đề toast. Menu Sheets không chèn được ảnh: 🌱 là mầm lá trên nắp hũ của nhân vật.
var MONYZ_MENU = '🌱 monyz';

function mascotUrl_(pose) {
  return MONYZ_ASSET_BASE + 'monyz-' + pose + '.png';
}

function mascotSvg_(pose) {
  return MONYZ_MASCOT_SVG[pose] || MONYZ_MASCOT_SVG.vui;
}

/**
 * Tư thế theo tình trạng sổ. s = { txCount, errors, alerts }.
 * Sổ chưa có giao dịch → chào · có dòng lỗi (tab Kiểm tra) → nghĩ · có cảnh báo → nhắc · còn lại → vui.
 */
function mascotPose_(s) {
  s = s || {};
  if (!(s.txCount > 0)) return 'chao';
  if (s.errors > 0) return 'nghi';
  if (s.alerts > 0) return 'nhac';
  return 'vui';
}

/** Một câu monyz nói kèm tư thế. */
function mascotLine_(pose, s) {
  s = s || {};
  switch (pose) {
    case 'chao': return 'Chào bạn, mình là monyz. Bạn kể đôi câu trong Claude, vd. "lương về 25tr", mình ghi vào sổ giúp.';
    case 'nghi': return 'Có ' + s.errors + ' dòng mình chưa hiểu, xem ở tab Kiểm tra nha. Mình hơi kỹ chuyện số, bạn thông cảm.';
    case 'nhac': return 'Có ' + s.alerts + ' điều cần để ý, xem ở tab BC Cảnh báo nhé.';
    default: return 'Đâu vào đấy rồi nha. Chia trước cho yên, tiêu sau cho vui.';
  }
}

/**
 * Hộp thoại có nhân vật (thay alert/toast ở các khoảnh khắc chính). o = { pose, title, say, lines[], tips[], height }.
 * Không có giao diện (chạy từ trigger, script) thì bỏ qua, trả false.
 */
function showMascotDialog_(o) {
  var ui;
  try { ui = SpreadsheetApp.getUi(); } catch (e) { return false; }
  var t = HtmlService.createTemplateFromFile('MascotDialog');
  t.c = MONYZ_COLORS;
  t.svg = mascotSvg_(o.pose);
  t.say = o.say || mascotLine_(o.pose, o);
  t.lines = o.lines || [];
  t.tips = o.tips || [];
  var h = o.height || (150 + 26 * t.lines.length + (t.tips.length ? 70 : 0));
  ui.showModalDialog(t.evaluate().setWidth(520).setHeight(h), o.title || 'monyz');
  return true;
}
