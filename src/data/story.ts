// Story scenes and next-episode previews. The writing lives here, never in screen code.
// Style: docs/WRITING-STYLE.md. Natural spoken English with contractions; people say what they feel; short boxes;
// reaction boxes ("...", "...!", "Wh-What!?"); inner thoughts in parentheses; ranks and names used in address;
// a speaker nobody has met yet is '???'. Key terms the cast is hearing for the first time are written <Like This>.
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

/** Display names for speakers who are not pilots in the data (crew, voices on the radio, the not-yet-named). */
export const SPEAKERS: Record<Id, { name: string; side: 'player' | 'enemy' | 'neutral' }> = {
  port: { name: 'Port Control', side: 'neutral' },
  unknown: { name: '???', side: 'neutral' },
};

const L = (who: Id | 'narrator', text: string, expr = 'neutral', side?: 'left' | 'right'): StoryLine =>
  side ? { who, text, expr, side } : { who, text, expr };
const scene = (id: Id, bg: string, music: string, lines: StoryLine[]): StoryScene => ({ id, bg, music, lines });

export const STORY: Record<Id, StoryScene> = Object.fromEntries([
  // ---------- Episode 1: Sortie at Low Tide ----------
  scene('ep1-intro', 'bridge', 'story-tense', [
    { do: 'card', text: 'Forty-one years have passed since the Meridian Tether first linked the Earth to orbit. The surface nations and the orbital Vesper League both want it for themselves.' },
    L('sorrel', 'Captain! Multiple contacts on radar, bearing east! They\'re coming in low over the water!', 'shout'),
    L('odile', 'Can you identify them?'),
    L('sorrel', 'Checking now... These signatures... They\'re <Lancets>! It\'s the Vesper League!', 'shout'),
    L('tam', 'Th-The League!? What are they doing this far down the coast!?', 'shock'),
    L('odile', '...They\'re after the Tether. There\'s nothing else here worth an attack.'),
    L('port', 'Longwake, this is Port Control! The garrison is still out on exercise! You\'re the only ship we have!'),
    L('odile', 'I\'m aware, Control. We\'ll handle it.'),
    L('tam', 'C-Captain, the Longwake\'s a tug! They only finished the refit this morning!', 'shock'),
    L('odile', 'I know, Tam. But if we don\'t hold them here, no one will.'),
    L('odile', 'All hands, battle stations! Get the wing ready to launch!', 'shout'),
    L('sorrel', 'Roger! All hands, battle stations! I say again, battle stations!', 'shout'),
    { do: 'bg', bg: 'hangar' },
    L('dov', 'You hear that, kid? That\'s us.'),
    L('ines', 'I heard, Chief. Halyard-07 is ready whenever you are.'),
    L('dov', 'Ready, huh? How many hours have you got in that thing?'),
    L('ines', 'Sixty-two. All of them on the Tether.'),
    L('dov', 'And how many with somebody shooting at you?'),
    L('ines', '...'),
    L('ines', '...None.', 'worry'),
    L('dov', 'Thought so. Listen up. Stay behind my shield and don\'t do anything reckless. Got it?'),
    L('ines', '(He\'s right... This isn\'t a test flight. If I make a mistake out there, people will die.)', 'worry'),
    L('ines', '(But I know this machine better than anyone. I can do this...!)'),
    L('ines', '...Understood. I\'m counting on you, Chief.'),
    L('dov', 'Heh. Good answer.'),
    L('odile', 'Wing, this is the captain. Don\'t let a single one of them reach the anchor. Launch when ready!', 'shout'),
    L('dov', 'Dov Brannik, Grand-Goliath! Heading out!', 'shout'),
    L('ines', 'Ines Maro, Halyard-07... launching!', 'shout'),
  ]),
  scene('ep1-quake', 'port-dawn', 'theme-boss', [
    { do: 'shake' },
    L('sorrel', 'Captain! New contact behind the League line! It\'s... It\'s huge!', 'shout'),
    L('tam', 'Wh-What is that thing!?', 'shock'),
    L('gorr', 'Gahahaha! So this is the famous Tether port, huh? Looks like easy money to me!', 'smile', 'right'),
    L('dov', 'That frame...! No way... That\'s a <Titan>!', 'shock'),
    L('ines', 'A Titan!? You mean the giants from the old mountain legends!?', 'shock'),
    L('gorr', 'Legends? Hah! This baby\'s as real as it gets!', 'smile', 'right'),
    L('gorr', 'Name\'s Gorr Maddock! And this is my Titan-Quake! Remember it... \'cause it\'s the last thing you\'ll ever see!', 'shout', 'right'),
    L('ines', '(Its mass is more than double ours... If that hammer connects, the Halyard won\'t survive it...!)', 'shock'),
    L('odile', 'All units, the big one is their leader! Bring it down and the rest will scatter!', 'shout'),
  ]),
  scene('ep1-titans', 'port-dawn', 'theme-kell', [
    { do: 'flash' },
    L('unknown', 'Hold it right there!!'),
    L('gorr', 'Huh!? Who said that!?', 'shock', 'right'),
    L('kell', 'A thief like you has no right to use a Titan! Let\'s go, Volcanic!!', 'shout'),
    L('vivi', 'Hey, Kell! Wait up! Geez... He never listens to a word I say!', 'shock'),
    L('sorrel', 'T-Two more giants!? Captain, they\'re the same type as the enemy!', 'shock'),
    L('odile', 'Unknown machines, this is the carrier Longwake. Identify yourselves!', 'shout'),
    L('kell', 'I\'m Kell Ardent! Bearer of Titan-Volcanic! We\'re here to take back what that guy stole!', 'shout'),
    L('vivi', 'Vivi Sparrow, Galvan-Rush! Don\'t worry, we\'re on your side!', 'smile'),
    L('ines', 'They\'re... on our side...?'),
    L('dov', 'Don\'t question it, kid! We need all the help we can get!'),
    L('gorr', 'Tch...! The shrine brats! You followed me all the way down here!?', 'hurt', 'right'),
    L('kell', 'You bet we did! Get ready, Gorr! I\'m gonna pound you flat!!', 'shout'),
  ]),
  scene('ep1-outro', 'port-dawn', 'story-calm', [
    L('gorr', "D-Dammit...! Nobody told me there'd be Titans on the other side!", 'hurt', 'right'),
    L('gorr', "I'm pulling out! But I'll remember this, you brats! You hear me!?", 'shout', 'right'),
    L('kell', 'Hey! Get back here! ...Tch, he got away.', 'shout'),
    L('vivi', "Let him go, Kell. Quake can't run far in that state."),
    L('kell', 'Well, at least the port is safe! You guys weren\'t half bad!', 'smile'),
    L('ines', 'Thank you for your help. If you hadn\'t come, we...'),
    L('kell', 'Don\'t sweat it! Hey, that thing you did with the cables was awesome! What\'s your name?', 'smile'),
    L('ines', 'Ines. Ines Maro.'),
    L('kell', 'Ines, huh? I\'m Kell! Nice to meet you!', 'smile'),
    L('vivi', 'You already told them that, dummy.'),
    L('odile', 'You said you came to take back what he stole. Does that Titan belong to you?'),
    L('vivi', 'It belongs to the shrine. There are seven Titans, and we\'re the <Bearers> who look after them.'),
    L('dov', 'So the old stories were true...'),
    L('dov', '...Captain. Something\'s bothering me. Nobody hires a Titan just to raid a port.'),
    L('odile', 'I agree. They were buying time. But for what...?'),
    { do: 'music', music: 'story-tense' },
    L('port', 'L-Longwake, this is Port Control! It\'s the anchor station! The signal... The signal\'s changed!'),
    L('ines', 'The signal? You mean the one the station\'s been sending for forty years!?', 'shock'),
    L('port', 'Yes! And that\'s not all...! Something\'s answering it!'),
    L('odile', 'What...!?', 'shock'),
    { do: 'card', text: 'Something had answered the signal.' },
  ]),
  // ---------- Episode 2: A Phantom over Tether City ----------
  scene('ep2-intro', 'city-dusk', 'story-tense', [
    { do: 'card', text: 'Tether City. The west bank, at dusk.' },
    L('sorrel', 'League units confirmed on all three bridges, Captain. They\'ve got artillery set up on the east bank, too.'),
    L('odile', 'So they mean to take the city... They aren\'t even hiding it anymore.'),
    L('kell', 'Then let\'s go kick \'em out! What are we waiting for!?', 'shout'),
    L('vivi', 'Kell, they\'ve got cannons pointed at every bridge. You\'ll get blown up before you make it across.'),
    L('kell', 'Ngh... Then what do we do!?', 'hurt'),
    L('ines', 'We take them one bridge at a time. If the Chief suppresses their artillery, I can get in close.'),
    L('dov', 'Listen to you. One battle and you\'re already making the plans.', 'smile'),
    L('ines', 'I-I\'m sorry! I didn\'t mean to...', 'shock'),
    L('dov', 'I\'m kidding, kid. It\'s a good plan. Let\'s do it.'),
    L('sorrel', 'Huh...? Captain, I\'m picking up something strange over the east bank.'),
    L('odile', 'Strange how?'),
    L('sorrel', 'It\'s not a League signature. It\'s not anything in the database...!', 'shock'),
    L('odile', '(An unknown...? I have a bad feeling about this.)'),
    L('odile', 'Stay alert, everyone. Wing, launch!', 'shout'),
  ]),
  scene('ep2-phantom', 'city-dusk', 'theme-noct', [
    { do: 'flash' },
    L('sorrel', 'Th-There it is! The unknown\'s moving! It\'s fast!!', 'shout'),
    L('noct', '...So these are the surface\'s defenders. How disappointing.', 'neutral', 'right'),
    L('kell', 'Who the heck are you!? That\'s no League machine!', 'shout'),
    L('noct', 'My name is Noct Vael. This is Astral-Phantom. Not that it will matter to you for much longer.', 'smile', 'right'),
    L('ines', 'It\'s not using thrusters... How is it staying in the air!?', 'shock'),
    L('noct', 'I have no quarrel with you. My business is with the signal, and with what lies beyond it.', 'neutral', 'right'),
    L('noct', 'But if you insist on standing in my way... I will cut you down.', 'shout', 'right'),
  ]),
  scene('ep2-chimera', 'city-dusk', 'theme-seren', [
    { do: 'flash' },
    L('unknown', 'Stop this, Noct!'),
    L('noct', '...! That voice...', 'neutral', 'right'),
    L('seren', 'I have finally found you, brother.'),
    L('noct', 'Seren... You followed me through the gate. I told you to stay behind.', 'neutral', 'right'),
    L('seren', 'And I told you I would not let you do this.', 'shout'),
    L('tam', 'A-Another one!? It looks just like the enemy machine!', 'shock'),
    L('seren', 'People of the surface. I am Seren Vael, and this is Astral-Chimera.'),
    L('seren', 'My brother intends to open the gate your signal has reached. I have come to stop him. Please... allow me to fight alongside you.'),
    L('odile', '...Very well. This is Captain Verhane of the Longwake. We accept.'),
    L('vivi', 'Wait, we\'re just trusting her!? She\'s that guy\'s sister!', 'shock'),
    L('kell', 'She came to stop her own brother. That\'s good enough for me!', 'smile'),
  ]),
  scene('ep2-secret', 'city-dusk', 'theme-noct', [
    L('noct', '...! You broke through the Umbral Veil...?', 'hurt', 'right'),
    L('noct', 'Hmph. It seems I underestimated you. Take that fragment as proof.', 'smile', 'right'),
    L('narrator', 'Obtained the part Umbral Fragment.'),
  ]),
  scene('ep2-outro', 'city-dusk', 'story-calm', [
    L('noct', '...That\'s enough for today. I have seen what I came to see.', 'neutral', 'right'),
    L('seren', 'Wait, Noct! Why are you doing this!? Tell me!', 'shout'),
    L('noct', 'The gate is already opening, Seren. No one can stop it now.', 'neutral', 'right'),
    L('noct', 'Come to the caldera in three days. You will understand then.', 'neutral', 'right'),
    L('seren', 'Brother...!', 'worry'),
    L('kell', 'The caldera...? He can\'t mean the <Shrine of the Seven>!?', 'shock'),
    L('vivi', 'Kell, that\'s...', 'worry'),
    L('ines', 'What\'s at the shrine?'),
    L('kell', 'The seven pedestals where the Titans sleep. But the seventh one\'s empty. It\'s always been empty!'),
    L('seren', '...It is not empty. It has only been waiting.'),
    L('kell', 'What...!?', 'shock'),
    L('odile', 'Tam, set a course for the caldera. Everyone else, get some rest while you can.'),
    L('tam', 'Aye, Captain!'),
  ]),
  // ---------- Episode 3: What Answered the Signal ----------
  scene('ep3-intro', 'caldera-night', 'story-tense', [
    { do: 'card', text: 'The Shrine of the Seven. The third night.' },
    L('tam', 'C-Captain! The whole mountain\'s glowing!', 'shock'),
    L('sorrel', 'Multiple contacts around the shrine! But these readings... There\'s no heat! No engine output at all!', 'shock'),
    L('seren', 'Those are the heralds of the gate. They have no pilots... and no will of their own.'),
    L('ines', 'I\'m picking up something on the radio. It sounds like... singing? But there\'s no melody...'),
    L('sorrel', 'Singing with no song... I\'ll register them as the <Unsung>.'),
    L('kell', '...! The seventh pedestal...! Something\'s on it!', 'shock'),
    { do: 'shake' },
    L('seventh', '...BEARER...', 'neutral', 'right'),
    L('vivi', 'Wh-What was that voice just now!?', 'shock'),
    L('seventh', '...SIX WERE KEPT... ONE... WAS CAST AWAY...', 'neutral', 'right'),
    L('kell', 'That machine... It\'s a Titan! The seventh Titan... <Drago-Volcanus>!', 'shock'),
    L('seren', 'Something from beyond the gate has taken hold of it. That is no longer the Titan you know.'),
    L('kell', 'I don\'t care what\'s got hold of it! A Titan is a Titan! I\'m gonna knock it back to its senses!!', 'shout'),
    L('dov', 'Heh. I like the way this kid thinks.', 'smile'),
    L('ines', 'Captain, all units are ready!'),
    L('odile', 'Good. This is where we end it. All units, launch!', 'shout'),
  ]),
  scene('ep3-wave', 'caldera-night', 'bed-threat', [
    L('sorrel', 'New contacts from the north and south! They\'re ignoring the wing... They\'re heading straight for us!', 'shout'),
    L('tam', 'Th-They\'re after the ship!?', 'shock'),
    L('odile', 'Stay calm! All turrets, open fire! Tam, keep us steady!', 'shout'),
    L('tam', 'R-Roger! Hang in there, Longwake...!', 'worry'),
  ]),
  scene('ep3-rage', 'caldera-night', 'theme-boss', [
    { do: 'shake' },
    L('seventh', '...ANVIL...', 'neutral', 'right'),
    L('ines', 'Its output is climbing!? It was holding back until now!?', 'shock'),
    L('sorrel', "Two more Unsung have appeared beside it! It's calling them to itself!", 'shout'),
    L('kell', 'Ines! Your cables! Can you hold that thing still!?', 'shout'),
    L('ines', 'Hold it...? ...I see! If I pin it down, your hammer can...!'),
    L('kell', 'That\'s it! Let\'s show it what we\'ve got!', 'smile'),
    L('ines', 'Roger! I\'ll match your timing, Kell!', 'shout'),
  ]),
  scene('ep3-outro', 'caldera-night', 'story-calm', [
    L('kell', '...It stopped moving.'),
    L('seren', 'The presence that controlled it is gone. It is only a Titan now.'),
    L('kell', 'Sorry it took us so long... Drago-Volcanus.', 'worry'),
    L('ines', 'Seren... Is it over? Has the gate closed?'),
    L('seren', '...No. This was only the first.'),
    L('port', 'Longwake, come in! This is Port Control!'),
    L('odile', 'Go ahead, Control.'),
    L('port', 'The signal\'s still transmitting! And Captain... we\'re receiving more replies! Six of them!'),
    L('dov', 'Six more...!? You\'ve gotta be kidding me...', 'shock'),
    L('odile', '...It seems our battle is only beginning.'),
    { do: 'card', text: 'To be continued.' },
  ]),
].map((s) => [s.id, s]));

/** Teaser lines for the next-episode preview, by the id of the stage being previewed. */
export const PREVIEWS: Record<Id, string[]> = {
  ep2: [
    'The Vesper League moves on Tether City.',
    'A machine that defies gravity appears over the river... and another follows it.',
    'Next episode: A Phantom over Tether City.',
  ],
  ep3: [
    'Three days later, at the Shrine of the Seven.',
    'The seventh pedestal was never empty.',
    'Next episode: What Answered the Signal.',
  ],
};
