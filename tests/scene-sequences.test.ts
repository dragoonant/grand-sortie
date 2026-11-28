// Every registered sequence builds for every outcome, both lengths and both sides, within its tier's
// bounds, with an impact mark, finite actor positions, and the screen-direction rule at the impact.
import { describe, expect, it } from 'vitest';
import { buildClip } from '../src/scene/director';
import { Evaluator } from '../src/scene/evaluate';
import { SEQUENCES, TEMPLATE_IDS, fallbackId, getSequence } from '../src/scene/sequences/index';
import { TIER_BOUNDS } from '../src/scene/types';
import { DEV_DATA } from '../src/cutting/devdata';
import { makeRequest } from '../src/cutting/exchange';
import { pickLine } from '../src/scene/lines';

const OUTCOMES = [
  { outcome: 'hit', kill: false }, { outcome: 'miss', kill: false }, { outcome: 'guarded', kill: false },
  { outcome: 'barrier', kill: false }, { outcome: 'hit', kill: true },
] as const;
const PAIRS: [string, string][] = [['dev-tensor', 'dev-kestrel'], ['dev-bellwether', 'dev-meridian'], ['dev-meridian', 'dev-reedspear']];

describe('sequence templates', () => {
  it('registers all ten templates', () => {
    expect(TEMPLATE_IDS.sort()).toEqual(['tpl-area-barrage', 'tpl-beam', 'tpl-blade-dash', 'tpl-burst', 'tpl-carrier-turrets', 'tpl-heavy-cannon',
      'tpl-heavy-smash', 'tpl-melee-rush', 'tpl-missile-swarm', 'tpl-rifle']);
  });
  for (const id of TEMPLATE_IDS) {
    const def = SEQUENCES[id];
    if (!def) continue;
    it(`${id}: builds for every outcome, both cuts and both sides`, () => {
      for (const [att, dfn] of PAIRS) for (const o of OUTCOMES) for (const length of ['full', 'short'] as const) for (const side of ['player', 'enemy'] as const) {
        const label = `${id} ${att}>${dfn} ${o.outcome}${o.kill ? '+kill' : ''} ${length} ${side}`;
        const { req } = makeRequest({ data: DEV_DATA, att, def: dfn, seq: id, outcome: o.outcome, kill: o.kill, crit: false, side, length, reducedFlash: false, areaCount: 0 });
        const clip = buildClip(req, { manifest: null, seqOverride: id });
        const start = clip.marks.beat0, end = clip.marks['beat0.end'], hit = clip.marks['beat0.impact'];
        expect(start, label).toBeDefined();
        expect(end, label).toBeDefined();
        expect(hit, label).toBeDefined();
        const dur = (end as number) - (start as number);
        const [lo, hi] = TIER_BOUNDS[def.tier][length];
        expect(dur, `${label} duration ${dur.toFixed(2)}`).toBeGreaterThanOrEqual(lo);
        expect(dur, `${label} duration ${dur.toFixed(2)}`).toBeLessThanOrEqual(hi);
        expect(hit as number, `${label} impact inside the sequence`).toBeGreaterThan(start as number);
        expect(hit as number, `${label} impact before the end`).toBeLessThan(end as number);
        expect(clip.marks.end).toBeCloseTo(clip.duration);
        const ev = new Evaluator(clip);
        for (let k = 0; k < 30; k++) {
          const f = ev.sample((clip.duration * k) / 29);
          for (const a of f.actors) {
            expect(Number.isFinite(a.v.x) && Number.isFinite(a.v.y) && Number.isFinite(a.v.rot), `${label} finite at ${k}`).toBe(true);
          }
          expect(Number.isFinite(f.cam.x) && Number.isFinite(f.cam.zoom) && f.cam.zoom > 0, `${label} camera`).toBe(true);
        }
        if (!def.crossesAxis) {
          const f = ev.sample(hit as number);
          const p = f.actors.find((a) => a.ref.side === 'player' && a.v.alpha > 0.01);
          const e = f.actors.find((a) => a.ref.side === 'enemy' && a.v.alpha > 0.01);
          if (p && e) expect(p.v.x, `${label} screen direction at impact`).toBeLessThan(e.v.x);
        }
        // SCN-7: the HUD only ever shows engine numbers
        const beat = req.exchange.beats[0];
        const hudD = clip.hud.units.find((u) => u.id === beat?.target);
        if (hudD && beat) for (const v of hudD.hpNum.values) expect([beat.hpBefore, beat.hpAfter, hudD.maxHp]).toContain(v);
      }
    });
  }
  it('apply(t) is idempotent on a real exchange', () => {
    const { req } = makeRequest({ data: DEV_DATA, att: 'dev-tensor', def: 'dev-kestrel', seq: 'tpl-melee-rush', outcome: 'hit', kill: false, crit: true, length: 'full', reducedFlash: false, counter: true });
    const ev = new Evaluator(buildClip(req, { manifest: null }));
    const grab = () => JSON.stringify(ev.frame.actors.map((a) => [a.v, a.pose, a.z])) + JSON.stringify(ev.frame.cam);
    ev.sample(3.21); const a = grab();
    ev.sample(7.5); ev.sample(0.4);
    ev.sample(3.21); expect(grab()).toBe(a);
  });
  it('unknown sequence ids fall back by tags and kind', () => {
    expect(fallbackId({ tags: ['blade'], kind: 'melee', tier: 'standard' })).toBe('tpl-melee-rush');
    expect(fallbackId({ tags: ['missile'], kind: 'ranged', tier: 'heavy' })).toBe('tpl-missile-swarm');
    expect(fallbackId({ tags: ['beam'], kind: 'ranged', tier: 'standard' })).toBe('tpl-beam');
    expect(fallbackId({ tags: ['solid'], kind: 'ranged', tier: 'standard' })).toBe('tpl-rifle');
    expect(getSequence({ seq: 'not-written-yet', tags: ['solid'], kind: 'ranged', tier: 'standard' }).id).toBe('tpl-rifle');
  });
  it('director handles counters, supports, covers and area exchanges', () => {
    for (const extra of [{ counter: true }, { support: 'dev-reedspear' }, { cover: 'dev-bellwether' }, { seq: 'tpl-area-barrage', areaCount: 6 }]) {
      const { req } = makeRequest({ data: DEV_DATA, att: 'dev-hollow', def: 'dev-kestrel', seq: 'tpl-rifle', outcome: 'hit', kill: false, crit: false, length: 'full', reducedFlash: true, ...extra });
      const clip = buildClip(req, { manifest: null });
      expect(clip.duration).toBeGreaterThan(5);
      expect(clip.marks.end).toBeDefined();
      for (let i = 0; i < req.exchange.beats.length && !req.exchange.area; i++) expect(clip.marks[`beat${i}`]).toBeDefined();
    }
  });
  it('the line picker returns null or a string, never throws', () => {
    const r = pickLine('nobody', 'attack', () => 0.3);
    expect(r).toBeNull();
  });
});
