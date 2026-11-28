// Story scenes and next-episode previews. The writing lives here, never in screen code.
// Voice guide: Ines is dry and exact. Dov is gruff and tired. Odile never raises her voice. Tam apologises to the
// ship. Sorrel quotes the manual. Kell shouts sincerely. Vivi talks fast and keeps score. Seren speaks rarely and
// precisely. Noct is polite and finished explaining. Gorr bills by the building. The Seventh speaks in spaced capitals.
import type { Id } from '../engine/types';

export type StoryLine =
  | { who: Id | 'narrator'; expr?: string; side?: 'left' | 'right'; text: string; voice?: string }
  | { do: 'bg'; bg: string }
  | { do: 'music'; music: string | null }
  | { do: 'sfx'; sfx: string }
  | { do: 'flash' }
  | { do: 'shake' }
  | { do: 'card'; text: string }
  | { do: 'wait'; ms: number };

export interface StoryScene { id: Id; bg: string; music?: string; lines: StoryLine[] }

/** Display names for speakers who are not pilots in the data (crew, voices on the radio). */
export const SPEAKERS: Record<Id, { name: string; side: 'player' | 'enemy' | 'neutral' }> = {
  port: { name: 'Port Control', side: 'neutral' },
};

const L = (who: Id | 'narrator', text: string, expr = 'neutral', side?: 'left' | 'right'): StoryLine =>
  side ? { who, text, expr, side } : { who, text, expr };
const scene = (id: Id, bg: string, music: string, lines: StoryLine[]): StoryScene => ({ id, bg, music, lines });

export const STORY: Record<Id, StoryScene> = Object.fromEntries([
  // ---------- Episode 1 ----------
  scene('ep1-intro', 'port-dawn', 'story-tense', [
    { do: 'card', text: 'The Meridian Tether. Thirty-six thousand kilometres of cable, and one port at the bottom of it.' },
    L('port', 'Longwake, Port Control. Vesper League frames inbound from the east. This is not a drill. We do not have drills. We have a tug.'),
    { do: 'bg', bg: 'bridge' },
    L('odile', 'We have a carrier, Control. As of four hours ago.'),
    L('tam', 'The paint is still wet on the word "carrier", Captain.', 'smile'),
    L('odile', 'Then do not scrape it. Guns?'),
    L('sorrel', 'Turrets answer. The keel cannon answers. I am on page nine of the manual.'),
    L('odile', 'Read faster.'),
    { do: 'bg', bg: 'hangar' },
    L('ines', 'Halyard-07. Anchors spooled, tension nominal. For the record, this frame is rated for cable inspection.'),
    L('dov', 'And mine is rated for retirement. Launch us before I remember that.'),
    L('odile', 'Wing, sortie. Keep them off the anchor. Keep them off us.'),
  ]),
  scene('ep1-quake', 'port-dawn', 'theme-boss', [
    { do: 'shake' },
    L('gorr', 'League said a tug and two frames. League undersold it. I like the look of that port. Lot of buildings.', 'smile', 'right'),
    L('gorr', 'I bill by the building.', 'shout', 'right'),
    L('dov', 'That is a Titan frame. Nobody hires out a Titan frame.', 'hurt'),
    L('gorr', 'Nobody else. Titan-Quake. Open for business.', 'smile', 'right'),
    L('ines', 'Mass reading is two and a half times ours. Revising the plan.'),
    L('odile', 'To what?'),
    L('ines', 'To not being under it.'),
  ]),
  scene('ep1-titans', 'port-dawn', 'theme-kell', [
    { do: 'flash' },
    L('kell', 'HOLD THAT LINE! Forge-bearer Kell Ardent! Titan-Volcanic! ARRIVING!', 'shout'),
    L('vivi', 'He practised that the whole way down the mountain. Vivi Sparrow, Galvan-Rush. Hi. Which ones do we hit?', 'smile'),
    L('odile', 'Unidentified giants, this is Longwake Actual. State your intent.'),
    L('kell', 'That thief is wearing a Titan\'s bones! My intent is the HAMMER!', 'shout'),
    L('ines', 'They are on our side. Loudly.'),
    L('gorr', 'Shrine brats. I thought you only came down for festivals.', 'neutral', 'right'),
  ]),
  scene('ep1-outro', 'port-dawn', 'story-calm', [
    L('kell', 'A fine anvil we made of him! You, cable pilot. You fight like a rigger.', 'smile'),
    L('ines', 'I am a rigger.'),
    L('kell', 'Then it was a compliment!', 'shout'),
    L('odile', 'The Titans are a story the mountain villages tell.'),
    L('vivi', 'We are. It is a good story. It has us in it.', 'smile'),
    L('dov', 'Captain. That was not a raid. Nobody rents a Titan to rob a port.'),
    L('odile', 'No. They were holding a door for someone.'),
    { do: 'music', music: 'story-tense' },
    L('port', 'Longwake, Control. The anchor station just logged a transmission. Outbound. It is the forty-year signal, Captain. It changed.'),
    { do: 'card', text: 'Something had answered.' },
  ]),
  // ---------- Episode 2 ----------
  scene('ep2-intro', 'city-dusk', 'story-tense', [
    { do: 'card', text: 'Tether City, west bank. Dusk.' },
    L('odile', 'League frames on every bridge and artillery behind them. They want the river.'),
    L('vivi', 'They can have it. It is wet.', 'smile'),
    L('dov', 'They want what is across it. That would be us.'),
    L('kell', 'Then we cross and discuss the matter with hammers!', 'shout'),
    L('ines', 'Three bridges, each under a mortar. I request we discuss it one bridge at a time.'),
    L('sorrel', 'Captain, something is wrong with the plot. There is a contact over the east bank on no band I have a page for.', 'hurt'),
    L('odile', 'Wing, sortie. Eyes up.'),
  ]),
  scene('ep2-phantom', 'city-dusk', 'theme-noct', [
    { do: 'flash' },
    L('noct', 'Good evening, west bank. I am told the surface has a custom of announcing oneself. Noct Vael. This is Astral-Phantom.', 'smile', 'right'),
    L('kell', 'That is no League machine!', 'shout'),
    L('noct', 'No. The League is merely convenient. I am here for the signal, and for what comes through after it. You are in the way of both.', 'neutral', 'right'),
    L('ines', 'It is not flying. It is just not falling.'),
  ]),
  scene('ep2-chimera', 'city-dusk', 'theme-seren', [
    { do: 'flash' },
    L('seren', 'Noct.'),
    L('noct', 'Seren. You crossed. I asked you not to.', 'hurt', 'right'),
    L('seren', 'You asked me not to follow. You did not ask me not to stop you.'),
    L('seren', 'Surface vessel. I am Seren Vael. This is Astral-Chimera. My brother means to open what your signal has knocked upon. I would prefer he did not.'),
    L('odile', 'Longwake Actual. We prefer the same. Welcome to the wing.'),
    L('vivi', 'Does everyone from wherever-that-is talk like a poem?', 'smile'),
  ]),
  scene('ep2-secret', 'city-dusk', 'theme-noct', [
    L('noct', 'You cut the veil. Keep the piece. Consider it a lesson in what you are standing near.', 'smile', 'right'),
    L('narrator', 'A fragment of the Umbral Veil drifts down. Part acquired: Umbral Fragment.'),
  ]),
  scene('ep2-outro', 'city-dusk', 'story-calm', [
    L('noct', 'Enough. The door is already ajar. I only came to see who would stand in it.', 'neutral', 'right'),
    L('noct', 'Sister. The caldera. Three nights.', 'neutral', 'right'),
    L('seren', 'He is not lying. He has never needed to.'),
    L('kell', 'The caldera? The old shrine? There is nothing there but the seventh pedestal, and it is'),
    L('vivi', 'Kell.', 'hurt'),
    L('kell', 'Empty. It has always been empty.', 'hurt'),
    L('seren', 'Things that are empty are what doors are for.'),
    L('odile', 'Helm, plot the caldera. Everyone else, eat something. Sorrel, finish the manual.'),
  ]),
  // ---------- Episode 3 ----------
  scene('ep3-intro', 'caldera-night', 'story-tense', [
    { do: 'card', text: 'The caldera shrine. The third night.' },
    L('tam', 'Captain, the mountain is glowing. I would like it noted that I have only ever driven a tug.', 'hurt'),
    L('seren', 'The glass ones are his heralds. Where they come from, they have no name.'),
    L('ines', 'No heat, no joints, no pilots. The radio is full of singing with the tune taken out.'),
    L('sorrel', 'Unsung. Somebody write that down.'),
    L('kell', 'The seventh pedestal. It is not empty.', 'hurt'),
    { do: 'shake' },
    L('seventh', 'B E A R E R .   S I X   W E R E   K E P T .   O N E   W A S   K E P T   F R O M .', 'neutral', 'right'),
    L('vivi', 'Okay. No. I do not like that at all.', 'hurt'),
    L('kell', 'DRAGO-VOLCANUS! Whatever is wearing you, I will hammer it OUT!', 'shout'),
    L('odile', 'Wing. Sortie. All of it.'),
  ]),
  scene('ep3-wave', 'caldera-night', 'bed-threat', [
    L('sorrel', 'Contacts north and south, coming over the rim! They are going past the wing. They are coming for us!', 'shout'),
    L('odile', 'Then the wing keeps going, and we find out what a tug can take. Helm.'),
    L('tam', 'Sorry in advance, girl.', 'hurt'),
  ]),
  scene('ep3-rage', 'caldera-night', 'theme-boss', [
    { do: 'shake' },
    L('seventh', 'A N V I L .', 'neutral', 'right'),
    L('kell', 'It is calling the hammer! Ines! Your cables! If it wants an anvil', 'shout'),
    L('ines', 'We give it one. Tension is good. On your mark, for once.', 'smile'),
  ]),
  scene('ep3-outro', 'caldera-night', 'story-calm', [
    L('kell', 'It is still. The fire has gone out of it.'),
    L('seren', 'The thing that wore it is gone. The door is not.'),
    L('ines', 'And the signal?'),
    L('port', 'Still outbound, Longwake. And Captain. There are six more replies.'),
    { do: 'card', text: 'To be continued.' },
  ]),
].map((s) => [s.id, s]));

/** Teaser lines for the next-episode preview, by the id of the stage being previewed. */
export const PREVIEWS: Record<Id, string[]> = {
  ep2: [
    'League guns on every bridge of Tether City.',
    'A machine that does not fall, and the sister who followed it down.',
    'Next time: A Phantom over Tether City. The door is already ajar.',
  ],
  ep3: [
    'A shrine in a caldera. A pedestal that was never empty.',
    'Glass that sings with the tune taken out.',
    'Next time: What Answered the Signal. All of it. Sortie.',
  ],
};
