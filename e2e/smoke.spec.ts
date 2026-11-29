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
  // the stage opens with the camera easing onto the player's units: wait until it has settled
  let last = '';
  for (let i = 0; i < 60; i++) {
    const now = await page.evaluate(() => { const c = window.__gs.board.tileToClient(3, 3); return `${c.x.toFixed(1)},${c.y.toFixed(1)},${window.__gs.board.zoom.toFixed(3)}`; });
    if (now === last) break;
    last = now;
    await page.waitForTimeout(500);
  }
  const r = await page.evaluate(() => {
    const gs = window.__gs;
    const g = gs.store.getState().game!;
    // the carrier is in view when the stage opens (the camera starts on the player's units); its sprite covers the tile behind it
    const foe = g.units.find((u) => u.id === 'longwake')!;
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

// ---------- polish: the launch hint, a full manual attack, an intermission purchase ----------

type Pt = { x: number; y: number };
const tileClick = async (p: Page, t: Pt): Promise<void> => {
  const c = await p.evaluate((q) => window.__gs.board.tileToClient(q.x, q.y), t);
  await p.mouse.click(c.x, c.y);
  await p.waitForTimeout(150);
};
const stagePage = async (p: Page, url = '/?stage=1&fast'): Promise<void> => {
  await p.goto(url);
  await p.waitForFunction(() => window.__gs?.store.getState().screen === 'stage', null, { timeout: 60_000 });
  await p.waitForTimeout(700);
};
/** Launch one docked machine from the Longwake by clicking: tile, Launch, machine, tile. Returns where it landed. */
const launchByClicks = async (p: Page, name: string): Promise<Pt> => {
  const carrier = await p.evaluate(() => window.__gs.store.getState().game!.units.find((u) => u.id === 'longwake')!.pos);
  await tileClick(p, carrier);
  await p.getByRole('menuitem', { name: /^Launch/ }).first().click();
  await p.locator('.menu-btn', { hasText: name }).click();
  const to = await p.evaluate(() => {
    const g = window.__gs.store.getState().game!;
    return window.__gs.engine.legalActions(window.__gs.data, g).find((a) => a.t === 'launch')!.to!;
  });
  await tileClick(p, to);
  await idle(p);
  return to;
};

test('the launch hint shows at the start of episode 1 and clears on the first launch', async ({ page }) => {
  await stagePage(page);
  const hint = page.locator('.hint-bar[data-hint="launch"]');
  await expect(hint).toBeVisible();
  await expect(hint).toContainText('Select the Longwake and choose Launch');
  await launchByClicks(page, 'Halyard');
  await expect(hint).toHaveCount(0);
  // it does not come back after a reload and Continue
  await page.goto('/');
  await page.waitForFunction(() => window.__gs?.store.getState().screen === 'title');
  await page.getByRole('menuitem', { name: /continue/i }).first().click();
  await page.waitForFunction(() => window.__gs.store.getState().screen === 'stage', null, { timeout: 30_000 });
  await expect(page.locator('.hint-bar[data-hint="launch"]')).toHaveCount(0);
});

test('a full manual attack by clicks changes HP by the forecast damage, or misses', async ({ page }) => {
  await stagePage(page);
  const to = await launchByClicks(page, 'Halyard');
  // bring a Lancet two tiles from the Halyard (page-only setup; the attack itself is all clicks)
  const foe = { x: to.x + 2, y: to.y };
  await page.evaluate((f) => {
    const s = (window.__gs.store as unknown as { getState(): { game: { units: { id: string; pos: Pt }[] } }; setState(p: unknown): void });
    const g = s.getState().game;
    const g2 = { ...g, units: g.units.map((u) => (u.id === 'e1-l1' ? { ...u, pos: f } : u)) };
    s.setState({ game: g2, presented: g2 });
  }, foe);
  await page.keyboard.press('Escape');
  await tileClick(page, to);
  await page.getByRole('menuitem', { name: /^Attack/ }).click();
  await page.locator('.menu-btn.weapon:not(.off)', { hasText: 'Anchor Lash' }).click();
  await tileClick(page, foe);
  await expect(page.locator('.forecast')).toBeVisible();
  const fc = await page.evaluate(() => {
    const st = window.__gs.store.getState();
    const step = st.step as unknown as { unit: string; weapon: string; target: string };
    const f = (window.__gs.engine as unknown as { query: { forecast(d: unknown, g: unknown, u: string, w: string, t: string): { attack: { hit: number; damage: number } } } }).query.forecast(window.__gs.data, st.game, step.unit, step.weapon, step.target);
    const hp = st.game!.units.find((u) => u.id === step.target) as unknown as { hp: number };
    return { hit: f.attack.hit, damage: f.attack.damage, hp: hp.hp };
  });
  // the panel shows the same numbers the engine gives
  await expect(page.locator('.fc-key b.hit').first()).toHaveText(`${fc.hit}%`);
  await expect(page.locator('.fc-key b.dmg').first()).toHaveText(String(fc.damage));
  await page.getByRole('button', { name: /^Attack/ }).last().click();
  await idle(page);
  const after = await page.evaluate(() => (window.__gs.store.getState().game!.units.find((u) => u.id === 'e1-l1') as unknown as { hp: number }).hp);
  const lost = fc.hp - after;
  expect(lost === 0 || lost >= fc.damage).toBe(true);
  if (lost > 0) expect(lost).toBeLessThanOrEqual(fc.damage * 3);
});

test('an intermission purchase lowers credits and survives a reload', async ({ page }) => {
  await stagePage(page);
  // put the campaign in the intermission with credits to spend (page-only setup), then buy through the screen
  await page.evaluate(() => {
    const s = window.__gs.store as unknown as { getState(): { campaign: { credits: number } }; setState(p: unknown): void };
    s.setState({ campaign: { ...s.getState().campaign, credits: 30_000 }, game: null, presented: null, screen: 'intermission' });
  });
  await expect(page.getByRole('button', { name: /^Upgrade/ }).first()).toBeVisible();
  const credits = (): Promise<number> => page.evaluate(() => (window.__gs.store.getState() as unknown as { campaign: { credits: number } }).campaign.credits);
  expect(await credits()).toBe(30_000);
  await page.getByRole('button', { name: /^Upgrade/ }).first().click();
  const left = await credits();
  expect(left).toBeLessThan(30_000);
  await expect(page.locator('.int-head, header').filter({ hasText: left.toLocaleString('en-US') }).first()).toBeVisible();
  await page.goto('/');
  await page.waitForFunction(() => window.__gs?.store.getState().screen === 'title');
  await page.getByRole('menuitem', { name: /continue/i }).first().click();
  await page.waitForFunction(() => window.__gs.store.getState().screen === 'intermission', null, { timeout: 30_000 });
  expect(await credits()).toBe(left);
  const ups = await page.evaluate(() => (window.__gs.store.getState() as unknown as { campaign: { roster: { upgrades: Record<string, number> }[] } }).campaign.roster.map((r) => Object.values(r.upgrades).reduce((a, b) => a + b, 0)));
  expect(ups.reduce((a, b) => a + b, 0)).toBe(1);
});
