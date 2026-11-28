// ACT-2..4: the action menu, weapon list, area aim, command menu and target prompts.
import { useRef } from 'react';
import { DATA, engine, machineOf, onMap, unitById } from '../app/runtime';
import { S, useStore } from '../app/store';
import {
  areaChoices, back, canUndo, chooseWeapon, doUndo, doWait, fireArea, hasAbility, legalOf, openCommands, setStep,
  useCommand, useCommandOn, weaponReason, weaponStatuses,
} from '../app/ui';
import type { Unit } from '../engine/types';
import { audio } from '../app/runtime';
import { Anchored, KeyHint, useDock } from './common';

const DIR_LABEL = ['Up-right', 'Down-right', 'Down-left', 'Up-left'] as const;

interface Entry { id: string; label: string; enabled: boolean; reason?: string; run(): void }

function entriesFor(u: Unit): Entry[] {
  const g = S().game!;
  const out: Entry[] = [];
  const ws = weaponStatuses(u.id);
  const attackable = ws.some((w) => w.usable && w.targets.length > 0);
  const allOff = ws.length > 0 && ws.every((w) => !w.usable);
  out.push({
    id: 'attack', label: 'Attack', enabled: attackable,
    reason: attackable ? undefined : allOff ? (ws.find((w) => w.reason)?.reason ?? 'No usable weapon') : 'No target in range',
    run: () => { audio.sfx('ui-confirm'); setStep({ k: 'weapons', unit: u.id }); },
  });
  const cmds = engine.query.commands(DATA, g, u.id);
  const cmdOk = cmds.some((c) => c.usable);
  out.push({
    id: 'command', label: 'Command', enabled: cmdOk,
    reason: cmdOk ? undefined : cmds.length === 0 ? 'No commands known' : (cmds.find((c) => c.reason)?.reason ?? 'Not enough Resolve'),
    run: () => openCommands(u.id),
  });
  if (hasAbility(u, 'repair')) {
    const ok = legalOf('repair', u.id).length > 0;
    out.push({ id: 'repair', label: 'Repair', enabled: ok, reason: ok ? undefined : 'No damaged ally adjacent', run: () => { audio.sfx('ui-confirm'); setStep({ k: 'ability', unit: u.id, kind: 'repair' }); } });
  }
  if (hasAbility(u, 'resupply')) {
    const ok = legalOf('resupply', u.id).length > 0;
    out.push({ id: 'resupply', label: 'Resupply', enabled: ok, reason: ok ? undefined : u.moved ? 'Cannot resupply after moving' : 'No ally adjacent', run: () => { audio.sfx('ui-confirm'); setStep({ k: 'ability', unit: u.id, kind: 'resupply' }); } });
  }
  const carriers = g.units.filter((c) => c.side === 'player' && onMap(c) && c.id !== u.id && machineOf(c).abilities.some((a) => a.kind === 'hangar'));
  if (hasAbility(u, 'hangar')) {
    const docked = g.units.filter((d) => d.dockedIn === u.id);
    const ok = legalOf('launch', u.id).length > 0;
    out.push({ id: 'launch', label: 'Launch', enabled: ok, reason: ok ? undefined : docked.length === 0 ? 'Nothing docked' : 'No free tile or launched this phase', run: () => { audio.sfx('ui-confirm'); setStep({ k: 'launch', unit: u.id }); } });
  } else if (carriers.length > 0) {
    const ok = legalOf('dock', u.id).length > 0;
    out.push({ id: 'dock', label: 'Dock', enabled: ok, reason: ok ? undefined : 'No carrier adjacent with room', run: () => { audio.sfx('ui-confirm'); setStep({ k: 'dock', unit: u.id }); } });
  }
  if (u.moved) {
    const ok = canUndo(u.id);
    out.push({ id: 'undo', label: 'Undo move', enabled: ok, reason: ok ? undefined : 'Already acted', run: () => doUndo(u.id) });
  }
  out.push({ id: 'wait', label: 'Wait', enabled: true, run: () => doWait(u.id) });
  return out;
}

export function ActionMenu({ unit }: { unit: string }) {
  const g = useStore((s) => s.game);
  const u = unitById(g, unit);
  if (!g || !u) return null;
  const entries = entriesFor(u);
  return (
    <Anchored unit={unit} className="menu">
      <div className="panel-title">{machineOf(u).name}</div>
      {!u.moved && <div className="hint dim">Tap a teal tile to move</div>}
      <div className="menu-list" role="menu">
        {entries.map((e) => (
          <button key={e.id} type="button" role="menuitem" className={`menu-btn ${e.enabled ? '' : 'off'}`} aria-disabled={!e.enabled}
            onClick={() => { if (e.enabled) e.run(); else { audio.sfx('ui-error'); } }}
            data-primary={e.id === 'attack' && e.enabled ? 'true' : undefined}>
            <span>{e.label}</span>
            {!e.enabled && e.reason && <small>{e.reason}</small>}
          </button>
        ))}
      </div>
    </Anchored>
  );
}

export function WeaponList({ unit }: { unit: string }) {
  const g = useStore((s) => s.game);
  const u = unitById(g, unit);
  if (!g || !u) return null;
  const m = machineOf(u);
  const ws = weaponStatuses(unit);
  const usable = (id: string): boolean => { const st = ws.find((x) => x.weapon === id); return !!st && st.usable && st.targets.length > 0; };
  const firstOk = m.weapons.find((w) => usable(w.id));
  return (
    <Anchored unit={unit} className="menu wide">
      <div className="panel-title">Choose a weapon</div>
      <div className="menu-list">
        {m.weapons.map((w) => {
          const st = ws.find((x) => x.weapon === w.id);
          const ok = !!st && st.usable && st.targets.length > 0;
          const reason = !st ? 'Unavailable' : !st.usable ? weaponReason(unit, w.id, st.reason || 'Unavailable') : st.targets.length === 0 ? 'No target in range' : '';
          return (
            <button key={w.id} type="button" className={`menu-btn weapon ${ok ? '' : 'off'}`} aria-disabled={!ok}
              data-primary={w === firstOk ? 'true' : undefined}
              onClick={() => { if (ok) chooseWeapon(unit, w.id); else audio.sfx('ui-error'); }}>
              <span className="w-name">{w.name}{w.area && <i className="tag">AREA</i>}{w.combo && <i className="tag">COMBO</i>}</span>
              <span className="w-stats num">PWR {st?.power ?? w.power} · RNG {w.range[0] === w.range[1] ? w.range[0] : `${w.range[0]}-${w.range[1]}`} · HIT {w.hit} · CRT {w.crit}</span>
              <span className="w-stats num">EN {w.en}{w.ammo !== null ? ` · AMMO ${st?.ammoLeft ?? w.ammo}` : ''}{w.fervor > 0 ? ` · FRV ${w.fervor}` : ''}{ok ? ` · ${st?.targets.length} target${st?.targets.length === 1 ? '' : 's'}` : ''}</span>
              {!ok && reason && <small>{reason}</small>}
            </button>
          );
        })}
      </div>
      <button type="button" className="btn small" onClick={back}>Back <KeyHint k="Esc" /></button>
    </Anchored>
  );
}

export function AimPanel({ unit, weapon, dir, at }: { unit: string; weapon: string; dir: 0 | 1 | 2 | 3 | null; at: { x: number; y: number } | null }) {
  const g = useStore((s) => s.game);
  const u = unitById(g, unit);
  const dock = useRef<HTMLDivElement>(null);
  useDock(dock, null, null);
  if (!g || !u) return null;
  const def = machineOf(u).weapons.find((w) => w.id === weapon);
  const choices = areaChoices(unit, weapon);
  const isLine = choices.some((c) => c.dir !== undefined);
  const tiles = dir !== null || at ? engine.query.areaTiles(DATA, g, unit, weapon, dir ?? undefined, at ?? undefined) : [];
  const inArea = g.units.filter((x) => onMap(x) && tiles.some((t) => t.x === x.pos.x && t.y === x.pos.y) && x.id !== unit);
  const foes = inArea.filter((x) => x.side !== u.side);
  const friends = inArea.filter((x) => x.side === u.side);
  const ready = dir !== null || !!at;
  return (
    <div ref={dock} className="panel bottom-panel bracket aim">
      <div className="panel-title">{def?.name ?? weapon}</div>
      <p className="dim">{ready ? '' : isLine ? 'Tap a direction on the board.' : 'Tap a tile in range to place the blast.'}</p>
      {ready && (
        <p>
          {foes.length > 0 ? <>Hits <b className="num">{foes.length}</b>: {foes.map((f) => machineOf(f).name).join(', ')}.</> : 'No enemy in the area.'}
          {friends.length > 0 && <span className="warn"> Friendly fire: {friends.map((f) => machineOf(f).name).join(', ')}.</span>}
        </p>
      )}
      {isLine && (
        <div className="row dirs" role="group" aria-label="Direction">
          {choices.map((c) => c.dir !== undefined && (
            <button key={c.dir} type="button" className={`btn small ${dir === c.dir ? 'primary' : ''}`} aria-pressed={dir === c.dir}
              onClick={() => { audio.sfx('ui-select'); setStep({ k: 'aim', unit, weapon, dir: c.dir ?? null, at: null }); }}>{DIR_LABEL[c.dir]}</button>
          ))}
        </div>
      )}
      <div className="row">
        <button type="button" className="btn primary" data-primary="true" disabled={!ready || foes.length === 0} onClick={() => fireArea()}>Fire <KeyHint k="Enter" /></button>
        <button type="button" className="btn" onClick={back}>Back <KeyHint k="Esc" /></button>
      </div>
    </div>
  );
}

export function CommandMenu({ unit }: { unit: string }) {
  const g = useStore((s) => s.game);
  const u = unitById(g, unit);
  if (!g || !u) return null;
  const list = engine.query.commands(DATA, g, unit);
  const pilots = [...new Set(list.map((c) => c.pilot))];
  return (
    <div className="panel center-panel bracket commands">
      <div className="panel-title">Command: {machineOf(u).name}</div>
      <div className="cols">
        {pilots.map((p) => (
          <div key={p} className="col">
            <div className="col-head"><b>{DATA.pilots[p]?.name ?? p}</b><span className="num">RESOLVE {Math.round(u.resolve[p] ?? 0)}</span></div>
            {list.filter((c) => c.pilot === p).map((c) => {
              const def = DATA.commands[c.command];
              return (
                <button key={c.command} type="button" className={`menu-btn hcmd ${c.usable ? '' : 'off'}`} aria-disabled={!c.usable}
                  onClick={() => { if (c.usable) useCommand(unit, { pilot: p, command: c.command, target: def?.target ?? 'self', targets: c.targets }); else audio.sfx('ui-error'); }}>
                  <span className="w-name">{def?.name ?? c.command}<i className="cost num">{c.cost}</i>{def && def.target !== 'self' && <i className="tag">{def.target === 'ally' ? 'PICK ALLY' : 'PICK ENEMY'}</i>}</span>
                  <span className="w-stats">{def?.text ?? ''}</span>
                  {!c.usable && c.reason && <small>{c.reason}</small>}
                </button>
              );
            })}
          </div>
        ))}
        {pilots.length === 0 && <p className="dim">No commands known yet.</p>}
      </div>
      <button type="button" className="btn small" onClick={back}>Back <KeyHint k="Esc" /></button>
    </div>
  );
}

export function TargetBar() {
  const g = useStore((s) => s.game);
  const step = useStore((s) => s.step);
  const dock = useRef<HTMLDivElement>(null);
  useDock(dock, null, null);
  if (!g) return null;
  let text = '';
  let chips: { id: string; label: string; run(): void }[] = [];
  switch (step.k) {
    case 'target': text = 'Choose a target: tap a red bracket.'; break;
    case 'cmdTarget': {
      const st = step;
      text = `${DATA.commands[st.command]?.name ?? st.command}: choose a target.`;
      chips = st.targets.map((id) => {
        const t = unitById(g, id);
        return { id, label: t ? `${machineOf(t).name} ${Math.round(t.hp)}HP` : id, run: () => useCommandOn(st.unit, st.pilot, st.command, id) };
      });
      break;
    }
    case 'ability': text = step.kind === 'repair' ? 'Repair: tap an adjacent ally.' : 'Resupply: tap an adjacent ally.'; break;
    case 'dock': text = 'Dock: tap the carrier.'; break;
    case 'launchTile': text = 'Launch: tap a free tile beside the carrier.'; break;
    default: return null;
  }
  return (
    <div ref={dock} className="panel bottom-panel bracket targetbar">
      <div className="panel-title">{text}</div>
      {chips.length > 0 && <div className="chips">{chips.map((c) => <button key={c.id} type="button" className="chip-btn plain" onClick={c.run}>{c.label}</button>)}</div>}
      <button type="button" className="btn small" onClick={back}>Back <KeyHint k="Esc" /></button>
    </div>
  );
}

export function LaunchList({ unit }: { unit: string }) {
  const g = useStore((s) => s.game);
  if (!g) return null;
  const docked = g.units.filter((d) => d.dockedIn === unit);
  return (
    <Anchored unit={unit} className="menu wide">
      <div className="panel-title">Launch which unit?</div>
      <div className="menu-list">
        {docked.map((d) => {
          const ok = legalOf('launch', unit).some((a) => a.unit === d.id);
          return (
            <button key={d.id} type="button" className={`menu-btn ${ok ? '' : 'off'}`} aria-disabled={!ok}
              onClick={() => { if (ok) { audio.sfx('ui-confirm'); setStep({ k: 'launchTile', unit, docked: d.id }); } else audio.sfx('ui-error'); }}>
              <span>{machineOf(d).name}</span>
              <small className={ok ? 'info' : ''}>{ok ? `${DATA.pilots[d.pilot]?.name ?? d.pilot}, HP ${Math.round(d.hp)}` : 'Cannot launch now'}</small>
            </button>
          );
        })}
        {docked.length === 0 && <p className="dim">Nothing is docked.</p>}
      </div>
      <button type="button" className="btn small" onClick={back}>Back <KeyHint k="Esc" /></button>
    </Anchored>
  );
}

