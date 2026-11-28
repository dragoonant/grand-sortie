"""Contact sheets of pose candidates for picking, and a pick command.

usage: python tools/art/review.py sheet <unit> [<unit> ...]     -> lora/work/art/review-<units>.jpg (rows = seeds, columns = poses)
       python tools/art/review.py pick <unit> <pose>=<seed> ...   copies the chosen candidates to <pose>.png
"""
import os
import sys
import glob
import shutil
from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(__file__))
import jobs  # noqa: E402

W = "lora/work/art/units"


def sheet(units, cell=250):
    rows = []
    for u in units:
        poses = jobs.UNIT_POSES.get(u, [])
        seeds = sorted({int(f.rsplit("-s", 1)[1][:-4]) for f in glob.glob(f"{W}/{u}/*-s*.png")})
        for s in seeds:
            rows.append((u, s, poses))
    width = max(len(r[2]) for r in rows) + 1
    out = Image.new("RGB", (width * cell, len(rows) * (cell + 14)), "white")
    d = ImageDraw.Draw(out)
    for r, (u, s, poses) in enumerate(rows):
        y = r * (cell + 14)
        if os.path.exists(f"{W}/{u}/idle.png"):
            out.paste(Image.open(f"{W}/{u}/idle.png").convert("RGB").resize((cell, cell)), (0, y))
        d.text((4, y + cell), f"{u} idle", fill=(0, 0, 0))
        for i, p in enumerate(poses):
            f = f"{W}/{u}/{p}-s{s}.png"
            if os.path.exists(f):
                out.paste(Image.open(f).convert("RGB").resize((cell, cell)), ((i + 1) * cell, y))
            d.text(((i + 1) * cell + 4, y + cell), f"{p} s{s}", fill=(0, 0, 0))
    name = "lora/work/art/review-" + "-".join(units) + ".jpg"
    out.save(name, quality=86)
    print(name, out.size)


def pick(unit, pairs):
    for pr in pairs:
        pose, seed = pr.split("=")
        shutil.copyfile(f"{W}/{unit}/{pose}-s{seed}.png", f"{W}/{unit}/{pose}.png")
    print(unit, "picked", pairs)


if __name__ == "__main__":
    if sys.argv[1] == "sheet":
        sheet(sys.argv[2:])
    else:
        pick(sys.argv[2], sys.argv[3:])
