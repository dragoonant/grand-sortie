"""A small client for the local image backend (ComfyUI, FLUX.2 klein 4B distilled).

text-to-image and image edit (one or more reference images), with an optional style LoRA.
One job at a time; the backend queues them. Used by the art tools in this folder.
"""
import io
import json
import os
import time
import uuid
import urllib.parse
import urllib.request

C = "http://127.0.0.1:8188"
LORA = os.environ.get("GS_LORA", "gsf1_v1.safetensors")


def _post(path, body):
    req = urllib.request.Request(C + path, data=json.dumps(body).encode(), headers={"content-type": "application/json"})
    return json.loads(urllib.request.urlopen(req, timeout=120).read())


def upload(path_or_image, name=None):
    """Upload a reference image to the backend's input folder; returns the stored name."""
    from PIL import Image
    if isinstance(path_or_image, str):
        data = open(path_or_image, "rb").read()
        name = name or ("gs_" + uuid.uuid4().hex[:10] + os.path.splitext(path_or_image)[1])
    else:
        buf = io.BytesIO()
        path_or_image.save(buf, "PNG")
        data = buf.getvalue()
        name = name or ("gs_" + uuid.uuid4().hex[:10] + ".png")
    boundary = "----gs" + uuid.uuid4().hex
    body = (f"--{boundary}\r\nContent-Disposition: form-data; name=\"image\"; filename=\"{name}\"\r\n"
            f"Content-Type: application/octet-stream\r\n\r\n").encode() + data + (
            f"\r\n--{boundary}\r\nContent-Disposition: form-data; name=\"overwrite\"\r\n\r\ntrue\r\n--{boundary}--\r\n").encode()
    req = urllib.request.Request(C + "/upload/image", data=body, headers={"content-type": f"multipart/form-data; boundary={boundary}"})
    return json.loads(urllib.request.urlopen(req, timeout=120).read())["name"]


def graph(prompt, width=1024, height=1024, seed=1, refs=(), lora=None, strength=1.0, megapixels=1.0, steps=4):
    g = {}

    def n(i, class_type, inputs):
        g[i] = {"class_type": class_type, "inputs": inputs}
        return i

    model = [n("unet", "UNETLoader", {"unet_name": "flux-2-klein-4b.safetensors", "weight_dtype": "default"}), 0]
    if lora and strength > 0:
        model = [n("lora", "LoraLoaderModelOnly", {"model": model, "lora_name": lora, "strength_model": strength}), 0]
    clip = [n("clip", "CLIPLoader", {"clip_name": "qwen_3_4b.safetensors", "type": "flux2", "device": "default"}), 0]
    vae = [n("vae", "VAELoader", {"vae_name": "flux2-vae.safetensors"}), 0]
    n("pos", "CLIPTextEncode", {"text": prompt, "clip": clip})
    n("neg", "ConditioningZeroOut", {"conditioning": ["pos", 0]})
    pos, neg, W, H = ["pos", 0], ["neg", 0], width, height
    for i, name in enumerate(refs):
        n(f"img{i}", "LoadImage", {"image": name})
        n(f"scale{i}", "ImageScaleToTotalPixels", {"image": [f"img{i}", 0], "upscale_method": "lanczos", "megapixels": megapixels, "resolution_steps": 16})
        n(f"enc{i}", "VAEEncode", {"pixels": [f"scale{i}", 0], "vae": vae})
        pos = [n(f"refp{i}", "ReferenceLatent", {"conditioning": pos, "latent": [f"enc{i}", 0]}), 0]
        neg = [n(f"refn{i}", "ReferenceLatent", {"conditioning": neg, "latent": [f"enc{i}", 0]}), 0]
    latent = [n("latent", "EmptyFlux2LatentImage", {"width": W, "height": H, "batch_size": 1}), 0]
    n("guider", "CFGGuider", {"model": model, "positive": pos, "negative": neg, "cfg": 1})
    n("sched", "Flux2Scheduler", {"steps": steps, "width": W, "height": H})
    n("sampler", "KSamplerSelect", {"sampler_name": "euler"})
    n("noise", "RandomNoise", {"noise_seed": seed})
    n("sample", "SamplerCustomAdvanced", {"noise": ["noise", 0], "guider": ["guider", 0], "sampler": ["sampler", 0], "sigmas": ["sched", 0], "latent_image": latent})
    n("decode", "VAEDecode", {"samples": ["sample", 0], "vae": vae})
    n("save", "SaveImage", {"images": ["decode", 0], "filename_prefix": "gs/t"})
    return g


def render(prompt, out_path, **kw):
    """Render one image to out_path (png). kw: width, height, seed, refs (uploaded names), lora, strength."""
    from PIL import Image
    last = None
    for attempt in range(3):
        try:
            j = _post("/prompt", {"prompt": graph(prompt, **kw)})
            if "prompt_id" not in j:
                raise RuntimeError(json.dumps(j)[:600])
            t0 = time.time()
            while True:
                time.sleep(0.6)
                h = json.loads(urllib.request.urlopen(f"{C}/history/{j['prompt_id']}", timeout=60).read()).get(j["prompt_id"])
                if h and (h["status"].get("completed") or h["status"].get("status_str") == "error"):
                    break
                if time.time() - t0 > 300:
                    raise RuntimeError("timed out")
            if h["status"].get("status_str") == "error":
                raise RuntimeError(json.dumps(h["status"].get("messages"))[:800])
            o = h["outputs"]["save"]["images"][0]
            q = urllib.parse.urlencode({"filename": o["filename"], "subfolder": o["subfolder"], "type": "output"})
            data = urllib.request.urlopen(f"{C}/view?{q}", timeout=60).read()
            os.makedirs(os.path.dirname(out_path) or ".", exist_ok=True)
            Image.open(io.BytesIO(data)).convert("RGB").save(out_path)
            return out_path
        except Exception as e:  # a transient file lock on the backend has been seen; retry
            last = e
            time.sleep(2)
    raise RuntimeError(f"render failed for {out_path}: {last}")


def free():
    try:
        _post("/free", {"unload_models": True, "free_memory": True})
    except Exception:
        pass
