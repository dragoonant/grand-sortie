import { useMemo, useRef, useState } from 'react';
import type { DerivedStats, Id, UpgradeKey } from '../engine/types';
import { fmt } from './hooks';
import { modText, rich, type InterProps } from './interTypes';
import { MachinePic } from './MachinePic';
import { HoverCard } from './HoverCard';

type StatRow = { key: Exclude<UpgradeKey, 'weapons'>; label: string; field: keyof DerivedStats };
const ROWS: StatRow[] = [
  { key: 'hp', label: 'HP', field: 'maxHp' },
  { key: 'en', label: 'EN', field: 'maxEn' },
  { key: 'armor', label: 'Armor', field: 'armor' },
  { key: 'mobility', label: 'Mobility', field: 'mobility' },
  { key: 'targeting', label: 'Targeting', field: 'targeting' },
];

function Pips({ n, max }: { n: number; max: number }) {
  return (
    <span className="pips" role="img" aria-label={`${n} of ${max}`}>
      {Array.from({ length: max }, (_, i) => <i key={i} className={i < n ? 'on' : ''} />)}
    </span>
  );
}

export function Hangar({ campaign, data, engine, manifest, run }: InterProps) {
  const [sel, setSel] = useState<Id>(campaign.roster[0]?.unit ?? '');
  const list = useRef<(HTMLButtonElement | null)[]>([]);
  const unit = campaign.roster.find((r) => r.unit === sel) ?? campaign.roster[0];
  const machine = unit ? data.machines[unit.machine] : undefined;
  const pilot = unit ? data.pilots[unit.pilot] : undefined;
  const max = data.tuning.maxUpgrade;

  const sheet = useMemo(() => (unit ? engine.intermission.sheet(data, campaign, unit.unit) : null), [unit, campaign, data, engine]);
  // What each upgrade would do, asked of the engine (never computed here).
  const preview = useMemo(() => {
    const out: Partial<Record<UpgradeKey, { cost: number | null; after: DerivedStats | null; reason: string }>> = {};
    if (!unit) return out;
    const plenty = rich(campaign);
    for (const k of ['hp', 'en', 'armor', 'mobility', 'targeting', 'weapons'] as UpgradeKey[]) {
      const cost = engine.intermission.upgradeCost(data, campaign, unit.unit, k);
      const r = cost === null ? null : engine.intermission.upgrade(data, plenty, unit.unit, k);
      out[k] = { cost, after: r && r.ok ? engine.intermission.sheet(data, r.campaign, unit.unit) : null, reason: r && !r.ok ? r.reason : '' };
    }
    return out;
  }, [unit, campaign, data, engine]);

  if (!unit || !machine || !sheet) return <p className="int-empty">No machines on the roster.</p>;
  const inv = campaign.inventory;

  return (
    <div className="hng">
      <ul className="int-list" role="listbox" aria-label="Machines">
        {campaign.roster.map((r, i) => {
          const m = data.machines[r.machine];
          return (
            <li key={r.unit} role="presentation">
              <button type="button" role="option" aria-selected={r.unit === unit.unit} className={`int-item${r.unit === unit.unit ? ' on' : ''}`}
                ref={(el) => { list.current[i] = el; }}
                onClick={() => setSel(r.unit)}
                onFocus={() => setSel(r.unit)}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown') { e.preventDefault(); list.current[Math.min(i + 1, campaign.roster.length - 1)]?.focus(); }
                  else if (e.key === 'ArrowUp') { e.preventDefault(); list.current[Math.max(i - 1, 0)]?.focus(); }
                }}>
                <MachinePic machine={m} manifest={manifest} />
                <span className="int-item-t"><b>{m?.name ?? r.machine}</b><small>{data.pilots[r.pilot]?.name ?? r.pilot}</small></span>
              </button>
            </li>
          );
        })}
      </ul>

      <div className="int-detail">
        <header className="int-dh">
          <MachinePic machine={machine} manifest={manifest} />
          <div>
            <h2>{machine.name}</h2>
            <p className="int-sub num">Series {machine.series} - Size {machine.size} - {machine.heightM} m - Move {sheet.move}{machine.flying ? ' - Flying' : ''}</p>
            <p className="int-blurb">{machine.blurb}</p>
            {pilot && <p className="int-sub">Piloted by <b>{pilot.name}</b></p>}
          </div>
        </header>

        <section className="int-sec">
          <h3>Frame</h3>
          <ul className="up-list">
            {ROWS.map((row) => {
              const now = sheet[row.field] as number;
              const p = preview[row.key];
              const after = p?.after ? (p.after[row.field] as number) : null;
              const lvl = unit.upgrades[row.key];
              const cost = p?.cost ?? null;
              const afford = cost !== null && campaign.credits >= cost;
              return (
                <li key={row.key} className="up-row">
                  <span className="up-name">{row.label}</span>
                  <span className="up-val num">{fmt(now)}{after !== null && <><i>{'→'}</i><b>{fmt(after)}</b></>}</span>
                  <Pips n={lvl} max={max} />
                  <button type="button" className={`btn small up-btn${cost !== null && !afford ? ' cant' : ''}`} disabled={cost === null}
                    onClick={() => run(engine.intermission.upgrade(data, campaign, unit.unit, row.key), `${row.label} upgraded`)}>
                    {cost === null ? 'Max' : <><span>Upgrade</span> <span className="num gold">{fmt(cost)}</span></>}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="int-sec">
          <header className="int-sech">
            <h3>Weapons</h3>
            <span className="up-row inline">
              <span className="up-name">All weapons</span>
              <Pips n={unit.upgrades.weapons} max={max} />
              {(() => {
                const cost = preview.weapons?.cost ?? null;
                const afford = cost !== null && campaign.credits >= cost;
                return (
                  <button type="button" className={`btn small up-btn${cost !== null && !afford ? ' cant' : ''}`} disabled={cost === null}
                    onClick={() => run(engine.intermission.upgrade(data, campaign, unit.unit, 'weapons'), 'Weapons upgraded')}>
                    {cost === null ? 'Max' : <><span>Upgrade</span> <span className="num gold">{fmt(cost)}</span></>}
                  </button>
                );
              })()}
            </span>
          </header>
          <ul className="wp-list">
            {machine.weapons.map((w) => (
              <li key={w.id} className="wp">
                <p className="wp-name"><b>{w.name}</b><span className={`wp-tier ${w.tier}`}>{w.tier}</span></p>
                <p className="wp-stats num">
                  <span>Power {fmt(w.power + w.upgradeStep * unit.upgrades.weapons)}{preview.weapons?.cost != null && <> <span className="up-after">{'→'} {fmt(w.power + w.upgradeStep * (unit.upgrades.weapons + 1))}</span></>}<small> +{w.upgradeStep}/lv</small></span>
                  <span>Range {w.range[0] === w.range[1] ? w.range[0] : `${w.range[0]}-${w.range[1]}`}</span>
                  <span>Hit {w.hit}</span><span>Crit {w.crit}</span><span>EN {w.en}</span>
                  <span>{w.ammo === null ? 'Ammo --' : `Ammo ${w.ammo}`}</span>
                  {w.fervor > 0 && <span className="amber">Fervor {w.fervor}</span>}
                  <span>{w.kind}</span>{w.postMove && <span>Post-move</span>}
                </p>
              </li>
            ))}
          </ul>
        </section>

        <section className="int-sec">
          <header className="int-sech">
            <h3>Parts</h3>
            <span className="num int-sub">{unit.parts.length} / {machine.partSlots} slots</span>
          </header>
          <ul className="part-list">
            {Array.from({ length: machine.partSlots }, (_, i) => {
              const id = unit.parts[i];
              const def = id ? data.parts[id] : undefined;
              return (
                <li key={i} className={`part${id ? ' filled' : ''}`}>
                  {id ? (
                    <>
                      <HoverCard card={<><b>{def?.name ?? id}</b><br />{def?.text}</>}><span className="part-name">{def?.name ?? id}</span></HoverCard>
                      <span className="part-mods num">{def ? modText(def.mods) : ''}</span>
                      <button type="button" className="btn small" onClick={() => run(engine.intermission.unequip(data, campaign, unit.unit, id), 'Part removed')}>Remove</button>
                    </>
                  ) : <span className="part-empty">Empty slot</span>}
                </li>
              );
            })}
          </ul>
          {inv.length > 0 && (
            <>
              <h4 className="int-h4">In the inventory</h4>
              <ul className="part-list">
                {inv.map((id, i) => {
                  const def = data.parts[id];
                  return (
                    <li key={`${id}${i}`} className="part">
                      <HoverCard card={<><b>{def?.name ?? id}</b><br />{def?.text}</>}><span className="part-name">{def?.name ?? id}</span></HoverCard>
                      <span className="part-mods num">{def ? modText(def.mods) : ''}</span>
                      <button type="button" className="btn small" onClick={() => run(engine.intermission.equip(data, campaign, unit.unit, id), 'Part fitted')}>Equip</button>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
          {inv.length === 0 && <p className="int-none">The inventory is empty.</p>}
        </section>
      </div>
    </div>
  );
}
