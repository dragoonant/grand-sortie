import { describe, expect, it } from 'vitest';
import {
  DuckEnvelope, RateLimiter, blipFamily, entryPoint, loopRegion, loopSeek, nextDownbeatIn, pickVariant, stepLevel,
} from '../src/audio/logic';

describe('beat maths', () => {
  it('counts to the next downbeat in 4/4 from entry', () => {
    expect(nextDownbeatIn(120, 0)).toBe(0);
    expect(nextDownbeatIn(120, 0.5)).toBeCloseTo(1.5);
    expect(nextDownbeatIn(120, 12 + 0.25, 12)).toBeCloseTo(1.75);
    expect(nextDownbeatIn(120, 2.0, 0)).toBe(0);
  });
  it('before the entry it counts to the entry', () => {
    expect(nextDownbeatIn(120, 1, 3)).toBeCloseTo(2);
  });
});

describe('duck envelope', () => {
  it('ramps smoothly and restores', () => {
    const d = new DuckEnvelope();
    expect(d.value(0)).toBe(1);
    d.set(0.6, 1, 10);
    expect(d.value(10)).toBe(1);
    expect(d.value(10.5)).toBeCloseTo(0.8);
    expect(d.value(11)).toBeCloseTo(0.6);
    d.set(1, 0.4, 20);
    expect(d.value(20.4)).toBe(1);
  });
  it('retargets from the current value', () => {
    const d = new DuckEnvelope();
    d.set(0, 1, 0);
    d.set(1, 1, 0.5);
    expect(d.value(0.5)).toBeCloseTo(0.5);
  });
});

describe('rate limiter', () => {
  it('allows one start per 40 ms per name', () => {
    const r = new RateLimiter(40);
    expect(r.allow('a', 0)).toBe(true);
    expect(r.allow('a', 39)).toBe(false);
    expect(r.allow('b', 10)).toBe(true);
    expect(r.allow('a', 40)).toBe(true);
  });
});

describe('variants and families', () => {
  it('never repeats immediately with 2+ files', () => {
    for (let n = 2; n <= 5; n++)
      for (let last = 0; last < n; last++)
        for (let k = 0; k < 20; k++) expect(pickVariant(n, last, k / 20)).not.toBe(last);
    expect(pickVariant(1, 0, 0.9)).toBe(0);
  });
  it('chooses a blip family by name', () => {
    expect(blipFamily('big_explosion')).toBe('boom');
    expect(blipFamily('beam_rifle')).toBe('beam');
    expect(blipFamily('Sword-Slash')).toBe('hit');
    expect(blipFamily('ui_select')).toBe('ui');
    expect(blipFamily('whoosh')).toBe('neutral');
  });
});

describe('entry points and loops', () => {
  it('defaults entry to 0', () => {
    expect(entryPoint(undefined)).toBe(0);
    expect(entryPoint(-2)).toBe(0);
    expect(entryPoint(8.5)).toBe(8.5);
  });
  it('validates and wraps loop regions', () => {
    expect(loopRegion(undefined)).toBeNull();
    expect(loopRegion([5, 5])).toBeNull();
    expect(loopRegion([4, 12])).toEqual([4, 12]);
    expect(loopSeek(11, [4, 12])).toBeNull();
    expect(loopSeek(12.1, [4, 12])).toBeCloseTo(4.1);
    expect(loopSeek(20, null)).toBeNull();
  });
  it('steps fade levels', () => {
    expect(stepLevel(0, 1, 0.4, 0.8)).toBeCloseTo(0.5);
    expect(stepLevel(0.9, 1, 1, 0.8)).toBe(1);
    expect(stepLevel(1, 0, 1, 0)).toBe(0);
  });
});
