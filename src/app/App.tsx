// The app shell: store.screen drives which screen is mounted (FLOW-1). The board lives on the canvas behind this root.
import { Component, useEffect, type ErrorInfo, type ReactNode } from 'react';
import { DATA } from '../data';
import { STORY } from '../data/story';
import { Hud } from '../hud/Hud';
import { ConfirmSlip, CreditsCard, FailedCard } from '../hud/Overlays';
import {
  Deploy, Ending, EpisodeCard, Eyecatch, Intermission, LoadingCard, NextPreview, Results, SettingsPanel, StoryPlayer, TitleScreen,
} from '../screens';
import {
  afterEnding, afterEpisodeCard, afterIntermission, afterIntro, afterOutro, afterPreview, afterResults, applySettings, changeCampaign,
  continueGame, copyReport, currentStage, discardSave, startNewGame, retry, sortie, toTitle,
} from './flow';
import { closeOverlay } from './presenter';
import { audio, engine, stageOf } from './runtime';
import { set, useStore } from './store';

class Boundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error): { error: Error } { return { error }; }
  componentDidCatch(error: Error, info: ErrorInfo): void { console.error('screen crashed', error, info.componentStack); }
  render(): ReactNode {
    if (!this.state.error) return this.props.children;
    return (
      <div className="scr crash" role="alert" style={{ display: 'grid', placeItems: 'center', pointerEvents: 'auto' }}>
        <div className="hslip bracket">
          <div className="panel-title">Something went wrong on this screen</div>
          <p className="dim">{this.state.error.message}</p>
          <div className="row"><button type="button" className="btn primary" onClick={() => { this.setState({ error: null }); toTitle(); }}>Back to the title</button></div>
        </div>
      </div>
    );
  }
}

/** Skip a screen that has nothing to show (a missing story scene). */
function Skip({ done }: { done(): void }) {
  useEffect(() => { done(); }, [done]);
  return null;
}

function Screens() {
  const screen = useStore((s) => s.screen);
  const campaign = useStore((s) => s.campaign);
  const game = useStore((s) => s.game);
  const after = useStore((s) => s.after);
  const manifest = useStore((s) => s.manifest);
  const save = useStore((s) => s.save);
  const saveError = useStore((s) => s.saveError);
  const loading = useStore((s) => s.loading);
  const settings = useStore((s) => s.settings);

  switch (screen) {
    case 'boot': return null;
    case 'title':
      return (
        <TitleScreen save={save} saveError={saveError} manifest={manifest}
          onNew={() => startNewGame(0)} onContinue={continueGame} onDiscard={discardSave}
          onSettings={() => set({ settingsOpen: true })} onCredits={() => set({ creditsOpen: true })} />
      );
    case 'episodeCard': {
      const st = currentStage();
      return st ? <EpisodeCard stage={st} onDone={afterEpisodeCard} /> : null;
    }
    case 'storyIntro': {
      const st = currentStage();
      const scene = st ? STORY[st.intro] : undefined;
      return scene ? <StoryPlayer key={scene.id} scene={scene} data={DATA} manifest={manifest} audio={audio} textSpeed={settings.textSpeed} onDone={afterIntro} /> : <Skip done={afterIntro} />;
    }
    case 'deploy': {
      const st = currentStage();
      return st && campaign ? <Deploy stage={st} campaign={campaign} data={DATA} manifest={manifest} onSortie={sortie} /> : null;
    }
    case 'loading':
      return <LoadingCard label={loading.label} done={loading.done} total={loading.total} />;
    case 'stage': return null;
    case 'results': {
      if (!game || !after) return null;
      return <Results stage={stageOf(game)} state={game} before={game.campaign} after={after} data={DATA} manifest={manifest} onDone={afterResults} />;
    }
    case 'failed':
      return <FailedCard onRetry={retry} onTitle={toTitle} />;
    case 'storyOutro': {
      const st = game ? stageOf(game) : null;
      const scene = st ? STORY[st.outro] : undefined;
      return scene ? <StoryPlayer key={scene.id} scene={scene} data={DATA} manifest={manifest} audio={audio} textSpeed={settings.textSpeed} onDone={afterOutro} /> : <Skip done={afterOutro} />;
    }
    case 'preview': {
      const next = after ? DATA.stages[after.stageIndex] : undefined;
      return next ? <NextPreview next={next} data={DATA} manifest={manifest} audio={audio} onDone={afterPreview} /> : <Skip done={afterPreview} />;
    }
    case 'intermission': {
      if (!campaign) return null;
      return <Intermission campaign={campaign} data={DATA} engine={engine} manifest={manifest} nextStage={DATA.stages[campaign.stageIndex] ?? null} onChange={changeCampaign} onSortie={afterIntermission} />;
    }
    case 'ending':
      return campaign ? <Ending campaign={campaign} data={DATA} onDone={afterEnding} /> : null;
    default: return null;
  }
}

function StageOverlay() {
  const overlay = useStore((s) => s.overlay);
  const game = useStore((s) => s.presented);
  const manifest = useStore((s) => s.manifest);
  const settings = useStore((s) => s.settings);
  if (!overlay || !game) return null;
  if (overlay.kind === 'eyecatch') return <Eyecatch key={`${overlay.side}${overlay.turn}`} side={overlay.side} turn={overlay.turn} stage={stageOf(game)} onDone={closeOverlay} />;
  return <StoryPlayer key={overlay.scene.id} scene={overlay.scene} data={DATA} manifest={manifest} audio={audio} textSpeed={settings.textSpeed} onDone={closeOverlay} />;
}

function Settings() {
  const open = useStore((s) => s.settingsOpen);
  const settings = useStore((s) => s.settings);
  if (!open) return null;
  return <SettingsPanel settings={settings} onChange={applySettings} onClose={() => set({ settingsOpen: false })} onCopyReport={copyReport} />;
}

export function App() {
  return (
    <Boundary>
      <Screens />
      <Hud />
      <StageOverlay />
      <ConfirmSlip />
      <CreditsCard />
      <Settings />
    </Boundary>
  );
}
