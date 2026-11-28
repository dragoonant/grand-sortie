import { StrictMode, useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import '../../styles/tokens.css';
import {
  DEFAULT_SETTINGS, Deploy, Ending, EpisodeCard, Eyecatch, Intermission, LoadingCard, NextPreview, Results, SettingsPanel, StoryPlayer, TitleScreen,
  type SaveSummary, type Settings,
} from '../index';
import type { CampaignState } from '../../engine/types';
import { mockAfter, mockAudio, mockBefore, mockCampaign, mockData, mockEngine, mockManifest, mockScenes, mockState } from './mock';

const save: SaveSummary = { episode: 2, title: 'Salt Under The Hull', where: 'turn 3, player phase', savedAt: new Date().setHours(1, 14, 0, 0) };
const stages = mockData.stages;
const s2 = stages[1]!;
const s3 = stages[2]!;

/** Remounts a transient screen a moment after it finishes, so it can be watched again. */
function Loop({ children }: { children: (done: () => void) => ReactNode }) {
  const [n, setN] = useState(0);
  return <div key={n}>{children(() => window.setTimeout(() => setN((v) => v + 1), 900))}</div>;
}

function InterDemo({ start }: { start: CampaignState }) {
  const [c, setC] = useState(start);
  return <Intermission campaign={c} data={mockData} engine={mockEngine} manifest={mockManifest} nextStage={s2} onChange={setC} onSortie={() => {}} />;
}

function SettingsDemo() {
  const [s, setS] = useState<Settings>(DEFAULT_SETTINGS);
  return (
    <>
      <div className="scr" style={{ display: 'grid', placeItems: 'center' }}><p>Behind the settings slip</p></div>
      <SettingsPanel settings={s} onChange={setS} onClose={() => {}} onCopyReport={() => {}} />
    </>
  );
}

const noop = () => {};
const scenes: Record<string, () => ReactNode> = {
  'title': () => <TitleScreen save={save} saveError={null} onNew={noop} onContinue={noop} onDiscard={noop} onSettings={noop} onCredits={noop} manifest={mockManifest} />,
  'title-ident': () => <TitleScreen save={null} saveError={null} onNew={noop} onContinue={noop} onDiscard={noop} onSettings={noop} onCredits={noop} manifest={mockManifest} />,
  'title-error': () => <TitleScreen save={null} saveError="The saved game was made by a different version of the game, so it cannot be opened." onNew={noop} onContinue={noop} onDiscard={noop} onSettings={noop} onCredits={noop} manifest={mockManifest} />,
  'episode': () => <Loop>{(d) => <EpisodeCard stage={s2} onDone={d} />}</Loop>,
  'story': () => <StoryPlayer scene={mockScenes['story']!} data={mockData} manifest={mockManifest} audio={mockAudio} onDone={noop} />,
  'story-card': () => <StoryPlayer scene={mockScenes['card']!} data={mockData} manifest={mockManifest} audio={mockAudio} onDone={noop} />,
  'story-narrator': () => <StoryPlayer scene={mockScenes['narrator']!} data={mockData} manifest={mockManifest} audio={mockAudio} onDone={noop} />,
  'deploy': () => <Deploy stage={s2} campaign={mockCampaign} data={mockData} manifest={mockManifest} onSortie={noop} />,
  'eyecatch-a': () => <Loop>{(d) => <Eyecatch side="player" turn={2} stage={s2} onDone={d} />}</Loop>,
  'eyecatch-b': () => <Loop>{(d) => <Eyecatch side="player" turn={3} stage={s2} onDone={d} />}</Loop>,
  'eyecatch-enemy': () => <Loop>{(d) => <Eyecatch side="enemy" turn={3} stage={s2} onDone={d} />}</Loop>,
  'results': () => <Results stage={s2} state={mockState} before={mockBefore} after={mockAfter} data={mockData} manifest={mockManifest} onDone={noop} />,
  'preview': () => <NextPreview next={s3} data={mockData} manifest={mockManifest} audio={mockAudio} onDone={noop} />,
  'intermission': () => <InterDemo start={mockCampaign} />,
  'ending': () => <Ending campaign={mockCampaign} data={mockData} onDone={noop} />,
  'settings': () => <SettingsDemo />,
  'loading': () => <LoadingCard label="Loading machines" done={5} total={13} />,
};

function Index() {
  return (
    <div style={{ padding: 24, fontFamily: 'var(--body)', color: 'var(--cream)', overflow: 'auto', height: '100vh', boxSizing: 'border-box' }}>
      <h1 style={{ fontFamily: 'var(--display)', fontWeight: 900 }}>Screens gallery</h1>
      <ul>{Object.keys(scenes).map((k) => <li key={k}><a style={{ color: 'var(--teal)' }} href={`?screen=${k}`}>{k}</a></li>)}</ul>
    </div>
  );
}

const name = new URLSearchParams(location.search).get('screen');
const make = name ? scenes[name] : undefined;
createRoot(document.getElementById('root')!).render(<StrictMode>{make ? make() : <Index />}</StrictMode>);
