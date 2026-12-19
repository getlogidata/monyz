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

NAV = [
    ("cach-dung/", "Cách dùng"),
    ("hoi-dap/", "Hỏi đáp"),
    ("phat-trien/", "Cho người phát triển"),
]


def head(root: str) -> str:
    return f"""<meta name="theme-color" content="#0F5C55">
<link rel="icon" href="{root}assets/brand/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="{root}assets/brand/apple-touch-icon.png">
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
    <p class="tag">Chia trước cho yên, tiêu sau cho vui.</p>
    <ul>
      <li><a href="{root}cai-dat/">Cài đặt</a></li>
      <li><a href="{root}cach-dung/">Cách dùng</a></li>
      <li><a href="{root}hoi-dap/">Hỏi đáp</a></li>
      <li><a href="{root}hoi-dap/#rieng-tu">Riêng tư</a></li>
      <li><a href="{REPO}">GitHub</a></li>
    </ul>
    <p>Mã nguồn mở, giấy phép MIT. monyz do <b>Logidata</b> phát triển.</p>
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
    parts = {"head": head(root), "top": top(root, here), "foot": foot(root)}
    for key, body in parts.items():
        pat = re.compile(rf"<!--#{key}-->.*?<!--/{key}-->", re.S)
        if not pat.search(text):
            raise SystemExit(f"{path.relative_to(SITE)}: thiếu <!--#{key}--><!--/{key}-->")
        text = pat.sub(lambda _m: f"<!--#{key}-->\n{body}\n<!--/{key}-->", text, count=1)
    return text


def main() -> int:
    check = "--check" in sys.argv
    stale = []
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
