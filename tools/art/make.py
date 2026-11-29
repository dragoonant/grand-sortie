"""Render the game's art on the local image backend. One GPU job at a time.

usage (from the repo root):
  python tools/art/make.py design <unit> [seed ...]         new machine designs (LoRA), to lora/work/art/designs/
  python tools/art/make.py ship [seed ...]                  carrier designs
  python tools/art/make.py base <unit> <image file>         choose the base (idle) image of a unit
  python tools/art/make.py sheetbase                        bases for machines taken from the owner's sheets
  python tools/art/make.py poses <unit|all> [--seeds 1,2] [--only pose,pose]
  python tools/art/make.py portraits [id ...] [--seeds 1,2]
  python tools/art/make.py exprs [id ...]                   expression edits from the chosen neutral portrait
  python tools/art/make.py backdrops [id ...]
  python tools/art/make.py story [id ...]
Everything lands under lora/work/art/ (ignored by git); tools/art/publish.py turns picks into game files.
"""
import os
import sys
import shutil

sys.path.insert(0, os.path.dirname(__file__))
import comfy  # noqa: E402
import jobs  # noqa: E402

W = "lora/work/art"
LORA = comfy.LORA


def opt(name, default=None):
    for a in sys.argv:
        if a.startswith(f"--{name}="):
            return a.split("=", 1)[1]
    if f"--{name}" in sys.argv:
        i = sys.argv.index(f"--{name}")
        return sys.argv[i + 1]
    return default


def args_after(cmd_index):
    out, skip = [], False
    for a in sys.argv[cmd_index:]:
        if skip:
            skip = False
            continue
        if a.startswith("--"):
            skip = "=" not in a
            continue
        out.append(a)
    return out


def seeds(default):
    s = opt("seeds")
    return [int(x) for x in s.split(",")] if s else default


def design(unit, seed_list):
    for s in seed_list:
        out = f"{W}/designs/{unit}-s{s}.png"
        if not os.path.exists(out):
            comfy.render(jobs.T + jobs.DESIGNS[unit], out, seed=s, lora=LORA, strength=float(opt("strength", "1.0")))
            print(out, flush=True)


def ship(seed_list):
    for s in seed_list:
        out = f"{W}/designs/longwake-s{s}.png"
        if not os.path.exists(out):
            comfy.render(jobs.SHIP, out, width=1536, height=768, seed=s, lora=LORA, strength=float(opt("strength", "1.0")))
            print(out, flush=True)


def base(unit, src):
    os.makedirs(f"{W}/units/{unit}", exist_ok=True)
    shutil.copyfile(src, f"{W}/units/{unit}/idle.png")
    print("base", unit, "<-", src)


def sheetbase():
    for unit, crop in jobs.FROM_SHEETS.items():
        base(unit, f"lora/work/dataset/train/{crop}.png")


def poses(unit, seed_list, only):
    ref = comfy.upload(f"{W}/units/{unit}/idle.png", f"gs_{unit}_idle.png")
    for pose in jobs.UNIT_POSES.get(unit, []):
        if only and pose not in only:
            continue
        text = jobs.POSE_OVERRIDES.get((unit, pose), jobs.POSES[pose])
        for s in seed_list:
            out = f"{W}/units/{unit}/{pose}-s{s}.png"
            if os.path.exists(out):
                continue
            comfy.render(jobs.POSE_HEAD + text + jobs.POSE_TAIL, out, seed=s, refs=[ref], lora=LORA, strength=float(opt("strength", "0.9")))
            print(out, flush=True)


def portraits(ids, seed_list):
    for pid in ids or list(jobs.PILOTS):
        for s in seed_list:
            out = f"{W}/pilots/{pid}/neutral-s{s}.png"
            if not os.path.exists(out):
                comfy.render((jobs.PORTRAIT_HEAD_THING if pid in jobs.THINGS else jobs.PORTRAIT_HEAD) + jobs.PILOTS[pid], out, width=896, height=1024, seed=s)
                print(out, flush=True)


def exprs(ids):
    for pid in ids or list(jobs.PILOT_EXPRS):
        src = f"{W}/pilots/{pid}/neutral.png"
        if not os.path.exists(src):
            print("no chosen neutral for", pid)
            continue
        ref = comfy.upload(src, f"gs_p_{pid}.png")
        for e in jobs.PILOT_EXPRS.get(pid, []):
            out = f"{W}/pilots/{pid}/{e}.png"
            if not os.path.exists(out):
                comfy.render(jobs.EXPR_HEAD + jobs.EXPRS[e] + " Plain white background, no text.", out, seed=11, refs=[ref])
                print(out, flush=True)


def backdrops(ids):
    for bid in ids or list(jobs.BACKDROPS):
        for layer, prompt in jobs.BACKDROPS[bid].items():
            for s in seeds([1, 2]):
                out = f"{W}/backdrops/{bid}/{layer}-s{s}.png"
                if os.path.exists(out):
                    continue
                size = {"sky": (1792, 1008), "far": (1792, 592), "mid": (1792, 592), "ground": (1792, 448)}[layer]
                comfy.render(prompt, out, width=size[0], height=size[1], seed=s)
                print(out, flush=True)


def story(ids):
    for sid in ids or list(jobs.STORY):
        for s in seeds([1, 2]):
            out = f"{W}/story/{sid}-s{s}.png"
            if os.path.exists(out):
                continue
            lora = LORA if sid == "title" else None
            comfy.render(jobs.STORY[sid], out, width=1792, height=1008, seed=s, lora=lora, strength=0.9)
            print(out, flush=True)


def tiles(ids):
    for tid in ids or list(jobs.TILES):
        for s in seeds([1, 2]):
            out = f"{W}/tiles/{tid}-s{s}.png"
            if not os.path.exists(out):
                comfy.render(jobs.TILE.format(what=jobs.TILES[tid]), out, width=768, height=768, seed=s)
                print(out, flush=True)


def main():
    cmd = sys.argv[1]
    rest = args_after(2)
    if cmd == "design":
        design(rest[0], [int(x) for x in rest[1:]] or [1, 2, 3, 4])
    elif cmd == "ship":
        ship([int(x) for x in rest] or [1, 2, 3, 4])
    elif cmd == "base":
        base(rest[0], rest[1])
    elif cmd == "sheetbase":
        sheetbase()
    elif cmd == "poses":
        only = opt("only")
        units = list(jobs.UNIT_POSES) if rest[0] == "all" else rest
        for u in units:
            poses(u, seeds([1, 2]), only.split(",") if only else None)
    elif cmd == "portraits":
        portraits(rest, seeds([1, 2]))
    elif cmd == "exprs":
        exprs(rest)
    elif cmd == "backdrops":
        backdrops(rest)
    elif cmd == "story":
        story(rest)
    elif cmd == "tiles":
        tiles(rest)
    else:
        raise SystemExit(__doc__)


if __name__ == "__main__":
    main()
