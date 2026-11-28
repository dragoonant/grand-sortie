// docs/spec/30-client.md section 5.
import { expect, test, type Page } from '@playwright/test';

type GS = {
  store: { getState(): { screen: string; busy: boolean; hover: { x: number; y: number } | null; step: { k: string }; game: { turn: number; phase: string; actionCount: number; units: { id: string; pos: { x: number; y: number }; side: string; gone: string; dockedIn: string | null }[] } | null } };
  board: { tileToClient(x: number, y: number): { x: number; y: number }; pick(x: number, y: number): { x: number; y: number } | null; zoom: number };
  engine: { legalActions(d: unknown, g: unknown): { t: string; unit?: string; carrier?: string; to?: { x: number; y: number } }[] };
  data: unknown;
  dispatch(a: unknown): boolean;
};
declare global { interface Window { __gs: GS } }

const screen = (p: Page): Promise<string> => p.evaluate(() => window.__gs.store.getState().screen);
const idle = (p: Page): Promise<unknown> => p.waitForFunction(() => !window.__gs.store.getState().busy);

function watchErrors(p: Page): string[] {
  const errs: string[] = [];
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('pageerror', (e) => errs.push(`pageerror: ${e.message}`));
  return errs;
}

test('the title loads with no console errors', async ({ page }) => {
  const errs = watchErrors(page);
  await page.goto('/');
  await page.waitForFunction(() => window.__gs?.store.getState().screen === 'title');
  await page.waitForTimeout(800);
  expect(errs).toEqual([]);
});

test('New Game reaches the first stage', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => window.__gs?.store.getState().screen === 'title');
  await page.getByRole('menuitem', { name: /new game/i }).first().click();
  for (let i = 0; i < 60; i++) {
    const s = await screen(page);
    if (s === 'stage') break;
    if (s === 'deploy') await page.getByRole('button', { name: /sortie/i }).first().click();
    else if (s === 'storyIntro') {
      await page.getByRole('button', { name: 'Skip', exact: true }).first().click();
      await page.getByRole('alertdialog').getByRole('button', { name: 'Skip', exact: true }).click();
    } else await page.keyboard.press('Enter');
    await page.waitForTimeout(400);
  }
  expect(await screen(page)).toBe('stage');
});

test('?auto&fast&stage=1 plays a whole stage to the results screen', async ({ page }) => {
  await page.goto('/?auto&fast&stage=1');
  await page.waitForFunction(() => window.__gs.store.getState().screen === 'results', null, { timeout: 100_000 });
});

test('save round trip: two actions, reload, Continue, same board', async ({ page }) => {
  await page.goto('/?stage=1&fast');
  await page.waitForFunction(() => window.__gs?.store.getState().screen === 'stage');
  for (const who of ['halyard', 'goliath']) {
    await page.evaluate((id) => {
      const g = window.__gs.store.getState().game;
      const a = window.__gs.engine.legalActions(window.__gs.data, g).find((x) => x.t === 'launch' && x.unit === id);
      if (!a) throw new Error('no launch for ' + id);
      if (!window.__gs.dispatch(a)) throw new Error('rejected');
    }, who);
    await idle(page);
  }
  const before = await page.evaluate(() => { const g = window.__gs.store.getState().game!; return { turn: g.turn, ac: g.actionCount, pos: g.units.map((u) => [u.id, u.pos.x, u.pos.y, u.dockedIn]) }; });
  await page.goto('/');
  await page.waitForFunction(() => window.__gs?.store.getState().screen === 'title');
  await page.getByRole('menuitem', { name: /continue/i }).first().click();
  await page.waitForFunction(() => window.__gs.store.getState().screen === 'stage', null, { timeout: 30_000 });
  const after = await page.evaluate(() => { const g = window.__gs.store.getState().game!; return { turn: g.turn, ac: g.actionCount, pos: g.units.map((u) => [u.id, u.pos.x, u.pos.y, u.dockedIn]) }; });
  expect(after).toEqual(before);
});

test('a tap on the tile behind a tall unit reaches that tile (rule 25)', async ({ page }) => {
  await page.goto('/?stage=1&fast');
  await page.waitForFunction(() => window.__gs?.store.getState().screen === 'stage');
  const r = await page.evaluate(() => {
    const gs = window.__gs;
    const g = gs.store.getState().game!;
    const foe = g.units.find((u) => u.side === 'enemy' && u.gone === 'no')!;
    const c = gs.board.tileToClient(foe.pos.x, foe.pos.y);
    // a point on the machine's body, well above its feet, lies over the tile behind it
    const bodyY = c.y - 70 * gs.board.zoom;
    const picked = gs.board.pick(c.x, bodyY);
    return { foe: foe.pos, picked, x: c.x, y: bodyY };
  });
  expect(r.picked).not.toBeNull();
  expect(r.picked).not.toEqual(r.foe);
  await page.mouse.move(r.x, r.y);
  await page.waitForFunction((p) => { const h = window.__gs.store.getState().hover; return !!h && h.x === p!.x && h.y === p!.y; }, r.picked);
});

test('body text is not selectable (rule 24)', async ({ page }) => {
  await page.goto('/');
  expect(await page.evaluate(() => getComputedStyle(document.body).userSelect)).toBe('none');
});

test('at 844 x 390 nothing in the HUD overflows the viewport', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto('/?stage=1&fast');
  await page.waitForFunction(() => window.__gs?.store.getState().screen === 'stage');
  await page.waitForTimeout(600);
  const bad = await page.evaluate(() => {
    const out: string[] = [];
    for (const el of document.querySelectorAll('.hud, .hud *')) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (r.left < -1 || r.top < -1 || r.right > window.innerWidth + 1 || r.bottom > window.innerHeight + 1) out.push(`${el.className} ${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.right)},${Math.round(r.bottom)}`);
    }
    return out;
  });
  expect(bad).toEqual([]);
});
