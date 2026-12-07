"""Render the A5 card to print-ready PDFs and 300 DPI PNG previews, then check the QR.

Outputs (in print/):
  Ashan-Ayya-Birthday-Card-A5.pdf        exact A5 trim, 2 pages (home printing)
  Ashan-Ayya-Birthday-Card-A5-bleed.pdf  154 x 216 mm with 3 mm bleed (print shop)
  card-front.png / card-back.png         1748 x 2480 px (A5 @ 300 DPI)
Also renders assets/img/og.jpg (link preview image) from card/og.html.

Usage:  python tools/render_card.py   (needs playwright + Google Chrome; zxing-cpp optional)
"""
from __future__ import annotations

import os
import pathlib

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
CARD = ROOT / "card" / "card.html"
OG = ROOT / "card" / "og.html"
OUT = ROOT / "print"
URL = "https://sasindumal.github.io/happy-birthday-ashan-ayya/"

MM_TO_PX = 96 / 25.4
DPI_SCALE = 300 / 96  # 3.125 -> A5 = 1748 x 2480 px


def wait_ready(page) -> None:
    page.wait_for_load_state("networkidle")
    page.evaluate("document.fonts.ready.then(() => true)")
    page.evaluate(
        "Promise.all([...document.images].map(i => i.complete ? 1 : new Promise(r => { i.onload = i.onerror = r; })))"
    )
    page.wait_for_timeout(300)


def main() -> None:
    OUT.mkdir(exist_ok=True)
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="chrome")

        # PDFs
        page = browser.new_page()
        page.goto(CARD.as_uri())
        wait_ready(page)
        page.emulate_media(media="print")
        page.pdf(path=str(OUT / "Ashan-Ayya-Birthday-Card-A5.pdf"), width="148mm", height="210mm",
                 print_background=True, prefer_css_page_size=True)
        page.evaluate("document.body.classList.add('bleed')")
        page.wait_for_timeout(200)
        page.pdf(path=str(OUT / "Ashan-Ayya-Birthday-Card-A5-bleed.pdf"), width="154mm", height="216mm",
                 print_background=True, prefer_css_page_size=True)
        page.close()

        # 300 DPI PNGs
        ctx = browser.new_context(viewport={"width": 700, "height": 900}, device_scale_factor=DPI_SCALE)
        page = ctx.new_page()
        page.goto(CARD.as_uri())
        wait_ready(page)
        page.add_style_tag(content="@media screen { .page { margin: 0 !important; box-shadow: none !important; } } html,body{background:#fff}")
        page.wait_for_timeout(200)
        for i, name in enumerate(("card-front.png", "card-back.png")):
            page.locator(".page").nth(i).screenshot(path=str(OUT / name))
        ctx.close()

        # Open Graph preview image for the website
        if OG.exists():
            ctx = browser.new_context(viewport={"width": 1200, "height": 630}, device_scale_factor=1)
            page = ctx.new_page()
            page.goto(OG.as_uri())
            wait_ready(page)
            page.screenshot(path=str(ROOT / "assets" / "img" / "og.jpg"), type="jpeg", quality=88)
            ctx.close()
        browser.close()

    for f in sorted(OUT.iterdir()):
        print(f"{f.name:42s} {f.stat().st_size / 1024:8.0f} KB")

    try:
        import cv2
        import zxingcpp

        img = cv2.imread(str(OUT / "card-front.png"))
        found = [r.text for r in zxingcpp.read_barcodes(img)]
        small = cv2.resize(img, None, fx=0.35, fy=0.35, interpolation=cv2.INTER_AREA)
        found_small = [r.text for r in zxingcpp.read_barcodes(small)]
        ok = URL in found and URL in found_small
        print("QR check:", "OK" if ok else "FAILED", found, found_small)
    except ImportError:
        print("QR check skipped (pip install zxing-cpp opencv-python-headless)")


if __name__ == "__main__":
    main()
