// Picks battle dialogue from src/data/lines.ts. The table may be empty: every pick then returns null.
import { LINES, lineKey, type LineKind } from '../data/lines';
import type { Id } from '../engine/types';

export interface PickedLine { text: string; key: string }

/** Chooses a line: matchup lines first (vs the opposing pilot), then weapon lines for attack calls, then the kind. */
export function pickLine(pilot: Id, kind: LineKind, rand: () => number, opts: { weapon?: Id; vs?: Id } = {}): PickedLine | null {
  const entry = LINES[pilot];
  if (!entry) return null;
  const pickFrom = (arr: string[] | undefined, key: (i: number) => string): PickedLine | null => {
    if (!arr || arr.length === 0) return null;
    const i = Math.min(arr.length - 1, Math.floor(rand() * arr.length));
    const text = arr[i];
    return text ? { text, key: key(i) } : null;
  };
  if ((kind === 'attack' || kind === 'signature') && opts.vs && entry.vs?.[opts.vs] && rand() < 0.6) {
    const r = pickFrom(entry.vs[opts.vs], (i) => `vs-${opts.vs}-${i}`);
    if (r) return r;
  }
  if ((kind === 'attack' || kind === 'signature') && opts.weapon && entry.weapon?.[opts.weapon]) {
    const r = pickFrom(entry.weapon[opts.weapon], (i) => `w-${opts.weapon}-${i}`);
    if (r) return r;
  }
  return pickFrom(entry.lines[kind], (i) => lineKey(kind, i));
}

/** The voice key of a line text for a pilot, or null when the text is not in the table. */
export function keyOfLine(pilot: Id, text: string): string | null {
  const entry = LINES[pilot];
  if (!entry) return null;
  for (const [kind, arr] of Object.entries(entry.lines)) {
    const i = (arr ?? []).indexOf(text);
    if (i >= 0) return lineKey(kind, i);
  }
  for (const [w, arr] of Object.entries(entry.weapon ?? {})) {
    const i = arr.indexOf(text);
    if (i >= 0) return `w-${w}-${i}`;
  }
  for (const [p, arr] of Object.entries(entry.vs ?? {})) {
    const i = arr.indexOf(text);
    if (i >= 0) return `vs-${p}-${i}`;
  }
  return null;
}
