"""Đóng gói skill monyz thành dist/monyz-skill.zip (thư mục monyz/ ở gốc zip) để tải lên Customize → Skills.

    python scripts/build_skill_zip.py            # → dist/monyz-skill.zip
    python scripts/build_skill_zip.py --out x.zip

Chỉ lấy file văn bản của skill (.md, .json); bỏ __pycache__, file ẩn, file tạm. Kiểm SKILL.md có frontmatter
name/description và mọi link tương đối trong skill trỏ tới file có trong gói. Sắp xếp tên + mốc thời gian cố định
để hai lần build cùng nội dung ra cùng một zip.
"""

import argparse
import re
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SKILL_DIR = ROOT / "skill" / "monyz"
ALLOWED = {".md", ".json"}
FIXED_TIME = (2026, 1, 1, 0, 0, 0)
LINK_RE = re.compile(r"\]\(([^)#\s]+)(?:#[^)]*)?\)")


def collect(skill_dir: Path) -> list[Path]:
    files = []
    for p in sorted(skill_dir.rglob("*")):
        rel = p.relative_to(skill_dir)
        if p.is_dir() or any(part.startswith((".", "__")) for part in rel.parts):
            continue
        if p.suffix.lower() not in ALLOWED:
            raise SystemExit(f"Lỗi: file lạ trong skill (chỉ cho {sorted(ALLOWED)}): {rel}")
        files.append(p)
    return files


def check(skill_dir: Path, files: list[Path]) -> None:
    skill_md = skill_dir / "SKILL.md"
    if skill_md not in files:
        raise SystemExit("Lỗi: thiếu SKILL.md")
    text = skill_md.read_text(encoding="utf-8")
    m = re.match(r"^---\n(.*?)\n---\n", text.replace("\r\n", "\n"), re.S)
    if not m or not re.search(r"^name:\s*monyz\s*$", m.group(1), re.M) or not re.search(r"^description:\s*\S", m.group(1), re.M):
        raise SystemExit("Lỗi: SKILL.md thiếu frontmatter name: monyz / description")
    have = {f.resolve() for f in files}
    bad = []
    for f in files:
        if f.suffix != ".md":
            continue
        for target in LINK_RE.findall(f.read_text(encoding="utf-8")):
            if re.match(r"^[a-z]+:", target):  # http:, https:, mailto:
                continue
            if (f.parent / target).resolve() not in have:
                bad.append(f"{f.relative_to(skill_dir)} → {target}")
    if bad:
        raise SystemExit("Lỗi: link tới file không có trong skill:\n  " + "\n  ".join(bad))


def build(out: Path) -> list[str]:
    files = collect(SKILL_DIR)
    check(SKILL_DIR, files)
    out.parent.mkdir(parents=True, exist_ok=True)
    names = []
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        for f in files:
            name = "monyz/" + f.relative_to(SKILL_DIR).as_posix()
            info = zipfile.ZipInfo(name, FIXED_TIME)
            info.compress_type = zipfile.ZIP_DEFLATED
            info.external_attr = 0o644 << 16
            z.writestr(info, f.read_bytes())
            names.append(name)
    return names


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--out", type=Path, default=ROOT / "dist" / "monyz-skill.zip")
    args = ap.parse_args()
    names = build(args.out)
    print(f"OK {args.out} ({len(names)} file)")
    for n in names:
        print("  " + n)
    return 0


if __name__ == "__main__":
    sys.exit(main())
