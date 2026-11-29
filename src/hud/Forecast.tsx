// FC-1..5: the forecast panel, a split caption with both pilots.
import { useMemo, useRef, useState } from 'react';
import { DATA, audio, dist, engine, legal, machineOf, onMap, unitById } from '../app/runtime';
import { setStep, back, confirmForecast } from '../app/ui';
import { useStore } from '../app/store';
import type { Action, BeatForecast, Unit } from '../engine/types';
import { Dropdown, KeyHint, Portrait, useDock, useNarrow } from './common';

function Side({ u, title, weapon, fc, hpAfter, lethal, cost, tone, note, expr, flip = false }: {
  flip?: boolean; u: Unit; title: string; weapon: string | null; fc: BeatForecast | null; hpAfter: number; lethal: boolean; cost: string; tone: 'player' | 'enemy'; note?: string; expr: 'neutral' | 'shout' | 'hurt';
}) {
  const m = machineOf(u);
  const pilot = DATA.pilots[u.pilot];
  const narrow = useNarrow();
  return (
    <div className={`fc-side ${tone}`}>
      <div className="fc-who">
        <Portrait pilot={u.pilot} name={pilot?.name ?? u.pilot} size={narrow ? 44 : 76} tone={tone} expr={expr} flip={flip} />
        <div>
          <div className="fc-role dim">{title}</div>
          <div className="fc-machine">{m.name}</div>
          <div className="dim">{pilot?.name ?? u.pilot}</div>
        </div>
      </div>
      <div className="fc-hp num">
        HP {Math.round(u.hp)} <span className="arrow">→</span> <b className={hpAfter <= 0 ? 'dead' : hpAfter < u.hp ? 'down' : ''}>{Math.round(hpAfter)}</b>
        {lethal && <em className="lethal">LETHAL</em>}
      </div>
      {fc && weapon ? (
        <div className="fc-nums">
          <div className="fc-weapon">{weapon}</div>
          <div className="fc-key">
            <div><small>HIT</small><b className="num hit">{fc.hit}%</b></div>
            <div><small>DAMAGE</small><b className="num dmg">{fc.damage}</b></div>
          </div>
          <div className="fc-minor"><span>CRIT<b className="num">{fc.crit}%</b></span><span>COST<b className="num">{cost}</b></span></div>
          {fc.barrier && <div className="dim">Barrier may absorb this.</div>}
        </div>
      ) : (
        <div className="fc-nums"><div className="fc-weapon dim">{note ?? 'No counter'}</div></div>
      )}
    </div>
  );
}

export function ForecastPanel() {
  const g = useStore((s) => s.game);
  const step = useStore((s) => s.step);
  const [why, setWhy] = useState(false);
  const dock = useRef<HTMLDivElement>(null);
  const st = step.k === 'forecast' ? step : null;

  const data = useMemo(() => {
    if (!g || !st) return null;
    try {
      const fc = engine.query.forecast(DATA, g, st.unit, st.weapon, st.target, { support: st.support });
      const sups = engine.query.supporters(DATA, g, st.unit, st.weapon, st.target).map((id) => {
        const f = engine.query.forecast(DATA, g, st.unit, st.weapon, st.target, { support: id });
        return { id, f: f.support };
      });
      return { fc, sups };
    } catch (e) {
      console.error('forecast failed', e);
      return null;
    }
  }, [g, st?.unit, st?.weapon, st?.target, st?.support]);

  const a = g && st ? unitById(g, st.unit) : undefined, d = g && st ? unitById(g, st.target) : undefined;
  useDock(dock, a?.pos, d?.pos);
  if (!g || !st || !data || !a || !d) return null;
  const { fc, sups } = data;
  const wDef = machineOf(a).weapons.find((w) => w.id === st.weapon);
  const cDef = fc.counter ? machineOf(d).weapons.find((w) => w.id === fc.counter!.weapon) : undefined;
  const supDmg = fc.support?.damage ?? 0;
  const dAfter = Math.max(0, d.hp - fc.attack.damage - supDmg);
  const aAfter = fc.counter ? Math.max(0, a.hp - fc.counter.damage) : a.hp;
  const lethal = fc.attack.lethal || d.hp - fc.attack.damage - supDmg <= 0;
  const canHit = fc.attack.hit > 0 || (fc.support?.hit ?? 0) > 0;
  const exists = legal(g).some((x: Action) => x.t === 'attack' && x.unit === st.unit && x.weapon === st.weapon && x.target === st.target && (x.support ?? null) === st.support);
  const ok = canHit && exists;
  const cost = `${wDef?.en ?? 0} EN${wDef?.ammo !== null && wDef ? ' · 1 ammo' : ''}`;
  const comboWith = wDef?.combo ? g.units.filter((x) => x.side === a.side && x.id !== a.id && onMap(x) && wDef.combo!.partners.includes(x.machine) && dist(x.pos, a.pos) === 1) : [];
  const supUnit = fc.support ? unitById(g, fc.support.by) : undefined;
  const supW = supUnit ? machineOf(supUnit).weapons.find((w) => w.id === fc.support!.weapon) : undefined;

  return (
    <div ref={dock} className="panel bottom-panel bracket forecast">
      <div className="fc-split">
        <Side u={a} title="ATTACKER" weapon={wDef?.name ?? st.weapon} fc={fc.attack} hpAfter={aAfter} lethal={fc.counter ? a.hp - fc.counter.damage <= 0 : false} cost={cost} tone={a.side} expr={fc.counter && a.hp - fc.counter.damage <= 0 ? 'hurt' : 'shout'} />
        <div className="fc-vs">VS</div>
        <Side flip u={d} title={fc.counter ? 'CAN COUNTER WITH' : 'DEFENDER'} weapon={cDef?.name ?? null} fc={fc.counter} hpAfter={dAfter} lethal={lethal} cost={cDef ? `${cDef.en} EN` : ''} tone={d.side} expr={lethal ? 'hurt' : 'neutral'}
          note={`${fc.response === 'none' ? 'Cannot counter' : 'No counter'}`} />
      </div>
      <div className="fc-support">
        <span className="dim">{wDef?.combo ? 'COMBINATION' : 'SUPPORT ATTACK'}</span>
        {wDef?.combo ? <span className="sup-line">joined by {comboWith.map((x) => machineOf(x).name).join(' and ') || 'its partner'}</span> : sups.length === 0 ? <span className="dim">none available</span> : (
          <Dropdown<string>
            label="Support attack"
            value={st.support ?? ''}
            onChange={(v) => { audio.sfx('ui-select'); setStep({ ...st, support: v === '' ? null : v }); }}
            options={[
              { value: '', label: 'None' },
              ...sups.map((s) => {
                const su = unitById(g, s.id);
                const w = su ? machineOf(su).weapons.find((x) => x.id === s.f?.weapon) : undefined;
                return { value: s.id, label: su ? machineOf(su).name : s.id, detail: s.f ? `${w?.name ?? ''} ${s.f.hit}% / ${s.f.damage}` : '' };
              }),
            ]}
          />
        )}
        {fc.support && <span className="num sup-line">{supW?.name ?? ''}: {fc.support.hit}% for {fc.support.damage}</span>}
      </div>
      <div className="fc-foot">
        <button type="button" className="why-toggle" onClick={() => setWhy(!why)} aria-expanded={why}>{why ? '▾' : '▸'} Why these numbers</button>
        <div className="row">
          <button type="button" className="btn primary" data-primary="true" disabled={!ok} onClick={() => confirmForecast()}>Attack <KeyHint k="Enter" /></button>
          <button type="button" className="btn" onClick={back}>Back <KeyHint k="Esc" /></button>
        </div>
      </div>
      {!ok && <div className="warn">{canHit ? 'That attack is not available.' : 'This attack cannot hit (0%).'}</div>}
      {why && (
        <ul className="why">
          {fc.attack.breakdown.map((b, i) => <li key={i}><span>{b.label}</span><b className="num">{b.value}</b></li>)}
          {fc.support?.breakdown.map((b, i) => <li key={`s${i}`}><span>Support: {b.label}</span><b className="num">{b.value}</b></li>)}
        </ul>
      )}
    </div>
  );
}
