# Rules spec: the three-stage playtest

The spec is the product. Code comments and test names cite these ids. Types are in `src/engine/types.ts`
and are part of this spec. Numbers live in `src/data/tuning.ts`; where this text and the data disagree,
the data wins. Every number marked *(tune)* is a first guess. Every ambiguity becomes a line
`RULING: <id> | <what we did> | <why>` in section 12, and work continues.

## 0. Engine contract (ENG)
- **ENG-1** `step(data, state, action)` is pure. It never mutates its inputs and never throws on a bad
  action: a rejection returns `{ok:false, state: <the same state>, reason}`. Only programmer errors throw.
- **ENG-2** `legalActions` is never empty while `state.over` is null. `endPhase` is always legal for the
  phase side when no exchange is pending. While an exchange is pending the only legal actions are
  `respond` actions for `state.toAct`, and at least `respond guard` is always among them.
- **ENG-3** `step` accepts exactly the actions `legalActions` returns (compared by deep equality) and
  rejects everything else.
- **ENG-4** State is plain JSON. `JSON.parse(JSON.stringify(s))` deep-equals `s`. The RNG (sfc32) lives in
  `state.rng`; the same seed and action list replay to the same state and events.
- **ENG-5** Every number the interface shows comes from `query.*`. The forecast for an attack and the
  resolved beat use the same functions, so a forecast hit chance of 100 always hits and 0 always misses.
- **ENG-6** `view(state, side)` returns the state (all information is open). The AI reads only its view.
- **ENG-7** A stall cap: if a phase passes 400 accepted actions, `endPhase` is forced.

## 1. Board and movement (MOVE)
- **MOVE-1** The board is `stage.width` by `stage.height` square tiles. Distance is Manhattan distance.
- **MOVE-2** A unit's environment: in a space stage, `space`. On earth: `air` if the machine flies;
  otherwise `water` on a water tile and `ground` anywhere else.
- **MOVE-3** A unit that has not moved and is not done may move once per phase, up to its move stat
  (machine move + part mods + 3 while under `hustle`), along orthogonal steps.
- **MOVE-4** Entering a tile costs the terrain's `moveCost` for ground units and 1 for flyers and for every
  unit in space. Tiles with cost 99 cannot be entered by ground units; tiles with `blocksAir` by nobody.
- **MOVE-5** A unit may pass through allied units but not through enemy units, and must end on an empty
  tile. Docked and gone units occupy nothing.
- **MOVE-6** `undoMove` returns a unit that has moved, has not acted since and is not done to `movedFrom`.
  It is not legal after any attack, command, repair, resupply, dock or launch by that unit.
- **MOVE-7** After moving, a unit may still attack with a `postMove` weapon, use an ability, dock, use a
  command, or wait. `wait` marks it done.

## 2. Phases (TURN)
- **TURN-1** A turn is the player phase then the enemy phase. Turn 1 starts with the player phase.
- **TURN-2** At the start of a side's phase, in this order: stage events with `atPhaseStart` for that
  side are checked; each of its units on the map regains HP and EN from terrain `regen` and from
  `regenHp` / `regenEn` abilities; docked units regain `tuning.dockRegenPct` of max HP and EN and all
  ammo; its units get `moved=false`, `done=false`, `movedFrom=null` and their support counters reset.
- **TURN-3** At the end of a side's phase, effects with `until: 'phaseEnd'` on that side's units end.
  `read` on an enemy unit ends at the end of the applier's next phase.
- **TURN-4** `endPhase` passes play to the other side; after the enemy phase the turn number rises.
- **TURN-5** Stage events without `atPhaseStart` are checked after every accepted action and after each
  phase start. Each fires once, in listed order. Win is checked before lose; when both hold, win.

## 3. Attacks (ATK)
- **ATK-1** A unit that is not done may attack once per phase with a usable weapon: enough EN, ammo
  left, Fervor at or above the weapon's requirement, target within the range band from the unit's tile,
  and, if the unit has moved, `postMove`. Part `range` mods extend the top of the band for ranged
  weapons whose top is 2 or more.
- **ATK-2** A weapon whose adapt rank against the target's environment is `D` cannot target it.
- **ATK-3** Declaring an attack creates a pending exchange and passes `toAct` to the defender's side,
  which answers with `respond`: `counter` with a usable weapon that reaches the attacker (range from
  the defender's tile, `postMove` not required, not an area or combination weapon), `guard`, or `evade`.
- **ATK-4** Order of an exchange: the attack beat; the support attack beat if a supporter was named and
  the target still stands; then the counter beat if the defender chose `counter`, still stands, and was
  not covered out of position. A pilot with the `counter` skill whose skill stat exceeds the attacker's
  counters before the attack beat instead.
- **ATK-5** After the exchange the attacker is done, unless it holds `tempo` and destroyed its target,
  in which case `tempo` is consumed and the unit may act and move again this phase (`moved=false`).
- **ATK-6** Costs (EN, ammo) are paid when a beat begins, hit or miss. A counter pays its own costs.
- **ATK-7** A unit reduced to 0 HP is destroyed. A unit with `retreatAtPct > 0` whose HP falls to that
  percent or lower without being destroyed retreats: it leaves the map, counts as gone, gives no kill.
- **ATK-8** A player unit that is destroyed is repaired after the stage and returns for the next one.

## 4. Hit, damage and criticals (HIT, DMG)
Let A be the attacking unit and D the unit struck; stats are derived (section 9). `rank(x)` is the
`tuning.adapt` multiplier.
- **HIT-1** `aim = A.pilot.hit / 2 + A.targeting + tuning.baseHit`
- **HIT-2** `dodge = D.pilot.evade / 2 + D.mobility`
- **HIT-3** `hit% = aim * rank(A.machine.adapt[A.env]) - dodge * rank(D.machine.adapt[D.env])
  + weapon.hit + tuning.sizeHit[sizeIndex(A) - sizeIndex(D) + 3] - cover(D's tile)`, where terrain cover
  applies only to a unit whose environment is `ground` or `space`. Round, then clamp to 0..100.
- **HIT-4** Response `evade` multiplies the result by `tuning.evadeHitMult` (round). `lock` on A sets it to
  100. `slip` on D sets it to 0 and is consumed. `lock` beats `slip`. `read` on D adds 10.
- **HIT-5** Roll: `rng() * 100 < hit%` hits.
- **DMG-1** `attack = weapon.power(with upgrades) * (stat + A.fervor) / 200 * rank(weapon.adapt[D.env])`
  where `stat` is the pilot's melee or ranged by weapon kind.
- **DMG-2** `defense = D.armor * (D.pilot.defense + D.fervor) / 200 * rank(D.machine.adapt[D.env])`
- **DMG-3** `damage = (attack - defense) * tuning.sizeDamage[D.size] * (1 - guard(D's tile) / 100)`, terrain
  guard under the same environment rule as cover. Then multiply by, where they apply:
  `tuning.critMult` on a critical; `tuning.guardMult` on response `guard`; 2 for `surge` on A (consumed);
  0.25 for `brace` on D; 1.1 for `read` on D; `tuning.supportAttackMult` on a support beat;
  `tuning.supportDefendMult` when D is covering; 1.1 for `infight` with melee or `gunfight` with ranged;
  the pilot's ace damage bonus. Round; minimum `tuning.minDamage`.
- **DMG-4** Critical chance `= (A.pilot.skill - D.pilot.skill) / 2 + weapon.crit`, clamped 0..100, rolled
  only on a hit. `prevail` adds 10 crit, 10 hit and 10 dodge to its owner below 50% HP, and 20 each
  below 25%.
- **DMG-5** Barrier: if D has a `barrier` ability, enough EN, the weapon lacks the `pierce` tag and the
  final damage is at or below the threshold, the damage is 0, D pays the barrier's EN and the outcome
  is `barrier`. Damage above the threshold passes in full and costs no EN.
- **DMG-6** Outcome: `miss` if the roll fails; `barrier` per DMG-5; `guarded` if the response was `guard`
  or D is covering; otherwise `hit`.

## 5. Fighting together (SUP, COMBO, AREA)
- **SUP-1** Support attack: when declaring an attack with a non-area, non-combination weapon, the
  attacker may name one ally adjacent to itself (distance 1) with `supportAttacksLeft > 0`, not docked,
  whose best usable weapon reaches the target from where it stands. The supporter uses the usable weapon
  with the highest expected damage, pays its costs, and loses one support attack. Being done does not
  stop a unit from supporting.
- **SUP-2** Support defend: the defender's side may answer with `cover` naming an ally adjacent to the
  target with `supportDefendsLeft > 0`, not docked, not the attacker's target itself. The coverer takes
  the attack beat as if guarding (DMG-3), loses one support defend, and the original target may still
  counter. A support attack beat strikes the original target, not the coverer.
- **SUP-3** `supportAttack` and `supportDefend` skill ranks give that many uses per phase; without the
  skill, zero.
- **COMBO-1** A combination weapon is usable only when every machine in `combo.partners` is adjacent to
  the user, on the map, and at or above the weapon's Fervor requirement. Each partner pays the same EN.
  If a partner cannot pay, the weapon is not usable.
- **COMBO-2** The beat lists the partners. Damage uses the user's stats and Fervor. Partners gain the
  `hit` Fervor of their temper when it lands. A combination attack cannot be supported and is never
  used to counter.
- **AREA-1** An area weapon is fired with `areaAttack`. `line`: the strip of `size` tiles starting next to
  the unit in direction `dir`, `width` wide. `burst`: every tile within `size` of `at`, where `at` is
  within the weapon's range band.
- **AREA-2** Every enemy unit in the area (and every ally if `friendlyFire`) takes one attack beat with
  response `none`. No counter, no support, no cover. The action is legal only if at least one enemy is
  in the area. The exchange event has `area: true` and one beat per unit struck.

## 6. Fervor (FRV)
- **FRV-1** Fervor starts at the pilot's `startFervor` (+ ace bonus) and stays within
  `tuning.fervorMin..fervorMax` (`fervorMaxLimitBreak` with the `limitBreak` skill).
- **FRV-2** After each beat: the actor gains temper `hit` if it landed (including guarded and barrier) or
  `miss` if not; the struck unit gains `damaged` if it took damage or `evade` if it was missed.
- **FRV-3** When a unit is destroyed: the destroyer gains temper `kill`; every other unit on the
  destroyer's side gains 1; every unit on the victim's side gains its temper `allyDown`.
- **FRV-4** `rally` adds 10 to an ally. Stage effects may add Fervor to a whole side.

## 7. Resolve commands (CMD)
- **CMD-1** A pilot aboard a unit (main or sub-pilot) may spend Resolve on a command it knows at its
  level, on its side's phase, when no exchange is pending. Using a command does not end the unit's turn
  and is allowed even when the unit is done. `resolveSaver` and the ace `resolveCost` bonus reduce cost
  (round up).
- **CMD-2** Effects. Self commands apply to the pilot's own unit.

| Id | Cost *(tune)* | Target | Effect |
|---|---|---|---|
| `lock` | 15 | self | Effect `lock` until phase end: attacks by this unit hit (HIT-4) |
| `slip` | 15 | self | Effect `slip` until next incoming attack: it misses |
| `brace` | 20 | self | Effect `brace` until the end of the unit's next own phase: damage taken x0.25 |
| `surge` | 35 | self | Effect `surge` until next attack: damage x2 |
| `secondWind` | 30 | self | Restore 40% of max HP |
| `hustle` | 10 | self | Effect `hustle` until phase end: move +3 |
| `rally` | 30 | ally | +10 Fervor |
| `mend` | 35 | ally | Restore 50% of the ally's max HP |
| `read` | 20 | enemy | Effect `read`: attacks against it get +10 hit and x1.1 damage |
| `windfall` | 20 | self | Effect `windfall` until next attack: credits from a kill doubled |
| `tempo` | 50 | self | Effect `tempo` until phase end: act again after destroying a target (ATK-5) |

- **CMD-3** A command is not usable when it would do nothing: the effect is already present, HP is
  full for a heal, Fervor is at its cap for `rally`.
- **CMD-4** `rally`, `mend` and `read` reach any unit on the map.

## 8. Abilities, carriers and docking (ABL, CAR)
- **ABL-1** `repair`: instead of attacking, restore `pct` of max HP to an adjacent ally below full HP. The
  repairing unit is done and gains 10 xp.
- **ABL-2** `resupply`: instead of attacking, and only if the unit has not moved, restore all EN and ammo
  to an adjacent ally and lower that ally's Fervor by 5. The resupplying unit is done.
- **CAR-1** A machine with `hangar` is a carrier. An allied unit that is not done and stands adjacent to
  it may `dock` if the hangar has room: it leaves the map and is done. A carrier cannot dock.
- **CAR-2** A carrier may `launch` any number of docked units per phase, each onto an empty tile adjacent
  to the carrier that the unit could stand on. A unit docked this phase cannot be launched this phase.
  A launched unit has `moved=true` and may still act (postMove weapons).
- **CAR-3** Launching and docking do not use the carrier's own action or move.
- **CAR-4** Docked units cannot be targeted or damaged. If the carrier is destroyed, every unit inside
  is destroyed with it.
- **CAR-5** Units placed with `docked: true` start inside the first allied carrier.
- **CAR-6** Every pilot aboard the carrier (main and sub-pilots) has their own Resolve and commands.

## 9. Derived stats, experience and money (STAT, XP)
- **STAT-1** Machine stats = definition + upgrade level x `tuning.upgradeSteps` + part mods. Weapon power
  = definition + weapon upgrade level x the weapon's `upgradeStep`.
- **STAT-2** Pilot stats = base + growth x (level - 1) + bought bonus. Max Resolve = `resolveBase` +
  `resolveGrowth` x (level - 1). Enemy pilots use the placement's level and have no record.
- **STAT-3** A unit starts a stage at full HP, EN, ammo and Resolve.
- **XP-1** A beat that lands gives its actor `10 + 2 x max(0, target level - actor level)` xp; a kill adds
  `30 + 5 x max(0, level difference)`, doubled against a boss. A supporter earns its own beat's xp.
- **XP-2** Every `tuning.xpPerLevel` xp is one level. Levels, new commands and kills are applied to the
  campaign by `finishStage`; within a stage the engine emits `levelUp` when the running total crosses a
  level and uses the new level at once.
- **XP-3** A kill pays `tuning.killCredits[size]`, doubled for a boss, doubled again under `windfall`,
  plus the ace `credits` bonus. A pilot with `tuning.aceKills` total kills is an ace (`ace` event once).
- **XP-4** `finishStage` also adds the stage's reward credits and parts, 1 to `aceObjectives` if the ace
  condition held at the win and never failed, 30 training points to every deployed pilot plus 5 per
  kill, and any roster joins, then advances `stageIndex`.

## 10. Intermission (INT)
- **INT-1** Machine stats upgrade one level at a time up to `tuning.maxUpgrade`, at
  `tuning.upgradeCosts[level]` credits. `weapons` upgrades every weapon of the unit at
  `tuning.weaponUpgradeCosts[level]`.
- **INT-2** A part may be equipped from the inventory into a free slot and removed back to it.
- **INT-3** A buyable skill costs its price in the pilot's training points. `supportAttack` and
  `supportDefend` may be bought up to rank 2; the others once.
- **INT-4** 10 training points buy +1 to one pilot stat, at most +20 per stat.

## 11. Enemy AI (AI), in `src/ai/`
- **AI-1** The AI calls only `view`, `legalActions` and `query.*`.
- **AI-2** On its phase, each unit not done, in order of lowest HP percent first: score every legal
  `attack` and `areaAttack` (from each reachable tile for `postMove` weapons, from the current tile
  otherwise) as expected damage x hit chance, x3 if lethal, +20% against the carrier for
  `target-carrier`, minus expected counter damage x counter hit x 0.5. Take the best if its score is
  positive; otherwise move by stance: `advance` toward the nearest player unit, `target-carrier`
  toward the carrier, `hold` and `guardian` stay unless a player unit is within move + 4.
- **AI-3** The AI names a support attacker whenever one is available, and uses commands it can afford:
  `lock` before an attack under 60% hit, `surge` on an attack that becomes lethal with it, `brace` when
  below 35% HP, `secondWind` below 30% HP.
- **AI-4** Responding: `counter` with the highest expected damage weapon if the incoming attack is not
  lethal or the counter is; otherwise `evade` if the hit chance is under 60 after evading, else `guard`.
  It asks for `cover` when the attack would be lethal and a coverer survives it.
- **AI-5** The AI always ends its phase; it never returns an illegal action. A second policy,
  `randomPolicy`, picks uniformly among legal actions (for the bench and the fuzz).
- **AI-6** `autoPlayer` policy: the same scoring for the player side, used by the bench and by the
  `?auto` play-test mode.

## 12. Rulings
RULING: ENG-3 | `step` checks membership in the legal list of the acting unit only (the unit named by the action, the carrier for `launch`); optional fields (`cover`, `weapon`, `target`, `support`) count as equal whether absent, undefined or null; any other unknown key is rejected | exact deep equality without generating every unit's moves on each step
RULING: ENG-7 | the per-phase action count lives in `state.flags._pa`; flags starting with an underscore are engine bookkeeping, are never copied to the campaign and are not stage flags | `GameState` has no spare field and must stay plain JSON
RULING: ENG-5 | the forecast uses the state as it is now; support and counter beats resolve against the state after the earlier beats (Fervor, HP and EN have moved), so only the first beat is guaranteed to equal its forecast | a forecast cannot know the rolls
RULING: HIT-4 | order: clamp, `evade` multiplies, `read` adds 10, then `lock` forces 100 or else `slip` forces 0 | the spec lists the pieces but not their order
RULING: HIT-3 | `prevail` hit and dodge are added to `aim` and `dodge` before the adapt multipliers | keeps one formula
RULING: HIT-5 | every beat rolls once for the hit (always, even at 0 or 100) and, only on a hit, once more for the critical (always, even at 0) | a fixed number of rolls per beat makes replays and forced-RNG tests exact
RULING: DMG-3 | a covering unit takes `guardMult` and `supportDefendMult` together; the support beat on the original target uses the original target's own chosen response | "as if guarding" plus the support-defend multiplier both appear in DMG-3
RULING: DMG-3 | beat `damage` is the nominal damage dealt, not clamped to the target's remaining HP; `hpBefore`/`hpAfter` carry the clamp | the presenter wants the full blow
RULING: DMG-5 | the barrier compares the final damage including a critical; the forecast shows `barrier: true` and damage 0 when it would trigger on a normal hit | forecast and resolution share one function
RULING: ATK-4 | when the original target is covered it may still counter (SUP-2 wins over the phrase "covered out of position"); the counter weapon is chosen in the `respond` action and is skipped if its cost cannot be paid when the beat begins (for example after a barrier spent the EN); if the attacker is destroyed by a first-striking counter there is no attack and no support beat | closest reading of ATK-4 and SUP-2
RULING: ATK-4 | the `counter` skill is read from the defender's main pilot | one pilot per unit fights
RULING: ATK-5 | `tempo` triggers when the attack beat destroyed the unit it struck (a covering unit counts), or when an area attack destroyed any enemy | the beat is the only place a kill is known
RULING: ATK-2 | applies to `attack` targets, to counter and support weapons and to coverers; area weapons simply do not strike units whose adapt rank is D | an area attack has no target to refuse
RULING: ATK-7 | a retreating unit gives no kill, no kill xp or credits and no FRV-3 Fervor; a carrier that retreats takes its hangar with it; `allEnemiesDown` counts retreated enemies | otherwise a retreating boss could never be beaten
RULING: SUP-1 | a supporter ignores its own `moved` and `done` state and the `postMove` flag (it is not making its own attack); it uses its best weapon by expected damage with response `none`, chosen when the beat begins; it loses the support attack only if the beat happens | matches "being done does not stop a unit from supporting"
RULING: SUP-3 | support skill ranks are read from the main pilot (definition plus bought ranks) | one pilot per unit fights
RULING: COMBO-1 | `combo.partners` lists machine ids; one distinct adjacent unit of each machine is used, the first in unit order, and each pays the weapon's EN (not its ammo) | partners are machines, not unit ids
RULING: AREA-2 | the cost (EN, ammo) is paid once per action; `surge`/`windfall` apply to every beat of the action and are consumed afterwards; a friendly-fire kill pays no credits, xp or kill count | an area action is one attack
RULING: FRV-3 | only units on the map receive the "others on the destroyer's side" and `allyDown` Fervor; docked units do not | docked units are not in the fight
RULING: CMD-1 | `resolveSaver` is a 20% reduction; the ace `resolveCost` pct stacks multiplicatively with it; the cost is rounded up | the spec gives no figure
RULING: CMD-1 | only units on the map use commands; docked units cannot | CAR-6 speaks of the pilots aboard a carrier that stands on the map
RULING: CMD-2 | `brace` is stored as two `phaseEnd` effects: the end of the owner's phase removes one, the end of its next phase removes the other, so it covers the enemy phase in between | TURN-3 would otherwise end it the moment it is cast; the contract has no spare field
RULING: CMD-2 | `read` lasts to the end of the applying side's phase (that same phase if cast in it); `lock`, `hustle`, `tempo` last to the end of the owner's phase | TURN-3
RULING: CMD-2 | the `command` event's `amount` is HP restored (secondWind, mend), Fervor gained (rally) and 0 for effects; `rally` and `mend` never target the caster; `hustle` is unusable once the unit has moved | CMD-3 "would do nothing"
RULING: CMD-3 | `read` is unusable on a unit that already carries a `read` effect | same
RULING: ABL-1 | `repair` may be used after moving; the 10 xp goes to a player unit's main pilot | MOVE-7
RULING: ABL-2 | `resupply` is legal only if the ally is missing EN or ammo | CMD-3 style "would do nothing"
RULING: CAR-2 | a unit docked this phase is `done`, which is what bars its launch; docked units are reset (`done=false`) at the start of their side's phase like everyone else, so units placed docked may launch on turn 1 | no extra state needed
RULING: MOVE-6 | `dock` and `launch` clear the carrier's `movedFrom` too, and `undoMove` is refused if another unit now stands on the old tile | otherwise an undo could strand a hangar or stack two units
RULING: TURN-2 | terrain regen, `regenHp`, `regenEn` and dock regen use the floor of the percentage of max; terrain regen applies to every unit on the tile (flyers too); one `healed` event per source (`terrain`, `regen`, `dock`) when something was restored | the spec gives no rounding
RULING: TURN-5 | a condition that names a unit id not placed yet (`unitDown`, `unitGone`, `hpBelowPct`, `unitAt` with a unit id) is false until that unit exists; `anyPlayerDown` ignores ids that were never placed and with an empty list means any player unit; `unitDown` is destroyed only, `unitGone` also retreated; `turnReached N` is true for every phase of turn N and later; `hpBelowPct` is strict | ep1 wins on `unitDown quake`, who only spawns on turn 3
RULING: TURN-5 | when no player unit remains alive (on the map or docked) the stage is lost unless the win condition holds at the same moment | a dead end otherwise
RULING: TURN-5 | `spawn` places a unit on the nearest free tile it can stand on if its tile is occupied; `removeUnit` marks the unit `retreated` | keeps units unstacked
RULING: XP-1 | xp and credits are earned by player-side actors only, for hostile beats only; xp goes to the unit's main pilot; "level" in the xp rule is the unit's current level | enemies do not level
RULING: XP-2 | `PilotRecord.xp` is the xp left over towards the next level (always below `xpPerLevel`); inside a stage the level is `record.level + floor((record.xp + xpThisStage) / xpPerLevel)` and is written to `Unit.level` at once; units without a campaign record (scripted allies) earn xp but do not level | no field stores the stage's starting total
RULING: XP-3 | aces exist on the player side only; the ace event fires when the main pilot's total kills (record plus this stage) reach exactly `aceKills`; `fervorStart` applies at stage start only; the `credits` bonus is that percent of the kill's credits | the spec gives no formula
RULING: XP-4 | the ace condition is tracked: `state.flags._aceSeen` is set the first time it holds and `aceFailed` latches if it later stops holding; at the win it must hold; stage flags set during play are copied to the campaign flags; training points: 30 to the main pilot and every sub-pilot of each deployed roster unit, +5 per kill to the main pilot; a joined ally gets a `PilotRecord` at its level in the stage (sub-pilots too) | needed to make "never failed" computable
RULING: XP-4 | `finishStage` on a stage that was not won returns an unchanged copy of the campaign | it is only meaningful on a win
RULING: STAT-2 | allied reinforcements spawned by an event use their pilot's campaign level if a record exists, otherwise the average level of the current roster pilots (rounded); enemy placements use `level` (default 1) and `upgrades` applies to every upgrade key | director note
RULING: STAT-2 | sub-pilots take part only through Resolve and commands; their level is their record's, or the unit's level if they have none | CAR-6
RULING: INT-3 | `bought` keeps one entry per skill whose `rank` counts purchases; a skill's rank is the pilot's own plus the bought ranks, support skills capped at 2 and all others at 1 | the contract stores no total
RULING: AI-2 | a healthy unit (over 60% HP) whose best attack scores zero or less after the counter penalty, but whose expected counter is under 40% of its HP, still attacks with its best gross option | strong defenders would otherwise freeze both sides (found by `bench:ai`)
RULING: AI-2 | area attacks are only scored from the unit's current tile; plans that move first use single-target `postMove` weapons; the AI also reads `legalActionsForUnit` (the per-unit slice of `legalActions`) and builds its own distance map from `data` terrain for stance moves | speed on 24x18 maps
RULING: AI-3 | `lock` is asked for before `surge` when both apply, each as its own action | each command is one action
RULING: AI-4 | the AI does not use `counterAfterGuard`; no engine rule reads it either, responses are exclusive | the spec has no rule for it
RULING: AI-5 | `randomPolicy` picks uniformly among the legal actions; because `endPhase` is one of hundreds it can take many actions to finish a phase, which the stall cap bounds | spec text
