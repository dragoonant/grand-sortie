# Game design

What the game is and how its systems fit. Decisions live in `PLAN.md`; exact rules will live in
`docs/spec/10-rules.md` with rule ids, and where this file and the spec disagree, the spec wins. Battle
scenes have their own document, `docs/BATTLE-DIRECTION.md`. Names are working proposals.

## 1. Pillars

1. **A crossover of shows that never existed.** The cast is built as four or five "source series",
   each with its own genre, tone, look and music. The joy is watching them collide. Every team must
   feel like it could carry its own series.
2. **The attack scene is the reward.** Every fight resolves in a staged scene with the pilot's theme,
   a cut-in and a line. Always skippable, never mandatory.
3. **The hangar is half the game.** One universe means shared hardware: weapons move between
   machines, pilots move between frames of the same family, prototypes lead to production models
   and successors.
4. **Readable tactics, generous power fantasy.** Every number is visible before the player commits
   and comes from the engine. The player is meant to feel strong. Challenge comes from optional
   objectives, not hidden information.
5. **Characters talk to each other.** Lines change by matchup. Rivals get their own exchanges.

## 2. Player loop

```
Episode card -> Story scene -> Deployment and launch -> Stage -> Results -> Next-episode preview
                                                                              |
        Intermission: upgrade, loadout, pilots, wings, save  <----------------+
```

A campaign is a run of stages ("episodes") with at least one route split, and an ending branch driven
by how many ace objectives the player cleared.

## 3. The stage

- **Board.** A 3D isometric board of square tiles. Wheel zooms, right-drag rotates, middle-drag pans,
  left picks. Units are picked by their tile only, and a model never blocks a tile behind it.
- **Terrain.** Each tile type has a move cost and a defence or evasion bonus: open ground, forest,
  city block, water, ridge, base. Space stages have debris and fields.
- **Altitude.** Two layers, ground and air, plus underwater and space as environments. Machines and
  weapons carry a rating for each.
- **Phases.** Player phase, then enemy phase. On the enemy phase the player chooses a response to each
  attack: counter, guard or evade.
- **Forecast.** Before every commit: hit chance with its breakdown, damage, the response, the counter,
  costs, and whether a support or guardian will step in.
- **Events.** Reinforcements on a turn or trigger, bosses that withdraw under a health threshold,
  mid-stage conversations, objectives that change.
- **Goals.** Win and loss conditions per stage, and one optional ace objective.

## 4. Units

### 4.1 Pilot
Level, six combat stats, Resolve points, a personal list of Resolve commands, learned skills, a kill
count with an ace bonus at a threshold, and bonds with specific other pilots.

### 4.2 Machine
Health, energy, armour, mobility, size class, movement types, environment ratings, weapon mounts, part
slots, and one or two abilities such as a barrier, field repair, resupply, a change of form or a
combine.

### 4.3 Weapons
Power, range band, accuracy and critical modifiers, ammunition or energy cost, a usable-after-moving
flag, area patterns, a Fervor requirement and environment ratings. Portable weapons move between
machines within a weight budget.

### 4.4 Fervor
A per-unit morale gauge that starts at 100 and rises with kills, hits taken and time on the field. It
scales damage dealt and taken and unlocks the strongest weapons and abilities. It is the pacing
engine of every stage: the wild attacks arrive when the fight has earned them.

### 4.5 Resolve commands
One-shot effects a pilot pays for with Resolve points, any time on the player's phase. Each pilot
knows about six, learned by level, and the mix is part of their character. The working families:

| Family | Effects |
|---|---|
| Certainty | The next attack cannot miss; the next attack against you misses |
| Force | The next attack deals double damage; the next attack ignores barriers and guard |
| Endurance | Take a quarter damage for a turn; repair yourself |
| Tempo | Extra movement this turn; act again after a kill |
| Team | Repair an ally; raise an ally's Fervor; give an ally your next action's bonus |
| Pressure | Lower an enemy's Fervor; expose an enemy's stats and lower its evasion |
| Fortune | Double the credits from the next kill; double the experience |
| Restraint | Leave the target at minimal health, for captures and persuasions |

### 4.6 Size
Four classes, from 18 m frames to 400 m carriers. Size shifts hit chances and damage both ways and is
always shown on screen in the scene.

## 5. Fighting together

- **Support.** An adjacent ally with the skill adds a follow-up attack, or steps in to take a hit.
- **Wings (partner attacks).** Two units are paired in the intermission or on the field. A wing shares
  a tile, moves at the slower one's speed, and attacks together: each member's attack in one exchange,
  or a single partner attack that only that pair's weapon classes unlock. Wings can split and reform
  mid-stage.
- **Combination attacks.** Named attacks between specific pilots or machines, usable when the partners
  stand adjacent, both have the Fervor, and both pay the cost. The biggest are story unlocks.
- **Carriers.** See section 5.1.

### 5.1 Carriers
- A carrier is a deployed capital unit with a captain and a bridge crew. Each crew member brings their
  own Resolve commands, so a carrier is the deepest pool of them on the field.
- Machines launch from it at stage start and as reinforcements, and can dock on its tile to repair,
  rearm, swap portable weapons and change pilots. A docked unit is safe and out of the fight.
- It carries turrets for defence, broadsides for range, and one main gun with an area pattern and a
  heavy Fervor requirement.
- Losing the carrier loses the stage. Protecting it while using it as a weapon is the tension.
- Later carriers add abilities: a field over adjacent allies, a second deck, a ramming prow.

## 6. Setting: structure first

The structural requirement comes from pillar 1. The source series:

| Slot | Genre | Machines | Tone | Scene language |
|---|---|---|---|---|
| A | Military test-pilot drama | 18 m frames, modular weapons, production variants | Grounded, political | Long lenses, hard cuts, stencilled title plates |
| B | Hot-blooded hero show | One-of-a-kind 50 m giants with named attacks | Loud, sincere | Low wide angles, brush titles, beat-locked blows |
| C | Mystic and elemental | Grown machines with spirits, from another world | Mythic, melancholy | Ink strokes that hang in the air, engraved script |
| D | The outsiders | Things from elsewhere | Uncanny, escalating | They break the film language itself |
| E, later | The mirror | Counterparts from a parallel history | Tragic, personal | Our own shots, reversed |

First cast ideas, one idea per machine:

- **Series A lead:** a test frame built around tethered rail anchors. It slingshots itself on cables.
- **Series B lead:** a giant whose engine is a resonance core. Every blow rings; the last one tolls.
- **Series C lead:** a grown machine with a brush-bladed spear whose strokes detonate in stroke order.
- **The carrier:** a converted orbital tug with a salvaged main gun and a crew that was never meant to
  fight a war.

A strawman premise, to argue with: a space-elevator consortium secedes from the surface nations, and
the labour frames that built the elevator become the first war machines. The war is interrupted when
something answers a signal the elevator's anchor station has been sending by itself for forty years.

The world one-pager, factions and cast follow the owner's reaction (`PLAN.md` Q6).

## 7. Art direction

- **Machines.** Original designs, each readable from its silhouette, back unit and main weapon. Heads
  are sensor housings, never faces, and nothing borrows a known design's crest, colours or outline.
  The look is the owner's concept sheets (`PLAN.md` D11): compact machines about 2.5 to 3 head-heights
  tall, dark ink outlines, soft painted shading, saturated colour and gold trim. New machines are drawn
  with the style LoRA trained on those sheets (`docs/LORA.md`).
- **Prompts** describe machines in measurements and materials only. The knowledge base's banned word
  list applies to every prompt, template and brief and is not copied here.
- **Pilots.** Bust portraits with expression sets and one cut-in pose each. One trained style for the
  whole cast, built from our own approved renders, so thirty characters look like one production.
- **Sets.** The battle set is built from the tile: terrain kit, sky, time of day, weather.
- **Interface.** `docs/presentation-concept.md`.

## 8. Intermission

- Spend credits on machine stats and weapon upgrades, with a bonus for a fully upgraded machine.
- Swap portable weapons within the weight budget; fit parts in slots.
- Seat pilots in compatible frames; form and break wings.
- Spend training points on pilot skills and stats.
- Library: cast and machine files, a music player, and the scene viewer for every attack seen so far.
- The game autosaves after every accepted action and offers Continue on the title, naming what it
  reopens.

## 9. Story

- Scenes with a background, portraits and a text box, written as plain-text scripts that also drive
  in-stage events.
- Route choices, secret machines and pilots earned by in-stage conditions, enemies who can be talked
  down, and mid-campaign upgrades for lead machines.

## 10. Risks

| Risk | Mitigation |
|---|---|
| Scene volume swamps everything | Templates for the standard tier, bespoke only for signature and above, and the pipeline proven on two machines before the roster grows |
| Generated meshes resist rigging | Rig-pose concepts, separate weapons, weights solved on a welded copy; regenerate a machine before fighting its mesh |
| Campaign scope | Ship in chapters; chapter 1 is a complete arc |
| Cast and machine consistency | One trained portrait style; one machine style LoRA trained on the owner's sheets |
| Balance across free weapon and pilot swapping | Headless sim from the first engine milestone; every balance change carries a sim result |
| Drifting toward the inspiration | Own terms, own interface, own world; check prompts and copy against the inspiration's marks before each batch |
| Phone performance in long scenes | One persistent renderer, warm-up, one skinned mesh per machine, three quality tiers |
