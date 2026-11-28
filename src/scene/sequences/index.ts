// Sequence registry (docs/spec/20-scene.md section 7). `weapon.seq` picks one; unknown ids fall back by
// tags and kind and log a warning once. Signature and combination sequences register here too.
import type { WeaponDef } from '../../engine/types';
import type { SequenceDef } from './types';
import { tplRifle } from './tpl-rifle';
import { tplBurst } from './tpl-burst';
import { tplBeam } from './tpl-beam';
import { tplHeavyCannon } from './tpl-heavy-cannon';
import { tplMissileSwarm } from './tpl-missile-swarm';
import { tplMeleeRush } from './tpl-melee-rush';
import { tplHeavySmash } from './tpl-heavy-smash';
import { tplBladeDash } from './tpl-blade-dash';
import { tplCarrierTurrets } from './tpl-carrier-turrets';
import { tplAreaBarrage } from './tpl-area-barrage';

export type { SequenceDef };

export const SEQUENCES: Record<string, SequenceDef> = {};
export function registerSequence(def: SequenceDef): void { SEQUENCES[def.id] = def; }
for (const s of [tplRifle, tplBurst, tplBeam, tplHeavyCannon, tplMissileSwarm, tplMeleeRush, tplHeavySmash, tplBladeDash, tplCarrierTurrets, tplAreaBarrage]) registerSequence(s);

export const TEMPLATE_IDS = Object.keys(SEQUENCES);

const warned = new Set<string>();
/** The template a weapon falls back to when its own sequence is not written yet. */
export function fallbackId(w: Pick<WeaponDef, 'tags' | 'kind' | 'tier' | 'area'>): string {
  const t = new Set(w.tags);
  if (w.area) return 'tpl-area-barrage';
  if (w.kind === 'melee' || t.has('blade') || t.has('fist')) {
    if (t.has('blade') && !t.has('fist') && w.tier !== 'standard') return 'tpl-blade-dash';
    return w.tier === 'heavy' || w.tier === 'signature' || w.tier === 'combination' ? 'tpl-heavy-smash' : 'tpl-melee-rush';
  }
  if (t.has('missile')) return 'tpl-missile-swarm';
  if (t.has('beam')) return w.tier === 'standard' ? 'tpl-beam' : 'tpl-heavy-cannon';
  if (w.tier !== 'standard') return 'tpl-heavy-cannon';
  return 'tpl-rifle';
}
export function getSequence(w: Pick<WeaponDef, 'seq' | 'tags' | 'kind' | 'tier' | 'area'>, override?: string): SequenceDef {
  const id = override ?? w.seq;
  const s = SEQUENCES[id];
  if (s) return s;
  const fb = fallbackId(w);
  if (!warned.has(id)) {
    warned.add(id);
    console.warn(`scene: sequence "${id}" is not written yet; using ${fb}`);
  }
  return SEQUENCES[fb] as SequenceDef;
}
