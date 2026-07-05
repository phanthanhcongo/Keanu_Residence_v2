"""
Update code references for residences images from .jpg/.jpeg/.png to .webp.
Only touches paths that contain '/images/residences/Residence'.
"""
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent  # Keanu-project_v1

TARGETS = [
    ROOT / "keanu-frontend" / "src",
    ROOT / "keanu-backend" / "src",
    ROOT / "keanu-backend" / "prisma",
]

EXTENSIONS = {".ts", ".tsx", ".js", ".jsx", ".json"}

# Match /images/residences/Residence ... .jpg|.jpeg|.png  (in quoted or backtick strings)
PATTERN = re.compile(r"(/images/residences/Residence[^\"'`\n]+?)\.(jpg|jpeg|png)", re.IGNORECASE)


def replace(match: re.Match) -> str:
    return match.group(1) + ".webp"


def main():
    total_files = 0
    total_replacements = 0
    for target in TARGETS:
        if not target.exists():
            continue
        for path in target.rglob("*"):
            if not path.is_file() or path.suffix.lower() not in EXTENSIONS:
                continue
            try:
                text = path.read_text(encoding="utf-8")
            except Exception:
                continue
            new_text, count = PATTERN.subn(replace, text)
            if count > 0:
                path.write_text(new_text, encoding="utf-8")
                rel = path.relative_to(ROOT)
                print(f"  + {rel} ({count} replacements)")
                total_files += 1
                total_replacements += count
    print(f"\nTotal: {total_replacements} replacements in {total_files} files")


if __name__ == "__main__":
    main()
