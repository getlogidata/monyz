"""Chèn phần dùng chung (head, đầu trang, chân trang) vào mọi trang HTML của site/.

Mỗi trang giữ nguyên nội dung riêng; chỉ đoạn giữa các cặp đánh dấu bị ghi đè:
    <!--#head-->...<!--/head-->   <!--#top-->...<!--/top-->   <!--#foot-->...<!--/foot-->
Đường dẫn đều tương đối, nên site chạy được cả ở getlogidata.github.io/monyz/ lẫn monyz.logidata.vn.

    python site/build.py           # ghi lại các trang
    python site/build.py --check   # báo lỗi nếu trang nào chưa cập nhật (dùng trong CI)
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

SITE = Path(__file__).resolve().parent
REPO = "https://github.com/getlogidata/monyz"
BASE = "https://monyz.logidata.vn/"  # tên miền chính thức: dùng cho canonical, og:url, og:image, sitemap

NAV = [
    ("cach-dung/", "Cách dùng"),
    ("hoi-dap/", "Hỏi đáp"),
    ("phat-trien/", "Cho người phát triển"),
]


def head(root: str, here: str, title: str, desc: str) -> str:
    url = BASE + here
    return f"""<link rel="canonical" href="{url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="monyz">
<meta property="og:locale" content="vi_VN">
<meta property="og:url" content="{url}">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{desc}">
<meta property="og:image" content="{BASE}assets/brand/og-image.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Nhân vật monyz vẫy chào cạnh câu: Chia trước cho yên, tiêu sau cho vui.">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#0F5C55">
<link rel="icon" href="{root}assets/brand/favicon.svg" type="image/svg+xml">
<link rel="icon" href="{root}favicon.ico" sizes="48x48">
<link rel="apple-touch-icon" href="{root}assets/brand/apple-touch-icon.png">
<link rel="manifest" href="{root}site.webmanifest">
<link rel="preload" href="{root}assets/fonts/be-vietnam-pro-800.woff" as="font" type="font/woff" crossorigin>
<link rel="stylesheet" href="{root}assets/css/tokens.css">
<link rel="stylesheet" href="{root}assets/css/site.css">
<script src="{root}assets/js/site.js" defer></script>"""


def top(root: str, here: str) -> str:
    cur = ' aria-current="page"'
    links = "\n".join(f'      <a href="{root}{p}"{cur if p == here else ""}>{t}</a>' for p, t in NAV)
    return f"""<a class="skip" href="#main">Bỏ qua, tới nội dung</a>
<header class="top">
  <div class="wrap">
    <a class="logo" href="{root or './'}" aria-label="monyz, về trang chủ"><img src="{root}assets/brand/logo.svg" alt="monyz" width="99" height="36"></a>
    <nav class="nav" id="nav" aria-label="Chính">
{links}
    </nav>
    <a class="btn btn-pri btn-nav" href="{root}cai-dat/">Cài monyz</a>
    <button class="menu-btn" type="button" aria-controls="nav" aria-expanded="false" aria-label="Mở menu">☰</button>
  </div>
</header>"""


def foot(root: str) -> str:
    return f"""<footer class="foot">
  <div class="wrap">
    <a class="logo" href="{root or './'}" aria-label="monyz, về trang chủ"><img src="{root}assets/brand/logo-white.svg" alt="monyz" width="94" height="34"></a>
    <p class="tag">Chia trước cho yên, tiêu sau cho vui</p>
    <ul>
      <li><a href="{root}cai-dat/">Cài đặt</a></li>
      <li><a href="{root}cach-dung/">Cách dùng</a></li>
      <li><a href="{root}hoi-dap/">Hỏi đáp</a></li>
      <li><a href="{root}hoi-dap/#rieng-tu">Riêng tư</a></li>
      <li><a href="{REPO}">GitHub</a></li>
    </ul>
    <p>© 2026 <a href="https://logidata.vn"><b>Logidata</b></a>. Nội dung trang và thương hiệu monyz thuộc Logidata. Mã nguồn theo <a href="{REPO}/blob/main/LICENSE">giấy phép MIT</a>.</p>
    <p class="disc">monyz đưa gợi ý dựa trên số liệu trong sổ của bạn, không phải tư vấn tài chính chuyên nghiệp.</p>
  </div>
</footer>"""


def pages() -> list[Path]:
    return sorted(p for p in SITE.rglob("index.html") if "assets" not in p.relative_to(SITE).parts)


def render(path: Path, text: str) -> str:
    rel = path.parent.relative_to(SITE)
    depth = len(rel.parts)
    root = "../" * depth
    here = (rel.as_posix() + "/") if depth else ""
    title = re.search(r"<title>(.*?)</title>", text, re.S).group(1).strip()
    m = re.search(r'<meta name="description" content="([^"]*)"', text)
    if not m:
        raise SystemExit(f"{path.relative_to(SITE)}: thiếu meta description")
    parts = {"head": head(root, here, title, m.group(1)), "top": top(root, here), "foot": foot(root)}
    for key, body in parts.items():
        pat = re.compile(rf"<!--#{key}-->.*?<!--/{key}-->", re.S)
        if not pat.search(text):
            raise SystemExit(f"{path.relative_to(SITE)}: thiếu <!--#{key}--><!--/{key}-->")
        text = pat.sub(lambda _m: f"<!--#{key}-->\n{body}\n<!--/{key}-->", text, count=1)
    return text


def sitemap(paths: list[Path]) -> str:
    urls = []
    for p in paths:
        rel = p.parent.relative_to(SITE).as_posix()
        urls.append(f"  <url><loc>{BASE}{'' if rel == '.' else rel + '/'}</loc></url>")
    return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + "\n".join(urls) + "\n</urlset>\n"


def main() -> int:
    check = "--check" in sys.argv
    stale = []
    sm = SITE / "sitemap.xml"
    want = sitemap([p for p in pages() if p.parent != SITE / "404"])
    if not sm.exists() or sm.read_text(encoding="utf-8") != want:
        stale.append("sitemap.xml")
        if not check:
            sm.write_text(want, encoding="utf-8", newline="\n")
    for p in pages():
        old = p.read_text(encoding="utf-8")
        new = render(p, old)
        if new != old:
            stale.append(p.relative_to(SITE).as_posix())
            if not check:
                p.write_text(new, encoding="utf-8", newline="\n")
    if check and stale:
        print("Chưa chạy python site/build.py:", ", ".join(stale))
        return 1
    print(("Cần cập nhật: " if check else "Đã ghi: ") + (", ".join(stale) or "không có gì"))
    return 0


if __name__ == "__main__":
    sys.exit(main())
