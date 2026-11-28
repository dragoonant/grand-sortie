import type { GameData, Id, MachineDef, Side } from '../engine/types';
import { assetUrl, type Manifest } from '../assets/manifest';
import { SPEAKERS } from '../data/story';

export function initials(name: string): string {
  const parts = name.split(/[\s\-_]+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return (parts[0] ?? '?').slice(0, 2).toUpperCase();
  return ((parts[0]?.[0] ?? '') + (parts[parts.length - 1]?.[0] ?? '')).toUpperCase();
}

export function machinePicUrl(manifest: Manifest, machine: MachineDef | undefined): string | undefined {
  if (!machine) return undefined;
  const set = manifest.units[machine.art];
  const file = set?.poses['idle']?.file ?? set?.icon;
  return file ? assetUrl(file) : undefined;
}

/** `pilot` may be a pilot id; pass the pilot's `portrait` key when it has one (it wins over the id). */
export function pilotPicUrl(manifest: Manifest, pilot: Id, expr = 'neutral'): string | undefined {
  const art = manifest.pilots[pilot];
  const file = art?.exprs[expr] ?? art?.exprs['neutral'];
  return file ? assetUrl(file) : undefined;
}

export function storyBgUrl(manifest: Manifest, key: string): string | undefined {
  const f = manifest.story[key];
  return f ? assetUrl(f) : undefined;
}

/** A pilot is on the player's side if the start roster or any player placement names them, else enemy if only enemies use them. */
export function pilotSide(data: GameData, id: Id): Side {
  if (data.startRoster.some((r) => r.pilot === id || (r.subPilots ?? []).includes(id))) return 'player';
  let asEnemy = false;
  for (const s of data.stages) {
    for (const p of s.placements) {
      if (p.pilot !== id && !(p.subPilots ?? []).includes(id)) continue;
      if (p.side === 'player') return 'player';
      asEnemy = true;
    }
  }
  return asEnemy ? 'enemy' : 'player';
}

export interface Speaker { name: string; tone: 'player' | 'enemy' | 'neutral'; isPilot: boolean }

export function resolveSpeaker(data: GameData, who: string): Speaker {
  const p = data.pilots[who];
  if (p) return { name: p.name, tone: pilotSide(data, who), isPilot: true };
  const s = SPEAKERS[who];
  if (s) return { name: s.name, tone: s.side, isPilot: false };
  return { name: who, tone: 'neutral', isPilot: false };
}
