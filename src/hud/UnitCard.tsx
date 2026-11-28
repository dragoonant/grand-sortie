// HUD-3: the unit card, a crew file for the hovered or selected unit.
import { DATA, engine, machineOf, onMap, stageOf, statsOf, unitAt, unitById } from '../app/runtime';
import { useStore } from '../app/store';
import type { GameState, Unit, WeaponDef } from '../engine/types';
import { weaponReason } from '../app/ui';
import { Meter, Portrait, Tip, useNarrow } from './common';
import { useState } from 'react';

const FERVOR_MARKS = [110, 120, 130];

function FervorTally({ value, min, max }: { value: number; min: number; max: number }) {
  const span = Math.max(1, max - min);
  const f = Math.max(0, Math.min(1, (value - min) / span));
  return (
    <div className="meter">
      <span className="meter-label">FRV</span>
      <div className="meter-track fervor">
        <div className="meter-fill fervor" style={{ width: `${f * 100}%` }} />
        {FERVOR_MARKS.filter((m) => m > min && m < max).map((m) => <i key={m} className="mark" style={{ left: `${((m - min) / span) * 100}%` }} />)}
      </div>
      <span className="meter-num num">{Math.round(value)}</span>
    </div>
  );
}

function rangeText(w: WeaponDef): string { return w.range[0] === w.range[1] ? `${w.range[0]}` : `${w.range[0]}-${w.range[1]}`; }

export function pickCardUnit(g: GameState | null, hover: { x: number; y: number } | null, stepUnit: string | null): Unit | undefined {
  if (!g) return undefined;
  const h = hover ? unitAt(g, hover) : undefined;
  if (h) return h;
  const s = stepUnit ? unitById(g, stepUnit) : undefined;
  return s && onMap(s) ? s : undefined;
}

export function UnitCard() {
  const g = useStore((s) => s.presented);
  const hover = useStore((s) => s.hover);
  const step = useStore((s) => s.step);
  const narrow = useNarrow();
  const [open, setOpen] = useState(false);
  const u = pickCardUnit(g, hover, 'unit' in step ? step.unit : null);
  if (!g) return null;
  if (!u) {
    return narrow ? null : <div className="unitcard bracket empty"><span className="dim">Hover or select a unit</span></div>;
  }
  const m = machineOf(u);
  const pilot = DATA.pilots[u.pilot];
  const stats = statsOf(g, u.id);
  const stage = stageOf(g);
  const terr = DATA.terrain[stage.terrain[u.pos.y]?.[u.pos.x] ?? 'plain'];
  const weapons = engine.query.weapons(DATA, g, u.id);
  const tone = u.side;
  const fmin = DATA.tuning.fervorMin;

  if (narrow && !open) {
    return (
      <button type="button" className={`chip-btn bracket ${tone}`} onClick={() => setOpen(true)}>
        <b>{m.name}</b> <span className="num">{Math.round(u.hp)}/{Math.round(stats.maxHp)}</span>
      </button>
    );
  }

  return (
    <div className={`unitcard bracket ${tone}`}>
      {narrow && <button type="button" className="close" onClick={() => setOpen(false)} aria-label="Close unit card">×</button>}
      <div className="uc-head">
        <div className="uc-name"><span className={`side-dot ${tone}`} />{m.name}{u.boss && <em className="boss">BOSS</em>}</div>
        <div className="uc-sub dim">{m.size} class · {m.heightM} m{m.flying ? ' · flier' : ''}</div>
      </div>
      <div className="uc-pilot">
        <Portrait pilot={u.pilot} name={pilot?.name ?? u.pilot} tone={tone} size={narrow ? 44 : 56} />
        <div className="uc-pilot-text">
          <div className="uc-pname">{pilot?.name ?? u.pilot}</div>
          <div className="dim">{pilot?.callsign ?? ''} · LV <span className="num">{stats.level}</span></div>
          {u.subPilots.length > 0 && <div className="dim">+ {u.subPilots.map((p) => DATA.pilots[p]?.name ?? p).join(', ')}</div>}
        </div>
      </div>
      <Meter value={u.hp} max={stats.maxHp} kind="hp" label="HP" />
      <Meter value={u.en} max={stats.maxEn} kind="en" label="EN" />
      <FervorTally value={u.fervor} min={fmin} max={stats.fervorMax} />
      <div className="uc-row">
        <span>MOVE <b className="num">{stats.move}</b></span>
        <Tip tip={<>Standing on <b>{terr?.name}</b>: damage -{terr?.guard}%, hit chance -{terr?.cover}%, regen {terr?.regen}% of HP and EN each own phase.</>}>
          <span className="terr">{terr?.name}</span>
        </Tip>
      </div>
      <div className="uc-terr dim"><span>Guard <b className="num">{terr?.guard}</b></span><span>Cover <b className="num">{terr?.cover}</b></span><span>Regen <b className="num">{terr?.regen}</b></span></div>
      {u.effects.length > 0 && (
        <div className="chips">
          {u.effects.map((e, i) => (
            <Tip key={i} tip={<><b>{DATA.commands[e.kind]?.name ?? e.kind}</b><br />{DATA.commands[e.kind]?.text ?? ''}<br /><span className="dim">Lasts {e.until === 'phaseEnd' ? 'until the phase ends' : e.until === 'nextAttack' ? 'until its next attack' : 'until the next incoming attack'}.</span></>}>
              <span className="hchip">{DATA.commands[e.kind]?.name ?? e.kind}</span>
            </Tip>
          ))}
        </div>
      )}
      <table className="wtable">
        <thead><tr><th>Weapon</th><th>Pwr</th><th>Rng</th><th>Hit</th><th>Crt</th><th>EN</th><th>Frv</th></tr></thead>
        <tbody>
          {m.weapons.map((w) => {
            const st = weapons.find((x) => x.weapon === w.id);
            // an enemy's weapons are never greyed for the player's phase or EN
            const off = st && u.side === 'player' ? !st.usable : false;
            const label = <>{w.name}{w.area && <i className="tag">AREA</i>}{w.combo && <i className="tag">COMBO</i>}{w.ammo !== null && <i className="tag">{st?.ammoLeft ?? w.ammo}/{w.ammo}</i>}</>;
            return (
              <tr key={w.id} className={off ? 'off' : ''}>
                <td className="wname">{off && st?.reason ? <Tip tip={weaponReason(u.id, w.id, st.reason)}>{label}</Tip> : label}</td>
                <td className="num">{st?.power ?? w.power}</td><td className="num">{rangeText(w)}</td><td className="num">{w.hit}</td><td className="num">{w.crit}</td><td className="num">{w.en}</td><td className="num">{w.fervor}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

