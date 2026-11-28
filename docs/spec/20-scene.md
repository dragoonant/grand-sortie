# Scene spec: battle scenes, assets and audio

The battle scene is the product (`PLAN.md` D3). `docs/BATTLE-DIRECTION.md` is the bar and the grammar;
this file is the build contract. Battle scenes are **2D multiplane scenes in PixiJS 8** (`PLAN.md` D5):
machines are drawn pose sprites, staged with a real camera, parallax depth, effects and a drawn overlay.

## 0. Ground rules (SCN)
- **SCN-1** The engine decides, the director shows. A scene is built only from an `ExchangeResult`
  (`src/engine/types.ts`), `GameData`, and unit snapshots taken before the exchange. It never computes an
  outcome and never changes game state.
- **SCN-2** A clip is a **pure function of time**: `clip.apply(t)` puts every actor, the camera, every
  effect and every overlay in the state it has at time `t`, for any `t` in any order. Scrubbing backward
  works. Effects are functions of `t - t0` with per-effect seeded randomness. Only audio is one-shot,
  fired when playback crosses a cue forward; scrubbing never plays audio.
- **SCN-3** One persistent PixiJS `Application` for the whole game (`src/app/pixi.ts` owns it). The scene
  is a `Container` that is shown and hidden. Nothing is loaded or created on the frame it first shows:
  `preload(stage)` loads and uploads every texture the stage can need before the stage begins.
- **SCN-4** Screen direction: the player's side stands on the left and attacks to the right; the enemy
  stands on the right. This holds for counters and supports.
- **SCN-5** Always skippable (click, tap, Enter, Space, Esc: jump to the end state). Hold `F` or a held
  pointer on the fast-forward button plays at 3x. `length: 'short'` plays each sequence's short cut.
- **SCN-6** `reducedFlash: true` replaces impact frames and white flashes with a held desaturated frame
  and caps brightness changes; every sequence must still read.
- **SCN-7** Every number on screen (damage, HP) comes from the beats.

## 1. Coordinates and layers
- Logical scene space is **1920 x 1080**, scaled to fit the canvas (cover the width, letterbox bars above
  and below are part of the look). World units are pixels at zoom 1 on the actor plane. Ground line at
  world y = 0; up is negative y. The player actor's rest position is x = -430, the enemy's x = +430.
- Camera: `{x, y, zoom, rot, shake}`. A layer with parallax `p` draws at
  `screen = centre + (world - cam * p) * (1 + (zoom - 1) * p)`.
- Layers back to front: `sky` (p 0.04), `far` (p 0.22), `mid` (p 0.55), `ground` (p 1), `actors-back`,
  `fx-back`, `actors`, `fx-front`, `fore` (p 1.5), then screen-space `overlay` (cut-ins, lines, cards,
  numbers), `hud`, `letterbox`, `flash`.
- Actor display height in pixels at zoom 1: `300 * (heightM / 18) ^ 0.42` (18 m is 300 px, 50 m about
  460 px). A carrier (size XL) is staged as a set piece: only part of it is ever in frame.

## 2. Asset formats (shared with the client and the asset tools)
All under `public/assets/`. `public/assets/manifest.json` lists everything; the loader reads only it.

```
manifest.json            { units: {<art>: UnitSet}, pilots: {<id>: PilotArt}, backdrops: {<id>: Backdrop},
                           tiles: {...}, ui: {...}, audio: AudioManifest }
units/<art>/<pose>.webp  transparent, machine drawn facing `faces`
pilots/<id>/<expr>.webp  bust portrait, transparent or flat ground; expr: neutral, shout, hurt, smile
backdrops/<id>/*.webp    layered paintings
audio/music/*.mp3  audio/sfx/*.mp3  audio/voice/<pilot>/*.mp3
```
```ts
interface UnitSet {
  faces: 'left' | 'right';             // which way the drawn machine faces
  poses: Record<string, PoseArt>;      // idle is required; ready, strike, fire, hit, guard, special, down optional
  icon: string;                         // small map sprite file (transparent), same facing
}
interface PoseArt { file: string; w: number; h: number; feet: [number, number];   // pixel of the ground contact point
                    sockets?: Record<string, [number, number]> }                  // muzzle, hand, core, back, head (pixels)
interface PilotArt { exprs: Record<string, string>; cutin?: string }
interface Backdrop { layers: { file: string; layer: 'sky' | 'far' | 'mid' | 'ground' | 'fore'; y: number; scale: number; tileX?: boolean }[];
                     groundColor: string; ambient: string }
interface AudioManifest { music: Record<string, { file: string; bpm?: number; entry?: number; loop?: [number, number] }>;
                          sfx: Record<string, { files: string[]; vol?: number }>;
                          voice: Record<string, Record<string, string>> }   // pilot -> lineId -> file
```
Pose fallbacks: `strike -> ready -> idle`, `fire -> ready -> idle`, `special -> strike`, `hit -> idle`,
`guard -> ready -> idle`, `down -> hit`. A missing socket falls back to a point computed from the pose
box (muzzle: 78% across in the facing direction, 48% up; core: centre, 55% up; hand: 70% across, 45% up;
head: centre, 88% up; back: 22% across, 60% up).
**Until real art exists** an absent unit set is drawn as a generated placeholder texture (a flat
silhouette with a head, shoulders and a weapon, tinted by side) so every page works with no assets.
A missing file in a set that does exist is a logged error, never a silent placeholder.

## 3. Module layout and public API (`src/scene/`)
```ts
// src/scene/index.ts
export interface SceneUnit { id: Id; side: Side; machine: Id; pilot: Id; subPilots: Id[]; hp: number; maxHp: number;
                             en: number; maxEn: number; fervor: number; level: number; env: Env; terrain: TerrainId }
export interface PlayOptions { length: 'full' | 'short'; reducedFlash: boolean; shake: number /* 0..1 */; speed?: number }
export interface SceneRequest { data: GameData; exchange: ExchangeResult; units: Record<Id, SceneUnit>; // snapshot BEFORE the exchange
                                backdrop: string; env: 'earth' | 'space'; seed: number; options: PlayOptions }
export function createScene(app: Application, audio: AudioApi, manifest: Manifest): BattleScene;
export interface BattleScene {
  container: Container;
  preload(arts: string[], pilots: Id[], backdrops: string[]): Promise<void>;
  build(req: SceneRequest): Clip;          // assemble the whole exchange into one clip
  play(req: SceneRequest): Promise<void>;  // build + show + run to the end (or skip) + hide
  skip(): void;
  setSpeed(rate: number): void;
  resize(w: number, h: number): void;
}
export interface Clip { duration: number; marks: Record<string, number>; apply(t: number): void; cuesBetween(t0: number, t1: number): AudioCue[] }
```
Files: `timeline.ts` (tracks, easing, time-warp, marks), `camera.ts`, `actor.ts`, `stage.ts` (layers,
backdrop, ground), `fx/*.ts` (one file per effect family), `overlay/*.ts` (cut-in, title card, lines,
numbers, letterbox, flash, impact frame, bubble), `hud.ts`, `director.ts` (exchange assembly),
`builder.ts` (the authoring API below), `sequences/*.ts` (one file per sequence; `index.ts` registers them),
`lines.ts` (picks dialogue from `src/data/lines.ts`), `placeholder.ts`.

## 4. Authoring API (`builder.ts`)
A sequence is `(b: Builder, c: SeqCtx) => void`. It only schedules; `b` has a time cursor.
```ts
interface SeqCtx {
  att: ActorRef; def: ActorRef; partners: ActorRef[];     // ActorRef: {id, machine: MachineDef, pilot: PilotDef, side, dir: 1 | -1, restX, heightPx}
  weapon: WeaponDef; beat: Beat; kind: BeatKind;
  outcome: 'hit' | 'miss' | 'guarded' | 'barrier'; kill: boolean; crit: boolean;
  length: 'full' | 'short'; reducedFlash: boolean; env: Env; dist: number;   // world distance between the two
  rand(): number;                                         // seeded
  line(kind: LineKind): string | null;                    // dialogue for att; null when none
  defLine(kind: LineKind): string | null;
}
interface Builder {
  readonly t: number;
  at(t: number): Builder; wait(dt: number): Builder; mark(name: string): Builder;
  par(...branches: ((b: Builder) => void)[]): Builder;    // branches start at the cursor; cursor moves to the latest end
  // actors
  pose(a: ActorRef, pose: string): Builder;
  set(a: ActorRef, props: Partial<ActorProps>): Builder;
  tween(a: ActorRef, props: Partial<ActorProps>, dur: number, ease?: Ease): Builder;   // advances the cursor by dur
  tweenNoWait(a: ActorRef, props: Partial<ActorProps>, dur: number, ease?: Ease): Builder;
  // ActorProps: x, y, scaleX, scaleY, rot, alpha, flash (0..1 white), tint, blurX, ghost (0..1 afterimage trail), z ('back'|'front'), shadow
  // camera
  cam(props: Partial<{ x: number; y: number; zoom: number; rot: number }>, dur: number, ease?: Ease): Builder;         // no wait
  camOn(target: ActorRef | ActorRef[] | { x: number; y: number }, opts: { zoom?: number; dx?: number; dy?: number }, dur: number, ease?: Ease): Builder;
  camFollow(a: ActorRef, dur: number, opts?: { zoom?: number; lag?: number; dx?: number; dy?: number }): Builder;
  shake(amp: number, dur: number, opts?: { freq?: number; decay?: boolean }): Builder;
  // time
  hitstop(dur: number): Builder;                 // actors and world fx freeze; camera shake and overlays keep running
  slowmo(rate: number, dur: number): Builder;    // dur is in output seconds
  // world effects (see section 5); every fx takes {at?: Point | SocketRef, to?: ..., dur?, color?, scale?, layer?, seed?}
  fx(name: FxName, opts: FxOpts): Builder;
  // overlay
  cutin(pilot: PilotDef, opts: { expr?: string; from?: 'left' | 'right'; dur?: number; text?: string | null; big?: boolean }): Builder;
  splitCutin(pilots: PilotDef[], opts: { dur?: number; text?: (string | null)[] }): Builder;
  titleCard(text: string, opts: { series: 'A' | 'B' | 'C' | 'D' | 'X'; dur?: number }): Builder;
  speedLines(opts: { dir: number; dur: number; strength?: number; color?: string }): Builder;
  focusLines(target: ActorRef | { x: number; y: number }, opts: { dur: number; strength?: number }): Builder;
  letterbox(amount: number, dur: number): Builder;        // 0..1
  screenFlash(color: string, dur: number, peak?: number): Builder;
  impactFrame(dur: number, opts?: { accent?: string; invert?: boolean }): Builder;
  darken(amount: number, dur: number): Builder;           // dims sky/far/mid for charge-ups
  bubble(a: ActorRef, text: string, dur?: number): Builder;
  damage(target: ActorRef, value: number, opts?: { crit?: boolean; label?: string }): Builder;   // number pop + HUD bar drop; label for MISS / GUARD / BARRIER
  // audio
  sfx(name: string, opts?: { vol?: number; rate?: number; pan?: number }): Builder;
  voice(pilot: PilotDef, line: string | null): Builder;   // plays the voiced file if the manifest has one for that line; always shows the text bubble/caption
  music(cue: 'theme' | 'duck' | 'restore' | 'silence', arg?: { pilot?: PilotDef; dur?: number; to?: number }): Builder;
  beatLock(maxWait: number): Builder;                     // extend a hold so the next action lands on the theme's next downbeat (no-op without bpm)
}
```
Helpers every sequence uses (`sequences/common.ts`): `approach`, `retreatToRest`, `impact(b, c, {strength})`
(hit-stop + impact frame + shake + sparks + damage number + defender reaction by outcome),
`reaction(b, c)` (hit: recoil and flash; miss: sidestep with afterimage; guarded: brace, sparks, slide
back; barrier: barrier ripple and no recoil; kill: handled by `destroy(b, c)`), `destroy(b, c)` (white
out, chained explosions, debris, the actor gone, smoke), `socket(a, name)`.

## 5. Effects kit (world fx)
Each is a small class with `apply(tLocal)`; pooled; deterministic from its seed.

| Name | What it must look like |
|---|---|
| `muzzle` | Star-shaped flash with a soft glow, 2 frames bright then fading, light cast as a brief additive tint on the firing actor |
| `tracer` | Fast streaks from socket to target with slight spread, a hot core and a coloured sheath; casings optional |
| `beam` | Grows from the source, core white, sheath coloured, pulsing width, crawling arcs, a glow on the ground under it, lingers then thins out |
| `missile` | N bodies on individually seeded curved paths with ribbon smoke trails that thin and fade; staggered launch; each ends in a small explosion at the target or flies past on a miss |
| `slash` | A crescent ribbon that sweeps along an arc, bright edge, fading trail; optional second and third arcs |
| `thrust` | A straight piercing streak with a cone of speed lines |
| `explosion` | White flash sphere, core fireball (layered soft circles orange to dark red), rolling smoke puffs that rise and darken, shock ring, flying debris chips with short trails. Sizes: small, medium, large |
| `spark` | A burst of short bright streaks that fall with gravity |
| `dust` | Low rolling puffs at the feet, moving opposite to motion |
| `shockwave` | An expanding distortion ring on the ground or in the air |
| `charge` | Particles drawn inward to a point, a growing glow, then a snap shut |
| `barrier` | A curved translucent field in front of the actor that ripples at the hit point; `break: true` shatters it into shards |
| `thruster` | A flame cone at a socket whose length follows a throttle value over time |
| `lightning` | Jagged branching bolts between two points, re-rolled every 2 frames |
| `ring` | A sound ring: concentric thin rings expanding from a point (for the resonance machine) |
| `cable` | A taut line between a socket and a point, with a vibration amplitude over time (for the anchor machine) |
| `ink` | A brush stroke that draws itself along a path, hangs, then bursts along its length (for the mystic machine) |
| `smoke` | A lingering column |
| `debris` | Chunks thrown on arcs that bounce once |
| `glitch` | Screen-tearing strips and a brief channel split (outsiders only) |

Colour rule under bloom: additive effects stay below full white except for one or two frames; stacked
explosions must not white out the frame (darken the fire, keep flash spheres small).

## 6. The director (`director.ts`)
`build(req)` produces one clip for the whole exchange:
1. **Dive-in** (0.7 s; 0.3 s in short): the scene fades in from white with a zoom from 1.25 to 1, both
   actors at rest, HUD in.
2. **Per beat**, in order. `attack`: the beat's weapon sequence with `att` = the beat's actor. `support`:
   the supporter slides in from behind its ally, runs its weapon's sequence in short cut, and slides
   out. `counter`: the same staging with the roles reversed (the camera favours the countering unit).
   If `beat.coverFor` is set, the coverer dashes in front of the original target during the wind-up and
   takes the hit with the `guarded` reaction; it steps back afterwards.
3. Between beats: a 0.35 s reset to the neutral two-shot unless the previous beat killed.
4. **Aftermath** (1.2 s): HUD bars settle, one line from the survivor or the winner, then fade out.
- Separation by weapon: melee sequences start from rest and close the distance themselves. Ranged
  sequences keep the rest positions. In `air` or `space` both actors hover with a slow bob and the ground
  layer is hidden (space) or far below (air).
- Combination beats put `partners` on the attacker's side, staggered behind it.
- Area exchanges (`area: true`): one firing sequence, then quick cuts (0.5 s each) to up to four struck
  units with their numbers, the rest summarised on one frame.
- The HUD shows, per side: machine name, pilot name, HP bar with numbers, Fervor, and the weapon name
  plate of the acting unit. HP drops at each `damage(...)` call.
- `marks`: `beat0`, `beat0.impact`, ... and `end`. The cutting room jumps between marks.

## 7. Sequences
Registered by id in `sequences/index.ts`; `weapon.seq` picks one. Unknown ids fall back by tags and kind
(`blade`/`fist` melee -> `tpl-melee-rush`; `missile` -> `tpl-missile-swarm`; `beam` -> `tpl-beam`;
otherwise `tpl-rifle`) and log a warning once. The builder agent writes these **templates**, each with a
full and a short cut and all five outcomes (hit, miss, guarded, barrier, kill):
`tpl-rifle`, `tpl-burst` (rapid fire), `tpl-beam`, `tpl-heavy-cannon`, `tpl-missile-swarm`,
`tpl-melee-rush` (dash, three-hit flurry, pass through), `tpl-heavy-smash` (one big wind-up blow),
`tpl-blade-dash` (one crossing cut with a delayed result), `tpl-carrier-turrets`, `tpl-area-barrage`.
Signature and combination sequences are written separately by the director of the project, with the same API.

## 8. Audio (`src/audio/`)
```ts
export interface AudioApi {
  load(manifest: AudioManifest): Promise<void>;
  unlock(): void;                                        // first user gesture
  music(id: string | null, opts?: { fade?: number }): void;   // looping bed; null stops
  themeTakeover(id: string, opts?: { fade?: number }): void;  // start a pilot theme at its `entry`, remember the bed
  restoreBed(opts?: { fade?: number }): void;
  duck(to: number, dur: number): void;                   // music volume multiplier
  sfx(name: string, opts?: { vol?: number; rate?: number; pan?: number }): void;   // random file of the set; rate-limited per name (40 ms)
  voice(pilot: Id, line: string): boolean;               // true if a file exists and started
  beatInfo(): { bpm: number; nextDownbeatIn: number } | null;
  setVolumes(v: { master: number; music: number; sfx: number; voice: number }): void;
  stopAll(): void;
}
```
Built on Howler. A missing sound id logs once and plays a short synthesized tick of the right family, so
silence is never mistaken for working audio. `sounds.html` is the sound desk: every music track, effect
and voice line listed by kind with play buttons, levels, and a "not verified by ear" badge per file that
the owner can tick (stored in `localStorage` under `gs-sounds`).

## 9. The cutting room (`cutting-room.html`, `src/cutting/`)
A dev page for directing: pick sequence (or weapon), attacker machine, defender machine, outcome, kill,
crit, env, backdrop, length, reduced flash; then play, pause, scrub (slider and arrow keys step one
frame at 1/30 s), jump between marks, loop a range, toggle layers (fx, overlay, hud), and
"export strip" (renders N evenly spaced frames plus every mark into one contact-sheet PNG and downloads
it). Every control is mirrored in the URL (`?seq=...&att=...&def=...&outcome=hit&t=3.2&paused=1`) so a
test or a reviewer can open an exact frame. `window.__cut = { apply(t), duration, marks, ready }` for
screenshots. It works with zero assets (placeholders).

## 10. Checks
- Unit tests (no canvas): timeline interpolation and time-warp maths; `apply(t)` idempotence
  (`apply(a); apply(b); apply(a)` gives the same property values as `apply(a)`); every registered
  sequence builds for every outcome, both lengths and both sides without throwing, with duration within
  its tier's bounds (`docs/BATTLE-DIRECTION.md` section 2), an `impact` mark, and all actor positions
  finite at 30 sampled times.
- The screen-direction rule: at every `impact` mark the player-side actor's x is less than the
  enemy-side actor's x, unless the sequence declares `crossesAxis`.
