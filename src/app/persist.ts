// SAVE-1: write after every accepted action and on every screen change.
import { buildEnvelope, writeSave } from './save';
import { caption, S } from './store';

let refusedShown = false;

export function autosave(): void {
  const s = S();
  if (!s.campaign) return;
  if (s.screen === 'boot' || s.screen === 'title' || s.screen === 'ending' || s.screen === 'loading') return;
  const keepGame = s.screen === 'stage' || s.screen === 'failed' || s.screen === 'results' || s.screen === 'storyOutro' || s.screen === 'preview';
  const env = buildEnvelope(s.screen, s.campaign, keepGame ? s.game : null, s.campaign.seed, s.log);
  if (!writeSave(env) && !refusedShown) {
    refusedShown = true;
    caption('This browser refuses to store the saved game. Progress will be lost when the page closes.', 'error');
  }
}
