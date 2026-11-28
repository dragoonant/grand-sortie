// Effect factory: one class per fx name; pools are sized when a clip is bound, never during playback.
import type { FxName } from '../types';
import type { Fx } from './base';
import { Muzzle, Tracer } from './ballistic';
import { Beam, Lightning } from './beam';
import { Missile } from './missile';
import { Slash, Thrust } from './melee';
import { Debris, Dust, Explosion, Smoke, Spark } from './explosion';
import { Barrier, Charge, Ring, Shockwave } from './field';
import { Cable, Crescent, Glitch, Ink, Thruster } from './lines';

export const FX_CLASSES: Record<FxName, new () => Fx> = {
  muzzle: Muzzle, tracer: Tracer, beam: Beam, missile: Missile, slash: Slash, thrust: Thrust, explosion: Explosion,
  spark: Spark, dust: Dust, shockwave: Shockwave, charge: Charge, barrier: Barrier, thruster: Thruster,
  lightning: Lightning, ring: Ring, cable: Cable, ink: Ink, smoke: Smoke, debris: Debris, glitch: Glitch, crescent: Crescent,
};
/** Instances made up front per name, before any clip is bound. */
export const FX_PREWARM: Record<FxName, number> = {
  muzzle: 8, tracer: 6, beam: 2, missile: 2, slash: 3, thrust: 2, explosion: 12, spark: 12, dust: 8, shockwave: 4,
  charge: 3, barrier: 2, thruster: 3, lightning: 2, ring: 2, cable: 4, ink: 7, smoke: 8, debris: 4, glitch: 1, crescent: 2,
};
export type { Fx, FxCtx, PostRequest } from './base';
