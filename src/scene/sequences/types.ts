import type { Builder } from '../builder';
import type { SeqCtx, SeqTier } from '../types';

export interface SequenceDef {
  id: string;
  tier: SeqTier;
  /** Number of alternate camera takes (chosen with c.take). */
  takes: number;
  /** The sequence crosses the screen axis on purpose (the impact may land with the sides swapped). */
  crossesAxis?: boolean;
  run: (b: Builder, c: SeqCtx) => void;
}
