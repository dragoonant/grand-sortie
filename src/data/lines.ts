// Battle dialogue. Add lines here, never in scene code. The scene picks from it; voiced files use lineKey ids.
import type { Id } from '../engine/types';

export type LineKind = 'attack' | 'signature' | 'hit' | 'dodge' | 'damaged' | 'kill' | 'support' | 'cover' | 'counter' | 'low' | 'win';
export interface PilotLines {
  lines: Partial<Record<LineKind, string[]>>;
  /** Lines for a specific weapon id, used instead of attack/signature when present. */
  weapon?: Record<Id, string[]>;
  /** Lines against a specific enemy pilot id. */
  vs?: Record<Id, string[]>;
}
/** A stable id for a line, used as the voice file key: <kind>-<index>, w-<weapon>-<index> or vs-<pilot>-<index>. */
export const lineKey = (kind: string, index: number): string => `${kind}-${index}`;

export const LINES: Record<Id, PilotLines> = {
  ines: {
    lines: {
      attack: ['Range confirmed. Firing.', 'Tension nominal. Going in.', 'One correction, then the shot.'],
      hit: ['On the mark.', 'Within tolerance.'],
      dodge: ['Predicted.', 'You telegraphed that by a full second.'],
      damaged: ['Logged. It will not happen twice.', 'Structural. I can work with structural.'],
      kill: ['Target struck off the list.', 'That one is filed.'],
      support: ['Covering your angle.'],
      cover: ['Behind me. This frame is rated for load.'],
      counter: ['My turn to measure you.'],
      low: ['Halyard is past its limits. So am I. Continuing.'],
      win: ['All anchors home. Report filed.'],
    },
    weapon: {
      'hal-lash': ['Anchor out. Hold still.', 'Line away!'],
      'hal-pendulum': ['Two anchors. One arc. Pendulum Break!', 'Find the pivot, and everything else swings. Pendulum Break!'],
      'anvil-cross': ['Four lines, one crossing. Kell, your mark!'],
    },
    vs: { gorr: ['You are heavier. I checked. It will not help.'], noct: ['You do not fall. Noted. Everything swings.'] },
  },
  dov: {
    lines: {
      attack: ['Same as the last thousand times.', 'Lead it. Squeeze. Done.', 'Hold still, I am old.'],
      hit: ['Still got it.', 'There.'],
      dodge: ['Missed a slab this size. Shame on you.'],
      damaged: ['Shield took it. Mostly.', 'That is coming out of somebody\'s pay.'],
      kill: ['One less to file.', 'Go home. Oh. Well.'],
      support: ['Keep going, kid. I have got the rest.', 'Adding mine to yours.'],
      cover: ['Get behind the slab!', 'That is what the shield is for.'],
      counter: ['My go.'],
      low: ['Do not retire me out here.'],
      win: ['Everybody count your fingers.'],
    },
    weapon: { 'gol-fullburst': ['Everything I am carrying. Full Burst!', 'Empty the racks. FULL BURST!'] },
    vs: { gorr: ['I know what you paid for that frame. Nothing.'] },
  },
  odile: {
    lines: {
      attack: ['Guns, at your discretion.', 'Fire.', 'Helm, hold her steady. Guns, fire.'],
      hit: ['Good effect.'],
      dodge: ['Nicely done, Helm.'],
      damaged: ['Damage control, report. Calmly.', 'She will hold. She was built to push stations.'],
      kill: ['Mark it. Next.'],
      cover: ['Bring us across their line of fire.'],
      counter: ['Return it.'],
      low: ['Nobody leaves their post. Not yet.'],
      win: ['Recover the wing. Then, tea.'],
    },
    weapon: {
      'lw-keel': ['Clear the lane. Keel cannon. Fire.', 'All hands, brace for recoil. Fire the keel.'],
      'lw-broadside': ['Present the broadside. Fire as she bears.'],
    },
  },
  kell: {
    lines: {
      attack: ['VOLCANIC! STRIKE!', 'The forge is LIT!', 'Stand and be HAMMERED!'],
      hit: ['RING, DAMN YOU!', 'That is how iron answers!'],
      dodge: ['Too slow for the forge!'],
      damaged: ['Good! The furnace wants feeding!', 'Is that ALL? Volcanic has slag thicker than that!'],
      kill: ['QUENCHED!', 'Back to the scrap you came from!'],
      support: ['My hammer follows yours!'],
      cover: ['BEHIND ME! Volcanic does not move!'],
      counter: ['You struck the anvil. Here is the HAMMER!'],
      low: ['A forge burns hottest... just before... NO! It burns hottest NOW!'],
      win: ['The fire holds! WE hold!'],
    },
    weapon: {
      'vol-hammer': ['FORGE! HAMMER!', 'Meet the hammer!'],
      'vol-crucible': ['Heart of the mountain, weight of the sky! CRUCIBLE! FALL!', 'Volcanic! Pour it ALL! CRUCIBLE FALL!'],
      'vol-bellows': ['BELLOWS! FLAME!'],
      'anvil-cross': ['Hold him there, rigger! ANVIL! CROSS!'],
    },
    vs: { gorr: ['Those are a Titan\'s bones, thief! Give them BACK!'], seventh: ['Drago! If any of you is left in there, BRACE!'] },
  },
  vivi: {
    lines: {
      attack: ['Tag, you are it!', 'Okay okay okay, GO!', 'Blink and you owe me one.'],
      hit: ['That is one!', 'And that is another one!'],
      dodge: ['Nope!', 'You were close. That is a lie, you were not.'],
      damaged: ['Ow! That counts double when I hit you back!', 'Rude!'],
      kill: ['Adding that to my side of the board!', 'Next, next, next!'],
      support: ['Me too, me too!'],
      cover: ['I have got it, I have got it!'],
      counter: ['My turn already? Great!'],
      low: ['Coils are redlined. Good. They are faster when they are angry.'],
      win: ['Final score: me. Also the others, I guess.'],
    },
    weapon: {
      'gal-coil': ['Coil Breaker! Zap!', 'Hold this for me. COIL BREAKER!'],
      'gal-rush': ['Count them if you can! THOUSAND! VOLT! RUSH!', 'One, two, skip a few, THOUSAND-VOLT RUSH!'],
      'gal-arc': ['Arc Caster, lighting you up!'],
    },
    vs: { noct: ['You are fast. I am faster. Somebody is about to be embarrassed.'] },
  },
  seren: {
    lines: {
      attack: ['Chimera. Now.', 'I will be brief.', 'Do not move. It is kinder.'],
      hit: ['As drawn.'],
      dodge: ['You reached for where I was.', 'No.'],
      damaged: ['The veil thins. It holds.', 'I felt that. Remember that you made me.'],
      kill: ['Rest.', 'It is finished for you.'],
      support: ['I will close what you opened.'],
      cover: ['Behind my wings.'],
      counter: ['You have shown me your line.'],
      low: ['I did not cross a sky to fall under this one.'],
      win: ['Quiet again. For a while.'],
    },
    weapon: {
      'chi-spear': ['Astral Spear.'],
      'chi-rend': ['Seven points. One line between them. Constellation Rend.', 'I will draw you a sky. Constellation Rend!'],
    },
    vs: { noct: ['Brother. I am not here to follow you.', 'You taught me this stroke, Noct.'] },
  },
  regular: {
    lines: {
      attack: ['Vesper line, firing!', 'Target marked!', 'For the League!'],
      hit: ['Hit confirmed!'],
      dodge: ['Missed me!'],
      damaged: ['Taking fire!', 'Frame is hit!'],
      kill: ['Target down!'],
      counter: ['Returning fire!'],
      low: ['I cannot hold this!'],
    },
  },
  gorr: {
    lines: {
      attack: ['That is a billable hit.', 'Demolition in progress!', 'Stand still, I charge extra for moving targets.'],
      hit: ['Itemised!'],
      dodge: ['You will have to do better than the League\'s rate.'],
      damaged: ['That is going on the invoice!', 'You scratched the merchandise!'],
      kill: ['One structure, cleared.'],
      counter: ['Late fee!'],
      low: ['Nobody is paying me enough for this!'],
    },
    weapon: { 'qk-hammer': ['Bedrock! Hammer!', 'This one is on the house!'] },
    vs: { kell: ['Finders keepers, shrine boy.'] },
  },
  noct: {
    lines: {
      attack: ['Excuse me.', 'Shall we?', 'I will try to be exact.'],
      hit: ['Thank you for holding still.'],
      dodge: ['You were aiming at a shadow. It was a good guess.', 'Please. Again.'],
      damaged: ['Well struck. I mean that.', 'The veil has opinions about that.'],
      kill: ['I did ask you to move.'],
      counter: ['My reply.'],
      low: ['That will do. I have seen what I came to see.'],
    },
    weapon: { 'ph-eclipse': ['Two blades, two moons, no light between them. Eclipse Waltz.', 'May I have this one? Eclipse Waltz.'] },
    vs: { seren: ['Sister. Go home.', 'I taught you that stroke. I did not teach you this one.'] },
  },
  unsung: {
    lines: { attack: ['. . .'], damaged: ['. . .'], kill: ['. . .'] },
  },
  seventh: {
    lines: {
      attack: ['B U R N .', 'K E P T   F R O M .', 'O P E N .'],
      hit: ['A N V I L .'],
      dodge: ['N O .'],
      damaged: ['B E A R E R .', 'A G A I N .'],
      kill: ['O N E   L E S S   K E P T .'],
      counter: ['R E T U R N E D .'],
      low: ['T H E   D O O R   H O L D S .'],
    },
    vs: { kell: ['F O R G E .   Y O U   L E F T   M E   C O L D .'] },
  },
};
