// Writes tools/audio/lines.json: every battle line that gets a voice, keyed the way the scene looks them up.
import { writeFileSync } from 'node:fs';
import { LINES, lineKey } from '../../src/data/lines';

const VOICED = ['ines', 'dov', 'odile', 'kell', 'vivi', 'seren', 'gorr', 'noct', 'seventh', 'regular'];
const out: Record<string, Record<string, string>> = {};
for (const pilot of VOICED) {
  const p = LINES[pilot];
  if (!p) continue;
  const t: Record<string, string> = {};
  for (const [kind, list] of Object.entries(p.lines)) list?.forEach((text, i) => { t[lineKey(kind, i)] = text; });
  for (const [w, list] of Object.entries(p.weapon ?? {})) list.forEach((text, i) => { t[`w-${w}-${i}`] = text; });
  for (const [v, list] of Object.entries(p.vs ?? {})) list.forEach((text, i) => { t[`vs-${v}-${i}`] = text; });
  out[pilot] = t;
}
writeFileSync('tools/audio/lines.json', JSON.stringify(out, null, 1));
console.log(Object.entries(out).map(([k, v]) => `${k} ${Object.keys(v).length}`).join(', '));
