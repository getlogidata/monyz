"""Sinh apps_script/library/MascotSvg.gs từ SVG + PNG nhân vật trong site/assets/brand (nguồn: make_brand.py).

    python scripts/gen_mascot_gs.py           # ghi lại file
    python scripts/gen_mascot_gs.py --check   # chỉ kiểm file đang khớp SVG (thoát 1 nếu lệch)

Hộp thoại và Dashboard HTML nhúng thẳng SVG này nên không phụ thuộc mạng. Không sửa tay MascotSvg.gs.
"""

import base64
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BRAND = ROOT / "site" / "assets" / "brand"
OUT = ROOT / "apps_script" / "library" / "MascotSvg.gs"
POSES = ["chao", "nghi", "nhac", "vui"]


def svg_for(pose):
    s = (BRAND / f"monyz-{pose}.svg").read_text(encoding="utf-8").strip()
    s = re.sub(r"<title>.*?</title>", "", s)            # tên hiện bằng aria-label của nơi nhúng
    s = re.sub(r' width="\d+" height="\d+"', "", s)      # nơi nhúng tự đặt cỡ
    s = s.replace(' role="img"', "").replace(re.search(r' aria-label="[^"]*"', s).group(0), ' aria-hidden="true"')
    return s


def render():
    body = ",\n".join(f"  {p}: {json.dumps(svg_for(p), ensure_ascii=False)}" for p in POSES)
    png = ",\n".join(f"  {p}: \"data:image/png;base64,{base64.b64encode((BRAND / f'monyz-{p}.png').read_bytes()).decode()}\""
                     for p in POSES)
    return ("// Sinh bởi scripts/gen_mascot_gs.py từ site/assets/brand/monyz-*.svg / .png. Không sửa tay.\n"
            "// SVG nhân vật monyz cho hộp thoại và Dashboard HTML (nhúng thẳng, không tải mạng).\n"
            f"var MONYZ_MASCOT_SVG = {{\n{body}\n}};\n\n"
            "// PNG (data URL) cho ảnh trong ô tab Dashboard: lưu trong sổ, không gọi URL ngoài\n"
            "// (=IMAGE(url) làm Google hiện cảnh báo \"trying to send and receive data from external parties\").\n"
            f"var MONYZ_MASCOT_PNG = {{\n{png}\n}};\n")


if __name__ == "__main__":
    text = render()
    if "--check" in sys.argv:
        ok = OUT.exists() and OUT.read_text(encoding="utf-8").replace("\r\n", "\n") == text  # git Windows có thể đổi CRLF
        print("MascotSvg.gs khớp SVG" if ok else "MascotSvg.gs lệch: chạy python scripts/gen_mascot_gs.py")
        sys.exit(0 if ok else 1)
    OUT.write_text(text, encoding="utf-8", newline="\n")
    print(f"đã ghi {OUT.relative_to(ROOT)} ({len(text)} ký tự)")
