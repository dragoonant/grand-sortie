// The nine bespoke sequences named by the game data: every outcome, both cuts, the two-machine
// combination (either machine as the user), the carrier area exchange and the mirrored enemy signature.
import { describe, expect, it } from 'vitest';
import { DATA } from '../src/data/index';
import { buildClip } from '../src/scene/director';
import { Evaluator } from '../src/scene/evaluate';
import { BESPOKE_IDS, SEQUENCES } from '../src/scene/sequences/index';
import { TIER_BOUNDS } from '../src/scene/types';
import { makeRequest } from '../src/cutting/exchange';
import type { Side } from '../src/engine/types';

const OUTCOMES = [
  { outcome: 'hit', kill: false }, { outcome: 'miss', kill: false }, { outcome: 'guarded', kill: false },
  { outcome: 'barrier', kill: false }, { outcome: 'hit', kill: true },
] as const;

/** attacker machine, defender machine, attacker side, counter? for each sequence */
const CASES: Record<string, { att: string; def: string; side: Side; counter?: boolean }[]> = {
  'halyard-lash': [{ att: 'halyard', def: 'quake', side: 'player' }],
  'pendulum-break': [{ att: 'halyard', def: 'drago', side: 'player' }],
  'crucible-fall': [{ att: 'volcanic', def: 'quake', side: 'player' }],
  'thousand-volt-rush': [{ att: 'galvan', def: 'phantom', side: 'player' }],
  'constellation-rend': [{ att: 'chimera', def: 'drago', side: 'player' }],
  'full-burst': [{ att: 'goliath', def: 'quake', side: 'player' }],
  'anvil-cross': [{ att: 'halyard', def: 'quake', side: 'player' }, { att: 'volcanic', def: 'drago', side: 'player' }],
  'keel-cannon': [{ att: 'longwake', def: 'wasp', side: 'player' }],
  'eclipse-waltz': [{ att: 'phantom', def: 'galvan', side: 'enemy' }, { att: 'phantom', def: 'halyard', side: 'enemy' }],
};

function weaponFor(machine: string, seq: string): string {
  const w = DATA.machines[machine]?.weapons.find((x) => x.seq === seq);
  if (!w) throw new Error(`${machine} has no ${seq} weapon`);
  return w.id;
}

describe('bespoke sequences', () => {
  it('registers all nine', () => {
    expect(BESPOKE_IDS.sort()).toEqual(Object.keys(CASES).sort());
  });
  for (const id of Object.keys(CASES)) {
    it(`${id}: every outcome, both cuts, inside its tier`, () => {
      const def = SEQUENCES[id];
      expect(def).toBeDefined();
      if (!def) return;
      for (const k of CASES[id] ?? []) for (const o of OUTCOMES) for (const length of ['full', 'short'] as const) for (const rf of [false, true]) {
        const label = `${id} ${k.att}>${k.def} ${o.outcome}${o.kill ? '+kill' : ''} ${length}${rf ? ' rf' : ''}`;
        const { req } = makeRequest({ data: DATA, att: k.att, def: k.def, weapon: weaponFor(k.att, id), outcome: o.outcome, kill: o.kill, crit: false, side: k.side, length, reducedFlash: rf, areaCount: 3 });
        const clip = buildClip(req, { manifest: null });
        const start = clip.marks.beat0 as number, end = clip.marks['beat0.end'] as number, hit = clip.marks['beat0.impact'] as number;
        expect(clip.marks['beat0.release'], `${label} release mark`).toBeDefined();
        expect(hit, `${label} impact mark`).toBeLessThan(end);
        // short cuts of the bespoke attacks run 5 to 7 s (a combination up to 8)
        const [lo, hi] = length === 'short' ? [4.8, def.tier === 'combination' ? 8 : 7] : TIER_BOUNDS[def.tier][length];
        const dur = end - start;
        expect(dur, `${label} duration ${dur.toFixed(2)}`).toBeGreaterThanOrEqual(lo);
        expect(dur, `${label} duration ${dur.toFixed(2)}`).toBeLessThanOrEqual(hi);
        const ev = new Evaluator(clip);
        for (let i = 0; i < 30; i++) {
          const f = ev.sample((clip.duration * i) / 29);
          for (const a of f.actors) expect(Number.isFinite(a.v.x) && Number.isFinite(a.v.y), `${label} finite`).toBe(true);
        }
        // titles are gone before any impact frame
        for (const t of clip.overlays.filter((x) => x.kind === 'title')) {
          for (const im of clip.screen.impacts) if (im.t0 > t.t0) expect(t.t0 + t.dur, `${label} title over an impact frame`).toBeLessThanOrEqual(im.t0);
        }
        if (!def.crossesAxis) {
          const f = ev.sample(hit);
          const p = f.actors.find((a) => a.ref.side === 'player' && a.v.alpha > 0.01 && a.ref.id === (k.side === 'player' ? 'A' : 'D'));
          const e = f.actors.find((a) => a.ref.side === 'enemy' && a.v.alpha > 0.01 && a.ref.id === (k.side === 'player' ? 'D' : 'A'));
          if (p && e) expect(p.v.x, `${label} screen direction`).toBeLessThan(e.v.x);
        }
        const beat = req.exchange.beats[0];
        const hud = clip.hud.units.find((u) => u.id === beat?.target);
        if (hud && beat) for (const v of hud.hpNum.values) expect([beat.hpBefore, beat.hpAfter, hud.maxHp], `${label} HUD number`).toContain(v);
      }
    });
  }
  it('anvil-cross stages its partner on the attacker side', () => {
    const { req } = makeRequest({ data: DATA, att: 'volcanic', def: 'quake', weapon: weaponFor('volcanic', 'anvil-cross'), outcome: 'hit', kill: false, crit: false, length: 'full', reducedFlash: false });
    expect(req.exchange.beats[0]?.partners.length).toBe(1);
    const clip = buildClip(req, { manifest: null });
    const ev = new Evaluator(clip);
    const f = ev.sample(clip.marks['beat0.impact'] as number);
    const partner = f.actors.find((a) => a.id === 'P0');
    expect(partner?.ref.side).toBe('player');
  });
  it('keel-cannon fires as the area sequence and then cuts to the struck units', () => {
    const { req } = makeRequest({ data: DATA, att: 'longwake', def: 'wasp', weapon: weaponFor('longwake', 'keel-cannon'), outcome: 'hit', kill: false, crit: false, length: 'full', reducedFlash: false, areaCount: 3 });
    expect(req.exchange.area).toBe(true);
    const clip = buildClip(req, { manifest: null });
    expect(clip.marks['beat0.release']).toBeDefined();
    expect(clip.marks.area0).toBeGreaterThan(clip.marks['beat0.end'] as number);
  });
  it('eclipse-waltz works as a counter', () => {
    const { req } = makeRequest({ data: DATA, att: 'galvan', def: 'phantom', weapon: weaponFor('galvan', 'tpl-melee-rush'), outcome: 'guarded', kill: false, crit: false, length: 'full', reducedFlash: false, counter: true });
    const counter = req.exchange.beats.find((b) => b.kind === 'counter');
    expect(counter).toBeDefined();
    if (counter) counter.weapon = weaponFor('phantom', 'eclipse-waltz');
    const clip = buildClip(req, { manifest: null });
    expect(clip.marks['beat1.impact']).toBeDefined();
  });
});
