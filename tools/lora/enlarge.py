"""Enlarge small crops to about 1 megapixel with a clean redraw on the local Flux Studio (klein, edit mode).

usage: python tools/lora/enlarge.py <crops dir> <out dir> [name ...]

Each crop is first resized to 1024 x 1024 with Lanczos, then sent as the reference of an edit job that
asks for the same picture with crisp lines. One GPU job at a time; the studio queues them.
"""
import sys
import os
import io
import json
import time
import glob
import base64
import urllib.request
from PIL import Image

STUDIO = "http://127.0.0.1:7880"
PROMPT = (
    "Restore this exact illustration at high resolution: remove the blur and compression noise and nothing else. "
    "Keep the original drawing style exactly: the same outlines and line weight, the same shading, weathering and scratches, "
    "the same glows and highlights, the same colours, and every small part, panel line and rivet in the same place. "
    "Do not simplify, flatten or redesign anything. One figure on a plain pure white background, with no text."
)


def call(path, body=None):
    req = urllib.request.Request(STUDIO + path, data=None if body is None else json.dumps(body).encode(),
                                 headers={"content-type": "application/json"})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()


def main():
    src, out = sys.argv[1], sys.argv[2]
    names = sys.argv[3:]
    os.makedirs(out, exist_ok=True)
    files = sorted(glob.glob(os.path.join(src, "*.png")))
    if names:
        files = [f for f in files if os.path.splitext(os.path.basename(f))[0] in names]
    call("/api/settings", {"freeAfter": False})
    for f in files:
        name = os.path.splitext(os.path.basename(f))[0]
        dst = os.path.join(out, name + ".png")
        if os.path.exists(dst):
            continue
        im = Image.open(f).convert("RGB").resize((1024, 1024), Image.LANCZOS)
        buf = io.BytesIO()
        im.save(buf, "PNG")
        url = "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode()
        job = json.loads(call("/api/jobs", {"model": "klein", "mode": "edit", "images": [url], "prompt": PROMPT,
                                            "aspect": "1:1", "megapixels": 1, "batch": 1, "seed": 7}))
        jid = job["id"]
        t0 = time.time()
        while True:
            time.sleep(1.5)
            st = json.loads(call(f"/api/jobs/{jid}"))
            if st.get("status") in ("done", "failed", "cancelled"):
                break
            if time.time() - t0 > 300:
                raise SystemExit(f"{name}: timed out")
        if st["status"] != "done":
            raise SystemExit(f"{name}: {st.get('status')} {str(st)[:400]}")
        data = call(f"/files/{jid}/{st['images'][0]}")
        Image.open(io.BytesIO(data)).convert("RGB").save(dst)
        print(name, Image.open(dst).size, f"{time.time() - t0:.0f}s", flush=True)
    call("/api/settings", {"freeAfter": True})


if __name__ == "__main__":
    main()
