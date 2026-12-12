#!/usr/bin/env python3
"""The pal sprites and locked silhouettes are transparent cutouts, not peach squares."""

from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1] / "assets" / "creatures"
SPRITES = [path for path in ROOT.rglob("*.webp") if "silhouettes" not in path.parts]
assert len(SPRITES) == 96, len(SPRITES)

def corner_clear(path: Path) -> None:
    image = Image.open(path).convert("RGBA")
    alpha = image.getchannel("A")
    width, height = image.size
    for point in ((1, 1), (width - 2, 1), (1, height - 2), (width - 2, height - 2)):
        assert alpha.getpixel(point) < 12, f"{path.name} corner {point} is still opaque"
    assert max(alpha.getdata()) > 200, f"{path.name} has no solid pixels"

for path in SPRITES:
    corner_clear(path)

for name in (
    "sorbet-mango.webp",
    "sorbet-matcha.webp",
    "sorbet-berry.webp",
    "bubbles-gold.webp",
    "bubbles-blue.webp",
    "bubbles-galaxy.webp",
    "toastie-cinnamon.webp",
    "toastie-toasted.webp",
    "marsh-mellow-strawberry.webp",
    "marsh-mellow-smore.webp",
):
    corner_clear(next(path for path in SPRITES if path.name == name))

for name in ("mochi.webp", "roly-seal-1.webp", "toastie-2.webp", "nebby-1.webp", "marsh-mellow-1.webp"):
    corner_clear(ROOT / "silhouettes" / name)

print("cutouts ok", len(SPRITES))
