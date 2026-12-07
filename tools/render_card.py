"""Render the A5 card to print-ready PDFs and 300 DPI PNG previews, then check the QR.

Outputs (in print/):
  Ashan-Ayya-Birthday-Card-A5.pdf        exact A5 trim, 2 pages, 600 DPI (home printing)
  Ashan-Ayya-Birthday-Card-A5-bleed.pdf  154 x 216 mm with 3 mm bleed, 600 DPI (print shop)
  card-front.png / card-back.png         1748 x 2480 px (A5 @ 300 DPI)
Also renders assets/img/og.jpg (link preview image) from card/og.html.

Usage:  python tools/render_card.py   (needs playwright + Google Chrome; zxing-cpp optional)
"""
from __future__ import annotations

import pathlib
import tempfile

from PIL import Image
from reportlab.lib.units import mm as rl_mm
from reportlab.pdfgen import canvas as rl_canvas
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
CARD = ROOT / "card" / "card.html"
OG = ROOT / "card" / "og.html"
OUT = ROOT / "print"
URL = "https://sasindumal.github.io/happy-birthday-ashan-ayya/"

PRINT_DPI = 600
PRINT_SCALE = PRINT_DPI / 96  # CSS px -> device px
TMP = pathlib.Path(tempfile.mkdtemp(prefix="card-render-"))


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

        # Render each page in Chrome at 600 DPI, then build the PDFs from those exact pixels.
        # (Vector PDFs from Chrome keep soft shadows/blend modes as transparency groups, which
        #  macOS Preview and some printer drivers draw as grey boxes. Flattened pages print the
        #  same everywhere, and 600 DPI keeps the text razor sharp.)
        for bleed in (False, True):
            ctx = browser.new_context(viewport={"width": 800, "height": 1000}, device_scale_factor=PRINT_SCALE)
            page = ctx.new_page()
            page.goto(CARD.as_uri())
            wait_ready(page)
            page.add_style_tag(content=".page { margin: 0 !important; box-shadow: none !important; } html,body{background:#fff}")
            if bleed:
                page.evaluate("document.body.classList.add('bleed')")
            page.wait_for_timeout(300)
            w_mm, h_mm = (154, 216) if bleed else (148, 210)
            size = (round(w_mm / 25.4 * PRINT_DPI), round(h_mm / 25.4 * PRINT_DPI))
            shots = []
            for i in range(2):
                raw = TMP / f"page{i}{'-bleed' if bleed else ''}.png"
                page.locator(".page").nth(i).screenshot(path=str(raw))
                img = Image.open(raw).convert("RGB")
                if img.size != size:
                    img = img.resize(size, Image.LANCZOS)
                jpg = raw.with_suffix(".jpg")
                img.save(jpg, "JPEG", quality=95, subsampling=0, dpi=(PRINT_DPI, PRINT_DPI))
                shots.append(jpg)
                if not bleed:  # 300 DPI previews
                    img.resize((1748, 2480), Image.LANCZOS).save(OUT / ("card-front.png", "card-back.png")[i], dpi=(300, 300))
            ctx.close()
            name = "Ashan-Ayya-Birthday-Card-A5-bleed.pdf" if bleed else "Ashan-Ayya-Birthday-Card-A5.pdf"
            pdf = rl_canvas.Canvas(str(OUT / name), pagesize=(w_mm * rl_mm, h_mm * rl_mm))
            pdf.setTitle("Happy Birthday Ashan Ayya - A5 card" + (" (3 mm bleed)" if bleed else ""))
            pdf.setAuthor("Punchi Amma & family")
            for jpg in shots:
                pdf.drawImage(str(jpg), 0, 0, w_mm * rl_mm, h_mm * rl_mm)
                pdf.showPage()
            pdf.save()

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

    import re
    for pdf in sorted(OUT.glob("*.pdf")):
        boxes = re.findall(rb"/MediaBox\s*\[\s*[\d.]+\s+[\d.]+\s+([\d.]+)\s+([\d.]+)\s*\]", pdf.read_bytes())
        sizes = sorted({f"{float(w) * 25.4 / 72:.0f} x {float(h) * 25.4 / 72:.0f} mm" for w, h in boxes})
        print(f"{pdf.name}: {len(boxes)} pages, {', '.join(sizes)}")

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
