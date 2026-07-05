"""
Convert all images in public/images/residences/Residence X folders to WebP.
- Preserves original filename, replaces extension with .webp
- Quality 80 (good balance of quality and size)
- Keeps original files for safety; deletion is optional via --delete-originals
"""
import os
import sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent / "public" / "images" / "residences"
QUALITY = 80
SUPPORTED_EXT = {".jpg", ".jpeg", ".png"}
DELETE_ORIGINALS = "--delete-originals" in sys.argv


def human(size_bytes: int) -> str:
    for unit in ("B", "KB", "MB", "GB"):
        if size_bytes < 1024:
            return f"{size_bytes:.2f} {unit}"
        size_bytes /= 1024
    return f"{size_bytes:.2f} TB"


def convert_image(src: Path) -> tuple[int, int, bool]:
    """Returns (original_size, new_size, converted_flag)"""
    dst = src.with_suffix(".webp")
    original_size = src.stat().st_size

    if dst.exists():
        # already converted
        return original_size, dst.stat().st_size, False

    try:
        with Image.open(src) as img:
            # Convert to RGB if needed (PNG with alpha keeps RGBA)
            if img.mode in ("P", "LA"):
                img = img.convert("RGBA" if "A" in img.mode else "RGB")
            save_kwargs = {"quality": QUALITY, "method": 6}
            img.save(dst, "WEBP", **save_kwargs)
        return original_size, dst.stat().st_size, True
    except Exception as e:
        print(f"  ERROR converting {src.name}: {e}")
        if dst.exists():
            dst.unlink()
        return original_size, 0, False


def main():
    if not ROOT.exists():
        print(f"Path not found: {ROOT}")
        sys.exit(1)

    total_original = 0
    total_new = 0
    converted_count = 0
    skipped_count = 0
    deleted_count = 0

    residence_dirs = sorted(
        [d for d in ROOT.iterdir() if d.is_dir() and d.name.startswith("Residence")],
        key=lambda d: int(d.name.split()[-1]) if d.name.split()[-1].isdigit() else 0,
    )

    for d in residence_dirs:
        print(f"\n=== {d.name} ===")
        images = [f for f in d.iterdir() if f.is_file() and f.suffix.lower() in SUPPORTED_EXT]
        for src in sorted(images):
            orig, new, converted = convert_image(src)
            total_original += orig
            if converted:
                converted_count += 1
                total_new += new
                ratio = (1 - new / orig) * 100 if orig else 0
                print(f"  + {src.name} -> .webp  {human(orig)} -> {human(new)}  (-{ratio:.1f}%)")
                if DELETE_ORIGINALS:
                    src.unlink()
                    deleted_count += 1
            else:
                # Existing webp counted at its current size
                if new:
                    total_new += new
                skipped_count += 1
                print(f"  = {src.name} (already converted, skipped)")

    print("\n" + "=" * 60)
    print(f"Converted: {converted_count}")
    print(f"Skipped:   {skipped_count}")
    if DELETE_ORIGINALS:
        print(f"Deleted originals: {deleted_count}")
    print(f"Original total: {human(total_original)}")
    print(f"WebP total:     {human(total_new)}")
    if total_original:
        savings = (1 - total_new / total_original) * 100
        print(f"Savings:        {savings:.1f}%")


if __name__ == "__main__":
    main()
