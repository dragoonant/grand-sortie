// Battle dialogue. Add lines here, never in scene code. The scene picks from it; voiced files use lineKey ids.
// Style: docs/WRITING-STYLE.md. Short and punchy, sincere, spoken aloud in the cockpit. Attack names are called
// out by name with "!!". Strain is "Kh...!", "Tch!", "Ngh...!". Nobody is ironic about the fight they are in.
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
      attack: ["Target in range... Firing!", "Halyard, let's go!", "I won't miss this time!", "I can see it... There!"],
      hit: ["It hit...! I did it!", "Good, that connected!"],
      dodge: ["I can see your moves!", "Th-That was close...!", "Not this time!"],
      damaged: ["Kh...! I can still move!", "Aaah!! N-Not yet... I'm not done yet!", "Hang in there, Halyard...!"],
      kill: ["Target destroyed! Moving to the next one!", "One down...! I have to keep going!"],
      support: ["I'll back you up!", "Leave the follow-up to me!"],
      cover: ["Get behind me! I'll take it!", "I won't let you hit them!"],
      counter: ["Now it's my turn!", "You left yourself open!"],
      low: ["The frame's at its limit... But I'm not backing down here!", "Just a little longer... Please hold together, Halyard!"],
      win: ["All targets down... We did it. We really did it!", "Halyard-07, returning to the ship!"],
    },
    weapon: {
      'hal-carbine': ["Rail Carbine, firing!", "Sights are on... Fire!"],
      'hal-lash': ["Anchor Lash! I've got you!", "You're not getting away! Anchor out!"],
      'hal-pendulum': ["Both anchors are set... Here I go! Pendulum Break!!", "This is the Halyard's real strength! Pendulum... Break!!"],
      'anvil-cross': ["I've got it pinned! Now, Kell!!", "Lines are locked! Kell, I'm matching your timing!"],
    },
    vs: {
      gorr: ["You're bigger than me... But size isn't everything!", "I won't let you take one more step into this port!"],
      noct: ["It floats without thrusters... But it can still be caught!", "I don't know what you're after, but I can't let you pass!"],
      seventh: ["So this is the seventh Titan...! Kell, I'm with you!"],
    },
  },
  dov: {
    lines: {
      attack: ["You're wide open!", "Hold still, will ya!?", "Eat this!", "Don't think you can get past me!"],
      hit: ["Heh. Still got it.", "How's that!?"],
      dodge: ["Too slow!", "You're ten years too early to hit me!"],
      damaged: ["Tch...! That one got through!", "Guh...! I'm getting too old for this...!", "It'll take more than that to drop the Goliath!"],
      kill: ["That's one down!", "Sorry, pal. You picked the wrong port."],
      support: ["I'm right behind you, kid!", "Keep going! I'll finish it!"],
      cover: ["Get behind my shield!", "Not on my watch!"],
      counter: ["My turn now!", "You're gonna regret that!"],
      low: ["Dammit...! Don't you quit on me now, Goliath!", "Heh... Can't go down before the kid does...!"],
      win: ["That's all of 'em. Everybody still in one piece?", "Phew... I need a drink."],
    },
    weapon: {
      'gol-rifle': ["Slab Rifle! Take this!"],
      'gol-rotary': ["Rotary cannons, spinning up! Try dodging this!", "I'll turn you into scrap!"],
      'gol-fullburst': ["All weapons, safeties off! Full Burst!!", "I'm giving you everything I've got! Full Burst!!"],
    },
    vs: {
      gorr: ["A hired gun in a stolen frame, huh? You make me sick!", "Out of the way, kid! This one's mine!"],
      noct: ["I don't care where you came from. You're not getting through!"],
    },
  },
  odile: {
    lines: {
      attack: ["All guns, open fire!", "Target the lead unit! Fire!", "Don't let them get any closer! Fire!"],
      hit: ["Direct hit confirmed. Keep it up!", "Good! Continue firing!"],
      dodge: ["Well done, Tam!", "Hard to port! ...Good, they missed!"],
      damaged: ["Kh...! Damage report!", "Stay at your posts! This ship can take it!", "Ngh...! Seal off that section, quickly!"],
      kill: ["Target destroyed. On to the next!", "Enemy unit down! Don't let up!"],
      cover: ["Bring us between them! The Longwake will take the hit!", "Tam, move us in! We'll shield them!"],
      counter: ["Return fire!", "They've shown us their flank! Fire!"],
      low: ["We're not abandoning ship! Not while the wing is still out there!", "Hold together, Longwake... Just a little longer!"],
      win: ["All enemy units confirmed down. Well done, everyone.", "Recover the wing. ...You all did well."],
    },
    weapon: {
      'lw-turrets': ["Turrets, open fire! Keep them away from the ship!"],
      'lw-broadside': ["Bring us about! Broadside, fire!!", "All starboard guns, fire at will!"],
      'lw-keel': ["All units, clear the firing line! Keel Cannon... fire!!", "All hands, brace for recoil! Keel Cannon, fire!!"],
    },
    vs: {
      gorr: ["You'll pay for what you've done to this port!"],
      seventh: ["All guns, aim for the giant! Give the wing an opening!"],
    },
  },
  kell: {
    lines: {
      attack: ["Here I come!!", "Take this!!", "Let's go, Volcanic!!", "I'm gonna knock you flat!"],
      hit: ["All right! That one landed!", "How do you like that!?"],
      dodge: ["Way too slow!", "Hah! You'll never hit me like that!"],
      damaged: ["Guh...! That's nothing!", "Ow...! Now you've made me mad!", "Is that all you've got!? Volcanic's just getting warmed up!"],
      kill: ["That's one down! Who's next!?", "Yeah! Did you see that, Vivi!?"],
      support: ["I'm coming in too!", "Leave the rest to me!!"],
      cover: ["Get behind me! Volcanic can take it!", "You'll have to get through me first!"],
      counter: ["Now it's my turn!!", "You're gonna pay for that!"],
      low: ["Kh...! Not yet...! A Bearer doesn't go down this easy!", "Come on, Volcanic! Show me your guts!!"],
      win: ["We did it! Nice work, Volcanic!", "That's a win! Man, I'm starving!"],
    },
    weapon: {
      'vol-knuckle': ["Furnace Knuckle!!", "Eat this! Furnace... Knuckle!!"],
      'vol-bellows': ["Burn! Bellows Flame!!", "I'll roast you! Bellows Flame!!"],
      'vol-hammer': ["Forge Hammer!! Take this!!", "I'm gonna smash you! Forge... Hammer!!"],
      'vol-crucible': ["Volcanic, give me everything you've got! Finisher! Crucible... Fall!!", "This is the power of a Titan! Crucible Fall!!"],
      'anvil-cross': ["Nice one, Ines! Here it comes! Anvil... Cross!!", "Hold it right there! Our combination... Anvil Cross!!"],
    },
    vs: {
      gorr: ["Give that Titan back, you thief!!", "Titan-Quake's crying, Gorr! I'm taking it home!"],
      noct: ["I don't get what you're after... But I'm not letting you near the shrine!"],
      seventh: ["Wake up, Drago-Volcanus! You're one of the seven!!", "If words won't reach you, then my fists will!!"],
    },
  },
  vivi: {
    lines: {
      attack: ["Here I go!", "Try and keep up!", "Galvan-Rush, moving in!", "You're mine!"],
      hit: ["Gotcha!", "Bullseye!"],
      dodge: ["Too slow!", "Over here!", "Whoa! ...Heh, nice try!"],
      damaged: ["Kyaa!? Th-That hurt!", "Ugh...! You're gonna pay for that!", "Tch...! I let my guard down!"],
      kill: ["One down! Kell, you'd better keep count!", "And that's that!"],
      support: ["I'm jumping in too!", "Don't hog all the fun!"],
      cover: ["Geez, you're hopeless! Get behind me!", "I've got this one!"],
      counter: ["My turn!", "You asked for it!"],
      low: ["Th-This is bad... The coils are overheating!", "Not yet...! I can't let Kell see me go down!"],
      win: ["All done! See, Kell? That's how it's done!", "Phew... Can we go home now?"],
    },
    weapon: {
      'gal-jab': ["Volt Jab! Take that!"],
      'gal-arc': ["Arc Caster! Light 'em up!", "Let's see you dodge lightning!"],
      'gal-coil': ["Coil Breaker!! Don't move!", "This one's gonna sting! Coil Breaker!!"],
      'gal-rush': ["Coils at full charge! Here I come! Thousand-Volt... Rush!!", "You won't even see me coming! Thousand-Volt Rush!!"],
    },
    vs: {
      gorr: ["Give Quake back, you big jerk!"],
      noct: ["You're fast... But nobody outruns Galvan-Rush!"],
      seventh: ["It's a Titan too... So why does it feel so cold...!?"],
    },
  },
  seren: {
    lines: {
      attack: ["Forgive me.", "I shall not hold back.", "Chimera, lend me your strength.", "Stand aside!"],
      hit: ["It struck true.", "Do you yield?"],
      dodge: ["You cannot touch me.", "I saw it coming."],
      damaged: ["Kh...! I was careless.", "Ngh...! Such power...!", "This is not enough to stop me...!"],
      kill: ["Rest now.", "Forgive me. I had no other choice."],
      support: ["I shall follow your strike.", "Allow me to assist you."],
      cover: ["Stay behind my wings!", "I shall be your shield!"],
      counter: ["Now it is my turn.", "You have left yourself open."],
      low: ["I cannot fall here... Not before I have stopped my brother...!", "Chimera... Stay with me a little longer."],
      win: ["It is over... for now.", "Thank you, everyone. I could not have done this alone."],
    },
    weapon: {
      'chi-feather': ["Blade Feathers, scatter!"],
      'chi-spear': ["Astral Spear! Pierce through!", "This spear will not miss!"],
      'chi-rend': ["Stars of my homeland, guide my blade! Constellation Rend!!", "I shall end this! Constellation... Rend!!"],
    },
    vs: {
      noct: ["Brother! Please, stop this!", "If you will not listen... then I will stop you by force!"],
      seventh: ["I can feel it... The presence from beyond the gate!"],
    },
  },
  regular: {
    lines: {
      attack: ["Enemy in sight! Opening fire!", "For the Vesper League!", "Target locked! Firing!"],
      hit: ["Direct hit!", "I got him!"],
      dodge: ["Hah! Missed me!"],
      damaged: ["Guh...! I'm hit!", "D-Dammit! My armor...!"],
      kill: ["Target destroyed!"],
      counter: ["Returning fire!"],
      low: ["I-It's no good! They're too strong!", "Wh-What are these guys!?"],
    },
  },
  gorr: {
    lines: {
      attack: ["Gahahaha! Get crushed!", "Outta my way, small fry!", "I'll flatten ya!", "Here comes the pain!"],
      hit: ["Gahahaha! How'd that feel!?", "That's what a Titan can do!"],
      dodge: ["Hah! What're you aiming at!?", "You call that an attack!?"],
      damaged: ["Guh...! Why, you little...!", "Y-You scratched my Titan! You'll pay for that!", "Tch! Cheeky brats...!"],
      kill: ["Gahahaha! One more for the scrap heap!", "Too easy!"],
      counter: ["My turn, runt!", "Now you've done it!"],
      low: ["D-Dammit...! This wasn't part of the job!", "No way...! I'm losing!? In a Titan!?"],
    },
    weapon: {
      'qk-drill': ["I'll grind you to dust! Shoulder Drill!"],
      'qk-rocks': ["Try dodging all of these! Rockfall Volley!"],
      'qk-hammer': ["Here's the big one! Bedrock... Hammer!!", "Gahahaha! Get flattened! Bedrock Hammer!!"],
    },
    vs: {
      kell: ["The shrine brat! Run home before you get hurt!", "This Titan's mine now, kid! Finders keepers!"],
      ines: ["A little rig like that thinks it can take on a Titan!? Gahahaha!"],
      dov: ["Outta the way, old man!"],
    },
  },
  noct: {
    lines: {
      attack: ["Out of my way.", "Too slow.", "Allow me to show you the difference between us.", "This ends now."],
      hit: ["As I expected.", "Is that the best the surface can offer?"],
      dodge: ["A wasted effort.", "You are aiming at nothing."],
      damaged: ["Kh...! Impressive.", "Hmph. So you can fight after all.", "...! You actually reached me...?"],
      kill: ["I warned you.", "A pity."],
      counter: ["My turn.", "You will regret that."],
      low: ["Hmph... I may have underestimated you.", "This is far enough... I have seen what I came to see."],
    },
    weapon: {
      'ph-rings': ["Crescent Rings. Cut them down."],
      'ph-fangs': ["Twin Fang Blades...! Fall!"],
      'ph-eclipse': ["Let the darkness take you. Eclipse... Waltz!!", "You will not see the end of this dance. Eclipse Waltz!!"],
    },
    vs: {
      seren: ["Go home, Seren. This is not your fight.", "You still cannot defeat me, sister."],
      kell: ["Bearer of a Titan... You have no idea what you are guarding."],
      ines: ["A machine made for labor... And yet you would stand against me?"],
    },
  },
  unsung: {
    lines: { attack: ["..."], damaged: ["..."], kill: ["..."] },
  },
  seventh: {
    lines: {
      attack: ["...BURN...", "...BEARER...", "...OPEN... THE GATE..."],
      hit: ["...ANVIL..."],
      dodge: ["...NO..."],
      damaged: ["...GRRRAAAH...!", "...AGAIN..."],
      kill: ["...ONE... LESS..."],
      counter: ["...RETURN..."],
      low: ["...THE GATE... MUST... OPEN...!"],
    },
    weapon: {
      'dr-nova': ["...ALL... SHALL BURN...! ...ERUPTION... NOVA...!!"],
    },
    vs: { kell: ["...BEARER... WHY... DID YOU... LEAVE ME...?"] },
  },
};
