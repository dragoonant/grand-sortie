// Play the whole campaign in the browser with the auto-player and report every screen visited.
// usage: node tools/playthrough.mjs [base url] [--scenes]   (default http://localhost:5173, scenes off for speed)
// Stops at the ending, after 6 failed episodes, or after 12 minutes. Saves a screenshot of each new screen
// to lora/work/shots/pt-<n>-<screen>.png and prints console errors.
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const base = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : 'http://localhost:5173';
const scenes = process.argv.includes('--scenes');
mkdirSync('lora/work/shots', { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 240)); });
page.on('pageerror', (e) => errors.push('PAGEERROR ' + String(e).slice(0, 300)));
const seed = (process.argv.find((a) => a.startsWith("--seed=")) ?? "--seed=1").split("=")[1];
await page.goto(`${base}/?auto&seed=${seed}${scenes ? "" : "&fast"}`, { waitUntil: "load" });
await page.evaluate(() => { try { localStorage.removeItem('gs-save'); } catch { /* ignore */ } });
await page.reload({ waitUntil: 'load' });
const st = () => page.evaluate(() => { const s = window.__gs?.store.getState(); return s ? { screen: s.screen, stage: s.game?.stage ?? null, turn: s.game?.turn ?? null, over: s.game?.over ?? null, idx: s.campaign?.stageIndex ?? null, credits: s.campaign?.credits ?? null } : null; });
const click = async (re) => { const b = page.getByRole('button', { name: re }).first(); if (await b.count()) { await b.click({ timeout: 2000 }).catch(() => {}); return true; } return false; };
let last = '', n = 0, fails = 0;
const t0 = Date.now();
const seen = [];
while (Date.now() - t0 < 12 * 60_000) {
  const s = await st();
  if (!s) { await page.waitForTimeout(500); continue; }
  const key = `${s.screen}:${s.stage ?? s.idx}`;
  if (key !== last) {
    last = key; n += 1; seen.push(`${s.screen}${s.stage ? '(' + s.stage + ')' : ''}`);
    await page.waitForTimeout(700);
    await page.screenshot({ path: `lora/work/shots/pt-${String(n).padStart(2, '0')}-${s.screen}.png` });
    console.log(`[${((Date.now() - t0) / 1000).toFixed(0)}s] ${key} credits=${s.credits}`);
  }
  if (s.screen === 'title') { if (seen.some((x) => x.startsWith('ending'))) break; if (!(await click(/new game/i))) await page.keyboard.press('Enter'); }
  else if (s.screen === 'stage') { /* the auto-player plays */ }
  else if (s.screen === 'failed') { fails += 1; if (fails > 1) break; await click(/retry/i); }
  else if (s.screen === 'intermission') {
    // spend like a player: two rounds of one level in every upgrade for each machine, through the Hangar's own buttons
    for (let round = 0; round < 2; round++) {
      for (const name of ['Titan-Volcanic', 'Galvan-Rush', 'Halyard-07', 'Astral-Chimera', 'Grand-Goliath', 'Longwake']) {
        const row = page.getByText(name, { exact: false }).first();
        if (!(await row.count())) continue;
        await row.click({ timeout: 1500 }).catch(() => {});
        const ups = page.getByRole('button', { name: /upgrade/i });
        const k = await ups.count();
        for (let i = k - 1; i >= 0; i--) await ups.nth(i).click({ timeout: 800 }).catch(() => {});
      }
    }
    await page.screenshot({ path: `lora/work/shots/pt-${String(n).padStart(2, '0')}-intermission-spent.png` });
    console.log('  spent to', (await st()).credits);
    if (!(await click(/sortie/i))) await page.keyboard.press('Enter');
  }
  else if (s.screen === 'deploy') { if (!(await click(/sortie/i))) await page.keyboard.press('Enter'); }
  else if (s.screen === 'ending') { await page.waitForTimeout(1500); await page.keyboard.press('Enter'); await page.keyboard.press('Escape'); }
  else { await click(/skip|continue|next|done|ok/i); await page.keyboard.press('Enter'); }
  await page.waitForTimeout(s.screen === 'stage' ? 800 : 500);
}
console.log('screens:', seen.join(' > '));
console.log('failed episodes:', fails, '| console errors:', [...new Set(errors)].slice(0, 15));
await browser.close();
