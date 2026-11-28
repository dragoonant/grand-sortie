// Drive the running dev server in headless Chromium and save screenshots.
// usage: node tools/shot.mjs <steps.json | inline JSON>   steps: [{goto}|{wait}|{key}|{click:[x,y]}|{eval}|{shot}|{text}|{waitFor}]
//   {"goto": "/?stage=1"} {"wait": 800} {"key": "Enter"} {"click": [640, 400]} {"eval": "window.__gs.store.getState().screen"}
//   {"shot": "docs/screenshots/x.png"} {"text": "SORTIE"} (clicks a button by its text) {"waitFor": "js expression that becomes truthy"}
// Options via env: SHOT_W, SHOT_H (viewport, default 1600x900), SHOT_BASE (default http://localhost:5173).
import { chromium } from '@playwright/test';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const arg = process.argv[2];
const steps = JSON.parse(existsSync(arg) ? readFileSync(arg, 'utf8') : arg);
const base = process.env.SHOT_BASE ?? 'http://localhost:5173';
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: Number(process.env.SHOT_W ?? 1600), height: Number(process.env.SHOT_H ?? 900) } });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
page.on('pageerror', (e) => errors.push('PAGEERROR ' + String(e).slice(0, 400)));
for (const s of steps) {
  if (s.goto !== undefined) await page.goto(base + s.goto, { waitUntil: 'load' });
  else if (s.wait !== undefined) await page.waitForTimeout(s.wait);
  else if (s.key !== undefined) await page.keyboard.press(s.key);
  else if (s.click !== undefined) await page.mouse.click(s.click[0], s.click[1]);
  else if (s.text !== undefined) await page.getByText(s.text, { exact: s.exact ?? false }).first().click({ timeout: 8000 }).catch((e) => console.log('text click failed:', s.text, String(e).slice(0, 120)));
  else if (s.eval !== undefined) { try { console.log('eval>', JSON.stringify(await page.evaluate(s.eval))); } catch (e) { console.log('eval error:', String(e).slice(0, 300)); } }
  else if (s.waitFor !== undefined) await page.waitForFunction(s.waitFor, null, { timeout: s.timeout ?? 30000 }).catch(() => console.log('waitFor timed out:', s.waitFor));
  else if (s.shot !== undefined) { mkdirSync(dirname(s.shot), { recursive: true }); await page.screenshot({ path: s.shot }); console.log('shot', s.shot); }
}
if (errors.length) console.log('console errors:', [...new Set(errors)].slice(0, 12));
await browser.close();
