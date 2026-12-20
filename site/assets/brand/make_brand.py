"""Sinh bộ nhận diện monyz: nhân vật (hướng D: hũ + mầm lá), logo, favicon, tokens.

Chạy từ bất kỳ đâu:
    python site/assets/brand/make_brand.py            # SVG + tokens.css + tokens.json
    python site/assets/brand/make_brand.py --png      # thêm PNG (favicon, og-image, nhân vật) qua Playwright
    python site/assets/brand/make_brand.py --mascot-png   # chỉ PNG nhân vật monyz-<tư thế>.png (dùng cho Sheets)

Nguồn màu duy nhất là TOKENS bên dưới; sửa ở đây rồi chạy lại, không sửa tay file sinh ra.
Font chữ logo: Be Vietnam Pro ExtraBold (OFL), đổi thành path nên SVG không cần font.
"""
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ASSETS = HERE.parent
FONTS = ASSETS / "fonts"

# ---------------------------------------------------------------- tokens
TOKENS = {
    "color": {
        # thương hiệu
        "ink": "#23302E",        # chữ chính, nét vẽ nhân vật
        "muted": "#5B6B68",      # chữ phụ (5,3:1 trên cream)
        "teal-800": "#0F5C55",   # tiêu đề nhấn, nền tối
        "teal-600": "#127A6B",   # nút, link (5,2:1 trên trắng; 4,95:1 trên cream)
        "teal-500": "#1F9E89",   # chỉ dùng cho hình/khối lớn, KHÔNG dùng cho chữ nhỏ
        "teal-300": "#5CC4AE",   # lá non, điểm nhấn hình
        "teal-100": "#DDF3EE",   # nền nhạt, thân hũ
        "gold-400": "#FFC24B",   # nắp hũ, đồng xu, điểm vui
        "gold-600": "#E0A12A",   # viền xu
        "blush": "#FF9C8A",      # má hồng
        "cream": "#FFF8EC",      # nền trang
        "surface": "#FFFFFF",    # thẻ
        "line": "#EAE3D4",       # đường kẻ trên nền cream
        # trạng thái (dashboard)
        "good": "#127A6B",
        "bad": "#B42318",
        "bad-soft": "#FDECEC",
        "warn": "#8A5300",
        "warn-soft": "#FFF4E0",
        "info": "#2F6FB0",
    },
    "font": {
        "sans": "'Be Vietnam Pro', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
        "weight-regular": 400,
        "weight-semibold": 600,
        "weight-bold": 800,
    },
    "size": {  # thang chữ, rem
        "xs": "0.8125rem", "sm": "0.9375rem", "md": "1.0625rem", "lg": "1.25rem",
        "xl": "1.625rem", "2xl": "2.125rem", "3xl": "2.875rem",
    },
    "radius": {"sm": "8px", "md": "14px", "lg": "22px", "pill": "999px"},
    "space": {"1": "4px", "2": "8px", "3": "12px", "4": "16px", "5": "24px", "6": "32px", "7": "48px", "8": "72px"},
    "shadow": {
        "card": "0 1px 2px rgba(35,48,46,.06), 0 4px 16px rgba(35,48,46,.06)",
        "pop": "0 8px 32px rgba(35,48,46,.14)",
    },
}
C = TOKENS["color"]
SW = 5

EXPRESSIONS = {"chao": "Chào", "vui": "Vui", "nhac": "Nhắc nhở", "nghi": "Suy nghĩ"}


# ---------------------------------------------------------------- mặt
def eye_open(cx, cy, look=(0, 0)):
    dx, dy = look
    return (f'<ellipse cx="{cx}" cy="{cy}" rx="6.5" ry="8.5" fill="{C["ink"]}"/>'
            f'<circle cx="{cx + 2 + dx}" cy="{cy - 3 + dy}" r="2.4" fill="#fff"/>')


def eye_happy(cx, cy):
    return (f'<path d="M{cx - 7} {cy + 3} Q{cx} {cy - 8} {cx + 7} {cy + 3}" fill="none" '
            f'stroke="{C["ink"]}" stroke-width="{SW}" stroke-linecap="round"/>')


def brow(cx, cy, tilt):
    return (f'<path d="M{cx - 7} {cy + tilt} Q{cx} {cy - 4} {cx + 7} {cy - tilt}" fill="none" '
            f'stroke="{C["ink"]}" stroke-width="3.5" stroke-linecap="round"/>')


def blush():
    return (f'<ellipse cx="70" cy="114" rx="8" ry="5" fill="{C["blush"]}" opacity=".75"/>'
            f'<ellipse cx="130" cy="114" rx="8" ry="5" fill="{C["blush"]}" opacity=".75"/>')


def smile(w=12, depth=14, y=116):
    return (f'<path d="M{100 - w} {y} Q100 {y + depth} {100 + w} {y}" fill="none" stroke="{C["ink"]}" '
            f'stroke-width="{SW}" stroke-linecap="round"/>')


def face(expr):
    L, R, Y = 82, 118, 100
    if expr == "chao":
        return eye_open(L, Y) + eye_open(R, Y) + blush() + smile()
    if expr == "vui":
        return (eye_happy(L, Y) + eye_happy(R, Y) + blush()
                + f'<path d="M86 113 Q100 138 114 113 Z" fill="#8A3B32" stroke="{C["ink"]}" stroke-width="4" stroke-linejoin="round"/>'
                + f'<path d="M93 124 Q100 130 107 124" fill="{C["blush"]}"/>')
    if expr == "nhac":
        return (eye_open(L, Y) + eye_open(R, Y) + brow(L, Y - 15, 2) + brow(R, Y - 18, -3)
                + f'<path d="M91 119 Q100 125 109 118" fill="none" stroke="{C["ink"]}" stroke-width="{SW}" stroke-linecap="round"/>')
    if expr == "nghi":
        return (eye_open(L, Y, (1.5, -2)) + eye_open(R, Y, (1.5, -2)) + brow(L, Y - 16, 2) + brow(R, Y - 21, -3)
                + f'<path d="M95 121 Q102 118 108 121" fill="none" stroke="{C["ink"]}" stroke-width="{SW}" stroke-linecap="round"/>')
    if expr == "mark":  # mặt cho logo: đơn giản, không má
        return eye_open(L, Y) + eye_open(R, Y) + smile()
    raise ValueError(expr)


# ---------------------------------------------------------------- tay + phụ kiện
def arm(d):
    return (f'<path d="{d}" fill="none" stroke="{C["ink"]}" stroke-width="{SW + 1}" '
            f'stroke-linecap="round" stroke-linejoin="round"/>')


def hand(x, y):
    return f'<circle cx="{x}" cy="{y}" r="7.5" fill="{C["teal-100"]}" stroke="{C["ink"]}" stroke-width="4"/>'


def sparkle(x, y, s):
    return (f'<path d="M{x} {y - s} Q{x + s * .2} {y - s * .2} {x + s} {y} Q{x + s * .2} {y + s * .2} {x} {y + s} '
            f'Q{x - s * .2} {y + s * .2} {x - s} {y} Q{x - s * .2} {y - s * .2} {x} {y - s} Z" fill="{C["gold-400"]}"/>')


def arms(expr, lx=48, rx=152, y=124):
    left_down = arm(f"M{lx} {y} Q{lx - 16} {y + 14} {lx - 18} {y + 30}") + hand(lx - 18, y + 34)
    if expr == "chao":
        return (arm(f"M{rx} {y} Q{rx + 22} {y - 10} {rx + 26} {y - 44}") + hand(rx + 26, y - 48)
                + f'<path d="M{rx + 38} {y - 62} q6 4 6 12 M{rx + 14} {y - 66} q-4 -2 -6 -8" fill="none" '
                  f'stroke="{C["teal-300"]}" stroke-width="3.5" stroke-linecap="round"/>' + left_down)
    if expr == "vui":
        return (arm(f"M{rx} {y} Q{rx + 20} {y - 14} {rx + 22} {y - 40}") + hand(rx + 22, y - 44)
                + arm(f"M{lx} {y} Q{lx - 20} {y - 14} {lx - 22} {y - 40}") + hand(lx - 22, y - 44)
                + sparkle(rx + 30, y - 70, 9) + sparkle(lx - 34, y - 66, 7))
    if expr == "nhac":
        bx, by = rx + 46, y - 72
        return (arm(f"M{rx} {y} Q{rx + 18} {y - 6} {rx + 22} {y - 34}") + hand(rx + 22, y - 38)
                + f'<path d="M{rx + 22} {y - 44} v-16" stroke="{C["ink"]}" stroke-width="{SW + 1}" stroke-linecap="round"/>'
                + f'<circle cx="{bx}" cy="{by}" r="13" fill="{C["gold-400"]}" stroke="{C["ink"]}" stroke-width="3.5"/>'
                + f'<path d="M{bx} {by - 7} v8" stroke="{C["ink"]}" stroke-width="4" stroke-linecap="round"/>'
                + f'<circle cx="{bx}" cy="{by + 7}" r="2.4" fill="{C["ink"]}"/>'
                + left_down)
    if expr == "nghi":
        return (arm(f"M{rx} {y + 14} Q{rx - 2} {y + 34} {rx - 34} {y + 28}") + hand(rx - 38, y + 26)
                + left_down
                + f'<circle cx="{rx + 10}" cy="{y - 62}" r="4" fill="{C["teal-300"]}"/>'
                + f'<circle cx="{rx + 22}" cy="{y - 78}" r="6" fill="{C["teal-300"]}"/>'
                + f'<circle cx="{rx + 38}" cy="{y - 98}" r="9" fill="{C["teal-300"]}"/>')
    return ""


def coin(x, y, r=9):
    return (f'<circle cx="{x}" cy="{y}" r="{r}" fill="{C["gold-400"]}" stroke="{C["gold-600"]}" stroke-width="2.5"/>'
            f'<circle cx="{x}" cy="{y}" r="{r * .55:.2f}" fill="none" stroke="{C["gold-600"]}" stroke-width="1.8"/>')


def sprout(x=100, y=51, h=26):
    return (
        f'<path d="M{x} {y} C{x} {y - h * .4} {x + 2} {y - h * .75} {x + 7} {y - h}" fill="none" '
        f'stroke="{C["ink"]}" stroke-width="4" stroke-linecap="round"/>'
        f'<path d="M{x + 6} {y - h + 1} C{x + 11} {y - h - 11} {x + 25} {y - h - 13} {x + 31} {y - h - 7} '
        f'C{x + 25} {y - h + 3} {x + 13} {y - h + 5} {x + 6} {y - h + 1} Z" fill="{C["teal-500"]}" '
        f'stroke="{C["ink"]}" stroke-width="3.5" stroke-linejoin="round"/>'
        f'<path d="M{x + 1} {y - h * .55} C{x - 6} {y - h * .55 - 10} {x - 16} {y - h * .55 - 10} {x - 20} {y - h * .55 - 6} '
        f'C{x - 14} {y - h * .55 + 2} {x - 4} {y - h * .55 + 3} {x + 1} {y - h * .55} Z" fill="{C["teal-300"]}" '
        f'stroke="{C["ink"]}" stroke-width="3.5" stroke-linejoin="round"/>'
    )


JAR = "M58 70 Q48 74 48 96 V150 Q48 176 76 176 H124 Q152 176 152 150 V96 Q152 74 142 70 Z"


def jar(uid, coins=True, highlight=True):
    out = f'<defs><clipPath id="{uid}"><path d="{JAR}"/></clipPath></defs><path d="{JAR}" fill="{C["teal-100"]}"/>'
    if coins:
        out += (f'<g clip-path="url(#{uid})"><rect x="40" y="146" width="120" height="40" fill="{C["teal-300"]}" opacity=".45"/>'
                + coin(70, 160) + coin(92, 164) + coin(116, 158) + coin(134, 166) + coin(104, 150, 8) + '</g>')
    out += f'<path d="{JAR}" fill="none" stroke="{C["ink"]}" stroke-width="{SW}" stroke-linejoin="round"/>'
    if highlight:
        out += '<path d="M136 92 V128" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".9"/>'
    out += (f'<rect x="56" y="50" width="88" height="22" rx="9" fill="{C["gold-400"]}" stroke="{C["ink"]}" stroke-width="{SW}"/>'
            f'<path d="M70 61 H130" stroke="{C["gold-600"]}" stroke-width="3" stroke-linecap="round"/>')
    return out


def character(expr, uid):
    return sprout() + jar(uid) + f'<g transform="translate(0,4)">{face(expr)}</g>' + arms(expr)


def mark_body(uid):
    """Biểu tượng: hũ + mầm + mặt cười, không tay. Toạ độ gốc 0..200."""
    return sprout() + jar(uid) + f'<g transform="translate(0,4)">{face("mark")}</g>'


def favicon_body():
    """Bản tối giản cho 16–32px: nét dày, không xu chi tiết, không ánh sáng."""
    j = "M54 72 Q44 76 44 98 V148 Q44 178 74 178 H126 Q156 178 156 148 V98 Q156 76 146 72 Z"
    return (
        f'<path d="M100 52 C100 40 104 30 112 24" fill="none" stroke="{C["ink"]}" stroke-width="9" stroke-linecap="round"/>'
        f'<path d="M110 26 C116 10 138 8 146 16 C138 30 120 32 110 26 Z" fill="{C["teal-500"]}" stroke="{C["ink"]}" stroke-width="7" stroke-linejoin="round"/>'
        f'<path d="{j}" fill="{C["teal-100"]}" stroke="{C["ink"]}" stroke-width="10" stroke-linejoin="round"/>'
        f'<path d="M48 146 H152 V150 Q152 174 126 174 H74 Q48 174 48 150 Z" fill="{C["gold-400"]}"/>'
        f'<path d="{j}" fill="none" stroke="{C["ink"]}" stroke-width="10" stroke-linejoin="round"/>'
        f'<rect x="52" y="48" width="96" height="28" rx="11" fill="{C["gold-400"]}" stroke="{C["ink"]}" stroke-width="10"/>'
        f'<circle cx="80" cy="108" r="10" fill="{C["ink"]}"/><circle cx="120" cy="108" r="10" fill="{C["ink"]}"/>'
        f'<path d="M84 128 Q100 142 116 128" fill="none" stroke="{C["ink"]}" stroke-width="9" stroke-linecap="round"/>'
    )


# ---------------------------------------------------------------- chữ "monyz" → path
def wordmark_path(text="monyz", weight="ExtraBold"):
    """Trả (d, width, ascent) theo đơn vị font, gốc chữ tại y=0 (trục y lật cho SVG)."""
    from fontTools.pens.svgPathPen import SVGPathPen
    from fontTools.pens.transformPen import TransformPen
    from fontTools.ttLib import TTFont

    src = FONTS / f"be-vietnam-pro-{ {'Regular': 400, 'SemiBold': 600, 'ExtraBold': 800}[weight] }.woff"
    font = TTFont(src)
    gs, cmap, hmtx = font.getGlyphSet(), font.getBestCmap(), font["hmtx"]
    pen = SVGPathPen(gs)
    x = 0
    tracking = -12  # khít chữ một chút cho logo
    for ch in text:
        g = cmap[ord(ch)]
        gs[g].draw(TransformPen(pen, (1, 0, 0, -1, x, 0)))
        x += hmtx[g][0] + tracking
    x -= tracking
    xh = font["OS/2"].sxHeight
    return pen.getCommands(), x, xh


def svg(view, body, title, w=None, h=None):
    size = f' width="{w}" height="{h}"' if w else ""
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{view}"{size} role="img" aria-label="{title}">'
            f'<title>{title}</title>{body}</svg>\n')


def build_svgs():
    out = HERE
    # nhân vật
    for e, label in EXPRESSIONS.items():
        (out / f"monyz-{e}.svg").write_text(
            svg("-6 -6 252 210", f'<g transform="translate(14,0)">{character(e, "j-" + e)}</g>',
                f"monyz · {label}", 252, 210), encoding="utf-8")
    # biểu tượng (mark): khung 0..200 → cắt sát, có chừa lề
    (out / "mark.svg").write_text(svg("28 8 144 176", mark_body("j-mark"), "monyz", 144, 176), encoding="utf-8")
    # favicon (vuông)
    (out / "favicon.svg").write_text(svg("24 4 152 180", favicon_body(), "monyz"), encoding="utf-8")

    # logo chữ + logo ngang
    d, wdt, xh = wordmark_path()
    upm_to = 1 / 10  # 1000 đv font → 100 px
    word_h = 1000 * upm_to
    for name, color in (("wordmark.svg", C["ink"]), ("wordmark-white.svg", "#fff")):
        (out / name).write_text(svg(
            f"0 {-760 * upm_to:.1f} {wdt * upm_to:.1f} {980 * upm_to:.1f}",
            f'<path transform="scale({upm_to})" fill="{color}" d="{d}"/>', "monyz"), encoding="utf-8")

    # logo ngang: x-height ≈ 0,36 chiều cao mark, chân chữ thẳng đáy hũ (y=168 trong khung mark)
    scale = (176 * 0.36) / xh
    text_x = 144 + 16
    baseline = 168
    desc = 260 * scale  # đuôi chữ y
    total_w = text_x + wdt * scale + 4
    total_h = baseline + desc + 2
    for name, color in (("logo.svg", C["ink"]), ("logo-white.svg", "#fff")):
        body = (f'<g transform="translate(-28,-8)">{mark_body("j-logo")}</g>'
                f'<path transform="translate({text_x},{baseline}) scale({scale:.4f})" fill="{color}" d="{d}"/>')
        (out / name).write_text(svg(f"0 0 {total_w:.0f} {total_h:.0f}", body, "monyz"), encoding="utf-8")
    return total_w


# ---------------------------------------------------------------- tokens → css/json
def build_tokens():
    css = ["/* Sinh bởi site/assets/brand/make_brand.py — không sửa tay. */"]
    for wgt in (400, 600, 800):
        css.append(
            "@font-face{font-family:'Be Vietnam Pro';font-style:normal;font-weight:%d;font-display:swap;"
            "src:url('../fonts/be-vietnam-pro-%d.woff') format('woff');}" % (wgt, wgt))
    css.append(":root{")
    for group, vals in TOKENS.items():
        prefix = {"color": "c", "font": "font", "size": "fs", "radius": "r", "space": "s", "shadow": "shadow"}[group]
        for k, v in vals.items():
            css.append(f"  --mz-{prefix}-{k}: {v};")
    css.append("}")
    (ASSETS / "css").mkdir(exist_ok=True)
    (ASSETS / "css" / "tokens.css").write_text("\n".join(css) + "\n", encoding="utf-8")
    (HERE / "tokens.json").write_text(json.dumps(TOKENS, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


# ---------------------------------------------------------------- bảng xem + PNG
def build_board():
    sw = "".join(
        f'<div class="sw"><i style="background:{v}"></i><b>{k}</b><code>{v}</code></div>' for k, v in C.items())
    chars = "".join(
        f'<figure><img src="monyz-{e}.svg" alt=""><figcaption>{l}</figcaption></figure>' for e, l in EXPRESSIONS.items())
    html = f"""<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>monyz · bộ nhận diện</title>
<link rel="icon" href="favicon.svg" type="image/svg+xml"><link rel="stylesheet" href="../css/tokens.css">
<style>
body{{margin:0;background:var(--mz-c-cream);color:var(--mz-c-ink);font-family:var(--mz-font-sans);font-size:var(--mz-fs-md);line-height:1.55}}
main{{max-width:1040px;margin:auto;padding:var(--mz-s-7) var(--mz-s-5)}}
section{{background:var(--mz-c-surface);border-radius:var(--mz-r-lg);box-shadow:var(--mz-shadow-card);padding:var(--mz-s-6);margin-bottom:var(--mz-s-5)}}
h1{{font-size:var(--mz-fs-3xl);font-weight:800;margin:0 0 var(--mz-s-2);line-height:1.15}}
h2{{font-size:var(--mz-fs-xl);font-weight:800;color:var(--mz-c-teal-800);margin:0 0 var(--mz-s-4)}}
.muted{{color:var(--mz-c-muted)}} .row{{display:flex;gap:var(--mz-s-5);flex-wrap:wrap;align-items:center}}
figure{{margin:0;text-align:center}} figure img{{width:180px}} figcaption{{color:var(--mz-c-muted);font-size:var(--mz-fs-sm)}}
.sw{{width:120px;font-size:var(--mz-fs-xs)}} .sw i{{display:block;height:48px;border-radius:var(--mz-r-sm);border:1px solid var(--mz-c-line);margin-bottom:4px}}
.sw b{{display:block}} code{{color:var(--mz-c-muted)}}
.dark{{background:var(--mz-c-teal-800);border-radius:var(--mz-r-md);padding:var(--mz-s-5)}}
.btn{{display:inline-block;background:var(--mz-c-teal-600);color:#fff;font-weight:600;padding:12px 22px;border-radius:var(--mz-r-pill);text-decoration:none}}
.btn.ghost{{background:transparent;color:var(--mz-c-teal-600);box-shadow:inset 0 0 0 2px var(--mz-c-teal-600)}}
.fav img{{image-rendering:auto}}
</style></head><body><main>
<section><img src="logo.svg" alt="monyz" style="height:88px">
<h1 style="margin-top:var(--mz-s-5)">Chia trước cho yên tiêu sau cho vui</h1>
<p class="muted">monyz là người bạn tài chính trong Claude/ChatGPT: lương về chia hũ giúp bạn, khoản lớn chỉ cần nói một câu, cùng bạn lập kế hoạch bền vững.</p>
<p class="row"><a class="btn" href="#">Cài monyz miễn phí</a><a class="btn ghost" href="#">Xem monyz làm được gì</a></p></section>
<section><h2>Logo</h2><div class="row">
<img src="logo.svg" alt="" style="height:64px"><img src="mark.svg" alt="" style="height:64px"><img src="wordmark.svg" alt="" style="height:40px">
<div class="dark row"><img src="logo-white.svg" alt="" style="height:56px"></div></div>
<p class="muted">Biểu tượng nhỏ (favicon) ở 64 · 32 · 16 px:</p><div class="row fav">
<img src="favicon.svg" width="64" height="64" alt=""><img src="favicon.svg" width="32" height="32" alt=""><img src="favicon.svg" width="16" height="16" alt=""></div></section>
<section><h2>Nhân vật</h2><div class="row">{chars}</div></section>
<section><h2>Màu</h2><div class="row">{sw}</div></section>
<section><h2>Chữ</h2>
<p style="font-size:var(--mz-fs-3xl);font-weight:800;margin:0;line-height:1.2">Đâu vào đấy rồi nha.</p>
<p style="font-size:var(--mz-fs-xl);font-weight:600;margin:0">Quỹ dự phòng giờ đủ khoảng 3,1 tháng chi tiêu.</p>
<p style="margin:var(--mz-s-2) 0 0">Be Vietnam Pro 400 · 600 · 800 — ắ ằ ẳ ẵ ặ ế ề ể ễ ệ ố ồ ổ ỗ ộ ớ ờ ở ỡ ợ ứ ừ ử ữ ự đ Đ 18.000.000 đ</p></section>
</main></body></html>
"""
    (HERE / "index.html").write_text(html, encoding="utf-8")


def build_pngs():
    from playwright.sync_api import sync_playwright
    og = f"""<!DOCTYPE html><html><head><meta charset="utf-8"><link rel="stylesheet" href="../css/tokens.css">
<style>html,body{{margin:0}}body{{width:1200px;height:630px;background:var(--mz-c-cream);font-family:var(--mz-font-sans);
display:flex;align-items:center;gap:24px;padding:0 72px;box-sizing:border-box;color:var(--mz-c-ink)}}
.t{{flex:1}} h1{{font-size:62px;line-height:1.14;font-weight:800;margin:36px 0 22px;letter-spacing:-.5px;white-space:nowrap;color:var(--mz-c-teal-800)}}
p{{font-size:27px;color:var(--mz-c-muted);margin:0;line-height:1.4;white-space:nowrap}}</style></head><body>
<div class="t"><img src="logo.svg" style="height:84px"><h1>Chia trước cho yên<br>tiêu sau cho vui</h1>
<p>Người bạn tài chính: bạn kể đôi câu, tiền đâu vào đấy.</p></div><img src="monyz-chao.svg" style="width:320px;flex-shrink:0"></body></html>"""
    (HERE / "_og.html").write_text(og, encoding="utf-8")
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page(viewport={"width": 1200, "height": 630})
        pg.goto((HERE / "_og.html").as_uri())
        pg.wait_for_timeout(300)
        pg.screenshot(path=str(HERE / "og-image.png"))
        for size, name in ((180, "apple-touch-icon.png"), (512, "icon-512.png"), (192, "icon-192.png")):
            pg = b.new_page(viewport={"width": size, "height": size})
            pad = round(size * 0.12)
            pg.set_content(f'<html><body style="margin:0;background:{C["cream"]};display:flex;align-items:center;'
                           f'justify-content:center;width:{size}px;height:{size}px">'
                           f'<img src="{(HERE / "favicon.svg").as_uri()}" style="height:{size - 2 * pad}px"></body></html>')
            pg.wait_for_timeout(150)
            pg.screenshot(path=str(HERE / name))
        b.close()
    (HERE / "_og.html").unlink()
    build_mascot_pngs()


def build_mascot_pngs(size=256):
    """monyz-<tư thế>.png vuông, nền trong suốt: cho =IMAGE() trong Google Sheets (không đọc được SVG)."""
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        b = p.chromium.launch()
        for e in EXPRESSIONS:
            pg = b.new_page(viewport={"width": size, "height": size})
            # nhúng thẳng SVG: trang set_content (about:blank) không tải được file://
            svg_inline = (HERE / f"monyz-{e}.svg").read_text(encoding="utf-8").replace(
                'width="252" height="210"', 'width="100%"')
            pg.set_content(f'<html style="background:transparent"><body style="margin:0;background:transparent;display:flex;align-items:center;'
                           f'justify-content:center;width:{size}px;height:{size}px">'
                           f'<div style="width:{size}px">{svg_inline}</div></body></html>')
            pg.wait_for_timeout(150)
            pg.screenshot(path=str(HERE / f"monyz-{e}.png"), omit_background=True)
        b.close()
    # nén còn 64 màu (~4 KB/ảnh): thư viện Apps Script nhúng base64 các PNG này (scripts/gen_mascot_gs.py)
    from PIL import Image
    for e in EXPRESSIONS:
        f = HERE / f"monyz-{e}.png"
        Image.open(f).quantize(64, method=Image.Quantize.FASTOCTREE).save(f, optimize=True)


if __name__ == "__main__":
    if "--mascot-png" in sys.argv:  # chỉ sinh lại PNG nhân vật, không đụng file khác
        build_mascot_pngs()
        print("ok")
        sys.exit()
    build_svgs()
    build_tokens()
    build_board()
    if "--png" in sys.argv:
        build_pngs()
    print("ok")
