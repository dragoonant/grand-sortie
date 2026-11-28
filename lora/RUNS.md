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
- **Results:** pending. Filled in when the run and the test renders finish.
- **Owner's verdict:** pending.
