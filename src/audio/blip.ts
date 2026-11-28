import type { BlipFamily } from './logic';

/** Short synthesized placeholder so a missing asset is audible. */
export function playBlip(ctx: AudioContext, dest: AudioNode, family: BlipFamily, gain: number): void {
  const t = ctx.currentTime;
  const g = ctx.createGain();
  g.connect(dest);
  const env = (peak: number, dur: number): void => {
    g.gain.setValueAtTime(peak * gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  };
  const noise = (dur: number): AudioBufferSourceNode => {
    const buf = ctx.createBuffer(1, Math.max(1, Math.floor(ctx.sampleRate * dur)), ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = ctx.createBufferSource();
    s.buffer = buf;
    return s;
  };
  if (family === 'boom') {
    const s = noise(0.5);
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 400;
    s.connect(f).connect(g);
    env(0.8, 0.5);
    s.start(t);
  } else if (family === 'hit') {
    const s = noise(0.06);
    const f = ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = 1200;
    s.connect(f).connect(g);
    env(0.5, 0.06);
    s.start(t);
  } else {
    const o = ctx.createOscillator();
    o.type = 'sine';
    if (family === 'beam') {
      o.frequency.setValueAtTime(1400, t);
      o.frequency.exponentialRampToValueAtTime(220, t + 0.3);
      env(0.4, 0.3);
      o.connect(g);
      o.start(t);
      o.stop(t + 0.32);
    } else {
      o.frequency.value = family === 'ui' ? 900 : 600;
      env(family === 'ui' ? 0.15 : 0.3, 0.05);
      o.connect(g);
      o.start(t);
      o.stop(t + 0.06);
    }
  }
}
