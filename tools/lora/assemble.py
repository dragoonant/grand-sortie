"""Build the training folder: one 1024 x 1024 image and one caption per machine.

usage: python tools/lora/assemble.py <crops dir> <redraw dir> <captions dir> <out dir>

Each image takes its sharp edges from the redraw and its colours, gradients and glows from the
owner's original: the redraw's low frequencies are swapped for the original's. The ground is then
set back to pure white wherever the redraw left it white.
"""
import sys
import os
import glob
import shutil
import numpy as np
from PIL import Image
from scipy import ndimage

SIGMA = 5.0


def main():
    crops, redraw, caps, out = sys.argv[1:5]
    os.makedirs(out, exist_ok=True)
    n = 0
    for cap in sorted(glob.glob(os.path.join(caps, "*.txt"))):
        name = os.path.splitext(os.path.basename(cap))[0]
        src = Image.open(os.path.join(crops, name + ".png")).convert("RGB").resize((1024, 1024), Image.LANCZOS)
        big = Image.open(os.path.join(redraw, name + ".png")).convert("RGB")
        if big.size != (1024, 1024):
            big = big.resize((1024, 1024), Image.LANCZOS)
        s = np.asarray(src).astype(np.float32)
        b = np.asarray(big).astype(np.float32)
        mix = b - ndimage.gaussian_filter(b, (SIGMA, SIGMA, 0)) + ndimage.gaussian_filter(s, (SIGMA, SIGMA, 0))
        mix = np.clip(mix, 0, 255)
        # pure white ground: where both pictures are near white, a few pixels away from any ink
        ground = (b.min(axis=2) > 243) & (s.min(axis=2) > 225)
        ground = ndimage.binary_erosion(ground, iterations=2)
        mix[ground] = 255
        Image.fromarray(mix.astype(np.uint8)).save(os.path.join(out, name + ".png"))
        shutil.copyfile(cap, os.path.join(out, name + ".txt"))
        n += 1
    print(n, "images in", out)


if __name__ == "__main__":
    main()
