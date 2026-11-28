import { Howl, Howler } from 'howler';
import { assetUrl, loadManifest } from '../assets/manifest';
import type { AudioManifest } from '../assets/manifest';
import { entryPoint, loopRegion } from '../audio/logic';

const STORE = 'gs-sounds';
let verified: Record<string, boolean> = {};
try { verified = JSON.parse(localStorage.getItem(STORE) ?? '{}') as Record<string, boolean>; } catch { verified = {}; }
const saveVerified = (): void => { try { localStorage.setItem(STORE, JSON.stringify(verified)); } catch { /* ignore */ } };

const root = document.getElementById('root') as HTMLElement;
const countEl = document.getElementById('count') as HTMLElement;
const allKeys: string[] = [];

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

function updateCount(): void {
  const n = allKeys.filter((k) => verified[k]).length;
  countEl.textContent = `${n} of ${allKeys.length} verified by ear`;
  countEl.classList.toggle('done', allKeys.length > 0 && n === allKeys.length);
}

// One shared analyser tapped off Howler's master gain (every desk sound is buffered, so it all passes through it).
let analyser: AnalyserNode | null = null;
function getAnalyser(): AnalyserNode | null {
  if (analyser) return analyser;
  const ctx = Howler.ctx as AudioContext | undefined;
  const mg = Howler.masterGain as GainNode | undefined;
  if (!ctx || !mg) return null;
  analyser = ctx.createAnalyser();
  analyser.fftSize = 1024;
  mg.connect(analyser);
  return analyser;
}

let current: { stop: () => void } | null = null;
const buf = new Float32Array(1024);

/** A playable file: play / stop buttons, duration, meter. */
function player(file: string, key: string, opts?: { entry?: number; loop?: [number, number] | null }): HTMLElement {
  const box = el('div', 'head');
  const play = el('button', '', 'Play');
  const stop = el('button', '', 'Stop');
  const dur = el('span', 'meta', 'loading');
  const meter = el('div', 'meter');
  const bar = el('i');
  meter.append(bar);
  const peakEl = el('span', 'peak', '');
  let from: HTMLButtonElement | null = null;
  const howl = new Howl({
    src: [assetUrl(file)], html5: false, preload: true,
    onload: () => { dur.textContent = `${howl.duration().toFixed(2)} s`; },
    onloaderror: () => { dur.textContent = ''; const e = el('span', 'err', 'could not load'); box.append(e); },
  });
  let sid: number | null = null;
  let raf = 0;
  let peak = 0;
  const end = (): void => {
    cancelAnimationFrame(raf);
    play.classList.remove('on');
    bar.style.width = '0';
    sid = null;
    if (current === handle) current = null;
  };
  const loop = (): void => {
    const a = getAnalyser();
    if (a) {
      a.getFloatTimeDomainData(buf);
      let m = 0;
      for (const v of buf) m = Math.max(m, Math.abs(v));
      peak = Math.max(peak, m);
      bar.style.width = `${Math.min(100, m * 100)}%`;
      peakEl.textContent = `peak ${peak > 0 ? (20 * Math.log10(peak)).toFixed(1) : '-inf'} dB`;
    }
    raf = requestAnimationFrame(loop);
  };
  const handle = { stop: (): void => { howl.stop(); end(); } };
  const start = (at: number): void => {
    current?.stop();
    const ctx = Howler.ctx as AudioContext | undefined;
    if (ctx && ctx.state !== 'running') void ctx.resume();
    peak = 0;
    sid = howl.play();
    if (at > 0) howl.seek(at, sid);
    const mine = sid;
    howl.once('end', () => { if (sid === mine) end(); }, sid);
    play.classList.add('on');
    current = handle;
    raf = requestAnimationFrame(loop);
  };
  play.addEventListener('click', () => start(0));
  stop.addEventListener('click', handle.stop);
  box.append(play, stop);
  if (opts?.entry !== undefined) {
    from = el('button', '', `Play from entry (${entryPoint(opts.entry)} s)`);
    from.addEventListener('click', () => start(entryPoint(opts.entry)));
    box.append(from);
  }
  box.append(dur, meter, peakEl);
  const ear = el('label', 'ear');
  const cb = el('input');
  cb.type = 'checkbox';
  cb.checked = !!verified[key];
  cb.addEventListener('change', () => {
    verified[key] = cb.checked;
    saveVerified();
    updateCount();
  });
  ear.append(cb, document.createTextNode('verified by ear'));
  allKeys.push(key);
  box.append(ear);
  return box;
}

function render(a: AudioManifest): void {
  const music = Object.entries(a.music);
  const sfx = Object.entries(a.sfx);
  const voice = Object.entries(a.voice);
  if (music.length + sfx.length + voice.length === 0) {
    root.append(el('div', 'empty', 'No audio in the manifest yet. Add entries under "audio" (music, sfx, voice) in public/assets/manifest.json and reload; every track, effect and voice line will be listed here to audition and tick off.'));
    updateCount();
    return;
  }

  root.append(el('h2', '', `Music (${music.length})`));
  for (const [id, m] of music) {
    const row = el('div', 'row');
    const region = loopRegion(m.loop);
    row.append(el('span', 'name', id), el('span', 'file', m.file));
    row.append(el('span', 'meta',
      `bpm ${m.bpm ?? 'none'} | entry ${entryPoint(m.entry)} s | loop ${region ? `${region[0]} to ${region[1]} s` : 'whole file'}`));
    row.append(player(m.file, `music/${id}`, { entry: m.entry ?? 0, loop: region }));
    root.append(row);
  }

  root.append(el('h2', '', `Effects (${sfx.length})`));
  for (const [id, s] of sfx) {
    const row = el('div', 'row');
    row.append(el('span', 'name', id), el('span', 'meta', `${s.files.length} variant${s.files.length === 1 ? '' : 's'} | vol ${s.vol ?? 1}`));
    s.files.forEach((f, i) => {
      const v = el('div', 'variant');
      v.append(el('span', 'file', f));
      v.append(player(f, `sfx/${id}/${i}`));
      row.append(v);
    });
    root.append(row);
  }

  root.append(el('h2', '', 'Voice'));
  for (const [pilot, lines] of voice) {
    root.append(el('h3', '', pilot));
    for (const [line, f] of Object.entries(lines)) {
      const row = el('div', 'row');
      row.append(el('span', 'name', line), el('span', 'file', f));
      row.append(player(f, `voice/${pilot}/${line}`));
      root.append(row);
    }
  }
  updateCount();
}

void loadManifest().then((m) => render(m.audio));
