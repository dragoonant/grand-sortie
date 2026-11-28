# GRAND SORTIE (working title) PLAN

The only place a decision lives. Rewrite, do not append. Owner decisions carry the owner's words and a
date; every open question has its default written here and work continues on it (rule 20). Rule numbers
refer to the knowledge base `rules.md` (`C:/Claude Code Projects/3d-game-generation`, upstream
`tabletop-kb`). The folder name `srwog-ss` is a codename and never appears in the game or a public repo.

**Status:** kickoff, 2026-11-28. The machine look is set by the owner's sheets and a style LoRA is being trained on them (D11, D19). No game code yet; the scaffold waits for the owner's go (rule 5).

## 1. Decisions
| # | Topic | Decision | Who / when | Source |
|---|---|---|---|---|
| D1 | What it is | An original turn-based tactical RPG of pilots and giant machines, a spiritual successor to the "original generation" style of mecha crossover strategy games. World, cast, machine designs, names, terms, music, art and interface are all our own. We own the genre, not the franchise (rule 29) | owner, 2026-11-28 | "a spiritual successor to the super robot wars original generation series. obviously all original content, not tied to the bandai namco games" |
| D2 | Feature set | Isometric grid strategy, one-shot pilot commands ("spirits"), original machine designs, staged attack scenes, partner attacks, combination attacks, carrier ships, and the rest of the genre's kit: hangar, upgrades, pilot training, story scenes, secrets | owner, 2026-11-28 | "Same style game play, isometric strategy, spirit usage, exciting original mecha designs, wild attacks, partner and combo attacks, carrier ships, all of it." |
| D3 | The bar for battle scenes | They are the product. The September squad roguelite's battle stage is the floor. Direction, grammar, tests and process are in `docs/BATTLE-DIRECTION.md` | owner, 2026-11-28 | "it was pretty good but I need you to step it up by a million for this one. It needs to be your magnum opus." |
| D4 | Platform and stack | Browser. Vite, React, three.js with React Three Fiber, zustand, TypeScript strict, Vitest, Playwright. Configs copied from the newest sibling. The battle director is plain three.js code inside the one persistent canvas | default | KB recipe step 6; hitch recipe part 1 |
| D5 | Battle scenes are 3D | Rigged 3D machines on a lit 3D set, with a drawn 2D layer for cut-ins, title cards and lines. Not sprites | default, follows D3 | `docs/BATTLE-DIRECTION.md` sections 0 and 5 |
| D6 | Machine pipeline | Concept in the neutral rig pose, generated mesh, scripted Blender rig on a shared battle skeleton of about 30 bones, weapons and detachable parts as separate meshes on sockets, poses as data. Extends the route that rigged the 15 hex-game machines and the 16 project-x figures | default | assembly-forge `docs/figures.md`; KB `projects/project-x.md` section 5 |
| D7 | Two tracks from day one | The board (rules engine, isometric client, save) and the scene (rig, director, cutting room) are built side by side on disjoint files and join at the first playable | default | rule 1; rule 13 |
| D8 | Engine contract | Pure `step`, `legalActions` never empty, `query.*` owns every shown number, `view(state, side)`, seeded RNG in the state, plain-JSON state. The engine resolves an exchange; the director only shows it | default | KB recipe section 3 |
| D9 | Spec before code, slice only | `docs/spec/10-rules.md` with rule ids covers the first playable slice, not the whole game. Numbers live in data and are marked *(tune)* | default | rules 2, 6, 30 |
| D10 | Presentation concept | "Tonight's episode": the game presents itself as the broadcast of a robot series that never aired, seen from a carrier's bridge. **Pending the owner's yes** | default, pending Q4 | `docs/presentation-concept.md` |
| D11 | Machine look | The look of the owner's four concept sheets: compact machines about 2.5 to 3 head-heights tall with the head about a third of the height, broad shoulders, large hands and feet, oversized weapons; dark ink outlines, soft painted shading, saturated colour, gold trim, bright highlights, glows on energy parts; one machine on white, front three-quarter view. Answers Q1 | owner, 2026-11-28 | "Here are some concept images I had Gemini make to train a Lora to use for art for this game. Train it for mecha in the game." |
| D12 | Terms | Our own words for the genre's systems. Working set: Fervor (the morale gauge), Resolve (the pilot's command points), Resolve commands (the owner's "spirits"), ace objective (the optional per-stage goal), wing (a partnered pair). The owner can rename any of them in a word | default | rule 29 |
| D13 | Working title | GRAND SORTIE. Storage key `gs-save` (rule 22). Alternatives on file: Zenith Line, Vanguard Requiem, Stellar Remnant Tactics | default, pending Q5 | |
| D14 | Hosting | Private claude.ai Artifact for playtests. A public repo and Pages only when the owner asks. **Pending Q3** | default, pending Q3 | rule 28 |
| D15 | Studios | This PC is the GPU PC. Announce GPU work, one job at a time, free the model after. The owner's instruction to train the LoRA covers that work and its test renders; the general question stays open as Q2 | default, pending Q2 | rules 10, 17 |
| D16 | Sound | Real generated music and voiced lines from the start; no synth score. Voices and themes through ElevenLabs by its CLI onboarding when the owner signs in, the local Audio Studio otherwise. Everything is "not verified by ear" until the owner listens on `sounds.html` | default | rule 9; owner's global instructions of 2026-11-15 |
| D17 | Cost | Sonnet helpers implement systems from exact file lists; the session model writes the spec, directs every scene (storyboards, poses, timing, cuts) and verifies in the browser. About 2.5M tokens per push | default | rule 6 |
| D19 | Machine style LoRA | A style LoRA, trigger `gsf1 style`, trained on the owner's own sheets with the recipe that trained the 16-bit card game's style: ai-toolkit, FLUX.2 klein 4B Base, used on the distilled klein. 23 of the 24 machines; the one closest to a published design is left out. Heads are described in every caption so a prompt can ask for a different head. Machine concepts for the 3D pipeline, cut-ins and illustrations are rendered with it. Only our own art is ever training data | owner, 2026-11-28 (the training); default (the exclusions and settings) | `docs/LORA.md`, `lora/RUNS.md` |
| D18 | Privacy and credit | Credit "evilgouki". No real name, email or home path in anything that can become public. Search before every commit | owner, standing | rule 11 |

## 2. Open questions (each with a default; none blocks work)
| # | Question | Recommended default (in use) | Asked | Answer |
|---|---|---|---|---|
| Q1 | Machine look: which proportions and finish? | (answered) | 2026-11-28, batch 1 | The owner's concept sheets, 2026-11-28: D11 |
| Q2 | May the local studios on this PC be used without asking each time? | Yes for single jobs, announced, one at a time; ask before an overnight batch | 2026-11-28, batch 1 | |
| Q3 | Where do playtests live? | Private Artifact only, no repo yet | 2026-11-28, batch 1 | |
| Q4 | Is "Tonight's episode" the presentation concept? | Yes | not yet asked, batch 2 | |
| Q5 | Title | GRAND SORTIE as the working title | not yet asked, batch 2 | |
| Q6 | Setting and cast | The four source series and the first cast in `docs/GAME-DESIGN.md` section 6, written up as a one-page world doc for the owner to react to | not yet asked, batch 2 | |
| Q7 | Voices | ElevenLabs, one voice per named pilot | not yet asked, batch 2 | |

## 3. Standing rules adopted
Applied without re-asking: 1, 2, 5, 6, 8 to 13, 15, 17, 19 to 30. Rule 3 is adapted: this is an original
work, so there are no real names to carry. Rule 7 is adapted: the house trooper proportions do not bind
machines; the machine look is its own early decision (D11).

## 4. Milestones
Each ends in something the owner can open, with a screenshot (rule 1).

| # | Milestone | Done when | Status | Date | Tokens (actual) |
|---|---|---|---|---|---|
| M0 | Kickoff and scaffold | Build green; this plan, `CLAUDE.md`, `STATUS.md`; the machine style LoRA trained and its comparison sheet in front of the owner; KB entry started | planning done, LoRA v1 in training, scaffold not started | | |
| M1a | Board: slice spec, data, pure engine | `10-rules.md` with ids for the slice; tests by rule id; a golden turn; `sim` and `action-fuzz` clean | | | |
| M1b | Scene: first rig and director | One hero machine and one enemy on the battle skeleton; the director plays a timeline; the cutting room scrubs it; "Pendulum Break" as an animatic | | | |
| M2 | First playable | A small isometric skirmish on a URL: move, attack, respond, Fervor, a few Resolve commands, save and Continue, rules 24 to 27. Every attack opens a directed scene | | | |
| M3 | Showcase | Five sequences with every variant, voiced, with themes and a beat-locked signature. The owner's first dailies | | | |
| M4 | AI | Bench: normal beats random at least 95% | | | |
| M5 | Vertical slice stage | One stage start to end: episode card, story scenes, 5 player machines, 4 enemy types, a boss, a carrier with launch and main gun, a wing, a combination attack, the intermission | | | |
| M6 | Polish | No scene-start hitch; phone tiers; reduced-flash versions; settings; tuning panel | | | |
| M7 | Chapter 1 | 8 to 10 stages, a route split, the second and third series arriving | | | |

## 5. Out of scope for now
Multiplayer. Controller remapping. Localisation. Console builds. A commercial release (the generated
mesh model's licence is non-commercial, so a commercial release would need a different mesh source).
The full campaign beyond chapter 1.

## Sources
Owner messages of 2026-11-28 (quoted in D1 to D3). KB: `rules.md`, `recipe.md`,
`projects/project-x.md`, `projects/iron-basin.md`; tabletop-kb `recipe-scene-start-hitch.md`,
`three-kingdoms-tactics.md`, `virtually-off.md`, `local-ai-studios.md`. Sibling repos read for prior
art: the September squad roguelite (battle stage), assembly-forge (rigged machines), the mecha-girl
tactics proof of concept (scene choreography).
