#!/usr/bin/env python3
"""Build dex silhouettes from the real creature webps.

The pack art sits on a peach studio backdrop that is a soft gradient, lighter
toward the floor. A fixed colour test misses the light part of that gradient
and leaves square blocks around the friend, so this script first learns each
picture's own backdrop from its border, then knocks out everything that
matches it and is connected to the edge. Near-white fur stays in the shape
because it is not connected to the edge.
"""

from __future__ import annotations

from collections import deque
from pathlib import Path

from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[1] / "assets" / "creatures"
SIL = ROOT / "silhouettes"
TINT = (186, 158, 136)

# How far a pixel may sit from the learned backdrop and still count as backdrop.
BACKDROP_TOLERANCE = 9
# Border ring used to learn the backdrop, as a share of the picture's short side.
RING = 0.04
# Loose bits smaller than this share of the picture are dust, not the friend.
SPECK = 0.004
# Size of the closing pass, in pixels (odd). Bridges cracks up to about this wide.
CLOSE = 13


def solve(matrix: list[list[float]], vector: list[float]) -> list[float]:
    """Gaussian elimination with pivoting for the small least-squares system."""
    size = len(vector)
    rows = [matrix[i][:] + [vector[i]] for i in range(size)]
    for col in range(size):
        pivot = max(range(col, size), key=lambda r: abs(rows[r][col]))
        rows[col], rows[pivot] = rows[pivot], rows[col]
        if abs(rows[col][col]) < 1e-12:
            continue
        for r in range(col + 1, size):
            factor = rows[r][col] / rows[col][col]
            for c in range(col, size + 1):
                rows[r][c] -= factor * rows[col][c]
    out = [0.0] * size
    for r in range(size - 1, -1, -1):
        if abs(rows[r][r]) < 1e-12:
            continue
        total = rows[r][size] - sum(rows[r][c] * out[c] for c in range(r + 1, size))
        out[r] = total / rows[r][r]
    return out


def terms(u: float, v: float) -> tuple[float, ...]:
    return (1.0, u, v, u * u, v * v, u * v)


def fit(samples: list[tuple[float, float, tuple[int, int, int]]]) -> list[list[float]]:
    """Least-squares quadratic surface per colour channel."""
    count = len(terms(0, 0))
    gram = [[0.0] * count for _ in range(count)]
    rhs = [[0.0] * count for _ in range(3)]
    for u, v, colour in samples:
        t = terms(u, v)
        for i in range(count):
            for j in range(count):
                gram[i][j] += t[i] * t[j]
            for channel in range(3):
                rhs[channel][i] += t[i] * colour[channel]
    return [solve(gram, rhs[channel]) for channel in range(3)]


def learn_backdrop(image: Image.Image) -> list[list[float]]:
    width, height = image.size
    pixels = image.load()
    ring = max(4, int(min(width, height) * RING))
    samples = []
    for y in range(0, height, 2):
        for x in range(0, width, 2):
            if x < ring or x >= width - ring or y < ring or y >= height - ring:
                samples.append((x / width, y / height, pixels[x, y][:3]))
    model = fit(samples)
    # Drop border samples that are not backdrop (a glow or a shadow touching the edge) and fit again.
    for _ in range(2):
        kept = []
        for u, v, colour in samples:
            t = terms(u, v)
            miss = max(abs(colour[c] - sum(k * w for k, w in zip(model[c], t))) for c in range(3))
            if miss <= BACKDROP_TOLERANCE:
                kept.append((u, v, colour))
        if len(kept) < len(samples) * 0.35:
            break
        model = fit(kept)
    return model


def knock_out(image: Image.Image) -> Image.Image:
    """Returns an L mask: 255 where the friend is, 0 where the backdrop was."""
    image = image.convert("RGB")
    width, height = image.size
    pixels = image.load()
    model = learn_backdrop(image)

    backdrop = bytearray(width * height)
    for y in range(height):
        v = y / height
        for x in range(width):
            t = terms(x / width, v)
            red, green, blue = pixels[x, y]
            if (
                abs(red - sum(k * w for k, w in zip(model[0], t))) <= BACKDROP_TOLERANCE
                and abs(green - sum(k * w for k, w in zip(model[1], t))) <= BACKDROP_TOLERANCE
                and abs(blue - sum(k * w for k, w in zip(model[2], t))) <= BACKDROP_TOLERANCE
            ):
                backdrop[y * width + x] = 1

    # Flood the backdrop in from the edges, so pale fur inside the friend is kept.
    outside = bytearray(width * height)
    queue: deque[int] = deque()

    def push(index: int) -> None:
        if backdrop[index] and not outside[index]:
            outside[index] = 1
            queue.append(index)

    for x in range(width):
        push(x)
        push((height - 1) * width + x)
    for y in range(height):
        push(y * width)
        push(y * width + width - 1)
    while queue:
        index = queue.popleft()
        x = index % width
        if x > 0:
            push(index - 1)
        if x < width - 1:
            push(index + 1)
        if index >= width:
            push(index - width)
        if index < (height - 1) * width:
            push(index + width)

    mask = Image.frombytes("L", (width, height), bytes(0 if flag else 255 for flag in outside))
    # Round off single-pixel noise along the outline.
    mask = mask.filter(ImageFilter.MedianFilter(5))
    # Close thin cracks where pale fur meets the pale backdrop, then fill any hole left inside.
    mask = mask.filter(ImageFilter.MaxFilter(CLOSE)).filter(ImageFilter.MinFilter(CLOSE))
    return drop_specks(fill_holes(mask))


def fill_holes(mask: Image.Image) -> Image.Image:
    """Anything empty that cannot be reached from the picture's edge is inside the friend."""
    width, height = mask.size
    data = bytearray(mask.tobytes())
    reached = bytearray(width * height)
    queue: deque[int] = deque()

    def push(index: int) -> None:
        if not data[index] and not reached[index]:
            reached[index] = 1
            queue.append(index)

    for x in range(width):
        push(x)
        push((height - 1) * width + x)
    for y in range(height):
        push(y * width)
        push(y * width + width - 1)
    while queue:
        index = queue.popleft()
        x = index % width
        if x > 0:
            push(index - 1)
        if x < width - 1:
            push(index + 1)
        if index >= width:
            push(index - width)
        if index < (height - 1) * width:
            push(index + width)
    return Image.frombytes("L", (width, height), bytes(0 if flag else 255 for flag in reached))


def drop_specks(mask: Image.Image) -> Image.Image:
    """Keeps the friend and anything sizeable beside it; removes loose dust."""
    width, height = mask.size
    data = bytearray(mask.tobytes())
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
        floor = max(width * height * SPECK, max(sizes) * 0.04)
        for index, current in enumerate(label):
            if current and sizes[current] < floor:
                data[index] = 0
    return Image.frombytes("L", (width, height), bytes(data))


def silhouette(path: Path) -> Image.Image:
    mask = knock_out(Image.open(path))
    # A light blur gives the outline a soft edge instead of stair steps.
    mask = mask.filter(ImageFilter.GaussianBlur(1.1))
    solid = Image.new("RGBA", mask.size, TINT + (255,))
    solid.putalpha(mask)
    return solid


def main() -> None:
    SIL.mkdir(exist_ok=True)
    for path in sorted(ROOT.rglob("*.webp")):
        if "silhouettes" in path.parts:
            continue
        if path.parent.name == "mochi-colors":
            if path.name == "vanilla-mochi.webp":
                silhouette(path).save(SIL / "mochi.webp", "WEBP", quality=82, method=4)
            continue
        silhouette(path).save(SIL / path.name, "WEBP", quality=82, method=4)
        print(path.name)


if __name__ == "__main__":
    main()
