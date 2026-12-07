"""Prepare web + print images from the original photos.

- removes the burned-in orange date stamps from the Canon shots (inpainting)
- gentle colour grading per photo
- strips all metadata (EXIF/GPS) by re-encoding pixels only
- writes assets/img/full/*.webp, assets/img/thumb/*.webp and card/img/*.jpg

Usage:  python tools/prepare_images.py   (needs Pillow, numpy, opencv-python-headless)
"""
from __future__ import annotations

import os
import sys

import cv2
import numpy as np
from PIL import Image, ImageEnhance, ImageFilter, ImageOps

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "photos")
FULL = os.path.join(ROOT, "assets", "img", "full")
THUMB = os.path.join(ROOT, "assets", "img", "thumb")
CARD = os.path.join(ROOT, "card", "img")

# id -> (source file, grading profile)
PHOTOS = {
    # New Year's Day 2016 at home
    "2016-01-family": ("Canon PowerShot A800774.JPG", "flash"),
    "2016-01-sofa": ("Canon PowerShot A800777.JPG", "flash"),
    "2016-01-cake": ("Canon PowerShot A800779.JPG", "flash"),
    "2016-01-candles": ("Canon PowerShot A800784.JPG", "flash"),
    "2016-01-first-bite": ("Canon PowerShot A800792.JPG", "flash"),
    "2016-01-cake-share": ("Canon PowerShot A800795.JPG", "flash"),
    "2016-01-giggles": ("Canon PowerShot A800797.JPG", "flash"),
    "2016-01-sweet": ("Canon PowerShot A800798.JPG", "flash"),
    # 2016 snapshots
    "2016-03-garden": ("Canon PowerShot A800821.JPG", "daylight"),
    "2016-04-green": ("Canon PowerShot A800822.JPG", "daylight"),
    "2016-04-window": ("Canon PowerShot A800823.JPG", "dim"),
    "2016-04-smart": ("Canon PowerShot A800828.JPG", "flash"),
    "2016-05-navy": ("Canon PowerShot A800855.JPG", "flash"),
    "2016-05-pink": ("Canon PowerShot A800857.JPG", "dim"),
    "2016-05-pink-2": ("Canon PowerShot A800859.JPG", "dim"),
    # Vesak 2016
    "2016-05-vesak-lanterns": ("Canon PowerShot A800861.JPG", "night"),
    "2016-05-vesak-selfie": ("Canon PowerShot A800871.JPG", "night"),
    "2016-05-vesak-duo": ("Canon PowerShot A800873.JPG", "night"),
    # Wedding 2019
    "2019-05-wedding": ("IMG_20190530_111033.jpg", "phone"),
    "2019-06-celebration": ("IMG_20190601_203941.jpg", "phone"),
    # 2020
    "2020-06-heritage": ("IMG_20200613_161057.jpg", "phone"),
    "2020-06-day-out": ("IMG_20200613_170011.jpg", "hazy"),
}

# photos also exported at print resolution for the A5 card
CARD_PHOTOS = {
    "2019-05-wedding": 2600,
    "2016-01-first-bite": 1400,
    "2019-06-celebration": 1400,
    "2020-06-day-out": 1400,
}

# Canon PowerShot date stamp always sits here (3648x2736 frames)
STAMP_BOX = (2820, 2275, 3470, 2420)  # x0, y0, x1, y1


def remove_date_stamp(img: Image.Image) -> Image.Image:
    arr = np.array(img.convert("RGB"))
    h, w = arr.shape[:2]
    if (w, h) != (3648, 2736):
        return img
    x0, y0, x1, y1 = STAMP_BOX
    roi = arr[y0:y1, x0:x1].astype(np.int16)
    r, g, b = roi[..., 0], roi[..., 1], roi[..., 2]
    orange = (r > 150) & (g > 70) & (g < 215) & (b < 120) & ((r - b) > 90) & ((g - b) > 25)
    mask = np.zeros((h, w), np.uint8)
    mask[y0:y1, x0:x1] = orange.astype(np.uint8) * 255
    # grow the mask so it also covers the dark outline around each glyph
    mask = cv2.dilate(mask, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (17, 17)))
    bgr = cv2.cvtColor(arr, cv2.COLOR_RGB2BGR)
    out = cv2.inpaint(bgr, mask, 11, cv2.INPAINT_TELEA)
    # soften the repaired patch a touch so it blends into the grain
    blur = cv2.GaussianBlur(out, (0, 0), 2.2)
    soft = cv2.GaussianBlur(mask, (0, 0), 6).astype(np.float32)[..., None] / 255.0
    out = (out * (1 - soft * 0.6) + blur * (soft * 0.6)).astype(np.uint8)
    return Image.fromarray(cv2.cvtColor(out, cv2.COLOR_BGR2RGB))


def tone_curve(img: Image.Image, shadows: float = 0.0, contrast: float = 0.0, gamma: float = 1.0) -> Image.Image:
    x = np.linspace(0, 1, 256)
    y = x ** (1 / gamma)
    y = y + shadows * y * (1 - y) ** 2 * 2.2  # lift shadows, keep highlights
    y = y + contrast * (y - 0.5) * (1 - np.abs(2 * y - 1))  # soft S-curve
    lut = np.clip(y * 255, 0, 255).astype(np.uint8).tolist()
    return img.point(lut * 3)


def warm(img: Image.Image, amount: float) -> Image.Image:
    arr = np.array(img).astype(np.float32)
    arr[..., 0] *= 1 + amount
    arr[..., 2] *= 1 - amount
    return Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8))


def clahe(img: Image.Image, clip: float) -> Image.Image:
    lab = cv2.cvtColor(np.array(img), cv2.COLOR_RGB2LAB)
    l, a, b = cv2.split(lab)
    l = cv2.createCLAHE(clipLimit=clip, tileGridSize=(8, 8)).apply(l)
    return Image.fromarray(cv2.cvtColor(cv2.merge((l, a, b)), cv2.COLOR_LAB2RGB))


def denoise(img: Image.Image, strength: int) -> Image.Image:
    bgr = cv2.cvtColor(np.array(img), cv2.COLOR_RGB2BGR)
    out = cv2.fastNlMeansDenoisingColored(bgr, None, strength, strength, 7, 21)
    return Image.fromarray(cv2.cvtColor(out, cv2.COLOR_BGR2RGB))


def grade(img: Image.Image, profile: str) -> Image.Image:
    if profile == "flash":
        img = ImageOps.autocontrast(img, cutoff=0.3)
        img = tone_curve(img, shadows=0.03, contrast=0.10, gamma=0.94)
        img = warm(img, 0.025)
        img = ImageEnhance.Color(img).enhance(1.06)
    elif profile == "daylight":
        img = ImageOps.autocontrast(img, cutoff=0.3)
        img = tone_curve(img, shadows=0.12, contrast=0.10)
        img = warm(img, 0.02)
        img = ImageEnhance.Color(img).enhance(1.08)
    elif profile == "dim":
        img = ImageOps.autocontrast(img, cutoff=0.6)
        img = tone_curve(img, shadows=0.28, contrast=0.08, gamma=1.08)
        img = warm(img, 0.02)
        img = ImageEnhance.Color(img).enhance(1.05)
    elif profile == "night":
        img = ImageOps.autocontrast(img, cutoff=0.5)
        img = tone_curve(img, shadows=0.30, contrast=0.06, gamma=1.06)
        img = ImageEnhance.Color(img).enhance(1.08)
    elif profile == "phone":
        img = tone_curve(img, shadows=0.06, contrast=0.08)
        img = warm(img, 0.018)
        img = ImageEnhance.Color(img).enhance(1.04)
    elif profile == "hazy":
        img = ImageOps.autocontrast(img, cutoff=1.5)
        img = clahe(img, 1.6)
        img = tone_curve(img, contrast=0.18, gamma=0.88)
        img = ImageEnhance.Color(img).enhance(1.18)
        img = warm(img, 0.015)
    return img


def resize(img: Image.Image, long_edge: int) -> Image.Image:
    img = img.copy()
    img.thumbnail((long_edge, long_edge), Image.LANCZOS)
    return img


def clean(img: Image.Image) -> Image.Image:
    """New image from pixels only: guarantees no EXIF/GPS/ICC baggage."""
    return Image.fromarray(np.array(img.convert("RGB")))


def main(only: list[str]) -> None:
    for d in (FULL, THUMB, CARD):
        os.makedirs(d, exist_ok=True)
    for pid, (fname, profile) in PHOTOS.items():
        if only and pid not in only:
            continue
        img = ImageOps.exif_transpose(Image.open(os.path.join(SRC, fname))).convert("RGB")
        img = remove_date_stamp(img)
        work = resize(img, 2600)
        if profile in ("dim", "night", "flash"):
            work = denoise(work, 4 if profile == "flash" else 6)
        work = grade(work, profile)
        work = clean(work)

        full = resize(work, 1600).filter(ImageFilter.UnsharpMask(radius=1.2, percent=60, threshold=2))
        full.save(os.path.join(FULL, pid + ".webp"), "WEBP", quality=80, method=6)
        thumb = resize(work, 720).filter(ImageFilter.UnsharpMask(radius=0.8, percent=50, threshold=2))
        thumb.save(os.path.join(THUMB, pid + ".webp"), "WEBP", quality=78, method=6)
        if pid in CARD_PHOTOS:
            card = resize(work, CARD_PHOTOS[pid]).filter(ImageFilter.UnsharpMask(radius=1.4, percent=55, threshold=2))
            card.save(os.path.join(CARD, pid + ".jpg"), "JPEG", quality=92, optimize=True, progressive=True)
        print(f"{pid:28s} {full.size[0]}x{full.size[1]}")


if __name__ == "__main__":
    main(sys.argv[1:])
