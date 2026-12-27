"""Speaks the lines of the film (src/story/city/film.json) with Qwen3-TTS, an open voice model (Apache-2.0) that runs on this computer.

  python scripts/voices.py <folder for the lines> [seed ...]     needs: pip install qwen-tts faster-whisper soundfile, and a graphics card

Every voice is described in words. One character says all their lines in one breath, so it stays one person; the take
is then cut where it falls silent. Several seeds give several takes, each written to its own folder with what a
speech recogniser understood: listen, and copy the best into the folder of scripts/score.py.
"""
import json, re, sys
from pathlib import Path
import numpy as np, soundfile as sf, torch
from faster_whisper import WhisperModel
from qwen_tts import Qwen3TTSModel

LINES = json.loads((Path(__file__).parent.parent / "src/story/city/film.json").read_text())
CAST = {
    "Raven": "A woman of about thirty, a film actress telling the story of something she loves and has lost. Low, warm, slightly husky "
    "alto, close to the microphone. Natural, unhurried, with real breaths and small pauses. Quiet and intimate at first, "
    "then shaken, at the end calm and determined. Never cheerful, never like an advertisement or an announcer.",
    "Owl": "A very old man, a wise British stage actor. Deep, gravelly, dry voice with a little breath in it. Slow, grave and kind, "
    "like a grandfather who has seen this happen before. Natural speech, not theatrical, not an announcer.",
    "Student": "A young male student of about nineteen, tired, late at night, talking to himself while he types. Casual, careless, "
    "a bit amused, mumbling slightly. Natural and offhand.",
}
out, seeds = Path(sys.argv[1]), [int(s) for s in sys.argv[2:]] or [1]
model = Qwen3TTSModel.from_pretrained("Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign", device_map="cuda:0", dtype=torch.bfloat16)
ear = WhisperModel("small.en", device="cpu", compute_type="int8")
plain = lambda s: re.sub(r"[^a-z ]", "", s.lower().replace("’", "").replace("'", "")).split()


def cut(x, rate, texts):
    """Finds where each line begins and ends, by the words that were heard."""
    words = [w for s in ear.transcribe(x_for_ear(x, rate), word_timestamps=True)[0] for w in s.words]
    parts, at = [], 0
    for t in texts:
        n = len(plain(t))
        took = words[at : at + n]
        if not took:
            return None, words
        parts.append((took[0].start, took[-1].end))
        at += n
    return parts, words


def x_for_ear(x, rate):
    n = int(len(x) * 16000 / rate)
    return np.interp(np.linspace(0, len(x) - 1, n), np.arange(len(x)), x).astype(np.float32)


for seed in seeds:
    for who, voice in CAST.items():
        mine = [(i, l["text"]) for i, l in enumerate(LINES) if l["who"] == who]
        torch.manual_seed(seed)
        wavs, rate = model.generate_voice_design(
            text=" ... ".join(t.replace("’", "'") for _, t in mine), instruct=voice, language="English", max_new_tokens=1600
        )
        x = np.asarray(wavs[0], dtype=np.float32)
        folder = out / f"take{seed}"
        folder.mkdir(parents=True, exist_ok=True)
        sf.write(folder / f"{who}.wav", x, rate)
        parts, words = cut(x, rate, [t for _, t in mine])
        said, meant = plain(" ".join(w.word for w in words)), plain(" ".join(t for _, t in mine))
        print(f"take {seed} {who}: {len(x) / rate:.1f}s", "word for word" if said == meant else f"HEARD {' '.join(said)}", flush=True)
        if said != meant:
            continue
        level = np.sqrt(np.convolve(x**2, np.ones(rate // 50) / (rate // 50), "same"))
        for n, (i, t) in enumerate(mine):
            # cut in the quietest moment between two lines
            lo = 0 if n == 0 else edge
            if n + 1 < len(mine):
                a, b = int(parts[n][1] * rate) - rate // 10, int(parts[n + 1][0] * rate) + rate // 10
                edge = a + int(np.argmin(level[a:b]))
            else:
                edge = len(x)
            y = x[lo:edge]
            loud = np.flatnonzero(level[lo:edge] > level.max() * 0.03)
            y = y[max(0, loud[0] - rate // 40) : loud[-1] + rate // 8].copy()
            f = rate // 100
            y[:f] *= np.linspace(0, 1, f)
            y[-f * 4 :] *= np.linspace(1, 0, f * 4)
            sf.write(folder / f"voice-{i:02}.wav", y, rate)
            print(f"   {i} {len(y) / rate:.2f}s  {t}", flush=True)
