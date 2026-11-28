"""Render validation prompts on the distilled FLUX.2 klein 4B through ComfyUI, with a LoRA at several strengths.

usage: python tools/lora/test.py <lora file in ComfyUI/models/loras, or "none"> <out dir> <strengths, comma list> [seed]

Prompts 1 to 4 are like the training set. Prompts 5 to 12 are held out: machines for this game's own
cast, a rig pose, a carrier and a scene, none of which is in the training set.
"""
import sys
import os
import json
import time
import urllib.request
import urllib.parse

C = "http://127.0.0.1:8188"
T = "gsf1 style, a full-body illustration of one armoured fighting machine, front three-quarter view, standing, plain white background. "
PROMPTS = [
    # like the training set
    T + "A knightly machine in white and gold with red gem inlays, a helmet head with a gold sunburst crown of spikes behind it, and a broad golden sword raised in the right hand.",
    T + "A heavy, barrel-chested machine in rusted dark iron plate with glowing orange seams, a knight-helm head with a slatted visor, and a long sledgehammer with a glowing orange block head.",
    T + "A slim machine in deep purple with gold trim and teal gem lights, a horned head with a pointed mask, wide wings of blade feathers, and a long spear.",
    T + "A round, heavy machine in teal with copper trim, built like a deep-sea diving suit, with a dome helmet head, a turbine in the chest and a three-pronged trident.",
    # held out: this game's own cast
    T + "A lean machine in slate grey and signal orange with white stencil stripes, a flat wedge-shaped head with one wide amber visor band and a short antenna on the left, a cable winch drum on each forearm with a steel anchor head ready to fire, and a folding blade on the right heel.",
    T + "A towering, broad machine in bronze and deep green, a bell-shaped chest with a glowing amber core behind bronze ribs, a crowned head with a single horizontal visor slit, huge round fists, and bronze rings hanging from the shoulders.",
    T + "A graceful machine of pale jade plates grown like bark over a dark frame, a smooth mask head with one vertical eye slit and trailing ribbon antennas, and a long spear whose blade is a broad black ink brush.",
    T + "A plain mass-produced machine in sand yellow and dark grey, a box-shaped head with a single round red lens, a square shield on the left arm and a short carbine in the right hand.",
    T + "An unsettling machine of smooth black glass with no visible joints, a long featureless oval head, six thin arms folded against the body, and pale violet light leaking from hairline cracks.",
    # held out: other framings
    "gsf1 style, a full-body illustration of one armoured fighting machine, front view, standing straight with feet at shoulder width and both empty arms hanging a little away from the body, plain white background. A lean machine in slate grey and signal orange with a flat wedge-shaped head and one wide amber visor band.",
    "gsf1 style, an illustration of one large armoured space warship seen from the front three-quarter view, plain white background. A long grey and navy hull with a flat launch deck along the top, a tall bridge tower at the rear, twin gun turrets along the sides and one very large cannon barrel under the bow.",
    "gsf1 style, an illustration of an armoured fighting machine in crimson and gold leaping forward with a glowing sword swung overhead, speed lines behind it, a ruined city street at sunset in the background.",
]


def post(path, body):
    req = urllib.request.Request(C + path, data=json.dumps(body).encode(), headers={"content-type": "application/json"})
    return json.loads(urllib.request.urlopen(req, timeout=60).read())


def graph(prompt, lora, strength, seed):
    g = {
        "unet": {"class_type": "UNETLoader", "inputs": {"unet_name": "flux-2-klein-4b.safetensors", "weight_dtype": "default"}},
        "clip": {"class_type": "CLIPLoader", "inputs": {"clip_name": "qwen_3_4b.safetensors", "type": "flux2", "device": "default"}},
        "vae": {"class_type": "VAELoader", "inputs": {"vae_name": "flux2-vae.safetensors"}},
        "pos": {"class_type": "CLIPTextEncode", "inputs": {"text": prompt, "clip": ["clip", 0]}},
        "neg": {"class_type": "ConditioningZeroOut", "inputs": {"conditioning": ["pos", 0]}},
        "latent": {"class_type": "EmptyFlux2LatentImage", "inputs": {"width": 1024, "height": 1024, "batch_size": 1}},
        "sched": {"class_type": "Flux2Scheduler", "inputs": {"steps": 4, "width": 1024, "height": 1024}},
        "sampler": {"class_type": "KSamplerSelect", "inputs": {"sampler_name": "euler"}},
        "noise": {"class_type": "RandomNoise", "inputs": {"noise_seed": seed}},
    }
    model = ["unet", 0]
    if lora != "none" and strength > 0:
        g["lora"] = {"class_type": "LoraLoaderModelOnly", "inputs": {"model": model, "lora_name": lora, "strength_model": strength}}
        model = ["lora", 0]
    g["guider"] = {"class_type": "CFGGuider", "inputs": {"model": model, "positive": ["pos", 0], "negative": ["neg", 0], "cfg": 1}}
    g["sample"] = {"class_type": "SamplerCustomAdvanced", "inputs": {"noise": ["noise", 0], "guider": ["guider", 0], "sampler": ["sampler", 0], "sigmas": ["sched", 0], "latent_image": ["latent", 0]}}
    g["decode"] = {"class_type": "VAEDecode", "inputs": {"samples": ["sample", 0], "vae": ["vae", 0]}}
    g["save"] = {"class_type": "SaveImage", "inputs": {"images": ["decode", 0], "filename_prefix": "gsf1test/t"}}
    return g


def main():
    lora, out = sys.argv[1], sys.argv[2]
    strengths = [float(s) for s in sys.argv[3].split(",")]
    seed = int(sys.argv[4]) if len(sys.argv) > 4 else 1234
    os.makedirs(out, exist_ok=True)
    for s in strengths:
        for i, p in enumerate(PROMPTS):
            j = post("/prompt", {"prompt": graph(p, lora, s, seed + i)})
            if "prompt_id" not in j:
                raise SystemExit(json.dumps(j)[:800])
            while True:
                time.sleep(0.7)
                h = json.loads(urllib.request.urlopen(f"{C}/history/{j['prompt_id']}", timeout=60).read()).get(j["prompt_id"])
                if h and (h["status"].get("completed") or h["status"].get("status_str") == "error"):
                    break
            if h["status"].get("status_str") == "error":
                raise SystemExit(json.dumps(h["status"].get("messages"))[:1200])
            o = h["outputs"]["save"]["images"][0]
            q = urllib.parse.urlencode({"filename": o["filename"], "subfolder": o["subfolder"], "type": "output"})
            data = urllib.request.urlopen(f"{C}/view?{q}", timeout=60).read()
            tag = "s" + str(s).replace(".", "")
            with open(os.path.join(out, f"{tag}-{i + 1:02d}.png"), "wb") as f:
                f.write(data)
        print("strength", s, "done", flush=True)


if __name__ == "__main__":
    main()
