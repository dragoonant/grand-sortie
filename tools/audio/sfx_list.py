"""Fill the "sfx" list of tools/audio/sounds.json from the names the code actually plays.

usage: python tools/audio/sfx_list.py      (prints any name that has no prompt yet)

Every `sfx('name')` call under src/ is collected; each name needs a prompt in PROMPTS below.
Prompts describe the mechanism, state what is excluded, and are for huge machines unless noted.
"""
import glob
import json
import re

X = " Isolated sound effect, no music, no voices."
PROMPTS = {
    # interface
    "ui-select": (1, "A short soft high-tech interface tick, a single clean click with a faint tone." + X),
    "ui-confirm": (1, "A short bright two-note interface confirmation chime, clean and digital." + X),
    "ui-back": (1, "A short low soft interface cancel blip, descending." + X),
    "ui-error": (1, "A short dull double buzz for a rejected input, low and muted." + X),
    "ui-text": (1, "A single tiny soft text blip, very short." + X),
    "phase-player": (2, "A heroic short brass-like synth sting with a rising whoosh, a broadcast title bumper." + X),
    "phase-enemy": (2, "An ominous short low synth sting with a falling whoosh, a broadcast title bumper." + X),
    "cutin": (1, "A sharp fast whoosh ending in a metallic slam, a panel sliding onto the screen." + X),
    "dive-in": (2, "A fast rising air whoosh that ends in a deep soft boom, a dramatic camera dive." + X),
    "level-up": (2, "A bright ascending arpeggio of bell-like synth notes ending in a sparkle." + X),
    "command": (2, "A rising shimmer of energy with a bright ping, a power-up being activated." + X),
    "heal": (2, "A gentle rising shimmer with soft chimes, a repair field restoring a machine." + X),
    "glint": (1, "A single sharp high metallic ping with a quick shimmer, light glinting off a blade." + X),
    "alarm": (3, "A cockpit warning alarm, three urgent electronic beeps." + X),
    "klaxon": (3, "A loud ship's klaxon horn blaring twice, a warship battle-stations alarm." + X),
    # movement
    "move-step": (1, "One heavy metal footstep of a giant walking machine on concrete, a deep thud with a servo whine." + X),
    "servo": (1, "A short mechanical servo motor whirr, a giant machine's arm moving." + X),
    "servo-heavy": (2, "A long heavy hydraulic servo groan with metal stress, an enormous machine shifting its weight." + X),
    "stance": (1, "A heavy metallic clank and thud, a giant machine planting its feet in a fighting stance." + X),
    "dash": (2, "A violent rocket thruster burst and rushing air, a giant machine dashing forward at speed." + X),
    "leap": (2, "A thruster blast and a rising whoosh, a giant machine leaping into the air." + X),
    "whoosh": (1, "A fast deep air whoosh of something huge swinging past." + X),
    "thruster-ignite": (2, "A jet thruster igniting with a sharp bang then a roaring burn." + X),
    "launch": (3, "A carrier catapult launch: a mechanical clunk, a rising electric whine, then a violent whoosh away." + X),
    "dock": (2, "Heavy magnetic docking clamps locking shut with a metal clunk and a hiss of air." + X),
    "spawn": (2, "A deep impact thud of a giant machine landing on the ground with a burst of dust." + X),
    "support-in": (2, "A thruster burst and skidding metal on concrete, a machine sliding in to help." + X),
    "cover-in": (2, "A thruster burst then a heavy metal shield slamming down into place." + X),
    "hatch": (2, "A heavy armoured hatch sliding open with a pneumatic hiss." + X),
    "hatch-close": (1, "A heavy armoured hatch slamming shut with a metal clang." + X),
    "vent": (2, "A long hiss of hot steam venting from machinery." + X),
    "cooling": (2, "Hot metal ticking and pinging as it cools, with a faint steam hiss." + X),
    # weapons
    "rifle-ready": (1, "A large rifle being raised and its bolt racked, heavy metallic clicks." + X),
    "rifle": (1, "A single huge high-calibre rifle shot with a sharp crack and a deep boom tail." + X),
    "mg-loop": (2, "A rapid burst of heavy rotary cannon fire, fast deep thudding shots." + X),
    "mg-tail": (1, "The last shots of a rotary cannon spinning down, with shell casings falling on concrete." + X),
    "cannon": (2, "An enormous artillery cannon firing once, a deep concussive boom with a long rumbling tail." + X),
    "turret-track": (2, "Large gun turrets rotating on motors and stopping with a clunk." + X),
    "lock": (1, "A short electronic target-lock tone, three quick rising beeps." + X),
    "lock-wide": (2, "A series of overlapping electronic target-lock beeps on many targets." + X),
    "lock-heavy": (2, "A deep slow electronic lock-on tone ending in a solid confirmation beep." + X),
    "missile-launch": (2, "A salvo of small rockets launching in quick succession with hissing exhaust." + X),
    "beam-charge": (2, "A rising electric whine of an energy weapon charging to full power." + X),
    "charge-heavy": (3, "A deep building hum of enormous energy gathering, rising in pitch with crackles, about to release." + X),
    "beam": (2, "A sustained searing energy beam firing, a loud electric roar with a bright sizzling edge." + X),
    "draw": (1, "A long blade being drawn from a metal sheath with a ringing scrape." + X),
    "sheathe": (1, "A long blade sliding back into a metal sheath ending in a click." + X),
    "slash": (1, "A fast sharp blade slash through the air ending in a metallic cut." + X),
    "slash-big": (2, "An enormous sword cleaving through metal, a tearing shriek and a heavy clang." + X),
    "punch": (1, "A giant metal fist striking armour plate, a brutal deep clang with a thud." + X),
    "hammer": (2, "A colossal hammer striking steel, a huge ringing clang with a deep boom and ground tremor." + X),
    # results
    "impact": (1, "A heavy metal impact on armour plating, a sharp bang with a crunch." + X),
    "impact-heavy": (2, "A devastating impact on a giant machine, a huge metallic crash with a deep sub-bass thump." + X),
    "guard": (1, "A heavy blow deflected by a thick metal shield, a loud ringing clang." + X),
    "barrier": (2, "An energy shield absorbing a hit, a resonant electric thrum with a glassy ripple." + X),
    "barrier-break": (2, "An energy shield shattering like a huge sheet of glass with an electric crackle." + X),
    "miss": (1, "A projectile whizzing past very close and fading away." + X),
    "spark": (1, "A burst of electrical sparks crackling from damaged machinery." + X),
    "explosion-s": (2, "A small sharp explosion with a crack and a short rumble." + X),
    "explosion-m": (3, "A medium explosion, a punchy boom with debris scattering." + X),
    "explosion-l": (4, "A massive explosion, a deep earth-shaking boom with a long roaring tail and falling debris." + X),
    "destroyed": (4, "A giant machine exploding: a chain of three explosions building to one huge blast, with tearing metal." + X),
    "crater": (3, "A colossal impact into the ground, a deep boom with rock and rubble cascading down." + X),
    "debris": (2, "Chunks of metal debris clattering and bouncing on concrete." + X),
    "lightning": (2, "A violent crack of lightning with a sizzling electric arc." + X),
    "fire": (3, "A roaring jet of flame, like a huge flamethrower." + X),
    "ring": (3, "A gigantic bronze bell struck once, a deep resonant toll that hangs in the air." + X),
    "cable": (2, "A steel cable firing out and snapping taut with a metallic twang and a winch whine." + X),
    "glitch": (1, "A harsh digital glitch, a burst of corrupted static and a stutter." + X),
    "cable-snap": (2, "A steel cable under tension snapping with a sharp metallic crack and a whipping whistle." + X),
    "cable-taut": (2, "A steel cable pulled suddenly taut with a deep metallic twang that hums." + X),
    "chime": (1, "A single clear high crystalline chime, like a struck glass bell." + X),
    "eruption": (4, "A volcanic eruption blast: a deep roaring explosion of fire bursting up from the ground with a long rumble." + X),
    "ink-burst": (2, "A sharp shimmering burst, like a line of light shattering into sparkles, with a soft whoosh." + X),
    "keel-fire": (4, "A colossal warship energy cannon firing: an enormous thunderous blast, a sustained searing roar and a deep rumble." + X),
    "land": (2, "A giant machine landing heavily on the ground from a jump, a deep thud with scraping metal and scattering gravel." + X),
    "moon": (3, "An eerie low resonant hum swelling slowly, dark and cold, like a huge blade spinning slowly." + X),
    "step-heavy": (2, "One enormous footstep of a colossal machine, a ground-shaking boom with rattling debris." + X),
    "thunder": (4, "A huge crack of thunder directly overhead with a long rolling rumble." + X),
    "tick": (1, "A single small sharp mechanical tick." + X),
    "toll": (4, "A gigantic deep bell tolling once with a very long resonant decay." + X),
    "winch": (2, "A heavy electric winch motor spinning fast with a ratcheting whine and a cable reeling in." + X),
    "ink": (2, "A wet brush stroke sweeping across paper, then a sharp shimmering chime." + X),
}


def main():
    names = set()
    for f in glob.glob("src/**/*.ts", recursive=True) + glob.glob("src/**/*.tsx", recursive=True):
        text = open(f, encoding="utf-8").read()
        names |= set(re.findall(r"sfx\(\s*['\"]([a-z0-9-]+)['\"]", text))
        names |= set(re.findall(r"sfx:\s*['\"]([a-z0-9-]+)['\"]", text))
    missing = sorted(n for n in names if n not in PROMPTS)
    sounds = json.load(open("tools/audio/sounds.json", encoding="utf-8"))
    sounds["sfx"] = [{"id": n, "seconds": PROMPTS[n][0], "prompt": PROMPTS[n][1]} for n in sorted(names) if n in PROMPTS]
    json.dump(sounds, open("tools/audio/sounds.json", "w", encoding="utf-8"), indent=1)
    print(len(sounds["sfx"]), "effects listed;", len(missing), "names without a prompt:", ", ".join(missing))


if __name__ == "__main__":
    main()
