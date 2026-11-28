#!/usr/bin/env python3
"""Builds the Instagram highlight covers (1080x1920) and square versions (1080x1080).

Run from anywhere:  python3 design/instagram/build.py
Needs rsvg-convert. The pictograms below are the single source: the /links/ page
carries the same paths in its inline sprite, so change both together.

Palette = Devboot preview, variant A "Cartaz", dark: bg #10110d, disk #1a1b15,
line #2e3027, signal lime #cdeb3a. The Devboot cover uses the brand icon itself
(public/img/devboot-icon.svg paths, never redrawn); the rest are line pictograms.
"""
import re, subprocess, pathlib

HERE = pathlib.Path(__file__).resolve().parent
ICON = (HERE / "../../public/img/devboot-icon.svg").resolve()

BG, DISK, LINE, LIME = "#10110d", "#1a1b15", "#2e3027", "#cdeb3a"

# 200x200 viewBox, drawn with stroke 10, round caps and joins.
PICTOS = {
    "one": '<rect x="26" y="34" width="148" height="132" rx="16"/><path d="M26 66h148M64 140v-26M100 140v-46M136 140v-34"/>',
    "greenvision": '<path d="M14 100C48 42 152 42 186 100C152 158 48 158 14 100Z"/><circle cx="100" cy="100" r="40"/><path d="M100 124C82 116 82 94 106 80C120 98 118 116 100 124ZM100 124V104"/>',
    "loja": '<path d="M44 68h112l-8 100H52z"/><path d="M76 80V58a24 24 0 0 1 48 0v22"/>',
    "confereplaca": '<path d="M44 98l14-38h84l14 38"/><rect x="24" y="98" width="152" height="54" rx="14"/><path d="M82 126h36"/><circle cx="54" cy="126" r="7"/><circle cx="146" cy="126" r="7"/>',
    "frotaspro": f'<path d="M20 64h96v76H20zM116 88h34l28 30v22h-62z"/><circle cx="58" cy="146" r="16" fill="{BG}"/><circle cx="146" cy="146" r="16" fill="{BG}"/>',
    "contato": '<path d="M34 50a14 14 0 0 1 14-14h104a14 14 0 0 1 14 14v70a14 14 0 0 1-14 14H92l-32 30v-30H48a14 14 0 0 1-14-14z"/><path d="M74 85h.01M100 85h.01M126 85h.01" stroke-width="16"/>',
}
ORDER = ["devboot", "one", "greenvision", "loja", "confereplaca", "frotaspro", "contato"]

def brand_icon():
    s = ICON.read_text()
    paths = re.findall(r'<path fill="(#[0-9a-fA-F]+)" d="([^"]+)"', s)
    return "".join(f'<path fill="{c}" d="{d}"/>' for c, d in paths)

def glyph(name, cx, cy):
    if name == "devboot":
        k = 440 / 874  # brand icon viewBox is 874x583, centred at 512,512.5
        return f'<g transform="translate({cx} {cy}) scale({k:.5f}) translate(-512 -512.5)">{brand_icon()}</g>'
    k = 2.2  # 200 box -> 440 px; stroke 10 -> 22 px
    return (f'<g transform="translate({cx} {cy}) scale({k}) translate(-100 -100)" fill="none" '
            f'stroke="{LIME}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round">{PICTOS[name]}</g>')

def svg(name, w, h):
    cx, cy = w // 2, h // 2
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">'
            f'<title>Devboot — {name}</title>'
            f'<rect width="{w}" height="{h}" fill="{BG}"/>'
            f'<circle cx="{cx}" cy="{cy}" r="486" fill="{DISK}" stroke="{LINE}" stroke-width="4"/>'
            f'{glyph(name, cx, cy)}</svg>\n')

for n in ORDER:
    for kind, w, h in (("cover", 1080, 1920), ("square", 1080, 1080)):
        f = HERE / f"{kind}-{n}.svg"
        f.write_text(svg(n, w, h))
        subprocess.run(["rsvg-convert", "-w", str(w), "-h", str(h), str(f), "-o", str(f.with_suffix(".png"))], check=True)
        print(f.with_suffix(".png").name)
