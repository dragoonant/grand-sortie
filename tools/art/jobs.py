"""Prompt tables for the game's art. Machines are described by parts, colours and materials only.

The style trigger and the framing line match the LoRA's training captions (docs/LORA.md).
"""

T = "gsf1 style, a full-body illustration of one armoured fighting machine, front three-quarter view, standing, plain white background. "

# Machines taken from the owner's concept sheets: unit id -> training crop used as the base (idle) image.
FROM_SHEETS = {
    "volcanic": "a01",
    "galvan": "a03",
    "chimera": "d02",
    "goliath": "c04",
    "quake": "b04",
    "phantom": "c05",
    "drago": "b02",
}

# New designs drawn with the LoRA: unit id -> description.
DESIGNS = {
    "halyard": "A lean, athletic machine in slate grey and signal orange with white stencil stripes, a flat wedge-shaped head with one wide amber visor band and a single short antenna on the left side, a large cable winch drum built into each forearm with a pointed steel anchor head at its front, coils of steel cable on the drums, a folding blade on the right heel, and a compact thruster pack on the back.",
    "lancet": "A plain mass-produced machine in sand yellow and dark grey, a box-shaped head with a single round red lens, a square shield on the left arm, a short rifle in the right hand, simple armour with few decorations.",
    "ballast": "A squat, wide mass-produced machine in dark grey and sand yellow, a low flat head with a single round red lens under a brow plate, a very long mortar cannon mounted over the right shoulder, heavy stabiliser plates on the legs.",
    "wasp": "A small, light flying machine in sand yellow and black, a narrow pointed head with a single round red lens, thin arms, two swept wings with jet engines on the back, a missile pod on each shoulder.",
    "shard": "An unsettling small machine made of smooth black glass with no visible joints or panel lines, a long featureless oval head with no eyes, thin blade-like arms ending in points, pale violet light leaking from hairline cracks, floating with its pointed legs off the ground.",
}

SHIP = ("gsf1 style, an illustration of one large armoured carrier ship seen from the side, facing left, plain white background. "
        "A long hull in slate grey and teal with orange safety stripes, a flat launch deck along the top, a tall bridge tower at the rear, "
        "twin gun turrets along the side, heavy tug-boat bumpers at the bow, glowing blue engines at the stern, "
        "and one very large cannon barrel slung under the keel.")

# Pose edits: the base image is attached as the reference.
POSE_HEAD = "gsf1 style, exactly the same machine as in the reference image: the same design, colours, parts and weapons, the same drawing style. Only the pose changes. "
POSE_TAIL = " Full body in view, one machine only, plain white background, no text."
POSES = {
    "ready": "A combat-ready stance turned to face the left side of the picture, knees bent, leaning forward, weapon or fists raised toward the left.",
    "strike": "A powerful melee attack toward the left side of the picture at the moment of impact: body twisted, one leg lunging far forward, the main weapon or fist swung fully through toward the left, very dynamic.",
    "fire": "Aiming and firing its ranged weapon toward the left side of the picture, braced with feet wide apart, arm fully extended to the left.",
    "hit": "Staggering backward toward the right after taking a heavy blow from the left: torso bent back, arms flung outward, one foot off the ground, off balance.",
    "guard": "A defensive brace facing the left side of the picture: crouched low, both forearms or the shield raised in front of the head and chest.",
    "special": "A dramatic finishing-move pose facing the left side of the picture: weapon raised high overhead with both hands, chest out, about to bring it down with full force.",
}
# Which poses each unit gets (idle is always the base image).
UNIT_POSES = {
    "halyard": ["ready", "strike", "fire", "hit", "guard", "special"],
    "volcanic": ["ready", "strike", "fire", "hit", "guard", "special"],
    "galvan": ["ready", "strike", "fire", "hit", "guard", "special"],
    "chimera": ["ready", "strike", "fire", "hit", "guard", "special"],
    "goliath": ["ready", "fire", "hit", "guard", "special"],
    "quake": ["ready", "strike", "fire", "hit", "guard"],
    "phantom": ["ready", "strike", "fire", "hit", "guard", "special"],
    "drago": ["ready", "strike", "fire", "hit", "guard", "special"],
    "lancet": ["ready", "strike", "fire", "hit"],
    "ballast": ["fire", "hit"],
    "wasp": ["fire", "hit"],
    "shard": ["strike", "fire", "hit"],
}
# Per-unit pose wording that replaces the generic one where the machine needs it.
POSE_OVERRIDES = {
    ("halyard", "fire"): "Aiming a rail carbine rifle held in both hands toward the left side of the picture, braced with feet wide apart.",
    ("halyard", "strike"): "Lunging toward the left side of the picture with the right forearm thrust fully forward, its steel anchor head launched out on a taut steel cable toward the left, very dynamic.",
    ("halyard", "special"): "Diving down toward the lower left of the picture with the right leg extended in a flying heel kick, a blade unfolded from the heel, two steel cables trailing up and behind it from the forearm winches.",
    ("volcanic", "fire"): "Leaning forward and thrusting its open left hand toward the left side of the picture, a stream of fire pouring from the palm, hammer held back in the right hand.",
    ("volcanic", "special"): "A dramatic finishing-move pose facing the left side of the picture: the giant two-headed hammer raised high overhead in both hands, glowing white-hot, flames roaring from the shoulders.",
    ("galvan", "fire"): "Both forearms thrust toward the left side of the picture with claws spread, lightning arcing between the shoulder coil towers and the claws.",
    ("galvan", "special"): "Mid-sprint toward the left side of the picture, right fist drawn far back and crackling with lightning, left claw reaching forward, body low and leaning hard into the charge.",
    ("chimera", "fire"): "Wings spread fully wide, sweeping one arm toward the left side of the picture as if throwing, facing left.",
    ("chimera", "special"): "Hovering with wings spread fully wide, the long spear held overhead in both hands pointing down toward the lower left of the picture, about to dive.",
    ("goliath", "fire"): "Braced facing the left side of the picture with both shoulder rotary cannons levelled toward the left, shield planted on the ground, rifle aimed left.",
    ("goliath", "special"): "Braced facing the left side of the picture, every weapon firing at once: both shoulder rotary cannons levelled left, rifle aimed left, missile hatches open on the legs and shoulders.",
    ("phantom", "fire"): "Facing the left side of the picture with one arm swept forward as if throwing, the two crescent blade rings spinning beside it.",
    ("phantom", "special"): "A crossing double slash toward the left side of the picture: both long thin swords swept wide apart at full extension, body low and leaning far forward, very dynamic.",
    ("drago", "fire"): "Facing the left side of the picture with its dragon head thrown forward and jaws wide open, a torrent of fire pouring from the mouth toward the left.",
    ("drago", "special"): "A dramatic finishing-move pose facing the left side of the picture: the spiked lava mace raised high overhead in both claws, tail lashing, flames roaring from the shoulders.",
    ("quake", "fire"): "Facing the left side of the picture, the huge rock hammer arm swung forward at full extension, hurling boulders toward the left.",
    ("wasp", "fire"): "In flight, banking toward the left side of the picture, missile pods open with missiles launching toward the left.",
    ("wasp", "hit"): "Tumbling backward in the air toward the right after being struck from the left, one wing bent, trailing smoke.",
    ("shard", "strike"): "Lunging toward the left side of the picture with one blade arm thrust fully forward like a spear, the body stretched into a long thin line.",
    ("shard", "fire"): "Floating, one blade arm pointed straight toward the left side of the picture with violet light gathered at its tip.",
    ("ballast", "fire"): "Braced low facing the left side of the picture, the long shoulder mortar cannon levelled toward the upper left and firing, stabiliser plates dug into the ground.",
}

# Pilot portraits. No machine LoRA. Faces are adult and drawn plainly; described by features and clothing.
# Portraits (PLAN D25): Korean manhwa style busts, the owner's pick; everyone is dressed for the job they do. The
# Longwake's crew wear one uniform, pilots wear pilot suits. All face right; the client mirrors the one standing on the right.
# The published set is seed 3 of each prompt below.
PORTRAIT_HEAD = ("A bust portrait of a character in the style of a modern Korean manhwa, the full-colour illustration style of a Korean "
                 "action webtoon, painted as a high-resolution dialogue portrait for a strategy game: fine sharp line art, smooth painted "
                 "gradient shading with strong contrast and a cool rim light, sharp elegant facial features with a defined jawline, "
                 "narrow intense eyes with detailed glowing irises, long eyelashes, layered hair drawn in fine glossy strands. Shown from "
                 "the chest up, the body and face turned three-quarters to the right, plain white background, no text. ")
PORTRAIT_HEAD_THING = ("A bust portrait in the style of a modern Korean manhwa, the full-colour illustration style of a Korean action webtoon: "
                       "fine sharp line art, smooth painted gradient shading with strong contrast and a cool rim light. "
                       "Turned three-quarters to the right, plain white background, no text. ")
THINGS = ("seventh", "unsung")
UNIFORM = "a navy blue double-breasted uniform jacket with a stand collar, teal piping and a silver insignia pin on the collar"
PILOTS = {
    "ines": "A young woman of twenty-two with chin-length dark brown hair with a side-swept fringe, warm brown skin and large earnest amber eyes, serious and determined, wearing a fitted grey and orange pilot suit with a hard collar ring, shoulder plates and a cable-reel emblem on the chest.",
    "dov": "A broad-shouldered man in his fifties with short swept-back grey hair, a short grey beard, a scar across the bridge of his nose and narrow dark eyes with a wry look, wearing a worn olive green pilot suit with a hard collar ring under an open faded brown leather flight jacket.",
    "odile": f"A dignified woman in her forties with silver-streaked dark hair in a low bun under a navy captain's cap with a gold badge, light brown skin and sharp hazel eyes, calm and stern, wearing a navy blue captain's long coat with a stand collar, teal piping, gold shoulder boards and a white cravat.",
    "tam": f"A slight young man of twenty with messy sandy blond hair, freckles and nervous blue eyes, wearing {UNIFORM} and a slim headset with a microphone.",
    "sorrel": f"A woman of twenty-four with auburn hair tied back in a high ponytail, fair skin and sharp green eyes, brisk and alert, wearing {UNIFORM} and a slim operator's headset with a microphone.",
    "kell": "A young man of eighteen with wild spiky red-orange hair held back by a red headband, tan skin, thick eyebrows and fierce amber eyes with a confident grin, wearing a black and orange pilot suit with a hard collar ring under a short sleeveless white jacket with a hammer crest on the shoulder.",
    "vivi": "A young woman of eighteen with short blue hair swept to one side with one yellow streak, light skin and bright yellow-green eyes with a spirited confident look, wearing a blue and yellow pilot suit with a hard collar ring under a short cropped white jacket, and small coil-shaped earrings.",
    "seren": "A tall young woman with very long straight pale lilac hair, pale skin and solemn violet eyes, a thin gold circlet with a teal gem on her brow, wearing a high-collared white and deep purple ceremonial pilot garment with gold trim, layered shoulder pieces and a teal gem at the throat.",
    "noct": "A tall young man with shoulder-length black hair with a violet sheen, pale skin and cold half-lidded magenta eyes, composed and distant, wearing a high-collared black ceremonial pilot coat with magenta lining, silver trim and a layered silver shoulder piece.",
    "gorr": "A huge heavy-set man in his forties with a shaved head, a thick brown moustache, a scar through one eyebrow and small shrewd eyes with a wide toothy grin, wearing a rust red pilot suit with a hard collar ring under a heavy brown armoured vest with a fur collar.",
    "regular": "A soldier wearing a sand-yellow pilot helmet with a dark visor that hides the eyes and a chin guard, only the mouth visible, wearing a dark grey pilot suit with a hard collar ring, sand-yellow shoulder plates and a small four-pointed star emblem on the chest.",
    "seventh": "A hollow suit of ancient scorched red and black armour with a horned dragon helm, nothing visible inside the helmet but a dim orange glow and drifting embers.",
    "unsung": "A featureless oval mask of smooth black glass with hairline cracks leaking pale violet light, no eyes and no mouth.",
    "port": "A worried middle-aged man with thinning dark hair and round glasses, wearing a grey port authority uniform jacket with a stand collar and an orange armband, and a headset with a microphone.",
}
EXPR_HEAD = "Exactly the same character as in the reference image: the same face, hair, clothing and drawing style. Only the expression changes. "
EXPRS = {
    "shout": "Shouting with the mouth wide open, eyebrows drawn down, fierce and intense.",
    "hurt": "Wincing in alarm, teeth clenched, one eye narrowed, eyebrows raised, tense.",
    "smile": "A confident small smile, relaxed eyebrows.",
    "shock": "Startled, eyes wide open with small pupils, eyebrows raised high, mouth open a little, one bead of sweat on the cheek.",
    "worry": "Troubled and downcast, eyebrows drawn together and tilted up, eyes lowered, mouth closed.",
}
PILOT_EXPRS = {
    "ines": ["shout", "hurt", "smile", "shock", "worry"], "dov": ["shout", "hurt", "smile", "shock"],
    "odile": ["shout", "hurt", "shock"], "tam": ["hurt", "smile", "shock", "worry"], "sorrel": ["shout", "hurt", "shock"],
    "kell": ["shout", "hurt", "smile", "shock", "worry"], "vivi": ["shout", "hurt", "smile", "shock", "worry"],
    "seren": ["shout", "hurt", "shock", "worry"], "noct": ["shout", "hurt", "smile", "shock"],
    "gorr": ["shout", "hurt", "smile", "shock"],
}

# Battle backdrops: each layer is rendered on its own so the scene can move them at different speeds.
PAINT = "A background painting for an animated series, painted with soft gradients and clean shapes, no characters, no machines, no text. "
BACKDROPS = {
    "port": {
        "sky": PAINT + "A wide dawn sky over the sea, pale gold at the horizon rising to soft blue, long thin pink clouds, and one impossibly tall thin cable rising straight up from the horizon into the sky and out of the top of the frame.",
        "far": "A distant harbour skyline in side view on a plain white background: cranes, cargo stacks and low warehouses in hazy blue-grey silhouette with small warm lights, a flat horizontal strip of buildings, nothing above or below them.",
        "mid": "A row of harbour buildings in side view on a plain white background: container stacks, a gantry crane, a fuel tank and a control tower, painted in muted orange and grey, a flat horizontal strip with nothing above or below.",
        "ground": PAINT + "A seamless flat strip of wet concrete dock seen from the side at ground level, painted lane markings, puddles reflecting a gold sky, even lighting.",
    },
    "city": {
        "sky": PAINT + "A wide dusk sky over a city, deep orange at the horizon rising to violet and navy, a few early stars, long bands of cloud lit from below, and one impossibly tall thin cable rising straight up from the horizon into the sky.",
        "far": "A distant city skyline of tall towers in side view on a plain white background, in dusky purple silhouette with many small lit windows, a flat horizontal strip of towers with nothing above or below them.",
        "mid": "A row of city buildings in side view on a plain white background: apartment blocks, an elevated rail line, signs with no lettering, and street lamps, painted in dusk blues with warm lit windows, a flat horizontal strip with nothing above or below.",
        "ground": PAINT + "A seamless flat strip of city avenue seen from the side at ground level, asphalt with painted lines, tram rails, warm street-lamp pools of light, dusk.",
    },
    "caldera": {
        "sky": PAINT + "A night sky inside a volcanic crater, black and deep red, a glowing orange haze low on the horizon, drifting embers, a jagged crater rim against the stars.",
        "far": "A jagged volcanic crater rim in side view on a plain white background, black rock with thin glowing orange lava veins, a flat horizontal strip of mountains with nothing above or below.",
        "mid": "A row of ruined ancient stone shrine pillars and broken arches in side view on a plain white background, dark basalt lit from below by orange lava glow, a flat horizontal strip with nothing above or below.",
        "ground": PAINT + "A seamless flat strip of cracked black volcanic rock seen from the side at ground level, thin glowing lava cracks, drifting ash, night.",
    },
}

# Story backgrounds (16:9).
STORY = {
    "port-dawn": PAINT + "A harbour at dawn seen from a quay: cargo cranes, a flat grey sea, and one impossibly tall thin cable rising from an island on the horizon straight up out of the top of the frame, gold light.",
    "bridge": PAINT + "The interior of a ship's bridge: wide slanted windows looking out on a dawn sky, consoles with teal displays, a central plotting table, worn metal floor, empty chairs.",
    "hangar": PAINT + "The interior of a carrier hangar deck: gantries, cables, warning stripes on the floor, harsh overhead lamps, a huge launch door half open on daylight.",
    "city-dusk": PAINT + "A river through a large city at dusk seen from a rooftop: three bridges, towers with lit windows, an orange and violet sky.",
    "caldera-night": PAINT + "The floor of a volcanic crater at night: a ring of ancient broken stone pillars around seven empty stone pedestals, lava glowing in cracks, embers in the air.",
    "title": "gsf1 style, a dramatic wide illustration: a huge armoured fighting machine in dark rust-brown and black iron with glowing orange furnace grilles and a two-headed hammer stands on the left, a lean slate grey and orange machine with cable winch forearms stands on the right, both seen from behind looking up at an impossibly tall thin cable rising into a dawn sky, a carrier ship hovering in the distance, no text.",
}

# Map tile textures: square, top-down, seamless, drawn in the same flat painted look as the backdrops.
TILE = ("A top-down orthographic view of one square patch of {what}, filling the whole frame edge to edge, uniform and evenly "
        "distributed across the whole frame with no central feature, no border, no vignette and no path, flat even lighting with no "
        "cast shadows and no perspective, painted with flat colours and clean shapes like a background for an animated series, "
        "a square seamless game texture, no text.")
TILES = {
    "plain": "short green grass with small patches of bare earth",
    "road": "dark grey asphalt with fine cracks and faint tyre marks",
    "forest": "dense dark green tree canopy seen from above",
    "city": "grey concrete rooftops with small vents and roof hatches",
    "ruin": "broken concrete rubble and twisted rebar on scorched ground",
    "mountain": "rough grey-brown bare rock with sharp ridges",
    "water": "calm blue sea water with small soft ripples",
    "base": "a steel deck plate landing pad with painted yellow hazard lines",
    "wall": "a solid slab of dark basalt blocks",
    "space": "deep black space with a few faint stars",
    "debris": "scattered scrap metal fragments on dark ground",
}
