"""Write one caption file per training image into lora/captions/.

usage: python tools/lora/captions.py

A caption names what should stay promptable (build, head, livery, back unit, weapons, effects). The
drawing style and the compact proportions are left unsaid on purpose, so the trigger carries them.
No proper nouns, and none of the words on the owner's banned list.
"""
import os

TRIGGER = "gsf1 style"
FRAME = "a full-body illustration of one armoured fighting machine, front three-quarter view, standing, plain white background."

# c03 is left out: it is the closest of the 24 to a published design (see lora/SOURCES.csv)
EXCLUDED = {"c03"}

CAPTIONS = {
    "a01": "A heavy, barrel-chested machine in dark rust-brown and black iron plate with glowing orange furnace grilles in the chest and visor, a knight-helm head with a slatted visor and a ring of spikes floating above it like a burning halo, spiked round shoulders with small chimneys venting smoke, flames around the right fist, and a long two-headed sledgehammer with glowing orange faces held in the left hand.",
    "a02": "A slim, ornate machine in deep purple with gold trim and teal gem lights, a horned head with a tall gold crest and a pointed mask, layered feathered wings of purple and gold blades spreading from the back, clawed feet, and a long staff topped with a gold star-shaped spearhead held in the right hand.",
    "a03": "A stocky machine in cobalt blue and silver with yellow trim and yellow lightning-bolt markings on the chest, a helmet head with a slatted grille mouth, angry yellow eye lenses and a crest of four yellow lightning-bolt blades, a coiled copper electrode tower on each round shoulder, thick forearms with three yellow claws each, and pale electric arcs crawling over the armour.",
    "a04": "A broad machine in gold and amber with green accents, shaped like a bird of prey: an eagle head with a hooked beak and a feathered crest, feathered shoulder plates, large three-clawed hands and taloned feet, and a long-handled battle axe with a wide curved silver blade held in the left hand.",
    "a05": "A round, heavy machine in teal with copper trim, built like a deep-sea diving suit: a dome helmet head with round glass portholes and an anchor on top, a turbine intake in the chest, spiked fin plates on the shoulders, a three-pronged trident in the right hand and a chain with an anchor hanging from the left arm.",
    "a06": "A knightly machine in white and gold with red gem inlays, a helmet head with red eye lenses, a faceplate and a gold sunburst crown of spikes behind it, a gold sun disc on the chest, layered gold-edged shoulder and skirt plates, and a broad golden sword with a sun-shaped guard raised in the right hand.",
    "b01": "A heroic machine in royal blue and white with gold and red trim, a helmet head with a gold crest and a plume of flame rising from it, a gold winged emblem on the chest, four long blue blade-shaped wing panels spreading from the back in an X, and a huge flaming orange greatsword held low in the right hand.",
    "b02": "A dragon-shaped machine in red and black with gold horns and cracks of glowing lava, a horned dragon head with green eyes, a second fanged dragon face glowing in the chest, flames rising from the shoulders, clawed feet, a spiked tail with a burning tip, and a large spiked lava mace held in the right hand.",
    "b03": "A slender machine in white and navy with gold trim and pale blue crystal panels, a helmet head with a tall gold star-shaped crest, a faceplate and green eye lenses, a gold star on the chest, long gold spikes radiating from the back in a starburst with a thin ring of light behind them, and a staff topped with a large gold and navy star held in the right hand.",
    "b04": "A squat, very heavy machine in brown and tan with orange hazard stripes, a small helmet head with a glowing orange visor and two large curved horns, a spiked ball on one shoulder and a steel drill cone on the other, an enormous rock-and-steel hammer block in place of the right forearm and a thick armoured left forearm with pistons.",
    "b05": "A machine in dark red lacquered plate with gold trim, styled like a samurai's armour: a helmet head with a wide gold crescent crest and a snarling mask, lamellar skirt and shoulder plates, a rope belt, a tan cape, three round drums with swirl emblems mounted on an arc behind the shoulders, and a long curved polearm crackling with yellow lightning in the right hand.",
    "b06": "A slim, bird-like machine in red and gold with glowing cyan crystal lights, a head with a tall gold crest and a pointed beak mask, large fanned wings of orange and red feather-blades tipped in cyan spreading from the back, and a long narrow red blade held in each hand.",
    "c01": "A knightly machine in white and royal blue with gold trim, a helmet head with gold side wings, a pointed crest and a faceplate, large wings of white and blue blade feathers with pale blue energy flaring behind them, a tall kite shield on the left arm, and a broad pale-blue crystal greatsword held low in the right hand.",
    "c02": "A hulking machine in crimson and black with gold trim, a horned demon-like head with yellow eyes and a teal gem on the brow, a red dragon face with bared teeth set in the chest, tall horned shoulder plates, clawed feet, and a double-bladed battle axe with silver blades held in the right hand.",
    "c04": "A blocky military machine in olive drab and tan, a rounded helmet head with a dark visor band and green eye lenses, two rotary cannons mounted on the shoulders, a tall slab shield with a hexagonal plate pattern on the left arm, and a large boxy rifle held in the right hand.",
    "c05": "A thin, sharp machine in dark violet and black with glowing magenta edges, a narrow pointed head with slit eye lenses and swept-back horns, wisps of violet vapour behind it, a large magenta crescent blade ring floating at each side, and a long thin curved sword in each hand.",
    "c06": "A stout machine in orange-red and gold with flame-shaped trim, a helmet head with a gold flame crest and a teal gem, a snarling beast mask on the chest, flame-shaped shoulder plates, yellow electric arcs around it, and a long gold-banded fighting staff held across the body in both hands.",
    "d01": "A heavy, barrel-chested machine in rusted dark iron plate with rivets and glowing orange seams, a knight-helm head with a slatted visor lit from inside and two short horns, a furnace grille in the chest, a spiked round shoulder and a small smoking chimney on the back, and a long sledgehammer with a glowing orange block head held up in the right hand.",
    "d02": "A slim, ornate machine in deep purple with gold trim and teal gem lights, a head with two curved horns, a tall gold crest and a pointed mask, wide layered wings of purple, gold and teal blade feathers spreading from the back, and a long spear with an ornate teal-and-gold blade held in the right hand.",
    "d03": "A stocky machine in cobalt blue and grey with yellow trim, a helmet head with a vented faceplate, glowing blue eye lenses, a yellow blade crest and two silver horns, copper coil capacitors on the shoulders and forearms linked by cables, thick forearms ending in cannon barrels glowing blue, and pale electric sparks at the hands and feet.",
    "d04": "A broad machine in gold and amber with green accents, shaped like a griffin: an eagle head with a hooked beak, glowing eyes and a tall feathered crest, two large feathered wings spread from the back, a turbine in the chest, clawed hands and taloned feet, and a long axe with a gear-shaped silver blade and a spear tip held in the right hand.",
    "d05": "A round, heavy machine in teal with copper and brass trim, built like a deep-sea diving suit: a brass-caged dome helmet head with a glowing porthole and anchors on top, a turbine intake in the chest, riveted plates and hoses, a three-pronged trident with a chain in the right hand and a chain winch on the left arm.",
    "d06": "A knightly machine in white and gold with red gem inlays, a helmet head with a faceplate, red eye lenses and a gold sunburst halo of spikes behind it, a gold sun emblem on the chest, layered gold-edged armour plates, and a very large golden greatsword with a red grip held upright in the right hand.",
}


def main():
    out = os.path.join("lora", "captions")
    os.makedirs(out, exist_ok=True)
    for name, text in CAPTIONS.items():
        with open(os.path.join(out, name + ".txt"), "w", encoding="utf-8", newline="\n") as f:
            f.write(f"{TRIGGER}, {FRAME} {text}\n")
    print(len(CAPTIONS), "captions written;", "excluded:", sorted(EXCLUDED))


if __name__ == "__main__":
    main()
