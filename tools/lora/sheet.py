"""Make a labelled contact sheet from a folder of images.

usage: python tools/lora/sheet.py <image dir> <out file> [columns] [cell px] [name filter substring]
"""
import sys
import os
import glob
from PIL import Image, ImageDraw


def main():
    src, out = sys.argv[1], sys.argv[2]
    cols = int(sys.argv[3]) if len(sys.argv) > 3 else 6
    cell = int(sys.argv[4]) if len(sys.argv) > 4 else 320
    flt = sys.argv[5] if len(sys.argv) > 5 else ""
    files = sorted(f for f in glob.glob(os.path.join(src, "*.png")) + glob.glob(os.path.join(src, "*.jpg"))
                   if flt in os.path.basename(f))
    rows = (len(files) + cols - 1) // cols
    sheet = Image.new("RGB", (cols * cell, rows * (cell + 18)), (255, 255, 255))
    d = ImageDraw.Draw(sheet)
    for i, f in enumerate(files):
        im = Image.open(f).convert("RGB")
        im.thumbnail((cell, cell), Image.LANCZOS)
        x, y = (i % cols) * cell, (i // cols) * (cell + 18)
        sheet.paste(im, (x + (cell - im.width) // 2, y + (cell - im.height) // 2))
        d.text((x + 4, y + cell + 2), os.path.splitext(os.path.basename(f))[0], fill=(0, 0, 0))
    sheet.save(out, quality=90)
    print(out, sheet.size, len(files))


if __name__ == "__main__":
    main()
