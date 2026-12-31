"""Makes her footsteps for story mode. Run it only to change them:

  uv run --with numpy --with scipy --with soundfile scripts/steps.py <folder with the recordings>

The folder holds, unpacked (all CC0, from opengameart.org): 42-snow-and-gravel-footsteps, different-steps-on-wood-stone-
leaves-gravel-and-mud and 100-cc0-sfx-2. Writes public/sounds/story/steps.m4a and src/story/city/steps.json. Needs ffmpeg.
"""
import json, subprocess, sys, tempfile
from pathlib import Path
import numpy as np, soundfile as sf
from scipy.signal import butter, fftconvolve, resample_poly, sosfilt

SR, SRC, ROOT = 44100, Path(sys.argv[1]), Path(__file__).parent.parent
rng = np.random.default_rng(3)


def load(end, pitch=1.0, low=60, high=16000):
    """One recording, mono, from where it starts to sound; `pitch` below 1 makes the walker heavier."""
    d, r = sf.read(next(SRC.rglob(f"*{end}")), always_2d=True)
    d = resample_poly(d.mean(1), SR, r) if r != SR else d.mean(1)
    d = np.interp(np.arange(0, len(d) - 1, pitch), np.arange(len(d)), d)
    d = sosfilt(butter(2, [low, high], "band", fs=SR, output="sos"), d)
    return d[max(0, np.argmax(np.abs(d) > np.abs(d).max() * 0.06) - 90) :]


def mix(*parts):
    """Each part: a sound, its loudness, and when it begins."""
    out = np.zeros(int(0.7 * SR))
    for d, loud, at in parts:
        n = min(len(d), len(out) - int(at * SR))
        out[int(at * SR) : int(at * SR) + n] += d[:n] / np.sqrt((d[: SR // 5] ** 2).mean()) * loud
    return out


def street(d):
    """The short echo between houses."""
    n = int(0.35 * SR)
    room = sosfilt(butter(2, [250, 2200], "band", fs=SR, output="sos"), rng.normal(size=n)) * np.exp(-np.arange(n) / SR * 14)
    return d + fftconvolve(d, room / np.sqrt((room**2).sum()))[: len(d)] * 0.16


snow = [mix((load(f"covered_gravel_{k:02}.flac", 0.94, 90, 4200), 1, 0)) for k in (1, 2, 3, 5, 6, 7, 8, 9)]
stone = [
    street(
        mix(
            (load(f"wood_{heel:02}.ogg", 0.9, 50, 500), 0.55, 0),  # the heel
            (load(sole, pitch, 180, 2400), 1, 0.012),
            (load(f"wet_{wet:02}.ogg", 0.85, 300, 3000), 0.22, 0.03),  # the street is wet
        )
    )
    for heel, sole, pitch, wet in (
        (1, "stone01.ogg", 0.86, 1), (2, "footstep_01.ogg", 0.8, 2), (4, "stone01.ogg", 0.94, 3), (1, "footstep_02.ogg", 0.78, 2),
        (2, "stone01.ogg", 0.8, 3), (4, "footstep_01.ogg", 0.88, 1), (2, "footstep_02.ogg", 0.86, 1), (1, "stone01.ogg", 0.9, 2),
    )
]  # fmt: skip
out, at, sec = [], {}, 0.6
for name, takes, loud in (("snow", snow, 0.032), ("stone", stone, 0.026)):
    for i, d in enumerate(takes):
        d = d[: int(sec * SR)].copy()
        d *= loud / np.sqrt((d[: SR // 4] ** 2).mean())
        d = np.tanh(d / 0.2) * 0.2  # no single click stands out
        d[-SR // 5 :] *= np.linspace(1, 0, SR // 5)
        at[f"{name}{i}"] = [round(sum(map(len, out)) / SR + 0.1, 3), sec]
        out.append(np.concatenate([np.zeros(SR // 10), d, np.zeros(SR // 10)]))
x = np.concatenate(out)
assert len(at) == 16 and np.isfinite(x).all() and 0.05 < np.abs(x).max() < 0.25, np.abs(x).max()
with tempfile.NamedTemporaryFile(suffix=".wav") as t:
    sf.write(t.name, x, SR, subtype="PCM_24")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", t.name, "-ac", "1", "-c:a", "aac", "-b:a", "96k", ROOT / "public/sounds/story/steps.m4a"], check=True)
(ROOT / "src/story/city/steps.json").write_text(json.dumps(at) + "\n")
print(len(at), "steps,", round(len(x) / SR, 1), "s, peak", round(float(np.abs(x).max()), 3))
