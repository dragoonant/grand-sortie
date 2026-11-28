# LoRA runs

Every run is kept here, including the ones that are not used.

## v1, `gsf1_v1` (2026-11-28)
- **Data:** 23 machines cut from the owner's four Gemini sheets (`SOURCES.csv`; c03 left out), each
  restored to 1024 x 1024 with the owner's colours kept (`docs/LORA.md` section 3), horizontal flip
  (46 latents per bucket). Captions in `captions/`, written by `tools/lora/captions.py`.
- **Settings:** `gsf1_v1.yaml`: FLUX.2-klein-base-4B, ai-toolkit, rank 16 / alpha 16, AdamW 8-bit,
  lr 1e-4, 2000 steps, batch 1, buckets 768 and 1024, 8-bit base and text encoder, low-VRAM, EMA 0.99.
- **Cost on this PC (RTX 5080 16 GB):** 24 restores at about 6 s each. Training about 1.6 to 2.4 s per
  step with 13.8 GB of VRAM in use; a 1024 x 1024 training sample takes 38 s.
- **Status:** paused at step 750 on 2026-11-28 to free the GPU for the playtest's art. Checkpoints kept at 250, 500 and
  750. To be resumed to 2000; the trainer continues from the last checkpoint.
- **Training samples (klein Base, 1024, step 500):** compact proportions, ink outlines and the sheets' finish already
  present on all four prompts, including three machines that are not in the training set.
- **Test on the distilled klein** (`tools/lora/test.py`, 4 steps, cfg 1, 1024 x 1024, seeds 1234 to 1245, strength 1.0).
  `runs/v1-compare.jpg`: top row no LoRA, middle step 500, bottom step 750.
  - **Without the LoRA** the model draws tall, realistically proportioned machines with thin limbs.
  - **With it** every prompt comes back compact, broad-shouldered and outlined, in the sheets' colouring. Step 750 is a
    little rounder and closer to the sheets than step 500.
  - **Heads follow the prompt:** a visor band, a single round lens and a featureless glass head all came back as
    asked, with no forked crest forced onto them.
  - **No copying:** no held-out prompt returned a training machine. The four prompts that describe training machines
    return recognisable relatives, not copies.
  - **Outside the training set:** a carrier ship and an action scene both render in the style, though the ship is less
    stylised than the machines.
  - **Still short of the sheets:** at strength 1.0 the proportions are about 3.3 head-heights against the sheets' 2.5
    to 3, and surface detail is plainer. Strength 1.2 closes most of that gap (used for the playtest's new designs).
- **Use in the playtest (step 750):** five new machine designs and the carrier at strength 1.2 and 1.1; every battle
  pose of all twelve machines as an image edit from its base image at strength 0.9. The owner's own designs keep their
  look across ready, strike, fire, hit, guard and finisher poses (`docs/LORA.md` section 7).
- **Owner's verdict:** pending. Comparison sheet: `runs/v1-compare.jpg`.
