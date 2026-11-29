# GRAND SORTIE (working title) - agent orientation

An original tactical RPG of pilots and giant machines by **evilgouki** (never the owner's real name,
email or home path; use `%USERPROFILE%`). A spiritual successor to the "original generation" style of
mecha crossover strategy games: we own the genre, not the franchise. No names, characters, designs,
story, music, art or interface from any published game or show. The folder name is a codename and never
ships. Public repo `dragoonant/grand-sortie`; push to `main` runs the gates and deploys to Pages.

Knowledge base: `C:/Claude Code Projects/3d-game-generation` (upstream `C:/Claude Code Projects/tabletop-kb`).
Read its `rules.md` first and `gotchas.md` for the area you touch.

- **Orientation docs:** `PLAN.md` (decisions D#, open questions with defaults, milestones; the only place
  a decision lives), `STATUS.md` (rewrite, never append), `docs/GAME-DESIGN.md`, `docs/BATTLE-DIRECTION.md`
  (the bar and grammar for every battle scene), `docs/SEQUENCES.md` (shot lists), `docs/spec/10-rules.md`
  (rule ids and rulings; the spec is the product), `docs/spec/20-scene.md`, `docs/spec/30-client.md`,
  `docs/presentation-concept.md` (rule 21), `docs/LORA.md`, `BALANCE.md`.
- **Stack:** Vite, TypeScript strict, PixiJS 8 with pixi-filters (map view and battle scenes on one
  persistent canvas), React for HUD and screens, zustand, Howler, Vitest, Playwright.
- **Layout:** `src/engine/` pure rules (`types.ts` is the contract), `src/ai/`, `src/data/` (machines,
  pilots, stages, story, battle lines, tuning), `src/app/` (shell, flow, save, presenter), `src/board/`
  (isometric map), `src/hud/`, `src/screens/`, `src/scene/` (battle scenes: timeline, builder, effects,
  director, `sequences/`), `src/cutting/` (the cutting room), `src/audio/`, `src/soundsdesk/`,
  `tools/` (sim, fuzz, bench, validate-data, `art/`, `audio/`, `lora/`, `shot.mjs`, `playthrough.mjs`).
- **The battle scene is the product** (PLAN D3). No attack ships without the three tests and the
  process gates in `docs/BATTLE-DIRECTION.md` sections 0 and 14. The session model directs scenes
  (storyboards in `docs/SEQUENCES.md`, review of keyframe strips from the cutting room); helpers build.
  A scene is a pure function of time; the engine decides and the director only shows.
- **Engine contract (frozen):** pure `step`; `legalActions` never empty; `query.*` owns every number;
  `view(state, side)`; seeded RNG in the state; plain-JSON state. No DOM, PixiJS or React in
  `src/engine/` or `src/ai/`. Every ambiguity becomes a `RULING:` line in the spec.
- **Balance changes** need a `sim` or `bench:ai` result recorded in `BALANCE.md` (rule 30).
- **Writing lives in data:** story in `src/data/story.ts`, battle lines in `src/data/lines.ts`, never in
  screen or scene code.
- **Art:** machines are drawn with the style LoRA `gsf1` trained on the owner's own sheets
  (`docs/LORA.md`); poses are image edits from each machine's base image; `tools/art/make.py` renders,
  `review.py` picks, `publish.py` writes `public/assets/` and `manifest.json`. People are drawn as Korean manhwa style
  busts, dressed for the job they do (PLAN D25, `PORTRAIT_HEAD` in `tools/art/jobs.py`). Machines are being redrawn from the owner's second
  sheet with the LoRA `gsf2` (PLAN D26, D27), in striking, saturated liveries (D28). Image prompts describe
  machines and people in parts, measurements and materials only. The banned word list is KB rule 23 and
  is not copied into this repo. No known design's crest, colours or outline.
- **Audio:** `tools/audio/gen.py` (local Audio Studio) then `publish`. Everything is "not verified by
  ear" until the owner listens on `sounds.html` (rule 9). ElevenLabs only through its CLI onboarding and
  the official SDK; never open, print or ask for a key.
- **Studios:** this PC is the GPU PC. Announce GPU work, one GPU job at a time, never kill node by image
  name, free the models when done (rules 10, 17).
- **Standing rules applied without re-asking:** see `PLAN.md` section 3. In particular: save and Continue
  (22), no text selection on a long press (24), tile-only picking (25), assets loaded before a stage
  shows (26), no native tooltips and every number from the engine (8).
- **Questions** go to the owner in at most two batches of four, recommended option first; write the
  default into `PLAN.md` and keep building (12, 20).
- **Before every commit:** search the staged diff for the real name and the home path (it must print
  nothing); commits end with the attribution lines the session provides.
- **Gates:** `npm run typecheck`, `npm test`, `npm run validate:data`, `npm run sim -- --games 100`,
  `npm run action-fuzz`, `npm run bench:ai`, `npm run e2e`. In-browser checks: `node tools/shot.mjs`,
  `node tools/playthrough.mjs --seed=2`.
- **Update the KB entry** `projects/grand-sortie.md` at the end of every milestone (rule 19).
