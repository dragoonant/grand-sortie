# Balance pass: three-stage playtest

Every figure below says how many games stand behind it. "Game" means one seeded campaign pass through ep1, ep2, ep3
with the sim's `autoPlayer` (player) against `enemyPolicy` (enemy). Rows are noisy: with 60 games a win rate moves about
+-6 points, with 100 about +-5, with 200 about +-3.

## How it is measured

Command: `npm run sim -- --games 200 --seed 1` (also `--stage ep2` to print one stage, `--verbose` to list capped games,
`--no-upgrades`, `--dump --dump-seed N ep3` to print one game turn by turn).

What `tools/sim.ts` does (changed for this pass, `tools/harness.ts` untouched):
- A lost stage is carried forward as if won (`finishStage` on a copy flagged `win`), so ep2 and ep3 always start with the
  roster the story gives them. Each stage is therefore measured on its own.
- Between stages the sim plays the intermission like a person who spends everything: parts go into free slots, then
  upgrades are bought lowest level first (weapons, armor, hull). Without this a player would carry 33000 unspent credits
  into ep3. `--no-upgrades` switches it off. Training points and skills are not spent, so the sim is still a little
  conservative about player power.
- New columns: turns in wins, units lost in wins, ace-objective rate (share of wins that raised `aceObjectives`),
  boss HP left on a loss, how many losses were the carrier dying.

## The autoPlayer (src/ai/index.ts)

`enemyPolicy` is unchanged (the two shared helpers `bestPlan` / `scoreAttack` / `terrainBonus` got optional parameters whose
defaults reproduce the old behaviour; `bench:ai` and `tests/ai.test.ts` pass). `autoPlayer` is now its own policy:

- Carrier: attacks only from where it stands; fires `areaAttack` when it would hit 2+ enemies or a boss; repairs an adjacent
  ally under 60% HP when it has no kill; resupplies; if it is within 2 tiles of an enemy threat tile it steps (at most 4
  tiles from its start) to a tile 2+ clear of threat, otherwise stays. It acts last in the phase.
- Launches docked units on turn 1 (and any unit at >= 80% HP), onto the tile nearest the enemy, never onto a tile where a
  boss blow would finish it.
- Units under 30% HP that are not about to kill, and units the boss could finish this phase, retreat to the carrier and
  dock. A unit under 80% HP with nothing to shoot also docks to heal.
- Focus fire: a unit with a lethal attack goes first; finishing a damaged target scores up to +50%; cover terrain counts
  five times as much as the enemy's scoring; no attack whose counter alone would kill the attacker; no move that ends inside
  a boss's reach for a unit that boss would one-shot (unless the attack kills the boss); units stay within 9 tiles of the
  carrier when advancing.
- Always names the best support attacker; combination weapons are used when legal.
- Commands: `lock` (+ `surge`) before a signature, combination or boss-directed heavy attack, or a surge that turns a hit
  into a kill; `tempo` on a certain kill with another target in reach; after everyone has acted, `secondWind` under 50% HP when
  exposed, `brace` (2+ attackers) or `slip` (one blow of 50%+ of HP, never on the carrier) when the expected damage is at
  least half the unit's HP, `mend` an ally under 45%, `rally` an ally that is under 10 Fervor short of a weapon.
- Respond: unchanged AI-4 logic (counter, evade, guard, ask for cover when lethal and the coverer survives).

Two stalls were found and fixed on the way, both caused by the player making the enemy's scorer see zero:
`slip` on the carrier (every enemy then waits forever; the AI sees 0 damage) and a launch/dock loop for units a boss could
one-shot. A third is data, not AI: base terrain regenerated whoever stood on it, and the boss parks next to the carrier.

## Before (enemyPolicy playing the player side)

Last sim reported by the lead: ep1 win 100%, 7.7 turns, 2.1 units lost; ep2 win 0%; ep3 win 0%, 5.25 lost.
Re-measured on the new harness, 60 games, seed 1, no upgrade spending: ep1 97%, 7.8 turns, 1.93 lost, ace 55% of wins;
ep2 3%, 17.1 turns, 4.88 lost; ep3 0%, 7.8 turns, 5.38 lost, Drago at 52% HP on average when the carrier fell.

## Change log

A-rows change the autoPlayer, R-rows change data. "ep1/ep2/ep3" show win %, average turns, average units lost (all games),
ace % of wins. Rows before R-9 were measured while the autoPlayer was still changing, so they are a story, not a clean
ablation; the leave-one-out table after the log is the clean one.

| Id | Change | Games | Result |
|---|---|---|---|
| A-1 | First autoPlayer, data untouched | 60 | ep1 98/10.0/2.13/20; ep2 3/38.6 (54 games hit the 40-turn cap: carrier slipped, boss sat next to it); ep3 20/20.1/5.17 |
| A-2 | Never attack when the counter alone kills the attacker; count boss surge (x2) as a one-shot | 60 | ep1 98/10.7/1.85/12; ep2 3/38.0; ep3 3/29.4 (units hide, 26 capped) |
| R-1 | Quake: Bedrock Hammer 4200->3600, Shoulder Drill 3200->2800, Gorr melee 160->140 | 60 | ep1 100/9.3/1.20/32 (was 1.85) |
| R-2 | Gorr Resolve base 60->30 (no second surge) | 60 | ep1 100/9.0/1.17/37, no real change; kept |
| A-3 | Retreat and dock when a boss blow would finish the unit | 60 | ep1 100/9.7/0.38/10 |
| R-3 | Phantom evasion: mobility 125->90, Noct evade 170->130 (players hit it 0-20% before) | 60 | ep2 0->73/19.9/1.25/25 (12 capped) |
| R-4 | Phantom power 2900/3400/4700 -> 2400/2800/3800; launch guard (A) | 60 | ep2 93/14.4/0.88/52; ep3 18 |
| R-5 | Drago power 3400/3600/4600/3800 -> 2600/2800/3400/2800, armor 1750->1500, The Seventh melee 170->145, ranged 150->135, defense 150->140, Resolve 90->60; plus the sim's upgrade spending (same run, not separable) | 60 | ep1 100/10.0/0.42/10; ep2 97/12.3/0.62/45; ep3 57/18.6/2.62/12 |
| R-6 | Drago HP 30000->24000, hull regen 3%->2% | 60 | ep3 75/14.4/1.90/27 |
| A-4 | Drop the surge doubling in the boss-reach test (it froze the squad) | 60 | ep1 100/8.2/0.82/48; ep2 100/7.2/1.00/28; ep3 95/11.2/1.83/35 |
| R-7 | Phantom HP 16000->26000 (about 8 solid hits to make it retreat) | 60 | ep2 98/8.8/1.35/29 |
| R-8 | Phantom power 2400/2800/3800 -> 2650/3100/4200 | 60 | ep2 80/16.3/2.32/17, 5 capped (stalls) |
| R-9 | Base terrain regeneration 20%->10%; launch hysteresis (A) | 60 | ep1 100/7.9/0.70/53; ep2 78/12.8/2.47/17; ep3 93/10.8/1.90/34; 0 capped |
| R-10 | Drago HP 24000->30000 | 60 | ep3 88/12.7/2.42/17 |
| R-11 | Drago power -> 3000/3200/4000/3300 | 60 | ep3 78/12.9/2.97/21 |
| R-12 | Drago stance `guardian`->`advance` | 60 | identical to R-11 (the guardian trigger fires at once). Negative, reverted |
| R-13 | Phantom HP 26000->24000, power 2550/3000/4000; Drago HP 30000->27000; ep1 ace limit 8->7 | 100 | ep1 100/8.0/0.84/9 (limit 7 is far too hard, back to 8); ep2 87/10.8/1.89/25; ep3 87/12.1/2.35/30 |
| R-14 | ep3 enemy shard levels +1 | 100 | ep3 88 (87 before): no effect, kept as cheap pressure |
| R-15 | Drago power back to original 3400/3600/4600/3800 | 100 | ep3 69/14.8/3.06/17 |
| R-16 | Drago armor 1500->1300 | 100 | ep3 78/13.9/2.75/22 |
| A-5 | Idle units under 80% HP dock to heal (broke a stand-off where a wounded unit would not approach) | 100 | ep1 100/8.0/0.80/45; ep2 91/10.2/1.65/29; ep3 79/14.0/2.74/24 |
| R-17 | Drago HP 27000->22000 | 100 | ep3 88/12.1/2.38/38 |
| R-18 | Carrier HP 16000->13000 | 100 | ep2 90, ep3 84/12.0/2.52: weak lever, reverted |
| R-19 | ep3 wave +2 target-carrier shards (e3-s13, e3-s14) | 100 | ep3 85/12.4/2.51 |
| R-20 | Shard weapon power 2400->2900, then 3300 | 100 | ep3 81/12.7 and 78/13.5/3.08: raises losses, lengthens games; reverted to 2400 |
| A-6 | No `slip` on the carrier (it freezes the enemy AI); `slip` only against a 50%+ blow | 100 | ep2 87/9.1; ep3 collapsed to 8% with shard power 3300 and 18% at 2400: the slipped carrier had been hiding how strong Drago and the wave are |
| A-7 | Leash (stay within N tiles of the carrier when advancing): 6, 9, 12 | 60 each | ep3 7, 32, 25; ep1/ep2 flat. 9 kept |
| R-21 | Drago power -> 3400/3600/4600/3800 then 3000/3200/4000/3300 | 100 | ep3 45/8.0/2.87/ace 80, then (2800/3000/3700/3100) 62/8.4/2.45/68 |
| R-22 | Phantom HP 24000->30000; ep3 ace limit 10->9 | 100 | ep2 70/10.3/2.18/27; ep3 68/8.2/2.27/56 |
| R-23 | ep3 ace limit 9->8 | 200 (seed 1001) | ep1 99/8.1/1.02/48; ep2 84/9.7/1.78/22; ep3 57/8.4/2.32/37 |
| R-24 | Quake hammer 3600->3300, drill 2800->2600, HP 22000->23500 (ep1 lost 1.02, ace 48) | 200 (seed 1001) and 100 (seed 1) | ep1 99/8.2/0.86/37 (seed 1001); ep1 100/7.9/0.63/42 (seed 1) |

### Leave-one-out on the final data (100 games, seed 1; each row puts one lever back to its original value)

| Lever put back | Stage | Win % | Turns | Units lost | Ace % of wins | Note |
|---|---|---|---|---|---|---|
| none (final) | ep1 / ep2 / ep3 | 100 / 79 / 67 | 7.9 / 10.3 / 8.0 | 0.63 / 1.83 / 2.19 | 42 / 28 / 49 | |
| Quake (power, Gorr, HP, Resolve) | ep1 | 84 | 9.7 | 1.47 | 17 | Quake kills about 1.5 machines |
| Phantom (all) | ep2 | 1 | 12.1 | 3.89 | 0 | players hit it 0-20% of the time |
| Phantom evasion only | ep2 | 0 | 17.9 | 3.57 | - | 5 capped; evasion is the whole story |
| Drago (all) | ep3 | 0 | 7.8 | 4.51 | - | one-shots Halyard and Goliath |
| Base regen 20% | ep1 / ep2 / ep3 | 98 / 71 / 69 | 8.2 / 13.6 / 8.4 | 0.73 / 2.19 / 2.16 | 41 / 27 / 51 | 3 capped games, ep2 length +3 turns |
| ep3 shard levels and wave back to original | ep3 | 76 | 7.9 | 1.94 | 43 | the extra shards cost the player about 9 points |

## Final data changes (old -> new)

`src/data/machines.ts`
- Titan-Quake: HP 22000 -> 23500; Bedrock Hammer power 4200 -> 3300; Shoulder Drill 3200 -> 2600.
- Astral-Phantom: HP 16000 -> 30000; mobility 125 -> 90; Crescent Rings 2900 -> 2550, Twin Fang Blades 3400 -> 3000, Eclipse Waltz 4700 -> 4000.
- Drago-Volcanus: HP 30000 -> 22000; armor 1750 -> 1300; hull regen 3% -> 2%; Magma Claw 3400 -> 2800, Caldera Breath 3600 -> 3000, Meteor Mace 4600 -> 3700, Eruption Nova 3800 -> 3100.
- Player machines, carrier and shard/lancet/wasp/ballast: unchanged.

`src/data/pilots.ts`
- Gorr Maddock: melee 160 -> 140, Resolve base 60 -> 30.
- Noct Vael: evade 170 -> 130.
- The Seventh: melee 170 -> 145, ranged 150 -> 135, defense 150 -> 140, Resolve base 90 -> 60.

`src/data/defs.ts`
- Base terrain regeneration 20 -> 10.

`src/data/stages.ts`
- ep3: opening shards level 5/6 -> 6/7, wave shards 6 -> 7, rage shards 7 -> 8; wave gains `e3-s13` (11,0) and `e3-s14` (11,13), both `target-carrier`; ace limit "before turn 10" -> "before turn 8" (text and condition).
- ep1 ace limit stays "before turn 8". ep2 ace condition, positions, stances, retreat percent (35) and reinforcement timing: unchanged.

## Final table

200 games, seed 1, real data (`npm run sim -- --games 200 --seed 1`). Stage lost = carrier destroyed in every loss (ep1 1 of 1, ep2 42 of 42, ep3 78 of 78). 0 capped games, 0 invariant failures.

| Stage | Win % | Avg turns (wins) | Avg units lost | In wins | Ace objective, % of wins | Boss HP left on a loss | Target |
|---|---|---|---|---|---|---|---|
| ep1 | 100 | 8.1 (8.1) | 0.68 | 0.65 | 40 | 9437 HP / 40% (1 loss only) | 90-100 win, <1 lost: met |
| ep2 | 79 | 10.2 (9.3) | 1.77 | 1.05 | 31 | 23164 HP / 77% | 65-90 win: met |
| ep3 | 61 | 8.1 (7.8) | 2.30 | 1.40 | 42 | 6377 HP / 29% | 50-80 win: met |

A second 200-game batch with a different seed range (seed 1001, run before the final stage-1 numbers were frozen; ep2 and ep3 data were already final): ep2 84%, 9.7 turns, 1.78 lost, ace 22%; ep3 57%, 8.4 turns, 2.32 lost, ace 37%; ep1 99%, 8.2 turns, 0.86 lost, ace 37%. So the ep2 estimate is 79-84% and the ep3 estimate 57-61%.
Hits to kill with a lead machine's heavy weapon at stage start (query.forecast, one hit, no crit, real pilots at sim levels):
Lancet 1.0-2.7, Ballast 1.3-2.7, Wasp 0.7-1.4, Shard 0.9-1.8; Quake 8.4-14 (23500 HP), Drago 6.8-17 (22000 HP), Phantom 9-21 to empty
(30000 HP, 6-14 to make it retreat at 35%). Signature and combination weapons take 3-6 hits on a boss. Player hit rates on the bosses: Quake 89-100%, Drago 69-100%, Phantom 12-71%.

## What I could not get fully into range

- Units lost per game in ep2 (1.8) and ep3 (2.3) are higher than a human would suffer; the brief sets no target for them but the ace
  objective for ep2 ("no machine lost") is met only in 31% of wins, inside the 20-50% band. The proxy will not stay out of a boss's reach.
- Average length including losses is 10.2 turns in ep2: losses run about 15 turns because the carrier dies late. Wins average 9.3.
- "8-14 solid hits" holds for Quake and Drago with heavy weapons but only 6-14 for Phantom, because it retreats at 35%.
- The proxy never spends training points, buys skills or moves units into cover on purpose beyond the scoring, so it is weaker than a
  careful human on those and stronger on target selection. The three win rates are for this proxy, not for a person.

## What a human playtest should check first

1. Ep3 turn 4 to 6: the wave of six `target-carrier` shards arrives on the carrier's flank while Drago closes. Is it readable and fair, or do two
   or three machines die before the player can respond? This is where 39% of attempts are lost.
2. Phantom in ep2: its Eclipse Waltz can finish a damaged or fragile machine (Halyard, Chimera) in one blow. Does the "retreat at 35%" read as a win?
   Does 12-70% to hit it feel evasive or just unlucky?
3. Ep1 turns 3 to 6: Quake arrives with two wasps that go for the carrier, and Volcanic and Galvan arrive at the same time. Does Quake still feel like a threat
   at Bedrock Hammer 3300 (it killed about 0.6 machines per game in the sim)?
4. Docking: a docked unit regains 50% per phase and relaunches at 80%. The proxy uses this a lot; check that a human is not tempted to farm it.
5. Resolve: Gorr has 30 base Resolve so he cannot surge more than once at low level; confirm the boss still feels dangerous without it.
6. Base terrain (10% regen): does the carrier's start tile still feel like a safe harbour, and is a boss parked on it a problem?
7. The ace objectives: ep1 "before turn 8" (40% of wins in the sim) and ep3 "before turn 8" (42%); ep2 "lose no machine" (31%).
8. A slipped unit makes the enemy AI decline to attack it (it sees 0 damage). If a human finds `slip` on the carrier freezes the stage, that is an enemy-AI limitation,
   not a balance number.
