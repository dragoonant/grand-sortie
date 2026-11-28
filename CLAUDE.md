# GRAND SORTIE (working title) - agent orientation

An original 3D tactical RPG of pilots and giant machines by **evilgouki** (never the owner's real name,
email or home path; use `%USERPROFILE%`). A spiritual successor to the "original generation" style of
mecha crossover strategy games: we own the genre, not the franchise. No names, characters, designs,
story, music, art or interface from any published game or show. The folder name is a codename and never
ships.

Knowledge base: `C:/Claude Code Projects/3d-game-generation` (upstream `C:/Claude Code Projects/tabletop-kb`).
Read its `rules.md` first, `recipe.md` for the build order, and `gotchas.md` for the area you touch.

- **Orientation docs:** `PLAN.md` (decisions D#, open questions with defaults, milestones; the only place
  a decision lives), `STATUS.md` (rewrite, never append), `docs/GAME-DESIGN.md`,
  `docs/BATTLE-DIRECTION.md` (the bar and grammar for every battle scene),
  `docs/presentation-concept.md` (rule 21), and `docs/spec/10-rules.md` once it exists (rule ids; the
  spec is the product).
- **The battle scene is the product** (PLAN D3). No attack ships without passing the three tests and the
  process gates in `docs/BATTLE-DIRECTION.md` sections 0 and 14. The session model directs scenes;
  helpers implement systems.
- **Engine contract (frozen once tests exist):** pure `step`; `legalActions` never empty; `query.*` owns
  every number; `view(state, side)`; seeded RNG in the state; plain-JSON state. No DOM, three.js or React
  in `src/engine/`. The engine resolves an exchange; the director only shows it.
- **Every ambiguity** becomes `RULING: <id> | <what we did> | <why>` in the spec; never block on it.
- **Balance changes** need a `sim` or `bench:ai` result (rule 30).
- **Standing rules applied without re-asking:** see `PLAN.md` section 3. In particular: wait for the
  owner's go before building (5), save and Continue from the first playable (22), no text selection on a
  long press (24), tile-only picking (25), preload models with a `Suspense` fallback of `null` (26), the
  mouse map (27), no native tooltips (8), one persistent renderer with warm-up for scenes (hitch recipe).
- **Questions** go to the owner in at most two batches of four, recommended option first; write the
  default into `PLAN.md` and keep building (12, 20).
- **Image prompts** describe machines and people in measurements and materials only. The banned word
  list is KB rule 23 and is not copied into this repo. No known design's crest, colours or outline.
- **Studios:** this PC is the GPU PC. Announce GPU work, one GPU job at a time, never kill node by image
  name, stop the studios when done (10, 17). See `PLAN.md` D15 and Q2 before the first job.
- **ElevenLabs:** only through its CLI onboarding and the official SDK; never open, print or ask for a key.
- **Audio** is "not verified by ear" until the owner listens on `sounds.html` (9).
- **Windows:** forward slashes in paths; check `git status` for stray folders.
- **Before every commit:** search the staged diff for the real name and the home path (it must print
  nothing); commits end with the attribution lines the session provides. Commit only when asked.
- **Update the KB entry** `projects/<game>.md` at the end of every milestone (rule 19).
- Gates, once the scaffold exists: `npm run typecheck`, `npm test`, `npm run validate:data`,
  `npm run sim`, `npm run e2e`.
