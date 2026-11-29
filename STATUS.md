# GRAND SORTIE (working title) STATUS

Rewrite this file at the end of every milestone; do not append.

**As of:** 2026-11-28, after the owner's first review | **Milestone:** three-episode playtest (PLAN M5), review fixes in progress | **Live:** https://dragoonant.github.io/grand-sortie/

## What works now
| Area | State | Evidence |
|---|---|---|
| Engine | Every rule in `docs/spec/10-rules.md` (movement, phases, attack and response, hit and damage, support, cover, combination and area attacks, Fervor, eleven Resolve commands, abilities, carrier docking and launch, experience, intermission), 46 rulings recorded | `npm test`: 179 tests named by rule id; `sim`: 200 games per stage with no invariant failure; `action-fuzz` clean |
| AI | Enemy policy by stance, a player stand-in for the sim and `?auto` | `bench:ai`: beats random 96 to 100% |
| Balance | Episode 1 100%, episode 2 about 80%, episode 3 about 60% wins for the stand-in player, 8 to 10 turns | `BALANCE.md` (200 games a stage, two seeds) |
| Map view and HUD | Isometric textured map with a mood per stage, every unit inside one tile (D23), portraits that face each other, unit card, action menu, forecast, response prompt, command menu, area aim, threat overlay, hints, phone layout | `npm run e2e`: 10 cases; `docs/screenshots/polish/` |
| Battle scenes | 2D multiplane scenes: 10 template sequences and 9 bespoke ones (Pendulum Break, Crucible Fall, Thousand-Volt Rush, Constellation Rend, Full Burst, Anchor Lash, Anvil Cross, Keel Cannon, Eclipse Waltz), each with full and short cuts and five outcomes; cutting room | 46 scene tests; keyframe strips in `docs/screenshots/scene/strips/`; 60 fps measured on this PC |
| Script | Every story scene, battle line and library entry rewritten in the voice of the genre's English scripts (PLAN D24), from the owner's translation projects as reference; first-mention terms shown in gold. **Third draft: the owner has not read it yet** | `docs/WRITING-STYLE.md`, `src/data/story.ts`, `src/data/lines.ts` |
| Screens | Title, episode card, story player, deploy, eyecatch, results, next-episode preview, intermission (hangar, pilots, briefing, library), ending, settings | `docs/screenshots/screens/` |
| Save and Continue (rule 22) | Autosave after every action, Continue names what it reopens, discard asks, corrupt saves say why | e2e save round trip; intermission purchase survives a reload |
| Whole campaign | Episode 1 through the ending and back to the title, upgrades bought through the hangar | `node tools/playthrough.mjs --seed=2` and `--seed=5`: complete, no console errors |
| Art | 13 machines with battle poses (7 from the owner's sheets, 6 new designs), 14 portraits redrawn in animation style with uniforms and pilot suits and six expressions (PLAN D25; the owner chose the softer style from an audition; a manhwa style run is with the owner for comparison), 3 layered backdrops, 5 story backgrounds, title art, 10 tile textures | `public/assets/manifest.json`; `tools/art/` |
| Audio | 19 music tracks, 71 effect sets, battle voice lines for the new script (272, re-recording in progress), all from the local Audio Studio. **Not verified by ear** | `sounds.html` |
| Style LoRA | `gsf1_v1` trained on the owner's sheets; the playtest's art used the step-750 checkpoint | `lora/RUNS.md`, `lora/runs/v1-compare.jpg` |

## Gates
`npm run typecheck` | `npm test` | `npm run validate:data` | `npm run sim -- --games 100` |
`npm run action-fuzz` | `npm run bench:ai` | `npm run e2e`. Push to `main` runs typecheck, tests and the
build, then deploys to Pages.

## Not verified
- **Nothing has been heard.** Music, effects, voices, the theme takeover and the beat-locked finishers
  are wired and fire without errors, but no person has listened. The sound desk lists every file.
- **No person has played it.** Every flow was driven through the real interface by scripts and judged
  from screenshots. Feel, pacing and difficulty for a human are open.
- Frame rate was measured only on this PC's high-end GPU. Phones were checked for layout, not speed.
- Battle scenes on a phone, touch pinch and pan on the map.
- The presentation concept's side-by-side check against sibling games (rule 21 section 5).

## Known weak spots
- **Machine art is wrong and not yet redone.** The owner: proportions "all wrong", then of a test drawn from a sheet
  figure as reference "a little better. Still too human like". The recipe that holds the sheets' proportions is in
  `docs/LORA.md`; all 13 machines wait for new reference sheets from the owner (PLAN D26).
- Episode 3 is hard without upgrades: the stand-in player loses it on some seeds, and Retry replays the
  same seed, so the same plan loses the same way.
- Paired units sharing a tile are not built (PLAN D22). Support, cover and combination attacks are.
- The enemy AI never asks an ally to cover, and ignores a carrier that has used Slip.
- Pendulum Break's barrier outcome barely shows the field; the Keel Cannon's miss and barrier frames
  have the title card over the impact.
- The combination weapon's "why not usable" text comes from the client, because the engine only says
  the partner is not adjacent.
- Machines drawn fresh by the LoRA stand about 3 head-heights against the sheets' 2.5 to 3.

## Open (the owner's)
| Item | Default in use |
|---|---|
| Battle scenes 2D or 3D (PLAN Q8) | 2D multiplane |
| The owner's sheet designs as playable machines (Q9) | Yes: seven of them are in the playtest |
| Presentation concept "Tonight's episode" (Q4) | In use |
| Title (Q5) | GRAND SORTIE |
| Setting and cast (Q6) | The Longwake, the Titans, the Astral siblings, the League, the Unsung |
| Voices (Q7) | Local Audio Studio; ElevenLabs when the owner signs in |
| LoRA verdict | `lora/runs/v1-compare.jpg` |

## Next
1. The owner reads the new script and looks at the new portraits (episode 1's opening shows both).
2. Redo the machine art when the owner's new reference sheets arrive.
3. The owner listens on `sounds.html`; notes by episode, scene id and beat.
4. A second LoRA run with our own picked renders added, if v1 repeats silhouettes.
5. Paired units, a second route, and chapter 1's remaining episodes (PLAN M7).
