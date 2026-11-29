# LoRA runs

Every run is kept here, including the ones that are not used.

## v2, `gsf2_v1` (2026-11-28)
- **Why:** the owner found v1's machines "too human like" and sent a new reference sheet: nine military machines,
  heavier and more mechanical, with weathered plates, visors and single lenses in place of faces (PLAN D26, D27).
- **Data:** 17 images: all 9 machines cut from that one 3 x 3 sheet (`SOURCES.csv`, sheet e), plus 8 vivid repaints of
  them (below), each restored to 1024 x 1024 with the owner's colours kept, horizontal flip. Captions in
  `captions-v2/`, trigger `gsf2 style`. This LoRA is trained on the new sheet only; none of v1's images are in it.
- **Settings:** `gsf2_v1.yaml`: the same as v1 except 1500 steps. A checkpoint every 250 steps.
- **e02:** the white, blue and red machine with a forked crest was first left out as the closest of the nine to a
  published design. The owner: "Put it in." Its crest, chin and wing panels are named in its caption. An eight-image
  run had reached step 770 by then; its checkpoints are kept in `work/output/gsf2_v0_8img` for comparison.
- **Vivid repaints (PLAN D28):** the owner asked for striking colours before training went further. The sheet is
  mostly olive, camouflage, brown, tan and charcoal, so each figure was repainted by image edit in a saturated livery
  (`tools/lora/recolour.py`: crimson, cobalt, scarlet, royal purple, sunflower yellow, sky blue, violet, orange) and
  captioned with its new colours. e02's repaint came out rough and is not used. The repaints are a little flatter
  and more scratched than the originals.
- **Risk:** nine designs is a very small set. Expect it to hold the look but lean on the nine silhouettes; pick the
  earliest checkpoint that holds the style, and add more of the owner's sheets or our own picked renders for a v2 run.
- **Status:** training started 2026-11-28. Results and the owner's verdict go here.

## v1, `gsf1_v1` (2026-11-28)
- **Data:** 23 machines cut from the owner's four Gemini sheets (`SOURCES.csv`; c03 left out), each
  restored to 1024 x 1024 with the owner's colours kept (`docs/LORA.md` section 3), horizontal flip
  (46 latents per bucket). Captions in `captions/`, written by `tools/lora/captions.py`.
- **Settings:** `gsf1_v1.yaml`: FLUX.2-klein-base-4B, ai-toolkit, rank 16 / alpha 16, AdamW 8-bit,
  lr 1e-4, 2000 steps, batch 1, buckets 768 and 1024, 8-bit base and text encoder, low-VRAM, EMA 0.99.
- **Cost on this PC (RTX 5080 16 GB):** 24 restores at about 6 s each. Training about 1.6 to 2.4 s per
  step with 13.8 GB of VRAM in use; a 1024 x 1024 training sample takes 38 s.
- **Status:** complete at 2000 steps. It was paused at step 750 on 2026-11-28 to free the GPU for the playtest's art,
  then resumed the same night; the trainer continued from the last checkpoint. Checkpoints kept every 250 steps.
  `gsf1_v1.safetensors` in the image backend's `models/loras` is the 2000-step file; `gsf1_v1_s750.safetensors` is the
  checkpoint the playtest's art was drawn with.
- **Training samples (klein Base, 1024, step 500):** compact proportions, ink outlines and the sheets' finish already
  present on all four prompts, including three machines that are not in the training set.
- **Test on the distilled klein** (`tools/lora/test.py`, 4 steps, cfg 1, 1024 x 1024, seeds 1234 to 1245, strength 1.0).
  `runs/v1-compare.jpg`, rows top to bottom: no LoRA, step 750, step 1250, step 2000.
  - **Without the LoRA** the model draws tall, realistically proportioned machines with thin limbs.
  - **With it** every prompt comes back compact, broad-shouldered and outlined, in the sheets' colouring.
  - **Step 2000 is the closest to the sheets:** rounder and shorter than 750 and 1250, with more surface ornament,
    layered trim and highlights. No sign of overtraining: backgrounds stay white, no training machine is returned
    for a held-out prompt, and the anatomy holds.
  - **Heads follow the prompt at every step:** a visor band, a single round lens and a featureless glass head all
    came back as asked, with no forked crest forced onto them.
  - **Outside the training set:** a carrier ship and an action scene both render in the style, though the ship is
    less stylised than the machines.
  - **Faults seen:** a held hammer is sometimes doubled (one in each hand) at 2000; proportions at strength 1.0 are
    still a little taller than the sheets, and strength 1.2 closes the gap.
- **Use in the playtest (step 750):** five new machine designs and the carrier at strength 1.2 and 1.1; every battle
  pose of all twelve machines as an image edit from its base image at strength 0.9. The owner's own designs keep their
  look across ready, strike, fire, hit, guard and finisher poses (`docs/LORA.md` section 7).
- **Cost:** 2000 steps took about 75 minutes of training in two sittings on the RTX 5080, slower whenever the browser
  tests shared the GPU.
- **Owner's verdict:** pending. Comparison sheet: `runs/v1-compare.jpg`.
