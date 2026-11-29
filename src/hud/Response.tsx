// RSP-1, RSP-2: the response prompt when an enemy attacks one of ours. Options come from the engine's legal respond actions.
import { useMemo, useRef } from 'react';
import { DATA, audio, engine, legal, machineOf, unitById } from '../app/runtime';
import { dispatch } from '../app/dispatch';
import { clearStep } from '../app/ui';
import { useStore } from '../app/store';
import type { Action, BeatForecast, ResponseKind } from '../engine/types';
import { KeyHint, Portrait, useDock, useNarrow } from './common';

type Respond = Extract<Action, { t: 'respond' }>;

interface Opt {
  key: string;
  action: Respond;
  title: string;
  sub: string;
  incoming: BeatForecast | null;
  counter: BeatForecast | null;
  lethal: boolean;
}

export function ResponsePrompt() {
  const g = useStore((s) => s.game);
  const opts = useMemo<Opt[] | null>(() => {
    if (!g || !g.pending) return null;
    const p = g.pending;
    const acts = legal(g).filter((a): a is Respond => a.t === 'respond');
    const def = unitById(g, p.target);
    const att = unitById(g, p.attacker);
    if (!def || !att) return null;
    const list: Opt[] = [];
    const order: Record<ResponseKind, number> = { counter: 0, guard: 1, evade: 2 };
    const sorted = [...acts].sort((x, y) => (x.cover ? 1 : 0) - (y.cover ? 1 : 0) || order[x.kind] - order[y.kind]);
    for (const a of sorted) {
      let fc: ReturnType<typeof engine.query.forecast> | null = null;
      try { fc = engine.query.forecast(DATA, g, p.attacker, p.weapon, p.target, { support: p.support, response: a.kind, cover: a.cover ?? null }); } catch (e) { console.error('forecast failed', e); }
      let counter: BeatForecast | null = fc?.counter ?? null;
      if (a.kind === 'counter' && a.weapon && counter && counter.weapon !== a.weapon) {
        try { counter = engine.query.forecast(DATA, g, a.cover ?? p.target, a.weapon, p.attacker).attack; } catch { counter = null; }
      }
      const coverer = a.cover ? unitById(g, a.cover) : undefined;
      const wName = a.weapon ? machineOf(def).weapons.find((w) => w.id === a.weapon)?.name : undefined;
      let title: string, sub: string;
      if (coverer) {
        title = `Cover: ${machineOf(coverer).name}`;
        sub = a.kind === 'counter' ? `then ${def.id === p.target ? machineOf(def).name : ''} counters${wName ? ` with ${wName}` : ''}` : a.kind === 'evade' ? 'covers and evades' : 'steps in and guards';
      } else if (a.kind === 'counter') { title = `Counter${wName ? `: ${wName}` : ''}`; sub = 'Strike back'; }
      else if (a.kind === 'guard') { title = 'Guard'; sub = 'Their damage is halved'; }
      else { title = 'Evade'; sub = 'Their hit chance is halved'; }
      list.push({ key: `${a.kind}-${a.weapon ?? ''}-${a.cover ?? ''}`, action: a, title, sub, incoming: fc?.attack ?? null, counter: a.kind === 'counter' ? counter : null, lethal: fc?.attack.lethal ?? false });
    }
    return list;
  }, [g]);

  const dock = useRef<HTMLDivElement>(null);
  const narrow = useNarrow();
  const att = g?.pending ? unitById(g, g.pending.attacker) : undefined, def = g?.pending ? unitById(g, g.pending.target) : undefined;
  useDock(dock, att?.pos, def?.pos);
  if (!g || !g.pending || !opts || !att || !def) return null;
  const p = g.pending;
  const aw = machineOf(att).weapons.find((w) => w.id === p.weapon);
  const first = opts.find((o) => !o.action.cover) ?? opts[0];
  const head = opts.find((o) => o.incoming)?.incoming ?? null;

  const choose = (a: Respond): void => {
    audio.sfx('ui-confirm');
    if (dispatch(a)) clearStep();
  };

  return (
    <div ref={dock} className="panel bottom-panel bracket response" role="dialog" aria-label="Respond to the attack">
      <div className="resp-head">
        <Portrait pilot={att.pilot} name={DATA.pilots[att.pilot]?.name ?? att.pilot} size={narrow ? 40 : 72} tone={att.side} expr="shout" />
        <div className="resp-title">
          <b>{machineOf(att).name}</b> attacks <b>{machineOf(def).name}</b> with <b>{aw?.name ?? p.weapon}</b>
          {head && <div className="resp-nums num">Incoming <span>HIT <b>{head.hit}%</b></span><span>DMG <b>{head.damage}</b></span>{head.lethal && <em className="lethal">LETHAL</em>}</div>}
          <div className="dim">{machineOf(def).name} HP <span className="num">{Math.round(def.hp)}</span></div>
        </div>
        <Portrait pilot={def.pilot} name={DATA.pilots[def.pilot]?.name ?? def.pilot} size={narrow ? 40 : 72} tone={def.side} expr={head?.lethal ? 'hurt' : 'neutral'} flip />
      </div>
      <div className="resp-opts">
        {opts.map((o) => (
          <button key={o.key} type="button" className={`resp-opt ${o.action.cover ? 'cover' : ''}`} data-primary={o === first ? 'true' : undefined} onClick={() => choose(o.action)}>
            <span className="ro-title">{o.title}{o === first && <KeyHint k="Enter" />}</span>
            <span className="ro-sub dim">{o.sub}</span>
            <span className="ro-nums num">
              {o.incoming ? <span>Takes <b>{o.incoming.damage}</b> at <b>{o.incoming.hit}%</b>{o.lethal && <em className="lethal">LETHAL</em>}</span> : 'No forecast'}
              {o.counter && <span>Hits back <b>{o.counter.damage}</b> at <b>{o.counter.hit}%</b></span>}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
