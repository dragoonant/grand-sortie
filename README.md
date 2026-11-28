# GRAND SORTIE (working title)

An original turn-based tactical RPG of pilots and giant machines by **evilgouki**: isometric grid
battles, one-shot pilot commands, support and combination attacks, a carrier ship, and a staged battle
scene for every attack.

**Play the three-episode playtest:** https://dragoonant.github.io/grand-sortie/

It is a spiritual successor to the "original generation" style of mecha crossover strategy games. It is
unofficial and non-commercial, and it is not affiliated with any published game or its rights holders.
The world, cast, machine designs, names, terms, music, art and interface are this project's own.

All rights reserved.

## How to play
- **Title:** New Game, or Continue (the game saves after every action).
- **Episode 1 starts with your machines inside the carrier.** Select the Longwake and choose **Launch**.
- **Map:** click a machine to select it, click a teal tile to move, then pick Attack, Command, an
  ability, Dock or Wait. Undo move is offered until you act. Wheel zooms, drag pans, `C` centres,
  `Tab` cycles ready machines, `T` shows where the enemy can reach, `E` ends the phase, `Esc` backs up.
- **Attacking:** pick a weapon, pick a target, read the forecast (hit chance, damage, the counter you
  will take), then confirm. An adjacent ally with the Support Attack skill can follow up.
- **Enemy phase:** each time you are attacked you choose Counter, Guard or Evade, or let an adjacent
  ally Cover.
- **Fervor** rises as a machine fights and unlocks its strongest weapons. **Resolve commands** are
  one-shot pilot abilities (a sure hit, a dodge, double damage, a repair) paid for with Resolve.
- **The carrier** repairs adjacent machines, takes docked machines aboard to recover, and at Fervor 120
  fires its keel cannon down a whole line. Lose the carrier and the episode is lost.
- **Combination attack:** stand Halyard-07 next to Titan-Volcanic with both at Fervor 125 for Anvil Cross.
- **Battle scenes** can be skipped (click, Space, Esc), fast-forwarded (hold `F`), shortened or turned
  off in Settings, which also has reduced flashing and a shake slider.
- **Between episodes:** upgrade machines and weapons, fit parts, train pilots, then Sortie.

Other pages: `cutting-room.html` (scrub any attack frame by frame), `sounds.html` (the sound desk).
URL switches for testing: `?stage=2`, `?auto` (the AI plays your side), `?fast`, `?seed=7`, `?perf=hud`.

## Working on it
Start with `CLAUDE.md`, then `PLAN.md` and `STATUS.md`. Design: `docs/GAME-DESIGN.md`. Battle scenes:
`docs/BATTLE-DIRECTION.md` and `docs/SEQUENCES.md`. Rules and contracts: `docs/spec/`. Look:
`docs/presentation-concept.md`. Art style model: `docs/LORA.md`. Balance record: `BALANCE.md`.

```
npm install
npm run dev            # http://localhost:5173
npm run typecheck      # gates: typecheck, test, validate:data, sim, action-fuzz, bench:ai, e2e
npm test
npm run sim -- --games 100
```
