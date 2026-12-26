"""Speaks the lines of the film (src/story/city/film.json) with Kokoro, an open voice model (Apache-2.0) that runs on this computer.

  uv run --python 3.12 --with kokoro-onnx --with soundfile scripts/voices.py <folder with kokoro-v1.0.onnx and voices-v1.0.bin> <folder for the lines>

The model: https://github.com/thewh1teagle/kokoro-onnx/releases. Then run scripts/score.py, which mixes the lines into the music.
"""
import json, sys
from pathlib import Path
import soundfile as sf
from kokoro_onnx import Kokoro

LINES = json.loads((Path(__file__).parent.parent / "src/story/city/film.json").read_text())
CAST = {"Raven": ("af_heart", 0.92, "en-us"), "Owl": ("bm_george", 0.86, "en-gb"), "Someone": ("am_puck", 1.0, "en-us")}
model, out = Path(sys.argv[1]), Path(sys.argv[2])
k = Kokoro(str(model / "kokoro-v1.0.onnx"), str(model / "voices-v1.0.bin"))
for i, l in enumerate(LINES):
    voice, speed, lang = CAST[l["who"]]
    x, rate = k.create(l["text"].replace("’", "'"), voice=voice, speed=speed, lang=lang)
    sf.write(out / f"voice-{i:02}.wav", x, rate)
    print(i, l["who"], round(len(x) / rate, 2), l["text"])
