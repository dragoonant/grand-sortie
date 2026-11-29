# Machine style LoRA

A small LoRA that makes the local image model draw machines in the look of the owner's concept sheets.
It teaches a **style**: the drawing, the finish and the compact proportions. The machine itself comes
from the prompt. Decision: `PLAN.md` D11 and D19. Runs and results: `lora/RUNS.md`.

## 1. Where it runs
- This PC (RTX 5080, 16 GB), with the trainer in the `lora-trainer` folder beside the project folders:
  ostris ai-toolkit, the same install that trained the 16-bit card game's style.
- Base model FLUX.2 klein. Trained on the 4B Base weights; used on the distilled klein that the Flux
  Studio runs.
- GPU work is announced, one job at a time. The image studio's model is unloaded before training.
- Nothing trained is committed. Source sheets, crops, the dataset and checkpoints stay in the ignored
  folder `lora/work/`. The repo keeps the tools, captions, config, source ledger and run notes.

## 2. Sources
The owner's own Gemini generations only: four sheets of six machines sent on 2026-11-28, listed with
hashes in `lora/SOURCES.csv`. 24 machines; 23 are used.

**Left out: c03.** Of the 24 it is the closest to a published design: a white body with purple and
orange trim, a forked forehead crest, a faceplate, wing binders and a long rifle. Leaving it out follows
the owner's practice on the last LoRA and `PLAN.md` D1. The owner can put it back with a word.

**Kept on purpose, with their heads described in the caption:** several machines have a forked crest,
a faceplate and paired eye lenses. Naming those parts in the caption ties them to the words, so a
prompt that describes a different head gets a different head.

## 3. Preparing the images
1. `tools/lora/cut.py` cuts each sheet into six machines. A machine is every ink blob whose centre
   falls in its cell, so wings that cross a cell border stay whole. The name labels are removed.
2. The machines are small, 240 to 435 pixels across, so `tools/lora/enlarge.py` has the image studio
   restore each one at 1024 by 1024.
3. The restore sharpens edges but washes the colours and thickens the lines. `tools/lora/assemble.py`
   keeps the restore's fine detail and takes the colours, gradients and glows from the owner's
   original, then sets the ground back to pure white.
4. `tools/lora/sheet.py` makes the contact sheets used to check each step by eye.

## 4. Captions
- `tools/lora/captions.py` holds every caption and writes one text file per image to `lora/captions/`.
- Each starts with the trigger **`gsf1 style`**, then a fixed framing line, then the machine: build,
  head, livery, back unit, weapons, effects.
- The drawing style and the proportions are not described, so the trigger carries them.
- No proper nouns, no names of games, studios or artists, and none of the words on the owner's banned
  list. Machines are described by parts, colours and materials.

## 5. Settings
`lora/gsf1_v1.yaml`: rank 16, alpha 16, AdamW 8-bit, learning rate 1e-4, 2000 steps, batch 1, buckets
768 and 1024, horizontal flip, caption dropout 0.05, base and text encoder quantized to 8-bit, low-VRAM
mode, EMA 0.99. A checkpoint every 250 steps, samples every 500.

## 6. How it is judged
`tools/lora/test.py` renders twelve prompts on the distilled model with fixed seeds, with and without
the LoRA: four like the training set, five machines for this game's own cast, a rig pose, a carrier and
an action scene. Then:
1. **Style:** do the held-out machines look like they belong on the owner's sheets?
2. **No copying:** a held-out prompt must not return a training machine.
3. **Heads follow the prompt:** a described visor band or single lens must not come back as a forked
   crest over a faceplate.
4. **No lettering or logos.**
5. **Checkpoint choice:** the earliest checkpoint that holds the style, to keep prompts in control.
6. **The owner's eye** on the comparison sheet. The verdict goes in `lora/RUNS.md`.

## 7. Using it
- The file is `gsf1_v1.safetensors` (2000 steps) in the image backend's `models/loras` folder. Start every prompt with
  `gsf1 style`. Strength 1.0 to 1.2; 1.2 gives the sheets' proportions on new designs.
- **New designs:** `python tools/art/make.py design <unit> 1 2 3 4 --strength 1.2` from the descriptions in
  `tools/art/jobs.py`, then pick one as the unit's base image.
- **Battle poses:** `python tools/art/make.py poses <unit> --seeds 1,2`. Each pose is an image edit with the unit's
  base image attached and the LoRA at 0.9: "exactly the same machine as in the reference image ... only the pose
  changes", then the pose. This holds a design across ready, strike, fire, hit, guard and finisher poses, for the
  owner's own designs and for new ones.
- **Picking and publishing:** `tools/art/review.py sheet|pick`, then `tools/art/publish.py` removes the white ground,
  keeps all poses of a unit at one scale, measures the feet point and writes `public/assets/` and `manifest.json`.

## 8. Known limits of v1
- Every training image is one standing machine on white, seen from the front three-quarter. Other
  views, action poses, ships and scenes are outside what it has seen.
- 23 images is a small set. If v1 holds the style but repeats the same few silhouettes, v2 adds our own
  picked renders, as the 16-bit card game's v2 and v3 did.

## 9. The second LoRA, `gsf2` (PLAN D27)
- **Why:** the owner found v1's machines too human-like and sent one new sheet (2026-11-28): nine military machines in
  a 3 x 3 grid with no labels. They are heavier and more mechanical than the first four sheets: weathered, scratched
  plates, visor slits and single lenses in place of faces, tracks, claws and walker legs, about two head-heights tall.
- **Sources:** sheet e in `lora/SOURCES.csv`. All nine machines are used. e02, a white, blue and red machine with a
  forked forehead crest, a red chin and wing binders, is the closest of the nine to a published design; it was first
  left out and the owner put it back. Its crest, chin and wing panels are named in its caption so they stay tied to
  those words. The game's own machines still take no known design's crest, colours or outline (`PLAN.md` D1).
- **Preparation:** the same four steps as section 3; `tools/lora/cut.py` knows the 3 x 3 sheet. Work files are in
  `lora/work/crops-v2`, `big-v2` and `dataset-v2`.
- **Captions:** `lora/captions-v2/`, trigger **`gsf2 style`**, written by the same `tools/lora/captions.py`. The stance
  (standing, hovering, crouching, flying) is in each caption because the nine are not all standing.
- **Vivid repaints:** the sheet is mostly muted military paint and the owner wants striking colours (`PLAN.md` D28), so
  `tools/lora/recolour.py` repaints each figure in a saturated livery by image edit, and eight of the repaints train
  beside the originals with their colours in the caption. Check a checkpoint with vivid-livery prompts before use.
- **Settings:** `lora/gsf2_v1.yaml`, the same as v1 with 1500 steps.
- **Judging:** section 6, plus one more test: are the machines read as machines, with no human face or anatomy?
- **Limit:** nine images. If it repeats the nine silhouettes, the next run needs more of the owner's sheets.
