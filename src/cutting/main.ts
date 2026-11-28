// The cutting room (docs/spec/20-scene.md section 9): pick a sequence, machines and outcome; play, pause,
// scrub, step frames, jump between marks, loop, toggle layers, export a contact sheet. Every control is
// mirrored in the URL so a test or a reviewer can open an exact frame. Works with zero assets.
import { Application } from 'pixi.js';
import { loadManifest, type Manifest } from '../assets/manifest';
import type { AudioApi } from '../audio/api';
import type { GameData } from '../engine/types';
import { createScene, fireCue, type BattleSceneDev, type Clip } from '../scene/index';
import { TEMPLATE_IDS } from '../scene/sequences/index';
import type { ClipData } from '../scene/types';
import { DEV_DATA } from './devdata';
import { makeRequest } from './exchange';
import { createStubAudio } from './stub-audio';

declare global {
  interface Window {
    __cut: {
      ready: boolean; duration: number; marks: Record<string, number>; t: number;
      apply(t: number): void; strip(n?: number): Promise<string>; params(): Record<string, string>;
      fireCues(): string[]; audioKind: string;
      set(p: Record<string, string>): Promise<void>;
    };
  }
}

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
const FRAME = 1 / 30;

interface State {
  seq: string; weapon: string; att: string; def: string; outcome: 'hit' | 'miss' | 'guarded' | 'barrier';
  kill: boolean; crit: boolean; env: 'ground' | 'air' | 'space'; backdrop: string; length: 'full' | 'short';
  rf: boolean; side: 'player' | 'enemy'; seed: number; take: string; counter: boolean; sup: string; cover: string;
  shake: number; stepped: boolean; speed: number; t: number; paused: boolean; loop: string;
  fx: boolean; overlay: boolean; hud: boolean; chrome: boolean;
}

async function loadData(): Promise<GameData> {
  try {
    const mod = (await import('../data/index')) as { DATA?: GameData };
    if (mod.DATA && Object.keys(mod.DATA.machines ?? {}).length > 0) return mod.DATA;
  } catch (e) { console.warn('cutting room: src/data/index.ts not usable, using the dev roster', e); }
  return DEV_DATA;
}
let audioSource = 'stub';
async function loadAudio(manifest: Manifest): Promise<AudioApi> {
  try {
    const mod = (await import('../audio/index')) as { createAudio?: () => AudioApi };
    if (mod.createAudio) { const a = mod.createAudio(); await a.load(manifest.audio); audioSource = 'src/audio'; return a; }
  } catch (e) { console.warn('cutting room: src/audio/index.ts not usable, audio is silent', e); }
  return createStubAudio();
}

async function main(): Promise<void> {
  const manifest = await loadManifest();
  const data = new URLSearchParams(location.search).get('data') === 'dev' ? DEV_DATA : await loadData();
  const audio = await loadAudio(manifest);
  const machines = Object.values(data.machines);
  const q = new URLSearchParams(location.search);
  const b = (k: string, d: boolean) => (q.has(k) ? q.get(k) === '1' || q.get(k) === 'true' : d);
  const first = machines[0]?.id ?? '';
  const second = machines.find((m) => m.size !== 'XL' && m.id !== first)?.id ?? first;
  const st: State = {
    seq: q.get('seq') ?? (q.has('weapon') ? '' : 'tpl-beam'), weapon: q.get('weapon') ?? '', att: q.get('att') ?? first, def: q.get('def') ?? second,
    outcome: (q.get('outcome') as State['outcome']) ?? 'hit', kill: b('kill', false), crit: b('crit', false),
    env: (q.get('env') as State['env']) ?? 'ground', backdrop: q.get('backdrop') ?? 'plains', length: (q.get('length') as State['length']) ?? 'full',
    rf: b('rf', false), side: (q.get('side') as State['side']) ?? 'player', seed: Number(q.get('seed') ?? 1), take: q.get('take') ?? '',
    counter: b('counter', false), sup: q.get('sup') ?? '', cover: q.get('cover') ?? '', shake: Number(q.get('shake') ?? 1),
    stepped: b('stepped', false), speed: Number(q.get('speed') ?? 1), t: Number(q.get('t') ?? 0), paused: b('paused', false),
    loop: q.get('loop') ?? '', fx: b('fx', true), overlay: b('overlay', true), hud: b('hud', true), chrome: b('chrome', true),
  };
  if (!data.machines[st.att]) st.att = first;
  if (!data.machines[st.def]) st.def = second;
  if (!st.chrome) document.body.classList.add('chromeless');

  const app = new Application();
  const view = $('view');
  await app.init({ background: '#000000', antialias: true, preserveDrawingBuffer: true, resizeTo: view, autoDensity: true, resolution: Math.min(2, window.devicePixelRatio || 1) });
  view.appendChild(app.canvas);
  const scene: BattleSceneDev = createScene(app, audio, manifest);
  app.stage.addChild(scene.container);
  (window as unknown as { __scene: unknown }).__scene = scene;
  scene.container.visible = true;
  const fit = () => scene.resize(app.screen.width, app.screen.height);
  new ResizeObserver(() => { app.resize(); fit(); if (clip) clip.apply(st.t); }).observe(view);
  fit();

  // ---------- controls ----------
  const controls = $('controls');
  const sel = (key: keyof State, label: string, opts: [string, string][]) => {
    const l = document.createElement('label'); l.textContent = label; controls.appendChild(l);
    const s = document.createElement('select'); s.id = `c-${key}`;
    for (const [v, t] of opts) { const o = document.createElement('option'); o.value = v; o.textContent = t; s.appendChild(o); }
    s.value = typeof st[key] === 'boolean' ? (st[key] ? '1' : '0') : String(st[key]);
    s.onchange = () => { (st as unknown as Record<string, unknown>)[key] = typeof st[key] === 'boolean' ? s.value === '1' : typeof st[key] === 'number' ? Number(s.value) : s.value; if (key === 'att') st.weapon = ''; rebuild(true); };
    controls.appendChild(s);
    return s;
  };
  const machineOpts: [string, string][] = machines.map((m) => [m.id, `${m.name} (${m.heightM} m${m.size === 'XL' ? ', XL' : ''})`]);
  sel('seq', 'Sequence', [['', '(weapon\'s own)'], ...TEMPLATE_IDS.map((id): [string, string] => [id, id])]);
  const weaponSel = sel('weapon', 'Weapon', []);
  const fillWeapons = () => {
    weaponSel.innerHTML = '';
    const m = data.machines[st.att];
    const opts: [string, string][] = [['', '(by sequence)'], ...(m?.weapons ?? []).map((w): [string, string] => [w.id, `${w.name} - ${w.seq}`])];
    for (const [v, t] of opts) { const o = document.createElement('option'); o.value = v; o.textContent = t; weaponSel.appendChild(o); }
    weaponSel.value = st.weapon;
  };
  sel('att', 'Attacker', machineOpts);
  sel('def', 'Defender', machineOpts);
  sel('outcome', 'Outcome', [['hit', 'hit'], ['miss', 'miss'], ['guarded', 'guarded'], ['barrier', 'barrier']]);
  sel('kill', 'Kill', [['0', 'no'], ['1', 'yes (destroyed)']]);
  sel('crit', 'Critical', [['0', 'no'], ['1', 'yes']]);
  sel('side', 'Attacker side', [['player', 'player (left)'], ['enemy', 'enemy (right)']]);
  sel('env', 'Environment', [['ground', 'ground'], ['air', 'air'], ['space', 'space']]);
  sel('backdrop', 'Backdrop', [...['plains', 'city', 'forest', 'sea', 'dusk', 'night'].map((x): [string, string] => [x, x]), ...Object.keys(manifest.backdrops).map((x): [string, string] => [x, `${x} (art)`])]);
  sel('length', 'Length', [['full', 'full'], ['short', 'short']]);
  sel('rf', 'Reduced flash', [['0', 'off'], ['1', 'on']]);
  sel('take', 'Take', [['', 'random (seeded)'], ['0', 'take 1'], ['1', 'take 2']]);
  sel('stepped', 'Pose playback', [['0', 'smooth'], ['1', 'stepped 12 fps']]);
  sel('counter', 'Counter', [['0', 'none'], ['1', 'defender counters']]);
  sel('sup', 'Support attack by', [['', 'none'], ...machineOpts]);
  sel('cover', 'Covered by', [['', 'none'], ...machineOpts]);
  const seedL = document.createElement('label'); seedL.textContent = 'Seed'; controls.appendChild(seedL);
  const seedIn = document.createElement('input'); seedIn.type = 'number'; seedIn.value = String(st.seed);
  seedIn.onchange = () => { st.seed = Number(seedIn.value) || 1; rebuild(true); };
  controls.appendChild(seedIn);
  fillWeapons();

  const msg = $('msg');
  const scrub = $<HTMLInputElement>('scrub');
  const timeL = $('time');
  const playB = $('play');
  const marksEl = $('marks');
  const loopOn = $<HTMLInputElement>('loopon'), loopA = $<HTMLInputElement>('loopa'), loopB = $<HTMLInputElement>('loopb');
  const lfx = $<HTMLInputElement>('lfx'), lov = $<HTMLInputElement>('lov'), lhud = $<HTMLInputElement>('lhud'), sound = $<HTMLInputElement>('sound');
  lfx.checked = st.fx; lov.checked = st.overlay; lhud.checked = st.hud;
  if (st.loop) { const [a, bb] = st.loop.split(',').map(Number); loopOn.checked = true; loopA.value = String(a ?? 0); loopB.value = String(bb ?? 0); }

  let clip: (Clip & { data: ClipData }) | null = null;
  let building = 0;

  const writeUrl = () => {
    const p = new URLSearchParams();
    const put = (k: string, v: string | number | boolean, d: string | number | boolean) => { if (v !== d) p.set(k, typeof v === 'boolean' ? (v ? '1' : '0') : String(v)); };
    put('seq', st.seq, ''); put('weapon', st.weapon, ''); p.set('att', st.att); p.set('def', st.def); p.set('outcome', st.outcome);
    p.set('kill', st.kill ? '1' : '0'); put('crit', st.crit, false); put('side', st.side, 'player'); put('env', st.env, 'ground');
    put('backdrop', st.backdrop, 'plains'); put('length', st.length, 'full'); put('rf', st.rf, false); put('seed', st.seed, 1);
    put('take', st.take, ''); put('counter', st.counter, false); put('sup', st.sup, ''); put('cover', st.cover, ''); put('stepped', st.stepped, false);
    if (data === DEV_DATA) p.set('data', 'dev');
    put('shake', st.shake, 1); put('fx', st.fx, true); put('overlay', st.overlay, true); put('hud', st.hud, true); put('chrome', st.chrome, true);
    if (loopOn.checked) p.set('loop', `${loopA.value},${loopB.value}`);
    p.set('t', st.t.toFixed(3));
    if (st.paused) p.set('paused', '1');
    history.replaceState(null, '', `${location.pathname}?${p.toString()}`);
  };

  const showFrame = (t: number) => {
    if (!clip) return;
    st.t = Math.max(0, Math.min(clip.duration, t));
    clip.apply(st.t);
    scrub.value = String(Math.round((st.t / clip.duration) * 1000));
    timeL.textContent = `${st.t.toFixed(3)} / ${clip.duration.toFixed(3)}`;
    window.__cut.t = st.t;
  };

  const rebuild = async (resetTime: boolean) => {
    const my = ++building;
    if (resetTime) { st.t = 0; }
    fillWeapons();
    try {
      const { req, weapon, seq } = makeRequest({
        data, att: st.att, def: st.def, weapon: st.weapon || undefined, seq: st.seq || undefined, outcome: st.outcome, kill: st.kill, crit: st.crit,
        side: st.side, env: st.env === 'space' ? 'ground' : st.env, space: st.env === 'space', backdrop: st.backdrop, length: st.length, reducedFlash: st.rf,
        shake: st.shake, seed: st.seed, counter: st.counter, support: st.sup || undefined, cover: st.cover || undefined,
      });
      const ids = Object.values(req.units);
      await scene.preload(ids.map((u) => data.machines[u.machine]?.art ?? ''), ids.flatMap((u) => [u.pilot, ...u.subPilots]), [st.backdrop]);
      if (my !== building) return;
      scene.renderer.warmMachines(ids.map((u) => data.machines[u.machine]).filter((m) => !!m) as never);
      clip = scene.buildWith(req, { seqOverride: st.seq || undefined, ...(st.take !== '' ? { take: Number(st.take) } : {}), stepped: st.stepped });
      scene.setToggles({ fx: st.fx, overlay: st.overlay, hud: st.hud });
      marksEl.innerHTML = '';
      for (const [name, t] of Object.entries(clip.marks).sort((a, c) => a[1] - c[1])) {
        const mb = document.createElement('button');
        mb.textContent = `${name} ${t.toFixed(2)}`;
        mb.onclick = () => { st.paused = true; showFrame(t); syncPlay(); writeUrl(); };
        marksEl.appendChild(mb);
      }
      msg.textContent = `${data === DEV_DATA ? 'dev roster' : 'game data'} | weapon: ${weapon.name} | sequence: ${seq}\nbeats: ${req.exchange.beats.map((x) => `${x.kind} ${x.outcome} ${x.damage}${x.destroyed ? ' KILL' : ''}`).join(', ')}`;
      window.__cut.duration = clip.duration;
      window.__cut.marks = clip.marks;
      showFrame(st.t);
      writeUrl();
      window.__cut.ready = true;
    } catch (e) {
      msg.textContent = `build failed: ${(e as Error).message}`;
      console.error(e);
    }
  };

  const syncPlay = () => { playB.textContent = st.paused ? 'Play' : 'Pause'; playB.classList.toggle('on', !st.paused); };
  playB.onclick = () => { if (clip && st.t >= clip.duration) st.t = 0; st.paused = !st.paused; syncPlay(); writeUrl(); };
  $('stepb').onclick = () => { st.paused = true; syncPlay(); showFrame(st.t - FRAME); writeUrl(); };
  $('stepf').onclick = () => { st.paused = true; syncPlay(); showFrame(st.t + FRAME); writeUrl(); };
  scrub.oninput = () => { if (!clip) return; st.paused = true; syncPlay(); showFrame((Number(scrub.value) / 1000) * clip.duration); };
  scrub.onchange = () => writeUrl();
  for (const [el, k] of [[lfx, 'fx'], [lov, 'overlay'], [lhud, 'hud']] as const) {
    el.onchange = () => { st[k] = el.checked; scene.setToggles({ [k]: el.checked }); showFrame(st.t); writeUrl(); };
  }
  for (const el of [loopOn, loopA, loopB]) el.onchange = () => writeUrl();
  sound.onchange = () => { if (sound.checked) audio.unlock(); else audio.stopAll(); };
  window.addEventListener('keydown', (e) => {
    if ((e.target as HTMLElement).tagName === 'SELECT' || (e.target as HTMLElement).tagName === 'INPUT' && (e.target as HTMLInputElement).type !== 'range') return;
    if (!clip) return;
    if (e.key === ' ') { e.preventDefault(); playB.click(); }
    else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      st.paused = true; syncPlay();
      const dir = e.key === 'ArrowRight' ? 1 : -1;
      if (e.shiftKey) {
        const ts = Object.values(clip.marks).sort((a, c) => a - c);
        const next = dir > 0 ? ts.find((x) => x > st.t + 1e-4) : [...ts].reverse().find((x) => x < st.t - 1e-4);
        showFrame(next ?? (dir > 0 ? clip.duration : 0));
      } else showFrame(st.t + dir * FRAME);
      writeUrl();
    }
  });

  // ---------- playback ----------
  let urlTimer = 0;
  app.ticker.add((tk) => {
    if (!clip || st.paused) return;
    const t0 = st.t;
    let t = t0 + (tk.deltaMS / 1000) * st.speed;
    if (loopOn.checked) {
      const a = Number(loopA.value) || 0, bb = Number(loopB.value) || clip.duration;
      if (t > bb) t = a;
    }
    if (t >= clip.duration) { t = clip.duration; st.paused = true; syncPlay(); }
    if (sound.checked && t > t0) for (const c of clip.cuesBetween(t0, t)) fireCue(audio, c);
    showFrame(t);
    if ((urlTimer += tk.deltaMS) > 500) { urlTimer = 0; writeUrl(); }
  });

  // ---------- export strip: N evenly spaced frames plus every mark, one contact sheet ----------
  const strip = async (n = 12): Promise<string> => {
    if (!clip) return '';
    const was = st.t;
    const times = new Map<number, string>();
    // the sequence span (first beat to its end) when known, else the whole clip
    const from = clip.marks.beat0 ?? 0, to = clip.marks['beat0.end'] ?? clip.duration;
    for (let i = 0; i < n; i++) times.set(Number((from + ((to - from) * (i + 0.5)) / n).toFixed(3)), '');
    for (const [k, t] of Object.entries(clip.marks)) if (t >= from && t <= to && /release|impact/.test(k)) times.set(t + 0.001, k.replace(/^beat0\./, ''));
    const list = [...times.entries()].sort((a, c) => a[0] - c[0]);
    const cols = 5, tw = 480, th = 270, pad = 6, lab = 22;
    const rows = Math.ceil(list.length / cols);
    const sheet = document.createElement('canvas');
    sheet.width = cols * (tw + pad) + pad; sheet.height = rows * (th + lab + pad) + pad + 30;
    const g = sheet.getContext('2d') as CanvasRenderingContext2D;
    g.fillStyle = '#0b0d11'; g.fillRect(0, 0, sheet.width, sheet.height);
    g.fillStyle = '#5fe0d8'; g.font = 'bold 16px Arial';
    g.fillText(`${st.seq || (data.machines[st.att]?.weapons.find((w) => w.id === st.weapon)?.seq ?? 'weapon')}  ${st.weapon}  ${st.att} > ${st.def}  ${st.outcome}${st.kill ? ' kill' : ''}  ${st.length}${st.rf ? ' reduced-flash' : ''}  seed ${st.seed}`, pad, 21);
    const cw = app.canvas.width, ch = app.canvas.height;
    // the logical 16:9 frame inside the canvas
    const fh = Math.min(ch, (cw * 9) / 16), fy = (ch - fh) / 2;
    list.forEach(([t, name], i) => {
      clip?.apply(t);
      app.renderer.render(app.stage);
      const x = pad + (i % cols) * (tw + pad), y = 30 + pad + Math.floor(i / cols) * (th + lab + pad);
      g.drawImage(app.canvas, 0, fy, cw, fh, x, y, tw, th);
      g.fillStyle = name ? '#ffd23a' : '#aab4c0'; g.font = '13px Arial';
      g.fillText(`${t.toFixed(2)}s ${name}`, x + 2, y + th + 16);
    });
    showFrame(was);
    return sheet.toDataURL('image/png');
  };
  $('strip').onclick = async () => {
    const url = await strip(12);
    const a = document.createElement('a');
    a.href = url; a.download = `strip-${st.seq || 'seq'}-${st.att}-${st.def}-${st.outcome}${st.kill ? '-kill' : ''}.png`;
    a.click();
  };

  window.__cut = {
    ready: false, duration: 0, marks: {}, t: 0,
    apply: (t: number) => { st.paused = true; syncPlay(); showFrame(t); app.renderer.render(app.stage); },
    strip,
    /** Fires every cue of the clip through the audio module (as playback would) and returns any errors. */
    fireCues: () => {
      const errs: string[] = [];
      if (!clip) return errs;
      audio.unlock();
      for (const c of clip.data.cues) { try { fireCue(audio, c); } catch (e) { errs.push(`${c.kind}:${c.name}: ${(e as Error).message}`); } }
      return errs;
    },
    audioKind: audioSource,
    params: () => Object.fromEntries(new URLSearchParams(location.search)),
    set: async (p) => {
      for (const [k, v] of Object.entries(p)) {
        const cur = (st as unknown as Record<string, unknown>)[k];
        (st as unknown as Record<string, unknown>)[k] = typeof cur === 'boolean' ? v === '1' || v === 'true' : typeof cur === 'number' ? Number(v) : v;
      }
      window.__cut.ready = false;
      await rebuild(!('t' in p));
    },
  };
  syncPlay();
  await rebuild(false);
}

void main();
