"""Cut the owner's concept sheets into one image per machine.

usage: python tools/lora/cut.py <sheets dir> <out dir>

Each sheet is a grid of machines on white: the first four are 3 x 2 with a text label under each, the
fifth (the second LoRA's sheet) is 3 x 3 with no labels. A machine is every ink blob whose centre falls
in its cell, so wings that cross a cell border stay with their owner. Label text (short, wide blobs) is
dropped on the sheets that have it. Each machine is saved on a white square at native size.
"""
import sys
import os
import glob
import hashlib
import numpy as np
from PIL import Image
from scipy import ndimage

# sheet id by file name prefix, in the order the owner sent them: (id, columns, rows, has labels)
SHEETS = {"80cd00f3": ("a", 3, 2, True), "df0d8fa0": ("b", 3, 2, True), "ef287018": ("c", 3, 2, True),
          "c5cf7118": ("d", 3, 2, True), "0c6b0eaa": ("e", 3, 3, False)}


def cut(path, sheet, out):
    sid, COLS, ROWS, labels = sheet
    im = Image.open(path).convert("RGB")
    a = np.asarray(im).astype(np.int16)
    h, w = a.shape[:2]
    ink = (a.min(axis=2) < 232)
    # label letters: small, dark, colourless blobs in the bottom band of a grid row
    chroma = a.max(axis=2) - a.min(axis=2)
    raw, _ = ndimage.label(ink)
    row_h = h / ROWS
    for i, sl in enumerate(ndimage.find_objects(raw), start=1):
        ys, xs = sl
        bh = ys.stop - ys.start
        cy = (ys.start + ys.stop) / 2
        in_band = (cy % row_h) > 0.80 * row_h
        if not labels or not in_band or bh > 0.04 * h:
            continue
        m = raw[sl] == i
        if chroma[sl][m].mean() < 40 and a[sl][m].max(axis=1).mean() < 170:
            ink[sl][m] = False
    # join loose sparks and flames to their machine
    joined = ndimage.binary_dilation(ink, structure=np.ones((5, 9), bool))
    lab, n = ndimage.label(joined)
    boxes = ndimage.find_objects(lab)
    cells = {}
    for i, sl in enumerate(boxes, start=1):
        ys, xs = sl
        bh, bw = ys.stop - ys.start, xs.stop - xs.start
        if bh * bw < 0.0004 * h * w:
            continue  # specks left over from a label or the JPEG
        cy, cx = (ys.start + ys.stop) / 2, (xs.start + xs.stop) / 2
        key = (min(int(cy / (h / ROWS)), ROWS - 1), min(int(cx / (w / COLS)), COLS - 1))
        cells.setdefault(key, []).append(i)
    made = []
    for (r, c), ids in sorted(cells.items()):
        mask = np.isin(lab, ids)
        ys, xs = np.where(mask)
        y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
        crop = np.asarray(im)[y0:y1, x0:x1].copy()
        crop[~mask[y0:y1, x0:x1]] = 255
        ch, cw = crop.shape[:2]
        side = int(max(ch, cw) * 1.10)
        canvas = Image.new("RGB", (side, side), (255, 255, 255))
        canvas.paste(Image.fromarray(crop), ((side - cw) // 2, (side - ch) // 2))
        name = f"{sid}{r * COLS + c + 1:02d}"
        canvas.save(os.path.join(out, name + ".png"))
        made.append((name, cw, ch))
    return made


def main():
    src, out = sys.argv[1], sys.argv[2]
    os.makedirs(out, exist_ok=True)
    for path in sorted(glob.glob(os.path.join(src, "*"))):
        base = os.path.basename(path)
        sheet = next((v for k, v in SHEETS.items() if base.startswith(k)), None)
        if sheet is None:
            continue
        sha = hashlib.sha256(open(path, "rb").read()).hexdigest()
        made = cut(path, sheet, out)
        print(sheet[0], base, sha[:16], [f"{n}:{w}x{h}" for n, w, h in made])


if __name__ == "__main__":
    main()
