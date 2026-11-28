// URL switches (docs/spec/30-client.md FLOW-6). Read once at load.
const q = new URLSearchParams(typeof location === 'undefined' ? '' : location.search);
const num = (k: string): number | null => {
  const v = q.get(k);
  if (v === null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

export const FLAGS = {
  /** The AI plays the player side too. */
  auto: q.has('auto'),
  /** Instant presentation, scenes off, skip cards and stories. */
  fast: q.has('fast'),
  /** Start a fresh campaign at this stage number (1-based). */
  stage: num('stage'),
  seed: num('seed'),
  perf: q.get('perf') === 'hud',
};
