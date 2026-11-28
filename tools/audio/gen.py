"""Generate music, effects and voice lines on the local Audio Studio (port 7890), then level and encode them.

usage (from the repo root; needs ffmpeg):
  python tools/audio/gen.py music|sfx|voice|all [--only id,id] [--force]
  python tools/audio/gen.py publish            level + encode everything found and write tools/audio/audio-manifest.json

Sources: tools/audio/sounds.json (music and effects, with prompts) and tools/audio/lines.json (voice lines, written
by `npx tsx tools/audio/dump-lines.ts`). Masters go to audio-masters/ (ignored by git). One GPU job at a time.
Everything made here is "not verified by ear" until the owner listens on sounds.html.
"""
import json
import os
import re
import subprocess
import sys
import time
import urllib.request

BASE = "http://127.0.0.1:7890"
MASTERS = "audio-masters"
PUB = "public/assets/audio"
TARGET = {"music": -20.0, "sfx": -15.0, "voice": -15.0}   # integrated loudness, LUFS


def http(method, route, body=None, raw=False, timeout=60):
    req = urllib.request.Request(BASE + route, method=method, data=None if body is None else json.dumps(body).encode(),
                                 headers={"content-type": "application/json"})
    data = urllib.request.urlopen(req, timeout=timeout).read()
    return data if raw else json.loads(data or b"{}")


def seed_of(s):
    h = 2166136261
    for ch in s:
        h = ((h ^ ord(ch)) * 16777619) & 0xFFFFFFFF
    return h % 2147483647


def run_job(body, want, tries=4):
    """One job with retries: the studio's output folder is sometimes locked for a moment (EPERM)."""
    last = None
    for _ in range(tries):
        try:
            return _run_job(body, want)
        except Exception as e:
            last = e
            time.sleep(3)
    raise last


def _run_job(body, want):
    job = http("POST", "/api/jobs", body)
    jid = job.get("id") or job.get("jobId")
    t0 = time.time()
    while True:
        time.sleep(2)
        st = http("GET", f"/api/jobs/{jid}")
        s = str(st.get("status", "")).lower()
        if s in ("done", "completed", "complete", "finished"):
            break
        if s in ("failed", "error", "cancelled", "canceled"):
            raise RuntimeError(f"job {jid} {s}: {str(st.get('error', ''))[:300]}")
        if time.time() - t0 > 900:
            raise RuntimeError(f"job {jid} timed out")
    names = []
    for key in ("audios", "files", "outputs", "audio"):
        v = st.get(key)
        if isinstance(v, list) and v:
            names = [str(x if isinstance(x, str) else x.get("name") or x.get("file") or "").replace("\\", "/").split("/")[-1] for x in v]
            names = [n for n in names if n]
            break
    out = []
    for n in names[:want]:
        out.append((n, http("GET", f"/files/{jid}/{n}", raw=True, timeout=180)))
    return out


def loudness(path):
    r = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", path, "-af", "ebur128=peak=true", "-f", "null", "-"],
                       capture_output=True, text=True)
    m = re.findall(r"I:\s+(-?[\d.]+) LUFS", r.stderr)
    return float(m[-1]) if m else float("-inf")


def only_set():
    for i, a in enumerate(sys.argv):
        if a == "--only":
            return set(sys.argv[i + 1].split(","))
    return None


def gen_music(sounds, only, force):
    for m in sounds["music"]:
        dst = f"{MASTERS}/music/{m['id']}.flac"
        if (only and m["id"] not in only) or (os.path.exists(dst) and not force):
            continue
        body = {"mode": "music", "prompt": m["prompt"], "lyrics": "[Instrumental]", "duration": m["duration"], "steps": 8,
                "bpm": m["bpm"], "key": m.get("key", "D minor"), "timesig": "4", "language": "en", "batch": 1, "seed": seed_of(m["id"])}
        files = run_job(body, 1)
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        open(dst, "wb").write(files[0][1])
        print("music", m["id"], f"{loudness(dst):.1f} LUFS", flush=True)


def gen_sfx(sounds, only, force):
    for s in sounds["sfx"]:
        dst0 = f"{MASTERS}/sfx/{s['id']}.take1.flac"
        if (only and s["id"] not in only) or (os.path.exists(dst0) and not force):
            continue
        body = {"mode": "sfx", "prompt": s["prompt"], "negative": s.get("negative", "music, melody, voices, speech"),
                "seconds": s["seconds"], "steps": 50, "guidance": 5, "batch": 2, "seed": seed_of(s["id"])}
        files = run_job(body, 2)
        os.makedirs(os.path.dirname(dst0), exist_ok=True)
        for i, (_, data) in enumerate(files):
            open(f"{MASTERS}/sfx/{s['id']}.take{i + 1}.flac", "wb").write(data)
        print("sfx", s["id"], [f"{loudness(f'{MASTERS}/sfx/{s['id']}.take{i + 1}.flac'):.1f}" for i in range(len(files))], flush=True)


def gen_voice(sounds, only, force):
    lines = json.load(open("tools/audio/lines.json", encoding="utf-8"))
    voices = sounds["voices"]
    for pilot, table in lines.items():
        v = voices.get(pilot)
        if not v or (only and pilot not in only):
            continue
        for key, text in table.items():
            dst = f"{MASTERS}/voice/{pilot}/{key}.wav"
            if os.path.exists(dst) and not force:
                continue
            body = {"mode": "voice", "model": "qwen-design", "text": text, "language": "English", "instruct": v["instruct"],
                    "temperature": 0.8, "seed": seed_of(pilot)}
            try:
                files = run_job(body, 1)
            except Exception as e:
                print("voice FAILED", pilot, key, e, flush=True)
                continue
            os.makedirs(os.path.dirname(dst), exist_ok=True)
            open(dst, "wb").write(files[0][1])
            print("voice", pilot, key, flush=True)


def encode(src, dst, kind, trim=True, fade_out=0.0):
    lufs = loudness(src)
    if lufs < -50:
        return None
    gain = TARGET[kind] - lufs
    chain = []
    if trim and kind != "music":
        chain.append("silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.01")
        chain.append("areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.03,areverse")
    chain.append(f"volume={gain:.2f}dB")
    chain.append("alimiter=limit=0.89:level=false")
    if kind == "music":
        chain.append("afade=t=in:d=0.02")
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    args = ["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-i", src, "-af", ",".join(chain), "-ar", "44100"]
    args += (["-ac", "2", "-b:a", "128k"] if kind == "music" else ["-ac", "1", "-b:a", "96k"])
    subprocess.run(args + [dst], check=True)
    return lufs


def publish(sounds):
    man = {"music": {}, "sfx": {}, "voice": {}}
    report = []
    for m in sounds["music"]:
        src = f"{MASTERS}/music/{m['id']}.flac"
        if os.path.exists(src):
            l = encode(src, f"{PUB}/music/{m['id']}.mp3", "music")
            if l is None:
                report.append(f"music {m['id']}: near silent, not published")
                continue
            e = {"file": f"audio/music/{m['id']}.mp3", "bpm": m["bpm"]}
            if "entry" in m:
                e["entry"] = m["entry"]
            man["music"][m["id"]] = e
    for s in sounds["sfx"]:
        files = []
        for i in (1, 2):
            src = f"{MASTERS}/sfx/{s['id']}.take{i}.flac"
            if os.path.exists(src):
                dst = f"{PUB}/sfx/{s['id']}-{i}.mp3"
                l = encode(src, dst, "sfx")
                if l is not None:
                    files.append(f"audio/sfx/{s['id']}-{i}.mp3")
        if files:
            man["sfx"][s["id"]] = {"files": files, "vol": s.get("vol", 1)}
        else:
            report.append(f"sfx {s['id']}: no usable take")
    vroot = f"{MASTERS}/voice"
    if os.path.isdir(vroot):
        for pilot in sorted(os.listdir(vroot)):
            for f in sorted(os.listdir(f"{vroot}/{pilot}")):
                key = os.path.splitext(f)[0]
                l = encode(f"{vroot}/{pilot}/{f}", f"{PUB}/voice/{pilot}/{key}.mp3", "voice")
                if l is not None:
                    man["voice"].setdefault(pilot, {})[key] = f"audio/voice/{pilot}/{key}.mp3"
                else:
                    report.append(f"voice {pilot}/{key}: near silent")
    json.dump(man, open("tools/audio/audio-manifest.json", "w", encoding="utf-8"), indent=1)
    print("published:", len(man["music"]), "music,", len(man["sfx"]), "sfx sets,", sum(len(v) for v in man["voice"].values()), "voice lines")
    for r in report:
        print("  !", r)


def main():
    cmd = sys.argv[1]
    sounds = json.load(open("tools/audio/sounds.json", encoding="utf-8"))
    only, force = only_set(), "--force" in sys.argv
    if cmd in ("music", "all"):
        gen_music(sounds, only, force)
    if cmd in ("sfx", "all"):
        gen_sfx(sounds, only, force)
    if cmd in ("voice", "all"):
        gen_voice(sounds, only, force)
    if cmd == "publish":
        publish(sounds)


if __name__ == "__main__":
    main()
