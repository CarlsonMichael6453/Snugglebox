#!/usr/bin/env python3
"""Home-screen icons and the link-preview picture for the web build.

Writes into public/, which Expo copies to the site as it is:
  icon-192.png, icon-512.png   for the web manifest (Android home screen)
  apple-touch-icon.png         for an iPhone home screen
  social-card.png              the picture shown when the link is shared

Needs Pillow. The card looks best with the game's own fonts, which are in
node_modules after `npm install`; without them it falls back to a plain font.
"""

from __future__ import annotations

import os
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "public"
ART = ROOT / "assets" / "creatures"

BG = (251, 246, 238)
INK = (106, 70, 50)
INK_SOFT = (141, 107, 85)
CORAL_DEEP = (196, 91, 116)
CARD = (255, 252, 248)
LINE = (234, 220, 203)

# The pals on the card, front row first.
CARD_PALS = [
    "legendary/goldie-dragonling-1",
    "epic/fennix-1",
    "rare/bubbles-the-axolotl-1",
    "common/toastie-1",
    "rare/teacup-owl-1",
    "common/waddlebean-1",
]


def font(family: str, file: str, size: int) -> ImageFont.ImageFont:
    # SNUGGLEBOX_FONTS can point at a folder that holds the .ttf files directly.
    folder = os.environ.get("SNUGGLEBOX_FONTS")
    weight = file.split("_")[1].split(".")[0]
    path = Path(folder) / file if folder else ROOT / "node_modules" / "@expo-google-fonts" / family / weight / file
    try:
        return ImageFont.truetype(str(path), size)
    except OSError:
        return ImageFont.load_default(size)


def icons() -> None:
    icon = Image.open(ROOT / "assets" / "icon.png").convert("RGB")
    for name, size in (("icon-192.png", 192), ("icon-512.png", 512), ("apple-touch-icon.png", 180)):
        icon.resize((size, size), Image.LANCZOS).save(OUT / name, optimize=True)
        print(f"public/{name}")


def tile(name: str, size: int) -> Image.Image:
    """One pal as a rounded card with a cream border."""
    art = Image.open(ART / f"{name}.webp").convert("RGB").resize((size, size), Image.LANCZOS)
    border = max(6, size // 26)
    full = size + border * 2
    card = Image.new("RGBA", (full, full), (0, 0, 0, 0))
    ImageDraw.Draw(card).rounded_rectangle((0, 0, full - 1, full - 1), radius=full // 6, fill=CARD + (255,))
    mask = Image.new("L", (size, size), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, size - 1, size - 1), radius=size // 7, fill=255)
    card.paste(art, (border, border), mask)
    return card


def social_card() -> None:
    width, height = 1200, 630
    card = Image.new("RGB", (width, height), BG)
    draw = ImageDraw.Draw(card)
    draw.rounded_rectangle((24, 24, width - 24, height - 24), radius=44, outline=LINE, width=4)

    # Six pals in two rows on the right, tilted a little like cards on a table.
    spots = [(676, 118, -5), (846, 104, 3), (1010, 130, -3), (690, 326, 4), (856, 342, -4), (1016, 318, 5)]
    for name, (x, y, turn) in zip(CARD_PALS, spots):
        pal = tile(name, 150).rotate(turn, resample=Image.BICUBIC, expand=True)
        shadow = Image.new("RGBA", pal.size, (0, 0, 0, 0))
        shadow.paste((120, 72, 42, 50), (0, 0), pal.split()[3])
        card.paste(shadow, (x + 4, y + 8), shadow)
        card.paste(pal, (x, y), pal)

    draw.text((80, 150), "Snugglebox", font=font("fredoka", "Fredoka_700Bold.ttf", 104), fill=INK)
    draw.text((84, 290), "A little box. A new friend.", font=font("nunito", "Nunito_800ExtraBold.ttf", 40), fill=CORAL_DEEP)
    draw.text((84, 356), "Open mystery boxes and", font=font("nunito", "Nunito_700Bold.ttf", 34), fill=INK_SOFT)
    draw.text((84, 400), "collect 29 cuddly pals.", font=font("nunito", "Nunito_700Bold.ttf", 34), fill=INK_SOFT)
    card.save(OUT / "social-card.png", optimize=True)
    print("public/social-card.png")


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    icons()
    social_card()


if __name__ == "__main__":
    main()
