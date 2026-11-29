# GRAND SORTIE (working title) PLAN

The only place a decision lives. Rewrite, do not append. Owner decisions carry the owner's words and a
date; every open question has its default written here and work continues on it (rule 20). Rule numbers
refer to the knowledge base `rules.md` (`C:/Claude Code Projects/3d-game-generation`, upstream
`tabletop-kb`). The folder name `srwog-ss` is a codename and never appears in the game or a public repo.

**Status:** the three-episode playtest is live (2026-11-28). The owner's first verdict: "Not a bad first try, but not a magnum opus yet." Working through the owner's notes, starting with the map (D23).

## 1. Decisions
| # | Topic | Decision | Who / when | Source |
|---|---|---|---|---|
| D1 | What it is | An original turn-based tactical RPG of pilots and giant machines, a spiritual successor to the "original generation" style of mecha crossover strategy games. World, cast, machine designs, names, terms, music, art and interface are all our own. We own the genre, not the franchise (rule 29) | owner, 2026-11-28 | "a spiritual successor to the super robot wars original generation series. obviously all original content, not tied to the bandai namco games" |
| D2 | Feature set | Isometric grid strategy, one-shot pilot commands ("spirits"), original machine designs, staged attack scenes, partner attacks, combination attacks, carrier ships, and the rest of the genre's kit: hangar, upgrades, pilot training, story scenes, secrets | owner, 2026-11-28 | "Same style game play, isometric strategy, spirit usage, exciting original mecha designs, wild attacks, partner and combo attacks, carrier ships, all of it." |
| D3 | The bar for battle scenes | They are the product. The September squad roguelite's battle stage is the floor. Direction, grammar, tests and process are in `docs/BATTLE-DIRECTION.md` | owner, 2026-11-28 | "it was pretty good but I need you to step it up by a million for this one. It needs to be your magnum opus." |
| D4 | Platform and stack | Browser. Vite, React (menus and HUD), PixiJS 8 with pixi-filters (map view and battle scenes on one persistent canvas), zustand, Howler, TypeScript strict, Vitest, Playwright | default, revised 2026-11-28 with D5 | `docs/spec/30-client.md` |
| D5 | Battle scenes are 2D multiplane | Drawn pose sprites of each machine (several poses per machine, drawn with the style LoRA), staged with a real camera, parallax layers, an effects kit and a drawn overlay, like the games that inspired this. Replaces the 3D default: the owner's art is 2D, generated meshes would lose it, and the owner asked for scenes "like in the srwog games". Asked as a question on 2026-11-28 with this as the default; not answered before the owner left | default, 2026-11-28 | `docs/spec/20-scene.md` |
| D6 | Machine art pipeline | Base image per machine (from the owner's sheets, or a new design drawn with the LoRA), then each battle pose as an image edit from that base, picked on contact sheets, ground removed, published at one scale per machine with a manifest | default, 2026-11-28 | `tools/art/`, `docs/spec/20-scene.md` section 2 |
| D7 | Parallel build | Engine and AI, battle scenes, audio, screens, and the app shell with the map view are built side by side on disjoint files against written contracts, then joined | default | `docs/spec/` |
| D8 | Engine contract | Pure `step`, `legalActions` never empty, `query.*` owns every shown number, `view(state, side)`, seeded RNG in the state, plain-JSON state. The engine resolves an exchange; the director only shows it | default | KB recipe section 3 |
| D9 | Spec before code, slice only | `docs/spec/10-rules.md` with rule ids covers the first playable slice, not the whole game. Numbers live in data and are marked *(tune)* | default | rules 2, 6, 30 |
| D10 | Presentation concept | "Tonight's episode": the game presents itself as the broadcast of a robot series that never aired, seen from a carrier's bridge. **Pending the owner's yes** | default, pending Q4 | `docs/presentation-concept.md` |
| D11 | Machine look | The look of the owner's four concept sheets: compact machines about 2.5 to 3 head-heights tall with the head about a third of the height, broad shoulders, large hands and feet, oversized weapons; dark ink outlines, soft painted shading, saturated colour, gold trim, bright highlights, glows on energy parts; one machine on white, front three-quarter view. Answers Q1 | owner, 2026-11-28 | "Here are some concept images I had Gemini make to train a Lora to use for art for this game. Train it for mecha in the game." |
| D12 | Terms | Our own words for the genre's systems. Working set: Fervor (the morale gauge), Resolve (the pilot's command points), Resolve commands (the owner's "spirits"), ace objective (the optional per-stage goal), wing (a partnered pair). The owner can rename any of them in a word | default | rule 29 |
| D13 | Working title | GRAND SORTIE. Storage key `gs-save` (rule 22). Alternatives on file: Zenith Line, Vanguard Requiem, Stellar Remnant Tactics | default, pending Q5 | |
| D14 | Hosting | Public repo `dragoonant/grand-sortie` with GitHub Pages | owner, 2026-11-28 | "3. Repo with pages" |
| D15 | Studios | This PC is the GPU PC. Announce GPU work, one job at a time, free the model after | owner, 2026-11-28 | "2. Full overnight approval" |
| D16 | Sound | Real generated music, effects and voiced battle lines from the local Audio Studio tonight; ElevenLabs needs the owner's browser sign-in and waits for it. Everything is "not verified by ear" until the owner listens on `sounds.html` | default, 2026-11-28 | rule 9 |
| D17 | Cost | Sonnet helpers implement systems from exact file lists; the session model writes the spec, directs every scene (storyboards, poses, timing, cuts) and verifies in the browser. About 2.5M tokens per push | default | rule 6 |
| D19 | Machine style LoRA | A style LoRA, trigger `gsf1 style`, trained on the owner's own sheets with the recipe that trained the 16-bit card game's style: ai-toolkit, FLUX.2 klein 4B Base, used on the distilled klein. 23 of the 24 machines; the one closest to a published design is left out. Heads are described in every caption so a prompt can ask for a different head. Machine concepts for the 3D pipeline, cut-ins and illustrations are rendered with it. Only our own art is ever training data | owner, 2026-11-28 (the training); default (the exclusions and settings) | `docs/LORA.md`, `lora/RUNS.md` |
| D20 | The playtest | Three episodes with the full loop: story scenes, the isometric map, a battle scene for every attack, Resolve commands, support and combination attacks, a carrier with docking and a keel gun, levels, credits, an intermission with upgrades, save and Continue | owner, 2026-11-28 | "develop a three stage playtest that is fully featured with map view and battle scenes like in the srwog games" |
| D21 | Roster for the playtest | The owner's sheet designs appear as the Titans and bosses (Titan-Volcanic, Galvan-Rush, Astral-Chimera, Grand-Goliath, Titan-Quake, Astral-Phantom, Drago-Volcanus), with new LoRA designs for the lead test frame, the carrier, the League line units and the outsiders. Asked on 2026-11-28 with this as the default | default, 2026-11-28 | `src/data/machines.ts` |
| D22 | Not in tonight's build | Paired units sharing a tile. Support attacks, support defence and named combination attacks are in; pairing is the next system | default | `docs/spec/10-rules.md` section 5 |
| D23 | Map units fit one tile | On the map every machine is drawn small enough to stand inside its own tile, the carrier included, as in the games that inspired this. The carrier gets a compact three-quarter drawing for the map; true scale is shown in the battle scene. The stage opens zoomed on the player's units | owner, 2026-11-28 | "Notice on the map screen ... the mechs are all very [compact] sized and fit inside of one hex, even the carrier? Our games needs to be the same." (with a reference screenshot) |
| D24 | The script's voice | Story scenes, battle lines and library entries are written in the register of the genre's English scripts, with the owner's own translation projects as the reference: natural spoken English, sincere, short boxes, reaction boxes, inner thoughts in parentheses, bridge reports, attack names called out with "!!". The guide is `docs/WRITING-STYLE.md`. A term the cast hears for the first time is written `<Like This>` in the data and shown in gold. No line, name or plot beat from any published game | owner, 2026-11-28 | Two drafts were rejected (all quips, then clipped drama); "see how those are written. And use that style"; "Those translations are about 90% perfect, you can use those as reference too" |
| D25 | Portraits: Korean manhwa style | People are drawn as Korean manhwa style busts: fine sharp line art, painted gradient shading with strong contrast, sharp jawlines, narrow intense eyes, glossy strand hair. Everyone is dressed for the job they do: the Longwake's crew in one navy uniform, pilots in pilot suits, the captain in a captain's coat and cap. Six expressions: neutral, shout, hurt, smile, shock, worry. The prompts are `PORTRAIT_HEAD`, `UNIFORM` and `PILOTS` in `tools/art/jobs.py`; the published cast is seed 3. Any new character or expression uses the same style line. This covers people only, not machines (D26) | owner, 2026-11-28 | The first set was rejected ("I hate the portraits ... Why is there a young girl wearing a blue dress on a carrier ship?"). An anime-style redraw was "way better"; after a comparison run: "Oh I like the Korean manhwa style. Let's use that. Record that decision." |
| D26 | Machine art waits | No machine is redrawn from the first sheets. The owner sent a new reference sheet the same day (D27); until machines are redrawn from it the current machine art stays in the build, known wrong | owner, 2026-11-28 | "Let's wait for new reference sheets." after "Still too human like for my liking, but that may just be because of how the reference images were given" |
| D27 | A second machine LoRA | `gsf2_v1`, trained only on the owner's new sheet of nine military machines (all nine used; one was first left out and the owner put it back): heavier, more mechanical bodies, weathered plates, visors and single lenses in place of faces. It replaces `gsf1_v1` for machine art once the owner accepts its test sheet. Notes in `lora/RUNS.md` | owner, 2026-11-28 | "for the mecha LoRA, let's train a new one using these reference images from Gemini" |
| D28 | Machine colours | Machines wear visually striking, saturated liveries with contrasting trim and glowing lenses or vents, so they grab the eye on the map and in a scene. Drab green and olive are allowed for a few units, never as the palette. The second LoRA trains on the sheet's figures plus vivid repaints of them (`tools/lora/recolour.py`) so the style does not carry one muted palette | owner, 2026-11-28 | "I want visually striking colors. The drab green and olive are ok, but use colors that grab the players attention and are attractive to the human eye." |
| D18 | Privacy and credit | Credit "evilgouki". No real name, email or home path in anything that can become public. Search before every commit | owner, standing | rule 11 |

## 2. Open questions (each with a default; none blocks work)
| # | Question | Recommended default (in use) | Asked | Answer |
|---|---|---|---|---|
| Q1 | Machine look: which proportions and finish? | (answered) | 2026-11-28, batch 1 | The owner's concept sheets, 2026-11-28: D11 |
| Q2 | May the local studios on this PC be used without asking each time? | (answered) | 2026-11-28, batch 1 | Full overnight approval: D15 |
| Q3 | Where do playtests live? | (answered) | 2026-11-28, batch 1 | Repo with Pages: D14 |
| Q4 | Is "Tonight's episode" the presentation concept? | Yes | not yet asked, batch 2 | |
| Q5 | Title | GRAND SORTIE as the working title | not yet asked, batch 2 | |
| Q6 | Setting and cast | The four source series and the first cast in `docs/GAME-DESIGN.md` section 6, written up as a one-page world doc for the owner to react to | not yet asked, batch 2 | |
| Q7 | Voices | Local Audio Studio tonight; ElevenLabs when the owner signs in | 2026-11-28, batch 2 | |
| Q8 | Battle scenes 2D (default) or 3D? | 2D multiplane, D5 | 2026-11-28, batch 2 | |
| Q9 | Use the owner's sheet designs as playable machines? | Yes, mixed with new designs, D21 | 2026-11-28, batch 2 | |

## 3. Standing rules adopted
Applied without re-asking: 1, 2, 5, 6, 8 to 13, 15, 17, 19 to 30. Rule 3 is adapted: this is an original
work, so there are no real names to carry. Rule 7 is adapted: the house trooper proportions do not bind
machines; the machine look is its own early decision (D11).

## 4. Milestones
Each ends in something the owner can open, with a screenshot (rule 1).

| # | Milestone | Done when | Status | Date |
|---|---|---|---|---|
| M0 | Kickoff and scaffold | Build green; plan, `CLAUDE.md`, `STATUS.md`; LoRA trained and its comparison sheet in front of the owner | done | 2026-11-28 |
| M1a | Board: slice spec, data, pure engine | `10-rules.md` with ids; tests by rule id; a golden turn; `sim` and `action-fuzz` clean | done | 2026-11-28 |
| M1b | Scene: director and cutting room | The director plays a timeline; the cutting room scrubs it | done, as 2D multiplane (D5) | 2026-11-28 |
| M2 | First playable | An isometric skirmish on a URL with save and Continue; every attack opens a directed scene | done, live on Pages | 2026-11-28 |
| M3 | Showcase | Signature sequences with every variant, voiced, with themes | built: 9 bespoke sequences; **not heard by anyone** | 2026-11-28 |
| M4 | AI | Bench: normal beats random at least 95% | done (96 to 100%) | 2026-11-28 |
| M5 | Three-episode playtest (D20) | Three episodes start to end: story, map, scenes, commands, support and combination attacks, a carrier, an intermission | built and played end to end by script; **waiting for the owner's playtest** | 2026-11-28 |
| M6 | Polish | Owner's notes from the playtest; phone speed; the audio judged by ear | not started | |
| M7 | Chapter 1 | 8 to 10 episodes, a route split, paired units | not started | |

Token spend for the overnight push is recorded in the knowledge base entry.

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
