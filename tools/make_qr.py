"""Build a decorative (but fully scannable) QR code as SVG.

Softly rounded square modules, soft rounded finder "eyes" and a little gold heart in the
centre. Error correction level H keeps it readable with the heart on top.

Usage:  python tools/make_qr.py [url]   (needs segno)
"""
from __future__ import annotations

import os
import sys

import segno

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
URL = "https://sasindumal.github.io/happy-birthday-ashan-ayya/"

INK = "#2E2420"
EYE = "#3A2A22"
BG = "#FFFDF8"
QUIET = 2  # modules of quiet zone drawn inside the svg (the tag adds more space)


def build(url: str) -> tuple[str, int]:
    qr = segno.make(url, error="h", boost_error=False)
    matrix = [list(row) for row in qr.matrix]
    n = len(matrix)
    size = n + QUIET * 2

    def in_finder(r: int, c: int) -> bool:
        return (r < 7 and c < 7) or (r < 7 and c >= n - 7) or (r >= n - 7 and c < 7)

    # keep the centre clear for the heart (about 7% of the symbol)
    hole = 7 if n >= 37 else 5
    h0 = (n - hole) // 2
    h1 = h0 + hole

    def in_hole(r: int, c: int) -> bool:
        return h0 <= r < h1 and h0 <= c < h1

    parts = [
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {size} {size}" shape-rendering="geometricPrecision">',
        '<defs><linearGradient id="qrgold" x1="0" y1="0" x2="1" y2="1">'
        '<stop offset="0" stop-color="#A87B2E"/><stop offset=".5" stop-color="#D9B46A"/>'
        '<stop offset="1" stop-color="#9C7128"/></linearGradient></defs>',
        f'<rect width="{size}" height="{size}" rx="1.4" fill="{BG}"/>',
        f'<g fill="{INK}">',
    ]
    for r in range(n):
        for c in range(n):
            if not matrix[r][c] or in_finder(r, c) or in_hole(r, c):
                continue
            x, y = c + QUIET + 0.04, r + QUIET + 0.04
            parts.append(f'<rect x="{x:g}" y="{y:g}" width=".92" height=".92" rx=".3"/>')
    parts.append("</g>")

    # finder eyes: rounded outer ring + rounded pupil
    for (r, c) in ((0, 0), (0, n - 7), (n - 7, 0)):
        x, y = c + QUIET, r + QUIET
        R, r_in = 1.6, 0.8  # gentle rounding: still reads as a classic finder pattern
        parts.append(
            f'<path fill="{EYE}" fill-rule="evenodd" d="'
            f'M{x + R},{y} h{7 - 2 * R} a{R},{R} 0 0 1 {R},{R} v{7 - 2 * R} a{R},{R} 0 0 1 -{R},{R} '
            f'h-{7 - 2 * R} a{R},{R} 0 0 1 -{R},-{R} v-{7 - 2 * R} a{R},{R} 0 0 1 {R},-{R} z '
            f'M{x + 1 + r_in},{y + 1} a{r_in},{r_in} 0 0 0 -{r_in},{r_in} v{5 - 2 * r_in} '
            f'a{r_in},{r_in} 0 0 0 {r_in},{r_in} h{5 - 2 * r_in} a{r_in},{r_in} 0 0 0 {r_in},-{r_in} '
            f'v-{5 - 2 * r_in} a{r_in},{r_in} 0 0 0 -{r_in},-{r_in} z"/>'
        )
        parts.append(f'<rect x="{x + 2}" y="{y + 2}" width="3" height="3" rx=".7" fill="{EYE}"/>')

    # centre heart
    cx = cy = QUIET + n / 2
    s = hole / 7  # scale relative to a 7-module hole
    parts.append(
        f'<g transform="translate({cx:g} {cy:g}) scale({s:g})">'
        '<circle r="3.1" fill="' + BG + '"/>'
        '<path fill="url(#qrgold)" d="M0,2.05 C-0.35,1.75 -2.35,0.35 -2.35,-0.85 '
        'C-2.35,-1.75 -1.65,-2.3 -0.95,-2.3 C-0.45,-2.3 -0.12,-2.02 0,-1.75 '
        'C0.12,-2.02 0.45,-2.3 0.95,-2.3 C1.65,-2.3 2.35,-1.75 2.35,-0.85 '
        'C2.35,0.35 0.35,1.75 0,2.05 Z"/></g>'
    )
    parts.append("</svg>")
    return "".join(parts), n


def main() -> None:
    url = sys.argv[1] if len(sys.argv) > 1 else URL
    svg, n = build(url)
    for out in (os.path.join(ROOT, "card", "img", "qr.svg"), os.path.join(ROOT, "assets", "img", "qr.svg")):
        os.makedirs(os.path.dirname(out), exist_ok=True)
        with open(out, "w") as fh:
            fh.write(svg)
    print(f"QR for {url}: {n}x{n} modules")


if __name__ == "__main__":
    main()
