// The game's content as one plain object. Engine, client and scene read only this.
import type { GameData } from '../engine/types';
import { COMMANDS, PARTS, SKILLS, TERRAIN, TUNING } from './defs';
import { MACHINES } from './machines';
import { PILOTS } from './pilots';
import { STAGES } from './stages';

export const DATA: GameData = {
  terrain: TERRAIN,
  machines: MACHINES,
  pilots: PILOTS,
  commands: COMMANDS,
  skills: SKILLS,
  parts: PARTS,
  stages: STAGES,
  tuning: TUNING,
  startRoster: [
    { unit: 'longwake', machine: 'longwake', pilot: 'odile', subPilots: ['tam', 'sorrel'] },
    { unit: 'halyard', machine: 'halyard', pilot: 'ines' },
    { unit: 'goliath', machine: 'goliath', pilot: 'dov' },
  ],
  startCredits: 6000,
};
