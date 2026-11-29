"""Repaint training figures in vivid liveries, so a style LoRA does not learn one muted palette (PLAN D28).

usage: python tools/lora/recolour.py <dataset train dir> <out dir> [name ...]

Each figure is an image edit from its training image, with no LoRA: the same machine, outline and detail, only
the paint changes. Check the results by eye (tools/lora/sheet.py) before copying any into the training folder.
Liveries are described by colour and finish only.
"""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "art"))
import comfy  # noqa: E402

HEAD = ("Exactly the same machine as in the reference image, in exactly the same drawing style: the same shape, parts, pose, "
        "proportions, dark outlines, line weight, panel lines, rivets and scratches. Only the paint colours change. ")
TAIL = " Weapons and bare joints stay dark grey steel. Strong, saturated, clean colours. Plain pure white background, no text."

# name suffix, the repaint instruction, and the colour words that replace the original caption's livery
LIVERIES = {
    "e01": ("r", "The hull and legs are now bright crimson red with white panels and gold trim, and the sensor lenses glow cyan.",
            "bright crimson red with white panels and gold trim"),
    "e02": ("r", "The armour is now emerald green and white with gold trim and an orange chin, the wing panels are emerald green and gold, and the eye lenses glow yellow.",
            "emerald green and white with gold trim"),
    "e03": ("r", "The armour is now plain cobalt blue and white with yellow markings, with no camouflage pattern, and the visor glows orange.",
            "cobalt blue and white with yellow markings"),
    "e04": ("r", "The armour and shoulder plates are now glossy scarlet red with black trim and gold edges, the shield is scarlet with a gold edge, and the single eye lens glows green.",
            "glossy scarlet red with black and gold trim"),
    "e05": ("r", "The armour and skirt are now royal purple and white with gold trim, and the eye lenses glow cyan.",
            "royal purple and white with gold trim"),
    "e06": ("r", "The armour is now sunflower yellow with black hazard stripes and white panels, and the visor glows cyan.",
            "sunflower yellow with black hazard stripes and white panels"),
    "e07": ("r", "The armour is now white and sky blue with orange accents, and the camera lens glows green.",
            "white and sky blue with orange accents"),
    "e08": ("r", "The armour is now deep violet with gold stripe markings and glowing magenta vents and visor.",
            "deep violet with gold stripe markings and glowing magenta vents"),
    "e09": ("r", "The body is now bright orange with cream lower legs and polished brass pipes, and the eye lens glows teal.",
            "bright orange with cream lower legs and polished brass pipes"),
}


def main():
    src, out = sys.argv[1], sys.argv[2]
    names = sys.argv[3:] or sorted(LIVERIES)
    os.makedirs(out, exist_ok=True)
    for name in names:
        suffix, paint, _ = LIVERIES[name]
        dst = os.path.join(out, f"{name}{suffix}.png")
        if os.path.exists(dst):
            continue
        ref = comfy.upload(os.path.join(src, name + ".png"), f"gs_recolour_{name}.png")
        comfy.render(HEAD + paint + TAIL, dst, width=1024, height=1024, seed=7, refs=[ref])
        print(dst, flush=True)
    comfy.free()


if __name__ == "__main__":
    main()
