#!/usr/bin/env python3
"""Cut the mini-set variant photos into transparent WebP pals.

Uses BRIA RMBG so cream and white fur stay solid, then drops loose specks
and sits the feet near the bottom of the frame.
"""

from __future__ import annotations

from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image
from rembg import new_session, remove

ROOT = Path(__file__).resolve().parents[1]
SRC = Path("/cursor/stores/bot/snugglebox/variants")
OUT = {
    "sorbet-mango.jpg": ROOT / "assets/creatures/rare/sorbet-mango.webp",
    "sorbet-matcha.jpg": ROOT / "assets/creatures/rare/sorbet-matcha.webp",
    "sorbet-berry.jpg": ROOT / "assets/creatures/rare/sorbet-berry.webp",
    "bubbles-gold.jpg": ROOT / "assets/creatures/rare/bubbles-gold.webp",
    "bubbles-blue.jpg": ROOT / "assets/creatures/rare/bubbles-blue.webp",
    "bubbles-galaxy.jpg": ROOT / "assets/creatures/rare/bubbles-galaxy.webp",
    "toastie-cinnamon.jpg": ROOT / "assets/creatures/common/toastie-cinnamon.webp",
    "toastie-toasted.jpg": ROOT / "assets/creatures/common/toastie-toasted.webp",
    "fluffmallow-strawberry.jpg": ROOT / "assets/creatures/rare/marsh-mellow-strawberry.webp",
    "fluffmallow-smore.jpg": ROOT / "assets/creatures/rare/marsh-mellow-smore.webp",
}


def drop_specks(alpha: Image.Image) -> Image.Image:
    width, height = alpha.size
    data = bytearray(255 if value > 24 else 0 for value in alpha.tobytes())
    label = [0] * (width * height)
    sizes = [0]
    for start in range(width * height):
        if not data[start] or label[start]:
            continue
        current = len(sizes)
        sizes.append(0)
        label[start] = current
        queue = deque([start])
        while queue:
            index = queue.popleft()
            sizes[current] += 1
            x = index % width
            for step, ok in ((-1, x > 0), (1, x < width - 1), (-width, index >= width), (width, index < (height - 1) * width)):
                if not ok:
                    continue
                neighbour = index + step
                if data[neighbour] and not label[neighbour]:
                    label[neighbour] = current
                    queue.append(neighbour)
    if len(sizes) > 1:
        floor = max(width * height * 0.004, max(sizes) * 0.04)
        for index, current in enumerate(label):
            if current and sizes[current] < floor:
                data[index] = 0
    return Image.frombytes("L", (width, height), bytes(data))


def ground(image: Image.Image) -> Image.Image:
    arr = np.asarray(image)
    alpha = arr[:, :, 3]
    ys, xs = np.where(alpha > 18)
    if len(ys) == 0:
        return image
    y0, y1 = int(ys.min()), int(ys.max())
    x0, x1 = int(xs.min()), int(xs.max())
    crop = image.crop((x0, y0, x1 + 1, y1 + 1))
    cw, ch = crop.size
    width, height = 512, 512
    margin_b = max(6, height // 64)
    margin_x = max(10, width // 28)
    margin_t = max(12, height // 18)
    scale = min((width - margin_x * 2) / cw, (height - margin_b - margin_t) / ch, 1.08)
    nw = max(1, int(round(cw * scale)))
    nh = max(1, int(round(ch * scale)))
    if (nw, nh) != (cw, ch):
        crop = crop.resize((nw, nh), Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    canvas.paste(crop, ((width - nw) // 2, height - margin_b - nh), crop)
    return canvas


def main() -> None:
    session = new_session("bria-rmbg")
    for name, dest in OUT.items():
        source = Image.open(SRC / name).convert("RGB")
        cut = remove(source, session=session).convert("RGBA")
        rgb = np.array(cut)
        alpha = drop_specks(Image.fromarray(rgb[:, :, 3], "L"))
        rgb[:, :, 3] = np.array(alpha)
        image = ground(Image.fromarray(rgb, "RGBA"))
        dest.parent.mkdir(parents=True, exist_ok=True)
        image.save(dest, "WEBP", quality=90, method=4)
        corner = image.getchannel("A").getpixel((2, 2))
        print(dest.name, image.size, "corner", corner)
    print("variants", len(OUT))


if __name__ == "__main__":
    main()
