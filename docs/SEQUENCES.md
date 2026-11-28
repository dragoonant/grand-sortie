# Shot lists: signature, combination and carrier sequences

The director's storyboards for the nine bespoke sequences the data names. Each obeys
`docs/BATTLE-DIRECTION.md` (three beats: intent, release, consequence; one idea per attack; cuts on
action; anticipation and overshoot; hit-stop; an impact frame; a hold after the hit; a distinct kill
ending) and is built with the Builder in `src/scene/builder.ts` and the helpers in
`src/scene/sequences/common.ts`. Every one needs a full cut, a short cut, the five outcomes, a
reduced-flash reading, and marks `release` and `impact`. Lines come from `c.line(...)`; never write
dialogue in a sequence. Poses available per machine are in `public/assets/manifest.json`.

Timing is in seconds from the start of the sequence, for the full cut on a hit. Shorten freely for the
short cut: keep the release, the impact and one beat of consequence.

## 1. `halyard-lash` (Halyard-07, Anchor Lash, heavy, 9 to 12 s)
**Idea:** it does not go to the target. It brings itself to the target, on a cable.

| t | Shot | Action | Effects, overlay, sound |
|---|---|---|---|
| 0.0 | Two-shot, then push on Halyard | `ready`. Forearm comes up, winch spins | `servo`, focus lines |
| 0.9 | Release, locked, low | `strike`: the anchor head fires on its cable | `cable` from the hand socket to the target's core, `muzzle`, title card, sfx `cable` |
| 1.3 | Insert on the target | The anchor bites; the target jolts toward the camera | `spark`, small `shake`, sfx `impact` |
| 1.7 | Wide, camera follows | The winch reels: Halyard is yanked across the gap, feet off the ground, cable shortening | speed lines, ghost, `dust` at take-off, cable stays taut |
| 2.3 | Impact, tight | `special` (the flying heel) lands as the cable runs out | `impact()` strength 1.3 |
| 3.2 | Consequence | The anchor releases and reels home; Halyard hops back to its mark | cable goes slack then retracts, `dust` on landing |
| 4.5 | Button | `idle`; the winch clicks home | sfx `lock`, the `hit` line |

**Miss:** the anchor passes the target and bites nothing; the cable reels home empty, the pilot recovers
with a half step. **Guarded:** the anchor clangs off the guard, Halyard still reels in and its heel
skids off the shield; both slide apart. **Barrier:** the anchor stops dead on the field with a ripple.
**Kill:** the reel pulls the target off its feet toward Halyard; they meet in the middle; `destroy`.

## 2. `pendulum-break` (Halyard-07, signature, 18 to 24 s)
**Idea:** two anchors, one pivot, and everything else swings.

| t | Shot | Action | Effects, overlay, sound |
|---|---|---|---|
| 0.0 | Cut-in over the wide | Ines, `shout`, with her weapon line; theme takeover; letterbox in | `cutin`, `music('theme')` |
| 1.6 | Release, low and locked | `strike`: both launchers fire past the target, one high up-screen behind it, one low into the ground behind it | two `cable`s to fixed points (high: 500 px beyond the target and 700 up; low: 260 beyond, on the ground), title card |
| 2.6 | Insert | Both anchors bite: a burst high in the air off-screen edge, a burst in the ground | `spark`, `debris`, sfx `impact` twice |
| 3.4 | Wind-up, under the machine | Winches lock; Halyard crouches (`guard` pose works as the crouch), then leaves the ground | `dust` ring, focus lines, sfx `charge-heavy` rising, cables taut |
| 4.6 | Travel, camera follows | It whips up and around in a rising arc on the high cable, to a point high above the target | speed lines, ghost, blur, `camFollow` |
| 6.4 | Reaction | Cut to the target: it turns its head, fires or braces; tracers pass under the arc | `tracer` (only if the defender has a ranged weapon), the defender's `damaged` or `counter` line |
| 7.8 | Apex | `special` (the dive kick). Slow motion to about 20%. A still silhouette, high in frame | `darken`, `glint` at the heel, `music('silence')`, then `beatLock` |
| 9.6 | Fall | The low cable reels and drags the fall onto the target | speed lines, time back to full |
| 10.2 | Impact | The heel lands | `impact()` strength 1.8, impact frame, `shockwave` on the ground, `crater` |
| 11.4 | Aftermath, wide | Halyard lands in a crouch on its own side of the target; both cables fall slack around the target | `dust`, the cables droop (amplitude up, tension off) then retract |
| 14.0 | Button | `idle`; one cable snags and has to be tugged (a short jerk on the actor) | sfx `cable`, the `hit` or `kill` line |

**Miss:** at the reaction shot the target cuts the high cable (a `spark` on the cable, which snaps away);
the fall goes wide into the ground beside it; Halyard skids. **Guarded:** the heel meets the guard; both
slide; the ground still cracks. **Barrier:** the heel sparks across the field and Halyard kicks off it
back to its mark. **Kill:** the heel goes through; `destroy` in the `crush` style; Halyard lands with its
back to the wreck.

## 3. `crucible-fall` (Titan-Volcanic, signature, 18 to 24 s)
**Idea:** the hammer is poured, not swung. The ground answers.

| t | Shot | Action | Effects, overlay, sound |
|---|---|---|---|
| 0.0 | Cut-in | Kell, `shout`, weapon line; theme takeover; letterbox | |
| 1.8 | Low wide under the giant | `ready`: it plants its feet | `stance`, `dust` both sides, `shake` |
| 2.6 | Wind-up, slow push | `special`: hammer overhead. The sky dims. Heat gathers at the hammer head | `darken`, `charge` at the hand socket in orange, flame `thruster`s rising from the shoulders, `glow` on the actor climbing, sfx `charge-heavy`, `fire` |
| 4.6 | Title, then silence | The attack's name; everything holds | title card (series B), `music('silence')`, `beatLock` |
| 5.4 | Release | The leap; it hangs at the apex in slow motion, white-hot | `leap`, ghost, slow motion 0.2, `glint` |
| 6.6 | Fall and impact | `strike`: the hammer comes down on the target | speed lines, `impact()` strength 2, impact frame |
| 6.9 | The ground answers | A column of fire erupts under the target; cracks race outward | a vertical `beam` in fire colours from the ground upward, `explosion` large, `shockwave`, `debris`, `crater`, long `shake` |
| 8.6 | Hold | Nothing moves but smoke and embers | `smoke`, `darken` back to 0 |
| 10.0 | Aftermath | Volcanic steps back out of the smoke to its mark; the hammer head ticks as it cools | `cooling`, `smoke` at the hand, `glow` fading |
| 12.0 | Button | `idle`; the `hit` or `kill` line | |

**Miss:** the target steps out; the hammer buries itself; the eruption goes off beside the target.
**Guarded:** the target takes it on its guard and is driven down (a squash) and back; a smaller eruption.
**Barrier:** the hammer rings off the field; the eruption runs around its edge. **Kill:** the target is
inside the column when it goes; nothing is left when the smoke clears.

## 4. `thousand-volt-rush` (Galvan-Rush, signature, 16 to 22 s)
**Idea:** too many hits to count, and she counts them anyway.

| t | Shot | Action | Effects, overlay, sound |
|---|---|---|---|
| 0.0 | Cut-in | Vivi, `shout`, weapon line; theme takeover; letterbox | |
| 1.5 | Push in | `ready`: the shoulder coils light; arcs jump between them and the fists | `lightning` between the two shoulder points, `charge` in electric blue, sfx `lightning`, `beam-charge` |
| 2.6 | Release | `special`: the sprint. A lightning trail on the ground | `approach` with a longer run, `lightning` trailing, title card |
| 3.3 | The flurry, 2.4 s | Ten punches alternating `strike` and `ready`, each with a 30 to 40 ms hit-stop. Three camera positions in rotation: tight on the fists, the target taking it, the wide | `spark` and a short `lightning` at each contact, rising `shake`, sfx `punch` at rising pitch, a hit counter in the overlay if the builder has one (else skip) |
| 5.8 | Wind-up for the last | Fist back, coils screaming, a half-second hold | `charge`, focus lines, `music('silence')`, `beatLock` |
| 6.6 | Impact | The last punch | `impact()` strength 1.8, impact frame |
| 6.8 | The bolt | A lightning strike from the top of frame onto the target | vertical `lightning` (thick), `screenFlash`, `shockwave` |
| 8.2 | Aftermath | Galvan skids to a stop past the contact point, then hops back to its mark; sparks crawl over the target | `dust`, `spark`s on the target for a second |
| 10.0 | Button | `idle`; the `hit` or `kill` line | |

**Miss:** the target gives ground ahead of the flurry; every punch finds air; the last one carries her past
and she skids. **Guarded:** the flurry lands on the guard; the last punch slides the target back; the bolt
grounds through the shield. **Barrier:** the fists drum on the field, arcs spreading across it.
**Kill:** the bolt is what destroys it.

## 5. `constellation-rend` (Astral-Chimera, signature, 18 to 24 s)
**Idea:** she draws a figure in the sky with the target at its centre, and then it happens.

| t | Shot | Action | Effects, overlay, sound |
|---|---|---|---|
| 0.0 | Cut-in | Seren (no shout; `neutral` or `shout`), weapon line; theme takeover; letterbox | |
| 1.8 | Wide, slow rise | `special`: she rises, wings spread, spear overhead. The sky dims | `darken` 0.7, sfx `charge-heavy` soft |
| 3.2 | The points | Seven points of light appear one by one around the target, on a rough circle | `glint` at each, sfx `glint` at rising pitch |
| 4.6 | Release | She vanishes (alpha to 0 with a ghost). Seven strokes draw themselves point to point, each passing through the target | `ink` strokes in pale star colours along straight paths, sfx `slash` for each, title card on the first, small `shake`s |
| 6.6 | Reappear | She is back at her mark, `ready`, spear lowered, turned a little away. Time slows | slow motion 0.3, `music('silence')`, `beatLock` |
| 7.6 | Impact | The strokes burst in the order they were drawn; the last is the hit | `spark` along each stroke, impact frame on the last, `impact()` strength 1.7 |
| 9.2 | Aftermath | The figure fades as falling light; `idle` | `darken` to 0 |
| 10.5 | Button | The `hit` or `kill` line | |

**Miss:** the target leaves the figure before the last stroke closes; the strokes burst in empty air.
**Guarded:** the bursts land on the guard. **Barrier:** the strokes are drawn on the surface of the field
and crack it without breaking through. **Kill:** the target comes apart along the strokes.

## 6. `full-burst` (Grand-Goliath, signature, 14 to 20 s)
**Idea:** everything it is carrying, in the order it was loaded.

| t | Shot | Action | Effects, overlay, sound |
|---|---|---|---|
| 0.0 | Cut-in | Dov, weapon line; theme takeover; letterbox | |
| 1.5 | On Goliath | `guard` then `fire`: the shield is planted, hatches open, the cannons spin up | `hatch`, `servo-heavy`, `dust` |
| 2.6 | Lock | Brackets settle on the target | focus lines on the target, sfx `lock-wide` |
| 3.2 | Release, three inserts on action | The rifle; then both rotary cannons; then the missiles leave | `special` pose; `tracer` single; `tracer` streams from both shoulder points for 1.6 s with `muzzle` flicker; `missile` salvo of 10; title card; sfx `rifle`, `mg-loop`, `missile-launch` |
| 5.2 | Travel | A side track along the stream toward the target | speed lines, `camFollow` on the missiles |
| 6.0 | Impact | The stream chews across the target, then the missiles arrive in a rolling chain | many small `explosion`s, then three medium ones, `impact()` strength 1.6 on the last |
| 8.0 | Hold | Smoke | `smoke` |
| 9.0 | Aftermath | Barrels spin down; casings fall; hatches close | `mg-tail`, `hatch-close`, `vent` |
| 11.0 | Button | `idle`; the `hit` or `kill` line | |

**Miss:** the target weaves through; the chain of explosions walks the ground behind it.
**Guarded and barrier:** as the templates do, with the chain breaking on the guard or the field.
**Kill:** the last missile finds the wreck already burning.

## 7. `anvil-cross` (Halyard-07 with Titan-Volcanic, combination, 24 to 34 s)
**Idea:** the rigger makes the anvil. The forge brings the hammer.
Either machine may be the user. Find the two by machine id among `c.att` and `c.partners`: the one with
id `halyard` is the rigger, `volcanic` is the forge.

| t | Shot | Action | Effects, overlay, sound |
|---|---|---|---|
| 0.0 | Split cut-in | Ines and Kell together, each with their line for this weapon; theme of the user; letterbox | `splitCutin` |
| 2.2 | Scale shot, ground level | The rigger sprints forward past the forge's feet | `dust`, speed lines, `shake` from the giant's step |
| 3.6 | Release one, orbiting | `strike`: four anchors go out in a cross around the target: two high, two low | four `cable`s to points around the target, `muzzle` at each launch, sfx `cable` four times in rhythm |
| 5.2 | Insert | They bite. The cables snap taut. The target is pinned at the crossing | `spark`s, the target jerks and is held (small shaking rotation) |
| 6.6 | Reaction | The target strains; one cable sings | cable vibration up, the defender's `damaged` line |
| 8.0 | Wind-up, low, slow push | The forge plants and raises the hammer (`special`). The sky dims | `darken`, `charge` at the hammer, flames, sfx `charge-heavy` |
| 11.0 | Title | The attack's name | title card, `music('silence')`, `beatLock` |
| 12.0 | Impact one | `strike`: the hammer comes down on the pinned target | `impact()` strength 2, impact frame, a `ring` of sound expanding |
| 12.6 | Travel | The blow runs out along all four cables as standing waves | cable vibration high, small `lightning` or `spark`s running outward |
| 14.0 | Impact two | The four anchor points burst; the target at the centre goes with them | four `explosion`s then a large one at the centre, `shockwave`, second impact frame (reduced-flash: one held frame only) |
| 16.5 | Aftermath, wide | Four cables fall slack. The rigger stands in front of the forge | `smoke`, cables droop and retract |
| 19.0 | Button | Both `idle`. The user's `hit` or `kill` line, then the partner's | |

**Miss:** the target tears one anchor free before the hammer falls and slips the cross; the hammer strikes
the empty crossing. **Guarded:** it takes the hammer on its guard, still pinned. **Barrier:** the cables
wrap the field instead; the hammer rings on it. **Kill:** the centre burst leaves nothing.

## 8. `keel-cannon` (Longwake, area line, combination tier, 12 to 16 s before the cuts to targets)
**Idea:** a chain of command, then one line of light.

| t | Shot | Action | Effects, overlay, sound |
|---|---|---|---|
| 0.0 | Alarm | The ship as a set piece, only part of it in frame | sfx `klaxon`, letterbox |
| 0.8 | Bridge cut-ins | Odile with her line for this weapon, then Sorrel and Tam as two smaller panels | `splitCutin` of three, theme takeover (`theme-longwake`) |
| 3.2 | On the bow | The keel gun charges. Light is drawn in. The ground under the bow flattens | `charge` large at the muzzle point, `darken`, `dust` pushed outward both sides, sfx `charge-heavy` |
| 5.6 | Silence | Hold | `music('silence')`, `beatLock` |
| 6.2 | Release | The beam, across the whole frame; the hull recoils backward | a very thick `beam`, `screenFlash` (reduced-flash: `darken` to 0 instead), long `shake`, title card |
| 8.4 | Hold | The beam thins and ends | |
| 9.0 | Aftermath | Steam vents along the keel | `vent`, `smoke`, `cooling` |

The director then cuts to the struck units as the area rules in `docs/spec/20-scene.md` section 6 say.

## 9. `eclipse-waltz` (Astral-Phantom, enemy signature, 16 to 22 s)
**Idea:** two blades, two moons, and no light between them. `crossesAxis: true`.

| t | Shot | Action | Effects, overlay, sound |
|---|---|---|---|
| 0.0 | Cut-in | Noct, `smile`, weapon line; `theme-noct`; letterbox | |
| 1.8 | Two-shot | Phantom inclines its head (a small bow: a forward rotation and back) | sfx `draw` |
| 2.8 | The moons | The two crescent rings leave it and take station either side of the target, one high, one low. The sky goes violet-dark | two `slash` arcs held as slow orbiting crescents (or `ring`s in magenta), `darken` 0.75 |
| 4.2 | Release | Phantom vanishes. Four crossing cuts, each from the opposite side to the last; it is visible for two frames in `strike` at each end, mirrored as needed | four big `slash` arcs through the target in magenta, `glint`s, sfx `slash-big`, title card on the first |
| 6.2 | The eclipse | The two rings close over the target. For three frames the screen is black with a thin magenta ring | `darken` to 1 for 0.12 s, a `ring` |
| 6.4 | Reappear | Phantom is back on its own side, back half turned, blades lowered. Slow motion | `music('silence')`, `beatLock` |
| 7.4 | Sheathe | The click | sfx `sheathe` |
| 7.5 | Impact | The four cuts open in order, the last on the click | `spark`s, impact frame, `impact()` strength 1.7 |
| 9.2 | Aftermath and button | `idle`; the `hit` or `kill` line | `darken` to 0 |

**Miss:** the target is not there when the rings close; the cuts open on air. **Guarded:** sparks along the
guard. **Barrier:** four bright lines scored across the field. **Kill:** it falls apart along the cuts
after the click.
