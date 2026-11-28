# Battle scene direction

The battle scene is the product. This document is the bar it is held to, the grammar it is built
from, and the process that gets each attack there. Decisions live in `PLAN.md`; this file explains
how the scenes are made. Names of machines, pilots and attacks below are working proposals.

## 0. The bar

The last robot game in this family (the squad roguelite of September 2026) had a battle stage the
owner called pretty good. It is the floor, not the reference.

| | Then | Now |
|---|---|---|
| Stage | Flat 2D stage, painted backdrop | A lit 3D set built from the map tile the fight is on |
| Machines | One combat-pose sprite each | Rigged 3D machines posed shot by shot, with damage states |
| Motion | Slide in, recoil, knock back | Pose-to-pose animation with anticipation, smear, hold and hit-stop |
| Camera | Push and shake | A shot list per attack: lenses, moves, cuts, focus |
| Structure | A list of events played in order | One continuous exchange: attack, support, guard, counter, aftermath |
| Attacks | One effect per weapon family | A storyboard per attack, with hit, miss, guard and kill variants |
| Pilots | Portrait cut-in on crits | Animated cut-ins, split panels, voiced lines keyed to the matchup |
| Music | Battle track plus a sting | The pilot's theme takes over, and finishers land on the beat |
| Scale | Squad versus squad at one size | 18 m frames, 50 m giants and 400 m carriers in the same shot |
| Review | Watch it in the game | A cutting room: scrub any attack, export a keyframe strip, compare takes |

Three tests every finished attack must pass:

1. **Freeze-frame test.** Pause on any impact. The frame should work as a poster.
2. **Mute test.** With sound off, the weight of every hit still reads from timing alone.
3. **Tenth-viewing test.** The short cut of the attack is still pleasant the tenth time, and the full
   cut still has a detail worth noticing.

## 1. Ten laws

1. **Every attack tells a three-beat story:** intent, release, consequence. If a shot serves none of
   the three, cut it.
2. **Weight comes from time, not from shake.** Anticipation before, a hold after. Shake is seasoning.
3. **One idea per attack.** A machine that swings on cables swings. A machine that rings like a bell
   rings. The idea is visible in the first second and pays off in the last.
4. **Screen direction is sacred.** The player's side attacks left to right, the enemy right to left,
   in every scene. The axis is crossed only on purpose, once, on a signature shot.
5. **Scale is always shown, never assumed.** Each scene carries something of known size: a building,
   a tree line, a carrier, a wingmate.
6. **Cut on action.** No cut lands on a static frame except the pilot cut-in.
7. **The hit is three things at once:** a picture (impact frame), a pause (hit-stop) and a sound
   (the report, then silence, then the tail).
8. **The defender is a character too.** They brace, flinch, lose armor, answer back. A target that
   only blinks white is a failure.
9. **Nothing repeats exactly.** Outcome variants, alternate takes and matchup lines keep the fiftieth
   use alive.
10. **The player owns the remote.** Skip, fast-forward, short cut and full cut are always one press
    away, and reduced-flash mode is a first-class version, not a degraded one.

## 2. Anatomy of an exchange

One exchange is one continuous scene. Nobody is returned to the map between the attack and the
counter.

```
Dive-in      the map camera falls into the tile; the set resolves around it        0.8 s
Attack       attacker's sequence (cut-in, wind-up, release, travel, impact)        tiered
  Support    a supporting ally enters frame and adds their sequence                short cut
Response     defender evades, guards, raises a barrier, or a guardian steps in     0.5-2 s
Counter      defender's sequence, if they survive and chose to counter             tiered
Aftermath    damage states settle, a line from each side, numbers resolve          1.5 s
Return       pull back up to the map; the tile shows the result                    0.6 s
```

Length targets for a single sequence. The short cut keeps release and impact only.

| Tier | Full cut | Short cut | Used for |
|---|---|---|---|
| Standard | 5 to 8 s | 2 s | Rifles, vulcans, basic melee |
| Heavy | 8 to 14 s | 3 s | Named weapons, area attacks |
| Signature | 13 to 26 s | 5 to 7 s | Each lead machine's finishers |
| Partner | 14 to 20 s | 5 s | Two paired units attacking as one |
| Combination | 20 to 40 s | 5 to 8 s | Named multi-unit attacks, carrier main guns |

**Continuity with the map.** The set is generated from the tile: terrain, altitude layer, time of
day, weather. Units on neighbouring tiles stand in the background at their real positions. A
carrier within range is on the horizon. A machine at 30% health enters the scene already
scorched, missing a plate, trailing smoke. Whatever broke in the scene stays broken on the map.

## 3. Shot grammar

### 3.1 Shot types

| Shot | Purpose | Typical lens and move |
|---|---|---|
| Establishing | Who, where, how big | Wide, slow drift, both machines in frame |
| Cockpit cut-in | Intent. The pilot decides | 2D panel over the scene, or a hard cut to the cockpit |
| Wind-up | Anticipation. Energy gathers | Low angle, slow push, shallow focus |
| Release | The idea of the attack, clearly | Locked or whip pan, widest pose |
| Travel | Distance and speed | Chase cam, projectile cam, or a side track with streaked background |
| Impact | The hit | Tight on the contact point, impact frame, hit-stop |
| Reaction | Consequence on the target | Over-the-shoulder of the attacker, or a hard profile |
| Aftermath | The new state of the world | Wide, still, smoke clearing |
| Button | A last character beat | The pilot's line, a weapon cooling, a visor glint |

### 3.2 Camera rules

- Lenses are named, not improvised: 18 mm for mass and looming, 35 mm as the neutral, 85 mm and
  200 mm to compress distance and flatten for the drawn look.
- A camera move has one job. Push in for intent, pull out for consequence, orbit for a reveal,
  whip for a cut disguised as a move.
- Handheld noise scales with violence and returns to zero on holds.
- Depth of field is used for wind-ups and cockpit shots only. Impacts are sharp edge to edge.
- Low angles for giants, high angles for the hunted, level and long for duels between equals.
- The projectile camera is earned: at most one ride-along per sequence.
- Letterbox bars close in for signatures and combinations. Anything that breaks the bars is an
  event (see 9.4).

## 4. Timing and animation

Machines are rigid. That is a gift: no skin, no cloth, no faces. The whole performance is pose,
spacing and timing, which can be written as data and checked frame by frame.

- **Pose to pose.** Each sequence is a list of key poses per machine, drawn from a shared pose
  library and adjusted per shot. In-betweens are generated with eased curves.
- **Stepped playback option.** Machine poses can update at 12 frames per second while the camera and
  effects run at full rate. That gives the drawn, held look. It is tried side by side with smooth
  playback in the first audition and the owner picks one per series.
- **Anticipation and overshoot.** Every strike pulls back 15 to 25% past its start pose and passes 8
  to 12% beyond its contact pose before settling.
- **Smears.** Fast limbs and blades draw a stretched ghost mesh or ribbon for two or three frames.
- **Hit-stop.** 60 ms for a light hit to 160 ms for a finisher, scaled by damage dealt against the
  target's remaining health. Both machines freeze; effects and camera keep a little life.
- **Impact frames.** Two or three frames of a high-contrast still: flat black and white with one
  accent colour, hand-painted streaks, then back. Reduced-flash mode replaces them with a held
  desaturated frame.
- **Speed ramps.** Time slows to 15 to 30% into the contact, snaps to 100% on it. The time-warp is a
  track in the timeline, so audio follows it on purpose and never by accident.
- **Secondary motion.** Antennas, fins, cables, skirt plates and binders lag and settle on springs.
  Thrusters flare with acceleration. Feet plant; no sliding.
- **Holds.** After a signature lands, nothing moves for 400 to 700 ms except smoke and light.

## 5. The rig

The proven route in this family of projects is concept image, generated mesh, then a scripted rig in
Blender on a shared skeleton with stiff weights, each armour part following one bone. That route made
15 machines with 17 bones and eight baked clips each. This game extends it.

- **Battle skeleton.** About 30 bones: pelvis, waist, chest, neck, head, and per side clavicle, upper
  arm, forearm, hand, thigh, shin, foot, toe. Plus named extras per machine: weapon, shield, back
  unit left and right, wing or binder segments, tail or cable roots.
- **Sockets.** Named attach points for hands, forearms, shoulders, back, hips and thruster nozzles.
  Effects and swappable weapons mount on sockets, so one rifle model serves every frame that can
  carry it, in the hangar and in the scene.
- **Rig pose first.** Concepts are drawn in the neutral rig pose, empty-handed, with nothing crossing
  the body. A weapon fused across the torso cannot be weighted cleanly, and a display base fused under
  the feet cannot be held still. Weights are solved on a welded copy of the mesh. A machine whose mesh
  fights the rig is regenerated, not patched.
- **Face count is set at generation.** A painted mesh will not simplify afterwards.
- **Pose library as data.** Key poses are joint-angle tables in JSON, authored against the shared
  skeleton and adjustable per machine. Clips for the map (idle, move, hover, hit, down) are baked
  from the same poses.
- **Two-bone IK and look-at** for hands, feet and heads, so a blade can follow a drawn arc and a
  rifle can track a moving target.
- **Separate pieces where the idea needs them.** Detachable weapons, remote drones, launched fists,
  anchor heads, combining parts and carrier turrets are their own meshes from their own concepts.
- **Damage states.** Three levels per machine: clean, scorched with sparks, and breached with a
  missing plate and exposed inner frame. Done with decals, emissive masks and hidden mesh groups,
  not separate models.
- **Destruction.** A pre-fractured set of chunks per machine swaps in on a kill.

## 6. Effects kit

Built once as reusable, pooled parts, then combined per attack.

| Family | Parts |
|---|---|
| Beams | Core, glow sheath, crawling arcs, light cast on both machines and the ground, heat shimmer, a burn line left on terrain |
| Ballistics | Tracers, muzzle bloom, casings that bounce, recoil dust rings |
| Missiles | Individually steered bodies with ribbon smoke trails, staggered launch, converging paths, proximity detonations |
| Melee | Blade ribbons, ink-streak overlay, spark showers at contact, cleaved-plate debris |
| Explosions | White flash, core fireball, rolling smoke, shock ring, debris with trails, scorch decal |
| Barriers | A look per faction. Impacts ripple, overloads crack and shatter into shards |
| Thrusters | Nozzle flame by throttle, afterburner diamonds, dust or spray kicked from the surface |
| Charge-up | Particles drawn inward, lights dim across the set, a rising tone, a bloom that snaps shut before release |
| Environment | Glass blown out of buildings, trees flattened, water columns, cloud layers punched through, debris fields in space |

**The world answers.** When a giant charges, the sky darkens. When a carrier fires, the sea under the
gun flattens. In space, the report is cut and the impact is felt through the cockpit instead.

## 7. The drawn layer

A 2D layer over the 3D scene carries the character of each source series.

- **Cut-ins.** Bust portraits with expression sets and animated layers for eyes, mouth and hair.
  Cockpit light on the face matches the weapon being fired. Panels slide in on a diagonal; partner
  and combination attacks split the screen into two or more panels that slam together.
- **Attack title cards.** The attack's name appears once, on the release. Each series has its own
  typography: stencilled plates for the military series, brush strokes for the hero series, engraved
  script for the mystic series, and unstable glyphs for the outsiders.
- **Lines.** Speed lines on travel shots, focus lines on wind-ups, ink streaks on blade arcs.
- **Numbers.** Damage counts up on the hold, lands with a small stamp, and is always the engine's
  number.

## 8. Sound and music

- **Theme takeover.** When a lead pilot attacks, their theme takes over from the stage music at the
  cut-in, at a marked entry point in the track, not from the top.
- **Beat-locked finishers.** Each theme carries a bar and beat map. The director stretches a hold
  inside its allowed window so the final impact of a signature lands on the next downbeat.
- **The silence beat.** Music and ambience duck to near nothing for 150 to 300 ms before the biggest
  hit of a sequence.
- **Layered weapon sound.** Mechanism, report, tail, and a low layer felt more than heard. Impacts
  have their own four layers. Servo and footfall foley for every pose change.
- **Voice.** One voice per named pilot. Line types: attack call, signature call, hit, dodge, taking
  damage, low health, kill, support entry, guardian entry, and matchup lines against named rivals.
  About 30 lines per lead pilot, 12 per supporting pilot, 6 per enemy ace.
- **Judged by ear.** Every sound and line is auditioned on a sound desk page before it ships, and is
  listed as not verified by ear until the owner has listened.

## 9. Variation

### 9.1 Outcome variants
Every sequence has branches after the release: hit, miss, guarded, barrier, and kill. The kill branch
of a signature is its own ending, not the hit ending with an explosion added.

### 9.2 Takes
Standard and heavy attacks have two or three alternate camera takes chosen at random with no
immediate repeat.

### 9.3 Context
Lines and shots change with the matchup: rival against rival, a pilot protecting a specific ally, a
first use of a new weapon, a finishing blow on a boss, a target far larger or smaller than the
attacker.

### 9.4 Rule-breaking, on purpose
The outsider faction does not obey the film language. Their signatures cut through the letterbox
bars, scratch the lens, desynchronise the cut-in panels and, at their worst, crack the damage
numerals. Nobody else in the game is allowed to do this, which is why it lands.

## 10. Attack archetypes

Each lead machine gets one idea. These are the working ideas for the first cast.

| Series | Machine idea | What its attacks look like |
|---|---|---|
| A, military | An 18 m test frame built around tethered rail anchors | It fires anchors into terrain or the target and slingshots itself. The camera rides the cables |
| B, hero | A 50 m giant whose engine is a resonance core | Every blow rings a note. The last blow tolls, and the sound itself is a visible ring that does the damage |
| C, mystic | A grown, not built, machine with a brush-bladed spear | Its slashes hang in the air as ink strokes, then detonate along the stroke order |
| D, outsiders | Things that should not be in frame | They enter from behind the camera and damage the picture itself |
| Carrier | A 400 m ship with a bridge crew | Orders shouted down a chain of command, turrets tracking, one main gun that takes the whole screen |

General templates, reused across the roster with their own dressing:

- **Rush-through.** Dash, a flurry seen from three angles, pass through, hold back to back, delayed
  detonation.
- **Full burst.** Every weapon opens in sequence, each with its own insert shot, then all at once.
- **Swarm.** A staggered missile launch, the camera threading between trails, the target twisting
  through most of them.
- **Drop.** Climb past the cloud deck, a still beat against the sun, the fall, the crater.
- **Remote weapons.** Drones detach, surround, fire in a pattern that draws a shape.
- **Shift.** A change of form mid-attack that is the attack.
- **Grapple.** Catch, lift, a throw that uses the terrain.
- **Long shot.** A sniper's patience: breath, wind, one round, the hit seen from the target's side.

### 10.1 Worked storyboard: signature, "Pendulum Break" (series A lead)

Full cut 21 s. Beat-locked: shot 9 lands on a downbeat.

| # | Time | Shot | Camera | Action | Effects and overlay | Sound |
|---|---|---|---|---|---|---|
| 1 | 0.0 | Cut-in | Panel over wide | Pilot checks tension gauges, exhales, commits | Panel slides in, theme enters at its marked bar | Line: attack call |
| 2 | 1.4 | Release | 35 mm, locked low | Both forearm launchers fire past the target, one high, one low | Cable ribbons, muzzle bloom, title card | Twin reports, cable whine |
| 3 | 2.6 | Insert | 85 mm, tight | Anchor heads bite into a tower block and bedrock behind the target | Concrete burst, glass falls | Two heavy bites |
| 4 | 3.6 | Wind-up | 18 mm under the machine | Winches lock, feet leave the ground, cables go taut | Dust ring, focus lines | Rising winch tone |
| 5 | 5.0 | Travel | Cable-rider cam | The machine whips around the target in a rising arc | Streaked background, smear on limbs | Wind roar, theme lifts |
| 6 | 8.2 | Reaction | Over target's shoulder, 85 mm | Target turns, fires, tracers pass under the arc | Tracers, near-miss sparks | Target's line |
| 7 | 10.0 | Apex | 200 mm, sun behind | Release of the high cable; a still silhouette, heel blade deploying | Lens flare, speed ramp to 20% | Music ducks to nothing |
| 8 | 12.2 | Fall | Top-down, falling with it | The low cable reels in and drags the fall onto the target | Speed lines, time snaps to 100% | Silence, then a rising rush |
| 9 | 14.0 | Impact | Tight profile | Heel blade through the shoulder joint | Impact frame, hit-stop 160 ms, plate shears off | The report on the downbeat |
| 10 | 15.2 | Aftermath | Wide, still | The machine lands in a three-point crouch; cables fall slack around the wreck | Smoke, scorch decal, damage counts up | Debris, cooling ticks |
| 11 | 18.5 | Button | 85 mm on the visor | Cables reel home; one catches and has to be tugged | Visor glint | Pilot's line, dry |

Kill variant: shot 9 continues through the torso, shot 10 is seen through the falling plate.
Miss variant: at shot 6 the target cuts the high cable; the fall goes wide and the pilot recovers
with a skid. Guard variant: the heel meets a shield, both slide back, the shield is left gouged.

### 10.2 Worked storyboard: combination, "Resonance Cross" (series A lead with series B lead)

Full cut 30 s. Two panels in the cut-in. Beat-locked on shots 8 and 11.

| # | Time | Shot | Camera | Action | Effects and overlay | Sound |
|---|---|---|---|---|---|---|
| 1 | 0.0 | Split cut-in | Two diagonal panels | The test pilot calls the plan; the hero pilot has not listened to it | Panels slam together | Both lines overlap |
| 2 | 2.0 | Scale shot | 18 mm, ground level | The 18 m frame sprints between the giant's feet | Dust, footfall shake | A deep step, a light sprint |
| 3 | 3.6 | Release | Orbit, 35 mm | Four anchors fired in a cross around the target | Four cable ribbons | Four reports in rhythm |
| 4 | 5.5 | Insert | 85 mm | Anchors bite; cables pull taut and pin the target at the crossing | Cables hum, visible vibration | A chord from four strings |
| 5 | 7.2 | Reaction | Tight on target | It strains, one cable frays | Sparks along the cable | Metal groan |
| 6 | 9.0 | Wind-up | Low, 18 mm, slow push | The giant plants, draws its fist back; the sky dims, the core glows through the chest plates | Particles drawn in, lights dim | Rising drone, music thins |
| 7 | 12.5 | Cut-in | Hero panel, full width | The attack name, shouted | Title card in brush type | Signature call |
| 8 | 14.0 | Impact one | Profile, 200 mm | The fist strikes the cable crossing, not the target | Impact frame, a ring of sound expands | First toll, on the downbeat |
| 9 | 15.5 | Travel | Along a cable | The wave runs down each cable as a standing wave toward the pinned target | Ribbon distortion, streaks | The pitch climbs |
| 10 | 18.0 | Hold | Wide, still | Everything stops. The target rings | Time at 15% | Near silence |
| 11 | 19.5 | Impact two | Tight, then crash out to wide | The target shatters from the inside along the cable lines | Second impact frame, shock ring, debris | Second toll, on the downbeat |
| 12 | 22.5 | Aftermath | High wide | Four cables fall. The frame stands on the giant's shoulder | Smoke column, damage counts up | Tail of the bell |
| 13 | 26.0 | Button | Two-shot | The test pilot points out that was not the plan. The hero pilot agrees it was better | None | Two lines, theme resolves |

## 11. Carriers

- **Launch.** Stage openings and reinforcements use a catapult launch sequence: deck crew lights, the
  shuttle, the kick, the fall away from the hull. Short cut after the first viewing of each machine.
- **Bridge cut-ins.** A carrier attack is a chain of command: the captain orders, gunnery answers,
  the helm braces. Three small panels in sequence, not one.
- **Guns.** Turrets track before they fire. Broadsides ripple bow to stern. The main gun gets a
  combination-tier sequence with the ship's own warning klaxon and a recoil that moves the hull.
- **Scale language.** A carrier never fits the frame in a close shot. Machines cross in front of it
  as specks. When a carrier is the target, the attacker's shots are staged against a wall of hull.
- **On the map.** Docking, resupply and sortie are short in-map animations, not scene changes.

## 12. Player control and comfort

- Skip at any time. Hold to fast-forward. Per-attack memory of "seen it, use the short cut".
- Scene length setting: full, short, or map-only, where the exchange is animated on the board.
- Reduced-flash mode, screen-shake slider and letterbox toggle. Reduced-flash versions are authored,
  reviewed and tested like the main cut.
- Subtitles for every line, with speaker names.

## 13. Technical design

- **A timeline is data.** Tracks: camera, one per actor, effects, drawn layer, dialogue, audio,
  post-processing, time-warp. A scene is a pure function of time and the exchange result, so any
  frame can be rendered alone and scrubbed in either direction.
- **The engine decides, the director shows.** The rules engine resolves the exchange first and hands
  the director a list of events with final numbers. The director never computes an outcome.
- **Assembly.** The exchange director picks sequences, variants and takes, stitches them with
  transitions, and resolves beat locks against the music clock.
- **No hitches.** Every model, texture, shader and sound for a scene is loaded and compiled before
  the dive-in begins. Effects are pooled. Nothing is created on the frame it is first shown.
- **Budgets.** 60 frames per second on a mid-range desktop GPU and 30 on a recent phone, through
  three quality tiers that lower post-processing, particle counts and shadow quality in that order.
- **Checks.** Every timeline validates against a schema. A test renders each sequence at its key
  times and fails on missing assets, actors out of frame at an impact, or a broken screen direction.

## 14. Process: how an attack gets made

| Step | Output | Gate |
|---|---|---|
| 1. Idea | One sentence and the three beats | Fits the machine's one idea |
| 2. Storyboard | A shot table like 10.1 | Laws 1 to 6 hold on paper |
| 3. Animatic | Grey boxes, real camera, real timing | Reads with no effects or sound |
| 4. Blocking | Key poses on the real rig | Freeze-frame test on the impact |
| 5. Polish | In-betweens, secondary motion, effects, drawn layer | Mute test |
| 6. Sound | Foley, weapon layers, voice, music cues, beat lock | By-ear pass on the sound desk |
| 7. Variants | Miss, guard, barrier, kill, short cut, reduced-flash | Each one reviewed, none auto-derived |
| 8. Dailies | A keyframe strip and a clip for the owner | Owner's eyes |

**The cutting room** is a page in the dev build: pick any attack, attacker, target, terrain and
outcome; scrub the timeline; toggle tracks; step frame by frame; export a strip of the key frames.
Addressable by URL, so a test or a reviewer can open an exact frame of an exact take.

## 15. Content budget

| Scope | Machines | Sequences | Of which signature or above |
|---|---|---|---|
| Showcase (first playable) | 2 | 5, all with full variants | 1 signature |
| Vertical slice stage | 5 player, 4 enemy types, 1 boss, 1 carrier | About 24 | 4 signature, 1 partner, 1 combination, 1 carrier main gun |
| Chapter 1 | About 14 player, 10 enemy types, 3 bosses, 1 carrier | About 70 | 14 |

Standard-tier sequences are built from the templates in section 10 with per-machine dressing.
Signature tier and above are always bespoke.
