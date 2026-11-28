import { createRoot } from 'react-dom/client';
import './styles/tokens.css';
import './styles/hud.css';
import { App } from './app/App';
import { FLAGS } from './app/flags';
import { boot } from './app/flow';
import { dispatch } from './app/dispatch';
import { installKeys } from './app/keys';
import { DATA, engine, rt } from './app/runtime';
import { useStore } from './app/store';
import { tapTile } from './app/ui';

const w = window as unknown as { __gs?: Record<string, unknown> };
w.__gs = {
  store: useStore,
  data: DATA,
  engine,
  flags: FLAGS,
  dispatch,
  tapTile,
  get board() { return rt.board; },
  get scene() { return rt.scene; },
};

installKeys();
const root = document.getElementById('root');
const host = document.getElementById('stage');
const bootEl = document.getElementById('boot');
if (!root || !host) throw new Error('index.html is missing #root or #stage');
createRoot(root).render(<App />);

boot(host).then(
  () => { bootEl?.classList.add('gone'); },
  (e: unknown) => {
    console.error('boot failed', e);
    if (bootEl) { bootEl.textContent = `Could not start: ${e instanceof Error ? e.message : String(e)}`; bootEl.style.fontSize = '16px'; bootEl.style.letterSpacing = '0'; }
  },
);
