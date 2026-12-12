#!/usr/bin/env python3
"""Soft little tones for box taps, pops, and reveals, plus the lullaby.

The short sounds are written straight to assets/sounds as WAV files.
The lullaby is longer, so it is shipped as an MP3. That step needs ffmpeg
on the PATH; without it the script leaves lullaby.mp3 as it is and says so.
"""

from __future__ import annotations

import math
import random
import shutil
import struct
import subprocess
import tempfile
import wave
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "assets" / "sounds"
SR = 22050


def tone(freq: float, dur: float, vol: float = 0.25, decay: float = 6.0, harm: float = 0.0) -> list[float]:
    n = int(SR * dur)
    data = []
    for i in range(n):
        t = i / SR
        attack = min(1.0, i / 30)
        env = math.exp(-decay * t) * attack
        sample = math.sin(2 * math.pi * freq * t)
        if harm:
            sample += harm * math.sin(2 * math.pi * freq * 2 * t)
        data.append(sample * vol * env)
    return data


def noise(dur: float, vol: float = 0.08) -> list[float]:
    rng = random.Random(3)
    n = int(SR * dur)
    data = []
    for i in range(n):
        t = i / SR
        env = math.exp(-10 * t) * min(1.0, i / 20)
        data.append((rng.random() * 2 - 1) * vol * env)
    return data


def mix(*tracks: list[float]) -> list[float]:
    length = max(len(t) for t in tracks)
    out = [0.0] * length
    for track in tracks:
        for i, sample in enumerate(track):
            out[i] += sample
    peak = max(1e-6, max(abs(s) for s in out))
    if peak > 0.95:
        scale = 0.95 / peak
        out = [s * scale for s in out]
    return out


def write_wav(path: Path, samples: list[float]) -> None:
    with wave.open(str(path), "w") as handle:
        handle.setnchannels(1)
        handle.setsampwidth(2)
        handle.setframerate(SR)
        frames = b"".join(struct.pack("<h", int(max(-1, min(1, s)) * 32767)) for s in samples)
        handle.writeframes(frames)


def save(name: str, samples: list[float]) -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    path = OUT / f"{name}.wav"
    write_wav(path, samples)
    print(path.relative_to(ROOT))


def sequence(notes: list[tuple[float, float, float]], gap: float = 0.02) -> list[float]:
    out: list[float] = []
    for freq, dur, vol in notes:
        out.extend(tone(freq, dur, vol=vol, decay=7, harm=0.15))
        out.extend([0.0] * int(SR * gap))
    return out


def glide(f0: float, f1: float, dur: float, vol: float = 0.2, harm: float = 0.12) -> list[float]:
    """A soft slide from one pitch up to another, for the snuggle coo."""
    n = int(SR * dur)
    data = []
    phase = 0.0
    for i in range(n):
        x = i / max(1, n - 1)
        freq = f0 + (f1 - f0) * (x * x * (3 - 2 * x))
        phase += 2 * math.pi * freq / SR
        env = math.sin(math.pi * x) ** 0.8
        data.append((math.sin(phase) + harm * math.sin(2 * phase)) * vol * env)
    return data


def bell(freq: float, dur: float, vol: float, decay: float = 2.6) -> list[float]:
    """One music-box note: a clear tone with a little shimmer that rings out."""
    n = int(SR * dur)
    data = []
    for i in range(n):
        t = i / SR
        attack = min(1.0, i / 40)
        sample = math.sin(2 * math.pi * freq * t)
        sample += 0.28 * math.sin(2 * math.pi * freq * 2 * t) * math.exp(-3 * t)
        sample += 0.10 * math.sin(2 * math.pi * freq * 3.01 * t) * math.exp(-6 * t)
        data.append(sample * vol * math.exp(-decay * t) * attack)
    return data


# Note names to pitches, for the lullaby below.
PITCH = {
    "C3": 130.81, "F3": 174.61, "G3": 196.00, "A3": 220.00, "B3": 246.94,
    "C4": 261.63, "D4": 293.66, "E4": 329.63, "F4": 349.23, "G4": 392.00, "A4": 440.00, "B4": 493.88,
    "C5": 523.25, "D5": 587.33, "E5": 659.25, "F5": 698.46, "G5": 783.99, "A5": 880.00, "B5": 987.77,
    "C6": 1046.50,
}

BEAT = 0.75  # seconds, so 80 beats a minute
BAR = 3 * BEAT  # the lullaby is a slow waltz

# (bar, beat in the bar, note, beats it is held). Eight bars, then it loops.
LULLABY_TUNE = [
    (0, 0, "G5", 2), (0, 2, "E5", 1),
    (1, 0, "A5", 2), (1, 2, "E5", 1),
    (2, 0, "F5", 1), (2, 1, "A5", 1), (2, 2, "C6", 1),
    (3, 0, "B5", 2), (3, 2, "G5", 1),
    (4, 0, "G5", 1), (4, 1, "E5", 1), (4, 2, "C5", 1),
    (5, 0, "E5", 2), (5, 2, "A5", 1),
    (6, 0, "A5", 1), (6, 1, "F5", 1), (6, 2, "D5", 1),
    (7, 0, "C5", 3),
]

# One broken chord under each bar: low note, then two higher ones.
LULLABY_CHORDS = [
    ("C4", "E4", "G4"),
    ("A3", "C4", "E4"),
    ("F3", "A3", "C4"),
    ("G3", "B3", "D4"),
    ("C4", "E4", "G4"),
    ("A3", "C4", "E4"),
    ("F3", "A3", "G3"),
    ("C3", "G3", "E4"),
]


def lullaby() -> list[float]:
    """About 18 seconds of music box. The last bar rings out to silence, so the loop point is quiet."""
    total = int(SR * BAR * 8)
    out = [0.0] * total

    def place(start: float, samples: list[float]) -> None:
        offset = int(SR * start)
        for i, sample in enumerate(samples):
            if offset + i >= total:
                break
            out[offset + i] += sample

    for bar, beat, note, held in LULLABY_TUNE:
        place(bar * BAR + beat * BEAT, bell(PITCH[note], held * BEAT + 1.6, vol=0.30))
    for bar, chord in enumerate(LULLABY_CHORDS):
        # The last chord is rolled quickly, so it has time to ring out before the loop.
        spread = 0.5 if bar == len(LULLABY_CHORDS) - 1 else 1.0
        for step, note in enumerate(chord):
            place(bar * BAR + step * spread * BEAT, bell(PITCH[note], 2.4, vol=0.13, decay=2.2))

    # Fade the last third of a second so the end is truly silent.
    fade = int(SR * 0.35)
    for i in range(fade):
        out[total - fade + i] *= 1 - i / fade
    peak = max(1e-6, max(abs(s) for s in out))
    scale = 0.7 / peak
    return [s * scale for s in out]


def save_music(name: str, samples: list[float]) -> None:
    """Writes the lullaby as an MP3 through ffmpeg, to keep the download small."""
    path = OUT / f"{name}.mp3"
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        print(f"ffmpeg not found, so {path.relative_to(ROOT)} was left as it is")
        return
    OUT.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as folder:
        source = Path(folder) / f"{name}.wav"
        write_wav(source, samples)
        subprocess.run(
            [ffmpeg, "-y", "-loglevel", "error", "-i", str(source), "-ac", "1", "-ar", "44100",
             "-c:a", "libmp3lame", "-b:a", "64k", "-map_metadata", "-1", "-fflags", "+bitexact", str(path)],
            check=True,
        )
    print(path.relative_to(ROOT))


def main() -> None:
    save("tap", tone(740, 0.07, vol=0.18, decay=18))
    save("shake", mix(noise(0.28, 0.12), tone(180, 0.28, vol=0.08, decay=8)))
    save("pop", mix(tone(320, 0.12, vol=0.2, decay=10), tone(640, 0.16, vol=0.22, decay=8)))
    save("common", sequence([(523, 0.12, 0.2), (659, 0.18, 0.2)]))
    save("rare", sequence([(523, 0.1, 0.2), (659, 0.1, 0.2), (784, 0.2, 0.22)]))
    save("epic", sequence([(523, 0.09, 0.2), (659, 0.09, 0.2), (784, 0.09, 0.22), (1046, 0.24, 0.24)]))
    save("legendary", sequence([(523, 0.1, 0.2), (659, 0.1, 0.22), (784, 0.1, 0.22), (1046, 0.12, 0.24), (1318, 0.32, 0.22)]))
    save("dupe", sequence([(988, 0.08, 0.18), (1318, 0.16, 0.2)], gap=0.01))
    save("sparkle", sequence([(659, 0.1, 0.18), (880, 0.1, 0.2), (1174, 0.22, 0.2)]))
    save("ui", tone(880, 0.05, vol=0.12, decay=22))
    save("snuggle", glide(370, 554, 0.26, vol=0.2) + [0.0] * int(SR * 0.02) + tone(740, 0.14, vol=0.1, decay=10, harm=0.1))
    save_music("lullaby", lullaby())


if __name__ == "__main__":
    main()
