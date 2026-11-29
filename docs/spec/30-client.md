# Client spec: app shell, map view, HUD and screens

React 19 for every DOM surface, PixiJS 8 for the board canvas, zustand for state. The look is
`docs/presentation-concept.md` ("Tonight's episode") through `src/styles/tokens.css`: use its variables
and classes (`.bracket`, `.lower-third`, `.btn`, `.num`); no rounded cards, no gradients on panels, no
native `title` tooltips, no native `<select>` popups (custom dropdowns). Every number shown comes from
`engine.query.*` or from event payloads (rule 8). Types: `src/engine/types.ts`.

Ownership: **app agent** owns `index.html`, `src/main.tsx`, `src/app/**`, `src/board/**`, `src/hud/**`,
`src/styles/hud.css`, `e2e/**`, `playwright.config.ts`. **Screens agent** owns `src/screens/**`,
`src/styles/screens.css`. Nobody else's folders are edited. Shared, read-only for both:
`src/styles/tokens.css`, `src/assets/manifest.ts`, `src/audio/api.ts`, `src/engine/**`, `src/data/**`,
`src/scene/**`.

## 1. Flow (FLOW), owned by the app agent
- **FLOW-1** Screens in order for a new game: `title` -> for each stage: `episodeCard` -> `story(intro)`
  -> `deploy` -> `stage` -> `results` -> `story(outro)` -> `preview` (next-episode preview, skipped after
  the last stage) -> `intermission` -> next stage. After the last stage: `ending` -> `title`.
- **FLOW-2** `src/app/store.ts` (zustand) holds: `screen`, `campaign: CampaignState | null`,
  `game: GameState | null` (the live engine state), `presented: GameState | null` (what the board
  shows; lags the live state while events are being presented), `log: Action[]`, `settings`, `manifest`.
- **FLOW-3** The live state changes only through `dispatch(action)`, which calls `engine.step`, appends
  to the log, autosaves, and queues the returned events for the presenter. A rejected action shows its
  reason as a caption and changes nothing.
- **FLOW-4** Presenter: plays queued events one at a time, updating `presented` after each: `moved`
  walks the unit along `path`; `exchange` plays the battle scene (section 4) or, with scenes off, a
  map-level hit animation with damage numbers; `story` opens the story player and waits for it;
  `phase` shows the eyecatch card; `spawned` drops units in; `removed`, `healed`, `docked`, `launched`,
  `command`, `levelUp`, `ace`, `granted`, `joined`, `objective` each get a short board effect and a
  lower-third caption; `over` ends the stage. Input is disabled while the presenter is busy, with a
  watchdog (any single presentation step is abandoned after 60 s and the state snaps forward).
- **FLOW-5** Controllers: the player side is human (or `autoPlayer` under `?auto`), the enemy side is
  `enemyPolicy`. After each step, if `game.toAct` is AI-controlled and the presenter is idle, ask the
  policy and dispatch. When an enemy attacks a player unit the game waits for the human's response
  prompt (section 3.6). When the player attacks an enemy, `enemyPolicy` answers at once.
- **FLOW-6** URL switches: `?auto` (AI plays the player side too), `?fast` (instant presentation, scenes
  off), `?stage=N` (start a fresh campaign at stage N with the start roster), `?seed=N`,
  `?perf=hud`. `window.__gs = { store, data, engine }` for tests and bug reports.

## 2. Save and Continue (SAVE), rule 22, owned by the app agent
- **SAVE-1** One versioned envelope in `localStorage` key `gs-save`:
  `{ v: 1, savedAt, screen, stageId, campaign, game, seed, log, summary }`, written after every accepted
  action and on every screen change. `game` is the snapshot that reopens; `log` rides along for reports.
- **SAVE-2** The title offers **Continue**, naming what it reopens: episode number and title, the screen
  (in a stage: turn, phase, units standing on each side; otherwise "Intermission before episode N"),
  and when it was saved. It reopens on the current board with no replayed animation; the AI carries on
  if it was its turn.
- **SAVE-3** **New game** with a save present asks once ("This replaces the saved game: <summary>").
  Finishing the last stage clears the save.
- **SAVE-4** Never silent: a save that cannot be parsed, has another version, or names content that no
  longer exists says why on the title and offers to discard it. A browser that refuses to store shows a
  caption in the game.
- **SAVE-5** Settings persist separately under `gs-settings`.
- **SAVE-6** "Copy report" (settings panel) copies `{seed, stage, log, state summary, user agent}` as JSON.

## 3. The stage: map view and HUD, owned by the app agent
### 3.1 Board (`src/board/`), PixiJS
- **BRD-1** One persistent `Application` (`src/app/pixi.ts`, `getApp()`), canvas behind the React root,
  shared with the battle scene (`createScene(app, audio, manifest)` from `src/scene`). The board is a
  container; it is hidden while a scene plays.
- **BRD-2** Isometric 2:1 diamonds, 128 x 64 px at zoom 1; tile `(x, y)` at
  `sx = (x - y) * 64`, `sy = (x + y) * 32 - elevation * 20`. Elevated tiles draw side walls. Terrain uses
  `manifest.tiles[terrain]` textures when present, else flat token-palette colours with a simple motif
  (trees for forest, blocks for city and ruin, peaks for mountain, ripples for water, a pad for base,
  stars for space, rocks for debris). A subtle grid; map edge fades into the ground colour.
- **BRD-3** Units: **every unit stands inside its own tile, the carrier included** (owner, 2026-11-28; `PLAN.md` D23).
  The map sprite is the unit set's `icon` (a compact drawing made for the map where the idle art would not fit,
  as for the carrier; otherwise the idle pose), scaled to a height by size class (S 70, M 82, L 96, XL 84 px at
  zoom 1 on a 128 px tile) and never wider than 110 px, so wings and weapons do not cover the neighbours. True
  scale belongs to the battle scene. The sprite is anchored at the tile centre and mirrored to face its last move
  or target, with a ground shadow, a side-colour base ring (teal player, red enemy), a thin HP bar, a "done"
  grey-out with a check chip, a small crown on bosses, and a hover bob with a lifted shadow for flyers. With no
  art, a clean two-tone standee silhouette with the machine's initials. Depth-sorted by `x + y` then elevation.
  The stage opens with the camera close on the player's units (about eight tiles across); the wheel zooms out to
  the whole map. Rule 26: all unit textures for the stage are loaded before the stage screen appears; the
  loading card says so ("Loading machines 5/13").
- **BRD-4** Picking is by tile only (rule 25): pointer handlers resolve a screen point to the topmost
  tile whose diamond contains it; unit sprites never take pointer events. Hovering a tile shows the
  card of the unit on it.
- **BRD-5** Camera: wheel zooms toward the cursor (0.45 to 2.2); middle drag, right drag, or left drag
  that starts on a tile with no legal action pans; WASD and arrows pan; `C` centres on the selection;
  the camera eases to follow moving units and each new actor on the enemy phase. Touch: one finger
  pans, pinch zooms, tap picks. `preventDefault` on middle `pointerdown` and on `contextmenu`.
- **BRD-6** Overlays: move range (teal wash), attack range of the chosen weapon (red wash), area
  preview, targets (pulsing red brackets), path preview arrow, cursor tile, selection, a threat overlay
  toggle (`query.threat`), deploy tiles.
- **BRD-7** Board effects: walking along the path at about 80 ms a tile (instant under `?fast`), launch
  and dock slides at the carrier, spawn drop with a dust ring, heal sparkle with a number, command
  glyph burst over the unit, destroyed flash and smoke, floating damage numbers when scenes are off.

### 3.2 HUD layout (`src/hud/`), React over the canvas
- **HUD-1** Top left, the **corner bug**: `EP 02` and the episode title, `TURN 3`, the phase as a
  lower-third chip (teal PLAYER PHASE, red ENEMY PHASE).
- **HUD-2** Top right: objective card (win text, lose text, ace objective with a gold marker, struck
  through once failed), a compact unit roster (each player unit: name, HP bar, done tick; click centres).
- **HUD-3** Bottom left: the **unit card** for the hovered or selected unit: machine name, size and
  height, pilot portrait (`manifest.pilots[id].exprs.neutral`, or initials) and name, level, HP and EN
  bars with numbers, Fervor as a tally (amber; marked at 110, 120, 130), move, the tile's terrain name
  with its guard, cover and regen, active effects as chips with what each does on hover (custom hover
  card), weapons list (name, power, range, hit, crit, cost, Fervor needed; greyed with the reason).
- **HUD-4** Bottom centre: lower-third caption feed (last three messages, each fades after 4 s).
- **HUD-5** Bottom right: End Phase (asks once if any unit can still act), Threat toggle, Settings.
- **HUD-6** Phone landscape and narrow windows: the unit card and roster collapse to chips that open on
  tap; nothing overlaps the centre of the board. Minimum supported width 740 px.

### 3.3 Selecting and acting
- **ACT-1** A tap on a tile resolves in one place: a legal action for the current step on that tile
  first, otherwise select the unit there, otherwise clear the selection. `Esc` or a right tap backs up
  one step. Never assume a choice: a step with one option still shows it.
- **ACT-2** Selecting a ready player unit shows its move range and the **action menu** at the unit:
  Move (implicit: tap a teal tile), Attack, Command, Ability (Repair / Resupply when present), Dock,
  Launch (carriers: lists docked units), Wait. After a move the menu reappears with **Undo move**.
  Menu entries that are not possible are shown greyed with the reason.
- **ACT-3** Attack: choose a weapon from the list (`query.weapons`) -> its targets pulse -> tap a target
  -> the **forecast panel**. Area weapons: choose a direction or a centre tile with the preview shown,
  then confirm.
- **ACT-4** Command: one column per pilot aboard (carriers have several), each command with its cost,
  the pilot's Resolve, what it does; target commands then ask for a target on the board.
- **ACT-5** Selecting an enemy shows its card, its move range and the reach of its best weapon.

### 3.4 Forecast panel
- **FC-1** A split caption: attacker on the left, defender on the right, each with portrait, machine,
  HP now -> HP after (on a hit), weapon name, **hit %**, **damage**, crit %, and the cost paid.
- **FC-2** The defender's column shows the expected response and counter (`query.forecast`). On the
  player phase the enemy's actual response is chosen by its AI after the player confirms; the panel
  labels the counter as "can counter with".
- **FC-3** A support row: "Support attack" with a custom dropdown of `query.supporters` (and None),
  showing the supporter's weapon, hit and damage.
- **FC-4** An expandable "why" list from `breakdown`. Buttons: **Attack** and Back.
- **FC-5** Lethal results are marked; a 0% or impossible attack cannot be confirmed.

### 3.5 Enemy phase and the response prompt
- **RSP-1** When an enemy attacks a player unit the prompt names it: "<enemy machine> attacks <your
  machine> with <weapon>", with the incoming hit %, damage and whether it is lethal.
- **RSP-2** Options, each with its own forecast numbers: **Counter** per usable weapon (your hit and
  damage; theirs unchanged), **Guard** (their damage halved), **Evade** (their hit halved), and for each
  `query.coverers` entry **Cover: <ally>** (damage that ally would take). The engine's legal `respond`
  actions are the source of the option list.

### 3.6 Battle scene hand-off
- **BSC-1** Before dispatching anything that can produce an `exchange`, keep unit snapshots; on the
  `exchange` event build a `SceneRequest` (`src/scene`): snapshots of every unit in the beats (hp, en,
  fervor, level, env from `query.stats`, terrain under it) taken from the state BEFORE the exchange,
  the stage `backdrop`, `env`, a seed from `state.actionCount`, and options from settings.
- **BSC-2** Settings: scenes `full` | `short` | `off`; "short cut after first viewing" (remember seen
  `weapon.seq` ids per save; default on); reduced flash; shake 0 to 1; speed. `off` uses BRD-7.
- **BSC-3** Music: the stage's `music.player` or `music.enemy` bed by phase; the scene handles theme
  takeover itself through the `AudioApi`.

## 4. Screens, owned by the screens agent (`src/screens/`)
Each is a React component with props only (no store access); the app agent's `App.tsx` wires them.
```ts
TitleScreen     { save: SaveSummary | null; saveError: string | null; onNew(): void; onContinue(): void; onDiscard(): void; onSettings(): void; onCredits(): void; manifest: Manifest }
EpisodeCard     { stage: StageDef; onDone(): void }                       // "EPISODE 02" + title, 3 s, any key skips
StoryPlayer     { scene: StoryScene; data: GameData; manifest: Manifest; audio: AudioApi; onDone(): void }
Deploy          { stage: StageDef; campaign: CampaignState; data: GameData; manifest: Manifest; onSortie(deployed: Id[]): void }
Eyecatch        { side: Side; turn: number; stage: StageDef; onDone(): void }   // phase card, 1.4 s, skippable, alternates two layouts
Results         { stage: StageDef; state: GameState; before: CampaignState; after: CampaignState; data: GameData; manifest: Manifest; onDone(): void }
NextPreview     { next: StageDef; data: GameData; manifest: Manifest; audio: AudioApi; onDone(): void }
Intermission    { campaign: CampaignState; data: GameData; engine: EngineApi; manifest: Manifest; nextStage: StageDef | null; onChange(c: CampaignState): void; onSortie(): void }
Ending          { campaign: CampaignState; data: GameData; onDone(): void }      // staff roll
SettingsPanel   { settings: Settings; onChange(s: Settings): void; onClose(): void; onCopyReport?(): void }
LoadingCard     { label: string; done: number; total: number }
```
`Settings = { scenes: 'full' | 'short' | 'off'; shortAfterFirst: boolean; reducedFlash: boolean; shake: number; speed: 1 | 2; volumes: { master: number; music: number; sfx: number; voice: number }; textSpeed: number }`
(`src/screens/types.ts` exports `Settings`, `SaveSummary`, `DEFAULT_SETTINGS`.)
`StoryScene` is defined in `src/data/story.ts`:
```ts
interface StoryScene { id: Id; bg: string; music?: string; lines: StoryLine[] }
type StoryLine =
  | { who: Id | 'narrator'; expr?: string; side?: 'left' | 'right'; text: string; voice?: string }
  | { do: 'bg'; bg: string } | { do: 'music'; music: string | null } | { do: 'sfx'; sfx: string }
  | { do: 'flash' } | { do: 'shake' } | { do: 'card'; text: string } | { do: 'wait'; ms: number };
```
- **SCR-1 Title:** a channel ident (the colour bars resolve into the wordmark GRAND SORTIE in the display
  face, a thin timecode running), then the menu as a programme listing: `CONTINUE  EP 02 - <title> -
  turn 3, player phase - saved 01:14` / `NEW GAME` / `SETTINGS` / `CREDITS`. Background:
  `manifest.ui.title` if present, else an animated abstract (slow diagonal scanlines over broadcast
  black with a teal horizon glow).
- **SCR-2a Portraits face each other** (owner, 2026-11-28). Portrait art is drawn facing right. Wherever two pilots are shown side by side (story player, forecast panel, response prompt, split cut-ins), the one on the right is mirrored so they face inward.
- **SCR-2 Story player:** background image (`manifest.story[bg]`, else a tinted panel with the scene
  name), up to two speakers with portraits (`manifest.pilots[who].exprs[expr]`; the speaker bright, the
  other dimmed), a name plate as a lower-third in the speaker's side colour, typewriter text at
  `textSpeed`, click / Space / Enter advances (first press completes the line), `Esc` or a Skip button
  jumps to the end after one confirm, a backlog button. `card` lines fill the screen with one sentence.
  `narrator` lines are centred italics with no portrait. Plays `voice` through `audio.voice` when given.
- **SCR-3 Deploy:** the stage's objective, the required and optional units as crew files, a count
  `4 / 6`, and **SORTIE**. Required units cannot be removed. If nothing is optional it is one confirm.
- **SCR-4 Results:** win banner, turns taken, the ace objective achieved or not (gold stamp), credits
  earned by source, parts found, per-pilot xp bars animating to their new level with new commands
  listed, kills, any unit that fell (returns next episode), any new roster member.
- **SCR-5 Next preview:** "NEXT EPISODE" with the next title and three lines of teaser text from the
  stage (`data` supplies `stage.title`; teaser lines come from `src/data/story.ts`
  `PREVIEWS[stageId]: string[]`), typed over a slow pan of `manifest.story['preview-' + stageId]` if present.
- **SCR-6 Intermission:** header with credits (gold tally) and "Before episode N: <title>". Tabs:
  **Hangar** (roster list; per machine: stats with upgrade pips 0..max, each upgrade button showing its
  cost and the value before -> after from `engine.intermission.sheet`; weapons table with the weapon
  upgrade; part slots with equip / remove from inventory), **Pilots** (stats, level, kills and ace
  progress, Resolve, commands known and upcoming with levels, skills owned, buy skill with training
  points, train stat), **Briefing** (next stage objective, ace objective, the known enemy types),
  **Library** (machines and pilots met so far with their blurbs). Footer: **SORTIE**. Every purchase
  goes through `engine.intermission.*` and reports `reason` on failure.
- **SCR-7 Eyecatch:** two alternating layouts (A: a hard diagonal split with the phase name and turn; B:
  the corner bug grown to full screen with the colour bars as a rule). Enemy phase in red.
- **SCR-8 Ending:** "TO BE CONTINUED", then a staff roll crediting evilgouki and "Built with Claude",
  with the run's numbers (turns, ace objectives, kills by pilot).
- **SCR-9** All screens work at 740 px wide landscape and up, keyboard and touch.

## 5. Checks, owned by the app agent
- `e2e/smoke.spec.ts` (Playwright, Chromium, dev server on `PW_PORT` or 5174): the title loads with no
  console errors; New Game reaches the first stage; `?auto&fast&stage=1` plays a whole stage to the
  results screen within a time cap; save round trip (play two actions, reload, Continue, same turn,
  same unit positions, same action count); a tap on the tile behind a tall unit reaches that tile
  (rule 25); `getComputedStyle(document.body).userSelect === 'none'` (rule 24); at 844 x 390 nothing in
  the HUD overflows the viewport.
- Screenshots of title, a mid-stage board, the forecast panel and the intermission saved to
  `docs/screenshots/`.
