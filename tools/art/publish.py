"""Turn picked art under lora/work/art/ into game files under public/assets/ and write manifest.json.

usage: python tools/art/publish.py [units] [pilots] [backdrops] [story] [manifest]   (no argument = everything)

- Machines: white ground removed, every pose of a unit kept at one common scale, feet point measured.
- Portraits: white ground removed.
- Backdrop strips (far, mid): white ground removed. Sky and ground stay opaque.
Per-unit settings (facing, poses to mirror, sockets) live in tools/art/units.json.
"""
import json
import os
import sys
import glob
import numpy as np
from PIL import Image
from scipy import ndimage

SRC = "lora/work/art"
OUT = "public/assets"
UNIT_IDLE_PX = {"S": 520, "M": 640, "L": 760, "XL": 760}   # idle height in the published file, by size class
SIZES = {"halyard": "M", "goliath": "M", "longwake": "XL", "volcanic": "L", "galvan": "L", "chimera": "M", "lancet": "M",
         "ballast": "M", "wasp": "S", "quake": "L", "phantom": "M", "shard": "S", "drago": "L"}


def cutout(im, tol=236, keep_enclosed=False):
    """Alpha from a white ground: everything near-white that connects to the border, plus large enclosed
    pure-white pockets (the gaps between limbs), becomes transparent. Edges are feathered by one pixel."""
    a = np.asarray(im.convert("RGB")).astype(np.int16)
    h, w = a.shape[:2]
    near = a.min(axis=2) >= tol
    lab, n = ndimage.label(near)
    border = set(lab[0, :]) | set(lab[-1, :]) | set(lab[:, 0]) | set(lab[:, -1])
    border.discard(0)
    bg = np.isin(lab, list(border))
    if not keep_enclosed:
        pure = a.min(axis=2) >= 250
        plab, pn = ndimage.label(pure & ~bg)
        if pn:
            areas = ndimage.sum(np.ones_like(plab), plab, index=np.arange(1, pn + 1))
            big = [i + 1 for i, ar in enumerate(areas) if ar > 0.0012 * h * w]
            bg |= np.isin(plab, big)
    bg = ndimage.binary_dilation(bg, iterations=1)       # eat the pale fringe
    alpha = np.where(bg, 0, 255).astype(np.float32)
    alpha = ndimage.gaussian_filter(alpha, 0.8)
    out = np.dstack([a.astype(np.uint8), alpha.clip(0, 255).astype(np.uint8)])
    return Image.fromarray(out, "RGBA")


def bbox(im):
    al = np.asarray(im)[:, :, 3] > 24
    ys, xs = np.where(al)
    return xs.min(), ys.min(), xs.max() + 1, ys.max() + 1


def feet_point(im):
    al = np.asarray(im)[:, :, 3] > 24
    h = al.shape[0]
    ys, xs = np.where(al)
    low = ys > ys.max() - max(4, int(0.06 * (ys.max() - ys.min())))
    return int(round(xs[low].mean())), int(ys.max())


def load_cfg():
    p = "tools/art/units.json"
    return json.load(open(p, encoding="utf-8")) if os.path.exists(p) else {}


def publish_units(manifest):
    cfg = load_cfg()
    for d in sorted(glob.glob(f"{SRC}/units/*")):
        unit = os.path.basename(d)
        if not os.path.exists(f"{d}/idle.png"):
            continue
        ucfg = cfg.get(unit, {})
        os.makedirs(f"{OUT}/units/{unit}", exist_ok=True)
        idle = cutout(Image.open(f"{d}/idle.png"))
        x0, y0, x1, y1 = bbox(idle)
        k = UNIT_IDLE_PX[SIZES.get(unit, "M")] / (y1 - y0)
        if unit == "longwake":
            k = 1800 / (x1 - x0)
        poses = {}
        for f in sorted(glob.glob(f"{d}/*.png")):
            pose = os.path.splitext(os.path.basename(f))[0]
            if "-s" in pose or pose == "map":
                continue                                   # unpicked candidates; map.png is the map icon, not a pose
            im = idle if pose == "idle" else cutout(Image.open(f))
            if pose in ucfg.get("flip", []):
                im = im.transpose(Image.FLIP_LEFT_RIGHT)
            bx0, by0, bx1, by1 = bbox(im)
            im = im.crop((max(0, bx0 - 4), max(0, by0 - 4), min(im.width, bx1 + 4), min(im.height, by1 + 4)))
            im = im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS)
            fx, fy = feet_point(im)
            im.save(f"{OUT}/units/{unit}/{pose}.webp", quality=90, method=6)
            entry = {"file": f"units/{unit}/{pose}.webp", "w": im.width, "h": im.height, "feet": [fx, fy]}
            socks = ucfg.get("sockets", {}).get(pose)
            if socks:                                        # given as fractions of the pose box
                entry["sockets"] = {n: [round(v[0] * im.width), round(v[1] * im.height)] for n, v in socks.items()}
            poses[pose] = entry
        # The map icon: a compact drawing when the unit has one (map.png), else the idle pose. It must fit one tile.
        if os.path.exists(f"{d}/map.png"):
            icon = cutout(Image.open(f"{d}/map.png"))
            ix0, iy0, ix1, iy1 = bbox(icon)
            icon = icon.crop((ix0, iy0, ix1, iy1))
        else:
            icon = Image.open(f"{OUT}/units/{unit}/idle.webp")
        s = min(256 / icon.height, 320 / icon.width)
        icon = icon.resize((max(1, round(icon.width * s)), max(1, round(icon.height * s))), Image.LANCZOS)
        icon.save(f"{OUT}/units/{unit}/icon.webp", quality=90, method=6)
        manifest["units"][unit] = {"faces": ucfg.get("faces", "left"), "poses": poses, "icon": f"units/{unit}/icon.webp"}
        print("unit", unit, sorted(poses))


def publish_pilots(manifest):
    for d in sorted(glob.glob(f"{SRC}/pilots/*")):
        pid = os.path.basename(d)
        exprs = {}
        for f in sorted(glob.glob(f"{d}/*.png")):
            e = os.path.splitext(os.path.basename(f))[0]
            if "-s" in e:
                continue
            im = cutout(Image.open(f), keep_enclosed=True)
            s = 640 / im.height
            im = im.resize((round(im.width * s), 640), Image.LANCZOS)
            os.makedirs(f"{OUT}/pilots/{pid}", exist_ok=True)
            im.save(f"{OUT}/pilots/{pid}/{e}.webp", quality=88, method=6)
            exprs[e] = f"pilots/{pid}/{e}.webp"
        if exprs:
            manifest["pilots"][pid] = {"exprs": exprs}
            print("pilot", pid, sorted(exprs))


def publish_backdrops(manifest):
    cfg = load_cfg().get("_backdrops", {})
    for d in sorted(glob.glob(f"{SRC}/backdrops/*")):
        bid = os.path.basename(d)
        layers = []
        os.makedirs(f"{OUT}/backdrops/{bid}", exist_ok=True)
        for layer in ["sky", "far", "mid", "ground"]:
            f = f"{d}/{layer}.png"
            if not os.path.exists(f):
                continue
            im = Image.open(f).convert("RGB")
            if layer == "ground":                              # keep only the surface below the painted horizon
                top = load_cfg().get(bid, {}).get("groundTop", 0.5)
                im = im.crop((0, int(im.height * top), im.width, im.height))
            if layer in ("far", "mid"):
                im = cutout(im, tol=240, keep_enclosed=False)
                x0, y0, x1, y1 = bbox(im)
                im = im.crop((0, max(0, y0 - 2), im.width, y1))
            im.save(f"{OUT}/backdrops/{bid}/{layer}.webp", quality=86, method=6)
            lc = cfg.get(layer, {})
            layers.append({"file": f"backdrops/{bid}/{layer}.webp", "layer": layer, "y": lc.get("y", 0), "scale": lc.get("scale", 1), "tileX": True})
        b = load_cfg().get(bid, {})
        manifest["backdrops"][bid] = {"layers": layers, "groundColor": b.get("groundColor", "#20242c"), "ambient": b.get("ambient", "#ffffff")}
        print("backdrop", bid, [l["layer"] for l in layers])


def publish_story(manifest):
    os.makedirs(f"{OUT}/story", exist_ok=True)
    for f in sorted(glob.glob(f"{SRC}/story/*.png")):
        sid = os.path.splitext(os.path.basename(f))[0]
        if "-s" in sid:
            continue
        im = Image.open(f).convert("RGB").resize((1600, 900), Image.LANCZOS)
        im.save(f"{OUT}/story/{sid}.webp", quality=84, method=6)
        if sid == "title":
            manifest["ui"]["title"] = f"story/{sid}.webp"
        else:
            manifest["story"][sid] = f"story/{sid}.webp"
        print("story", sid)


def publish_tiles(manifest):
    """Square tile textures: flattened (uneven lighting divided out), made seamless, 256 px."""
    os.makedirs(f"{OUT}/tiles", exist_ok=True)
    for f in sorted(glob.glob(f"{SRC}/tiles/*.png")):
        tid = os.path.splitext(os.path.basename(f))[0]
        if "-s" in tid:
            continue
        a = np.asarray(Image.open(f).convert("RGB").resize((512, 512), Image.LANCZOS)).astype(np.float32)
        low = ndimage.gaussian_filter(a, (90, 90, 0))
        a = np.clip(a / np.maximum(low, 1) * low.mean(axis=(0, 1)), 0, 255)       # flatten
        half = np.roll(a, (256, 256), axis=(0, 1))                                 # blend with the half-offset copy toward the edges
        yy, xx = np.mgrid[0:512, 0:512]
        w = np.clip(np.maximum(np.abs(yy - 255.5), np.abs(xx - 255.5)) / 255.5 * 2.2 - 1.0, 0, 1)[..., None]
        a = a * (1 - w) + half * w
        Image.fromarray(a.astype(np.uint8)).resize((256, 256), Image.LANCZOS).save(f"{OUT}/tiles/{tid}.webp", quality=88, method=6)
        manifest["tiles"][tid] = f"tiles/{tid}.webp"
        print("tile", tid)


def main():
    what = set(sys.argv[1:]) or {"units", "pilots", "backdrops", "story", "tiles"}
    mp = f"{OUT}/manifest.json"
    manifest = {"units": {}, "pilots": {}, "backdrops": {}, "tiles": {}, "ui": {}, "story": {}, "audio": {"music": {}, "sfx": {}, "voice": {}}}
    if os.path.exists(mp):
        manifest.update(json.load(open(mp, encoding="utf-8")))
    os.makedirs(OUT, exist_ok=True)
    if "units" in what:
        publish_units(manifest)
    if "pilots" in what:
        publish_pilots(manifest)
    if "backdrops" in what:
        publish_backdrops(manifest)
    if "story" in what:
        publish_story(manifest)
    if "tiles" in what:
        publish_tiles(manifest)
    ap = "tools/audio/audio-manifest.json"
    if os.path.exists(ap):
        manifest["audio"] = json.load(open(ap, encoding="utf-8"))
    json.dump(manifest, open(mp, "w", encoding="utf-8"), indent=1)
    print("manifest written:", {k: len(v) for k, v in manifest.items() if isinstance(v, dict)})


if __name__ == "__main__":
    main()
