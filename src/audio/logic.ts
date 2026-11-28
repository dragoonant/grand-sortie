// Pure audio logic (no Howler, no DOM): runs in Node for tests.

/** Seconds until the next downbeat, 4/4 with a downbeat at `entry`. Before the entry it is the time to the entry. */
export function nextDownbeatIn(bpm: number, position: number, entry = 0): number {
  const bar = (60 / bpm) * 4;
  const rel = position - entry;
  if (rel < 0) return -rel;
  const r = rel % bar;
  return r < 1e-9 ? 0 : bar - r;
}

/** Smooth music-volume multiplier moving to a target over a duration (smoothstep). */
export class DuckEnvelope {
  private from = 1;
  private to = 1;
  private t0 = 0;
  private dur = 0;
  value(now: number): number {
    if (this.dur <= 0 || now >= this.t0 + this.dur) return this.to;
    if (now <= this.t0) return this.from;
    const k = (now - this.t0) / this.dur;
    return this.from + (this.to - this.from) * (k * k * (3 - 2 * k));
  }
  set(to: number, durSeconds: number, now: number): void {
    this.from = this.value(now);
    this.to = Math.min(1, Math.max(0, to));
    this.t0 = now;
    this.dur = Math.max(0, durSeconds);
  }
}

/** One start per `minGapMs` per name. Times in ms. */
export class RateLimiter {
  private last = new Map<string, number>();
  constructor(private readonly minGapMs = 40) {}
  allow(name: string, nowMs: number): boolean {
    const prev = this.last.get(name);
    if (prev !== undefined && nowMs - prev < this.minGapMs) return false;
    this.last.set(name, nowMs);
    return true;
  }
}

/** Random index in [0,n) never equal to `last` when n >= 2. `rand` in [0,1). */
export function pickVariant(n: number, last: number | undefined, rand: number): number {
  if (n <= 1) return 0;
  if (last === undefined || last < 0 || last >= n) return Math.min(n - 1, Math.floor(rand * n));
  const i = Math.min(n - 2, Math.floor(rand * (n - 1)));
  return i >= last ? i + 1 : i;
}

export type BlipFamily = 'boom' | 'beam' | 'hit' | 'ui' | 'neutral';
export function blipFamily(name: string): BlipFamily {
  const n = name.toLowerCase();
  if (/explosion|boom/.test(n)) return 'boom';
  if (/beam|laser/.test(n)) return 'beam';
  if (/hit|impact|slash/.test(n)) return 'hit';
  if (/ui|click|select/.test(n)) return 'ui';
  return 'neutral';
}

/** Where a track starts: its `entry` seconds (default 0), never negative. */
export function entryPoint(entry?: number): number {
  return entry !== undefined && Number.isFinite(entry) && entry > 0 ? entry : 0;
}

/** Valid loop region or null (whole file loops). */
export function loopRegion(loop?: [number, number]): [number, number] | null {
  if (!loop) return null;
  const [a, b] = loop;
  return Number.isFinite(a) && Number.isFinite(b) && a >= 0 && b > a ? [a, b] : null;
}

/** Position to seek to when playback has reached the loop end, else null. */
export function loopSeek(pos: number, region: [number, number] | null): number | null {
  return region && pos >= region[1] ? region[0] + ((pos - region[0]) % (region[1] - region[0])) : null;
}

/** Move `level` toward `target` at 1/fade per second. */
export function stepLevel(level: number, target: number, dt: number, fade: number): number {
  if (fade <= 0) return target;
  const d = dt / fade;
  return target > level ? Math.min(target, level + d) : Math.max(target, level - d);
}
