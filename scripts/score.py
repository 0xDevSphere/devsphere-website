"""Renders the music of story mode from recorded instruments. Run it only to change the music:

  uv run --with numpy --with scipy --with soundfile scripts/score.py <folder with the samples>

Samples: VSCO 2 Community Edition (CC0), https://github.com/sgossner/VSCO-2-CE. Each file is saved in the folder
with its path as the name, "/" written as "__". The spoken lines (scripts/voices.py) lie in the same folder,
and the steps by Fantozzi (CC0), https://opengameart.org/content/fantozzis-footsteps-grasssand-stone, as .wav.
Writes public/sounds/story/. Needs ffmpeg.
"""
import json, re, subprocess, sys, tempfile
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import numpy as np, soundfile as sf
from scipy.signal import butter, fftconvolve, resample_poly, sosfilt

SR = 44100
BEAT = 60 / 72
BAR = 4 * BEAT
SRC, OUT = Path(sys.argv[1]), Path(__file__).parent.parent / "public/sounds/story"
FILM = Path(__file__).parent.parent / "src/story/city/film.json"
N = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}


def midi(s):
    m = re.fullmatch(r"([A-G])([#b]?)(-?\d)", s)
    return N[m[1]] + {"#": 1, "b": -1, "": 0}[m[2]] + 12 * (int(m[3]) + 1)


# instrument: files, loudness, place from left -1 to right 1, share sent to the hall
INSTR = {
    "piano": (r"Upright Nr1__UR1_([A-G]#?\d)_(?:p|mp|mf|f)_", 0.20, -0.15, 0.30),
    "harp": (r"KSHarp_([A-G]#?\d)_", 0.20, 0.35, 0.40),
    "flute": (r"Flute__susvib.*_([A-G]#?\d)_v1", 0.115, 0.10, 0.45),
    "oboe": (r"Oboe_Vib_([A-G]#?\d)_v1", 0.10, 0.22, 0.45),
    "horn": (r"MOHorn_sus_([A-G]#?\d)_v1", 0.12, -0.35, 0.55),
    "violins": (r"VlnEns_susVib_([A-G]#?\d)_v1", 0.10, -0.40, 0.45),
    "violas": (r"ViolaEns_susvib_([A-G]#?\d)_v1", 0.10, 0.15, 0.42),
    "cellos": (r"susvib__susvib_([A-G]#?\d)_v1", 0.13, 0.38, 0.38),
    "bass": (r"BKCtbss_SusVib_([A-G]#?\d)_v1", 0.13, 0.45, 0.25),
    "bassP": (r"BKCtbss_Pizz_([A-G]#?\d)_v1", 0.24, 0.40, 0.22),
    "celloP": (r"pizzT_([A-G]#?\d)_v1", 0.22, 0.30, 0.35),
    "violaT": (r"Violas_trem_([A-G]#?\d)_v1", 0.09, 0.0, 0.5),
    "celloT": (r"trem__trem_([A-G]#?\d)_v1", 0.10, 0.30, 0.5),
    "marimba": (r"Marimba_hit_Outrigger_([A-G]#?\d)_loud", 0.20, -0.3, 0.35),
}
FREE = {
    "gong": r"Gong__gong_hit_mf|Gong__gong_hit_f\.",
    "roll": r"Timpani2_Roll_v3",
    "timp": r"Timpani1_Hit_v3",
    "drum": r"bdrum_fff_1",
    "soft": r"bdrum_muted_mp_1",
    "swell": r"Cymbals__susp.*(?:roll|swell|cresc)",
    "scrape": r"Cymbals__susp__susp_FX_scrape_1",
}
FILES = sorted(p for p in SRC.iterdir() if p.suffix == ".wav")
_raw, _bank = {}, {}


def raw(p):
    if p not in _raw:
        d, r = sf.read(p, always_2d=True)
        d = d[:, :2] if d.shape[1] > 1 else np.repeat(d, 2, 1)
        if r != SR:
            g = np.gcd(r, SR)
            d = resample_poly(d, SR // g, r // g)
        on = np.argmax(np.abs(d).max(1) > np.abs(d).max() * 0.02)  # from where it starts to sound
        _raw[p] = d[max(0, on - 60) :]
    return _raw[p]


def bank(name):
    if name not in _bank:
        got = {}
        for p in FILES:
            m = re.search(INSTR[name][0], p.name)
            if m and midi(m[1]) not in got and "trem_E1_v1" not in p.name:  # that one was recorded flat
                got[midi(m[1])] = p
        o = 0 if name in ("piano", "harp") else 12  # the others call middle C "C3"
        _bank[name] = {k + o: p for k, p in got.items()}
    return _bank[name]


rng = np.random.default_rng(7)


class Mix:
    def __init__(self, sec):
        self.n = int(sec * SR)
        self.dry = np.zeros((self.n + SR * 14, 2))
        self.wet = np.zeros_like(self.dry)

    def put(self, d, t, gain, pan, send):
        i = max(0, int(t * SR))
        d = d[: len(self.dry) - i]
        a = (pan + 1) * np.pi / 4
        g = np.array([np.cos(a), np.sin(a)]) * 1.35 * gain
        self.dry[i : i + len(d)] += d * g * (1 - send * 0.5)
        self.wet[i : i + len(d)] += d * g * send

    def note(self, name, key, t, dur, vel=1.0, back=False):
        """One note, `t` and `dur` in beats. Played a little unevenly, as people do."""
        key = midi(key) if isinstance(key, str) else key
        _, level, pan, send = INSTR[name]
        b = bank(name)
        k = min(b, key=lambda q: abs(q - key))
        d = raw(b[k])
        held = name in ("flute", "oboe", "horn", "violins", "violas", "cellos", "bass", "violaT", "celloT")
        sec = dur * BEAT
        step = 2 ** ((key - k) / 12)
        want = int((sec + (0.5 if held else 3.5)) * SR)
        at = np.arange(min(want, int((len(d) - 2) / step))) * step
        i = at.astype(int)
        f = (at - i)[:, None]
        x = d[i] * (1 - f) + d[i + 1] * f
        rms = np.sqrt((x[: SR // 2] ** 2).mean()) + 1e-6 if not held else np.sqrt((x[: int(max(sec, 0.4) * SR)] ** 2).mean()) + 1e-6
        x = x * (level * vel / max(rms, 1e-4)) * (0.45 if held else 0.5)
        n = len(x)
        env = np.ones(n)
        if held:
            up = min(n // 3, int(SR * (0.09 if name in ("flute", "oboe") else min(0.5, sec * 0.3))))
            env[:up] = np.sin(np.linspace(0, np.pi / 2, up)) ** 2
            env *= 0.88 + 0.12 * np.sin(np.linspace(0, np.pi, n))
        out = min(n, int(SR * (0.45 if held else 0.6)))
        env[n - out :] *= np.cos(np.linspace(0, np.pi / 2, out)) ** 2
        x = x * env[:, None]
        if back:
            x = x[::-1]
        self.put(x, t * BEAT + rng.normal(0, 0.009) + 0.02, rng.uniform(0.93, 1.05), pan, send)

    def hit(self, name, t, gain, cut=None, back=False, pan=0.0, send=0.5, low=None):
        """A drum, gong or cymbal; `t` in seconds."""
        p = next((p for p in FILES if re.search(FREE[name], p.name)), None)
        if not p:
            raise SystemExit(f"no sample for {name}: {FREE[name]}")
        x = raw(p)[: int((cut or 9) * SR)].copy()
        x /= np.abs(x).max() + 1e-6
        o = min(len(x), int(SR * 0.8))
        x[-o:] *= np.linspace(1, 0, o)[:, None] ** 2
        if low:
            x = sosfilt(butter(2, low, "low", fs=SR, output="sos"), x, axis=0)
        self.put(x[::-1] if back else x, t, gain, pan, send)

    def done(self, loop, loud=-18.0):
        """Adds the hall; a loop gets its own tail folded back into its start, so it never breaks."""
        n = int(SR * 3.4)
        t = np.arange(n) / SR
        r = np.random.default_rng(3)
        hall = np.zeros((n, 2))
        for lo, hi, dec, g in [(60, 300, 1.25, 0.8), (300, 1500, 1.05, 1.0), (1500, 5000, 0.65, 0.7), (5000, 12000, 0.32, 0.35)]:
            hall += sosfilt(butter(2, [lo, hi], "band", fs=SR, output="sos"), r.normal(size=(n, 2)), axis=0) * np.exp(-t / dec * 2.6)[:, None] * g
        hall[: int(SR * 0.018)] = 0
        hall /= np.sqrt((hall**2).sum(0))
        wet = np.stack([fftconvolve(self.wet[:, c], hall[:, c])[: len(self.wet)] for c in (0, 1)], 1)
        x = self.dry + wet * 0.85
        x = sosfilt(butter(2, 32, "high", fs=SR, output="sos"), x, axis=0)
        if loop:
            y = x[: self.n].copy()
            tail = x[self.n :]
            y[: min(len(tail), self.n)] += tail[: self.n]
            x = y
        x *= 10 ** (loud / 20) / np.sqrt((x**2).mean())
        # soft ceiling, so loud moments stay clean
        k = 0.7
        over = np.abs(x) > k
        x[over] = np.sign(x[over]) * (k + (0.97 - k) * np.tanh((np.abs(x[over]) - k) / (0.97 - k)))
        return x


def save(name, x, rate="144k"):
    """A loop is written with a second of itself before and after: the player loops inside, away from the codec's edges."""
    OUT.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(suffix=".wav") as f:
        sf.write(f.name, x, SR, subtype="PCM_24")
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", f.name, "-c:a", "libfdk_aac", "-b:a", rate, "-movflags", "+faststart", OUT / f"{name}.m4a"], check=True)


# ---------------------------------------------------------------- the piece: 24 bars in F
CHORDS = """F2 C4 F4 A4|A2 C4 F4 A4|Bb2 D4 F4 A4|C3 C4 E4 G4|D3 D4 F4 A4|C3 D4 F4 A4|Bb2 D4 F4 Bb4|C3 C4 E4 G4
G2 D4 F4 Bb4|A2 C4 E4 G4|Bb2 D4 F4 Bb4|A2 C4 F4 A4|G2 D4 F4 Bb4|D3 D4 F4 A4|C3 C4 F4 G4|C3 C4 E4 G4
F2 C4 F4 A4|A2 C4 E4 A4|Bb2 D4 F4 A4|C3 C4 E4 G4|D3 D4 F4 A4|Bb2 D4 F4 Bb4|C3 C4 F4 G4|F2 C4 F4 G4"""
CHORDS = [[midi(n) for n in c.split()] for c in CHORDS.replace("\n", "|").split("|")]
TUNE = """F4 1 C5 2 D5 1|C5 3 A4 1|Bb4 1 D5 2 C5 1|G4 4|F4 1 C5 2 D5 1|F5 2 E5 1 C5 1|D5 2 C5 1 Bb4 1|C5 4
D5 1.5 C5 .5 Bb4 2|C5 1.5 A4 .5 G4 2|Bb4 1 C5 1 D5 2|C5 4|Bb4 1 D5 1 F5 2|E5 1 D5 1 A4 2|G4 2 A4 1 Bb4 1|G4 4
F4 1 C5 2 D5 1|E5 3 C5 1|D5 1 F5 2 E5 1|C5 4|A4 1 D5 2 C5 1|Bb4 2 A4 1 G4 1|G4 2 F4 1 E4 1|F4 4"""
TUNE = [b.split() for b in TUNE.replace("\n", "|").split("|")]


def tune(m, name, bars, at=0, up=0, vel=1.0, stretch=1.0):
    for b in bars:
        t = 0.0
        for n, d in zip(TUNE[b][::2], TUNE[b][1::2]):
            d = float(d)
            m.note(name, midi(n) + up, at + (b - bars[0]) * 4 * stretch + t * stretch, d * stretch * 1.03, vel)
            t += d


def bed(m, names, bars, at=0, vel=1.0):
    """Held strings: each voice keeps its note when the next chord has it too."""
    for v, name in names:
        b = 0
        while b < len(bars):
            k = CHORDS[bars[b]][v]
            e = b + 1
            while e < len(bars) and CHORDS[bars[e]][v] == k and e - b < 2:
                e += 1
            m.note(name, k, at + b * 4 - 0.05, (e - b) * 4 + 0.25, vel)
            b = e


def valley():
    m, all_ = Mix(24 * BAR), range(24)
    bed(m, [(1, "violas"), (2, "violins")], all_, vel=0.62)
    bed(m, [(0, "cellos")], all_, vel=0.6)
    for b in all_:
        r, a, c, e = CHORDS[b]
        m.note("bassP", r - (12 if r > 45 else 0), b * 4, 3, 0.8)
        m.note("bassP", r + 7 - 12 if r > 45 else r + 7, b * 4 + 2.5, 1, 0.45)
        for i, n in enumerate([r + 12, a, c, e, c + 12, e, c, a]):  # the harp, rising and falling like water
            m.note("harp", n, b * 4 + i / 2, 2, 0.62 - 0.12 * (i % 2) + (0.12 if i == 0 else 0))
    tune(m, "flute", range(0, 8), 0, 12, 0.75)
    tune(m, "oboe", range(8, 16), 32, 0, 0.8)
    tune(m, "violins", range(16, 24), 64, 0, 0.9)
    tune(m, "flute", range(16, 24), 64, 12, 0.6)
    for b in (16, 18, 20, 22):
        m.note("horn", CHORDS[b][0] + 12, b * 4, 7.8, 0.5)
    return m.done(True, -20)


def city():
    m, all_ = Mix(24 * BAR), range(24)
    bed(m, [(0, "bass")], all_, vel=0.75)
    bed(m, [(1, "cellos")], all_, vel=0.42)
    for b in all_:
        r, a, c, e = CHORDS[b]
        low = r - 12 if r > 45 else r
        for i, n in enumerate([low + 12, low + 19, a, low + 19]):  # the left hand, far down
            m.note("piano", n, b * 4 + i + (0.02 if i else 0), 2.5, 0.5 - 0.07 * (i % 2))
        m.hit("soft", b * BAR, 0.16, 2, low=160, send=0.3)  # a slow heartbeat
        m.hit("soft", b * BAR + 0.42, 0.09, 2, low=160, send=0.3)
        if b % 4 == 3:
            m.note("marimba", low + 24, b * 4 + 2.5, 2, 0.35)
            m.note("marimba", low + 31, b * 4 + 3, 2, 0.28)
    tune(m, "piano", range(0, 8), 0, 0, 0.8)
    for b in range(8, 16):  # only the first note of each bar, then the street is quiet
        m.note("piano", TUNE[b][0], b * 4, 4, 0.7)
        m.note("piano", CHORDS[b][2] + 12, b * 4 + 2.5, 2, 0.35)
        m.note("violas", CHORDS[b][3], b * 4, 4.2, 0.42)
    tune(m, "cellos", range(16, 24), 64, -12, 0.95)
    for b in range(16, 24):
        m.note("piano", CHORDS[b][3] + 12, b * 4 + 1.5, 2, 0.3)
    return m.done(True, -20)


def broken():
    """What the damage sounds like: the same chords, trembling, and piano notes played backwards."""
    m = Mix(24 * BAR)
    for b in range(24):
        r, a, c, e = CHORDS[b]
        m.note("celloT", r + 12, b * 4, 4.2, 0.6)
        if b % 2:
            m.note("violaT", a + (1 if b % 4 == 3 else 0), b * 4, 4.2, 0.45)
        if b % 3 == 1:
            m.note("piano", c + 12, b * 4 - 2, 2, 0.8, back=True)
        if b % 6 == 4:
            m.note("piano", e + 13, b * 4, 2, 0.6, back=True)
    for t, p in [(7, -0.6), (31, 0.6), (52, -0.4), (70, 0.5)]:
        m.hit("scrape", t, 0.12, 6, pan=p, send=0.7)
    return m.done(True, -24)


def film():
    """The film. Its times are those of FILM and SHOTS in src/story/city/film.ts."""
    m = Mix(40)
    b0 = lambda s: s / BEAT
    # 0 to 8: the valley, at peace
    bed(m, [(1, "violas"), (2, "violins"), (0, "cellos")], range(0, 2), vel=0.6)
    bed(m, [(0, "cellos"), (1, "violas")], range(2, 3), at=8, vel=0.4)
    for b in range(2):
        r, a, c, e = CHORDS[b]
        m.note("bassP", r - (12 if r > 45 else 0), b * 4, 3, 0.8)
        for i, n in enumerate([r + 12, a, c, e, c + 12, e, c, a]):
            m.note("harp", n, b * 4 + i / 2, 2, 0.6 + 0.06 * b)
    tune(m, "flute", range(0, 2), 0, 12, 0.7)
    m.note("horn", "C4", 4, 4, 0.6)
    # 6.9: the screen. One low note, and breath drawn in
    m.note("celloT", "D2", b0(8.5), b0(2.2), 0.6)
    m.note("violaT", "Eb4", b0(9.2), b0(1.6), 0.4)
    m.hit("gong", 7.9, 0.6, 2.8, back=True, send=0.3)
    # 9.2: the blast
    for n, g in (("gong", 0.9), ("drum", 1.1), ("timp", 0.9)):
        m.hit(n, 10.9, g, 8, send=0.5)
    for n in ("D2", "Eb2", "A2"):
        m.note("celloT", n, b0(11.0), b0(3), 0.9)
    # 10 to 20: it runs. The drums come closer together, a voice joins with every shot
    for i, n in enumerate(np.arange(12.1, 21.6, BEAT / 2)):
        m.note("celloP", ("D3", "D3", "Eb3", "D3", "A3", "Ab3")[i % 6], b0(n), 0.5, 0.6 + i * 0.025)
        if i % 2 == 0:
            m.note("bassP", "D2", b0(n), 1, 0.8 + i * 0.015)
    for t0, w, n, v in [(13.4, "violaT", "A3", 0.6), (13.4, "violaT", "Bb3", 0.6), (15.8, "violaT", "E4", 0.75), (15.8, "celloT", "Eb3", 0.8), (17.9, "violaT", "F4", 0.9), (17.9, "violaT", "Gb4", 0.8)]:
        for k in np.arange(t0, 21.4, 2.4):
            m.note(w, n, b0(k), min(b0(2.6), b0(21.7 - k)), v)
    for t, g in [(13.4, 0.7), (15.8, 0.8), (16.9, 0.5), (17.9, 0.9), (18.5, 0.5), (18.9, 1.0), (19.8, 0.7), (20.3, 0.6), (20.7, 0.65), (21.0, 0.7), (21.25, 0.75), (21.45, 0.8)]:
        m.hit("drum", t, g, 3)
    for t, ns in [(13.4, "D2 A2"), (15.8, "Eb2 Bb2"), (17.9, "F2 C3 Gb3"), (19.8, "D2 A2 Eb3")]:
        for n in ns.split():
            m.note("horn", n, b0(t), b0(1.9), 0.95)
    m.hit("roll", 17.1, 0.7, 4.4, send=0.5)
    m.hit("scrape", 12.2, 0.24, 6, pan=-0.5, send=0.7)
    m.hit("scrape", 17.9, 0.2, 4, pan=0.5, send=0.7)
    m.hit("gong", 18.9, 0.85, 2.8, back=True, send=0.3)
    # 17.6 the light goes out, 20.2 the world turns over
    m.hit("gong", 18.9, 0.6, 4)
    m.hit("gong", 21.7, 1.0, 7, send=0.6)
    m.hit("drum", 21.7, 1.1, 5)
    # 22.6 to 26: the dead city, and one piano
    for t, n, v in [(24.5, "F4", 0.7), (25.8, "C5", 0.7), (26.9, "A4", 0.55)]:
        m.note("piano", n, b0(t), 3, v)
    m.note("piano", "D2", b0(24.5), 5, 0.6)
    m.note("bass", "D2", b0(24.5), b0(3), 0.5)
    # 26 to 29: she changes
    for i, ch in enumerate(("Bb2 F3 D4 F4", "C3 G3 E4 G4")):
        for n, w in zip(ch.split(), ("cellos", "cellos", "violas", "violins")):
            m.note(w, n, b0(27.6 + 1.9 * i), b0(2.1), 0.65 + 0.25 * i)
    for i in range(20):
        m.note("harp", CHORDS[6 + i // 10][1 + i % 3] + 12 * (i // 5 % 2), b0(27.6 + i * 0.19), 1, 0.4 + i * 0.025)
    m.hit("roll", 28.6, 0.6, 2.2, send=0.5)
    m.hit("gong", 28.0, 0.5, 2.6, back=True, send=0.3)
    # 29: light, and the title at 32
    m.hit("timp", 31.4, 0.9, 5)
    m.hit("drum", 31.4, 0.7, 4)
    for n, w in (("F2", "bass"), ("F3", "cellos"), ("C4", "violas"), ("F4", "violins"), ("A4", "violins"), ("C4", "horn"), ("F3", "horn")):
        m.note(w, n, b0(31.4), b0(4), 0.95)
    for t, n, d in [(0, "F4", 1), (0.8, "C5", 2), (2.0, "D5", 1)]:
        m.note("violins", midi(n) + 12, b0(31.4 + t), d * 1.1, 0.8)
        m.note("piano", n, b0(31.4 + t), d + 2, 0.9)
    m.hit("drum", 35.4, 1.0, 4)
    m.hit("gong", 35.4, 0.7, 4, send=0.6)
    for n, w in (("D2", "bass"), ("D3", "cellos"), ("A3", "violas"), ("F4", "violins"), ("A2", "horn")):
        m.note(w, n, b0(35.4), b0(2.6), 0.9)
    x = m.done(False, -17)[: int(39.6 * SR)]
    # it almost stops before the blast, so the blast is heard
    t = np.arange(len(x)) / SR
    x *= np.interp(t, [0, 8.3, 8.8, 10.7, 10.89, 10.9], [1, 1, 0.75, 0.75, 0.1, 1])[:, None]
    x *= np.interp(t, [0, 23.3, 24.1, 24.2, 37.6, 38.6], [1, 1, 0.12, 1, 1, 0])[:, None]
    return speak(x)


def speak(x):
    """Lays the spoken lines (scripts/voices.py) over the film; the music steps back while somebody talks."""
    room = np.zeros_like(x)
    duck = np.zeros(len(x))
    for i, l in enumerate(json.loads(FILM.read_text())):
        d, r = sf.read(SRC / f"voice-{i:02}.wav")
        g = np.gcd(r, SR)
        d = resample_poly(d, SR // g, r // g)
        d = sosfilt(butter(2, 85, "high", fs=SR, output="sos"), d)
        far = l["who"] == "Student"  # a small voice, further from the microphone
        if far:
            d = sosfilt(butter(1, 3400, "low", fs=SR, output="sos"), d)
        d *= 10 ** ((-17 if far else -14) / 20) / np.sqrt((d[np.abs(d) > 0.02] ** 2).mean())
        pan = {"Owl": 0.18, "Raven": -0.06}.get(l["who"], -0.12)
        a = (pan + 1) * np.pi / 4
        s = np.outer(d, [np.cos(a), np.sin(a)]) * 1.41
        o = int(l["at"] * SR)
        s = s[: len(x) - o]
        room[o : o + len(s)] += s
        duck[max(0, o - SR // 6) : o + len(s) + SR // 5] = 1
    k = int(0.3 * SR)
    duck = fftconvolve(duck, np.hanning(k) / np.hanning(k).sum(), "same")
    t = np.arange(int(1.6 * SR)) / SR
    r = np.random.default_rng(9)
    hall = sosfilt(butter(2, [250, 4200], "band", fs=SR, output="sos"), r.normal(size=(len(t), 2)), axis=0) * np.exp(-t * 4.2)[:, None]
    hall /= np.sqrt((hall**2).sum(0))
    wet = np.stack([fftconvolve(room[:, c], hall[:, c])[: len(x)] for c in (0, 1)], 1)
    y = x * (1 - 0.76 * duck)[:, None] + room + wet * 0.16
    over = np.abs(y) > 0.75
    y[over] = np.sign(y[over]) * (0.75 + 0.2 * np.tanh((np.abs(y[over]) - 0.75) / 0.2))
    return y * 0.79  # room for the codec: the peak stays under -1 dB


def effects():
    """All short sounds in one file; where each begins and how long it lasts goes into effects.json."""
    out, at = [], {}

    def add(name, sec, f, loud):
        m = Mix(sec)
        f(m)
        x = m.done(False, -20)[: int(sec * SR)]
        x *= loud / np.abs(x).max()
        o = int(0.3 * SR)
        x[-o:] *= np.linspace(1, 0, o)[:, None]
        at[name] = [round(sum(len(p) for p in out) / SR + 0.12, 3), sec]
        out.append(np.concatenate([np.zeros((int(0.12 * SR), 2)), x, np.zeros((int(0.2 * SR), 2))]))

    # the first five notes of the theme: each lost commit plays the next one
    for i, n in enumerate(("F3", "C4", "D4", "C4", "A3")):
        add(f"piece{i}", 3, lambda m, n=n: (m.note("celloP", n, 0, 2, 1), m.note("harp", midi(n) + 12, 0.04, 2, 0.8)), 0.5)

    def whole(m):
        for i, n in enumerate(("F3", "C4", "D4", "C4", "A4")):
            m.note("harp", n, i * 0.3, 2, 0.9)
        for n, w in (("F2", "cellos"), ("C4", "violas"), ("F4", "violins"), ("A4", "violins")):
            m.note(w, n, 0.9, 4, 0.8)

    add("restore", 6, whole, 0.6)
    add("turn", 6, lambda m: (m.hit("gong", 0, 0.5, 2.1, back=True, send=0.4), m.hit("gong", 2.0, 0.4, 4, low=900), m.hit("drum", 2.0, 0.6, 3, low=300)), 0.62)
    add("lamp", 2.2, lambda m: (m.note("marimba", "F3", 0, 1, 1), m.note("celloP", "F2", 0, 1, 0.8)), 0.42)
    add("no", 1.6, lambda m: (m.note("bassP", "D2", 0, 1, 1), m.note("bassP", "Eb2", 0.02, 1, 0.7)), 0.45)
    add("hurt", 1.8, lambda m: (m.hit("drum", 0, 0.6, 1.2, low=500), m.note("celloT", "Eb3", 0, 0.8, 0.8)), 0.5)
    add("flash", 1.8, lambda m: m.note("harp", "C4", 0, 1, 0.7, back=False), 0.3)

    def lost(m):  # one is held, the other falls apart
        for i, n in enumerate(("F4", "D4", "Bb3", "G3", "F3")):
            m.note("piano", n, i * 0.8, 1, 0.8 - i * 0.08, back=i % 2 == 1)
        m.note("celloT", "D3", 0, 3.6, 0.8)
        m.note("violaT", "Bb3", 0.5, 3, 0.6)
        m.note("cellos", "G2", 1.2, 3.4, 0.7)
        m.hit("scrape", 0.4, 0.16, 3, send=0.7)

    add("lost", 5, lost, 0.55)
    r = np.random.default_rng(5)
    # real steps, left and right by turns; the camera stands a little way off, so they lose some of their edge
    for name, ground, top in (("stone", "Stone", 3800), ("snow", "Sand", 5200)):
        for i, foot in enumerate(("L1", "R1", "L2", "R2", "L3", "R3")):

            def step(m, f=SRC / f"Fantozzi-{ground}{foot}.wav", top=top, pan=(-0.08, 0.08)[i % 2]):
                x = sosfilt(butter(2, [70, top], "band", fs=SR, output="sos"), raw(f), axis=0)
                x[-1500:] *= np.linspace(1, 0, 1500)[:, None]
                m.put(x / np.sqrt((x**2).mean()) * 0.1, 0, 1, pan, 0.14)

            add(f"{name}{i}", 0.6, step, 0.16)

    def wing(m):
        t = np.arange(int(0.34 * SR)) / SR
        x = r.normal(size=(len(t), 2)) * (np.sin(np.pi * t / 0.34) ** 3)[:, None]
        m.put(sosfilt(butter(2, [140, 900], "band", fs=SR, output="sos"), x, axis=0), 0, 0.5, 0, 0.15)

    add("wing", 0.6, wing, 0.2)
    (OUT).mkdir(parents=True, exist_ok=True)
    (OUT.parent.parent.parent / "src/story/city/effects.json").write_text(json.dumps(at) + "\n")
    return np.concatenate(out)


def rain():
    """Rain on roofs and stone: single drops over a soft wash."""
    n = 16 * SR
    r = np.random.default_rng(11)
    x = sosfilt(butter(2, [900, 7500], "band", fs=SR, output="sos"), r.normal(size=(n, 2)), axis=0) * 0.045
    x += sosfilt(butter(1, [150, 600], "band", fs=SR, output="sos"), r.normal(size=(n, 2)), axis=0) * 0.05
    for _ in range(5200):
        i, l = r.integers(0, n), r.integers(120, 900)
        f = r.uniform(900, 5200)
        t = np.arange(l) / SR
        d = np.sin(2 * np.pi * f * t * (1 + t * 9)) * np.exp(-t * r.uniform(150, 600)) * r.pareto(2.6) * 0.03
        p = r.uniform(0.2, 0.8)
        k = (i + np.arange(l)) % n
        x[k, 0] += d * p
        x[k, 1] += d * (1 - p)
    e = SR // 2  # joins its own start
    x[:e] = x[:e] * np.linspace(0, 1, e)[:, None] ** 0.5 + x[-e:] * np.linspace(1, 0, e)[:, None] ** 0.5
    x = x[:-e]
    return np.clip(x * 0.055 / np.sqrt((x**2).mean()), -0.9, 0.9)


PARTS = {"valley": valley, "city": city, "broken": broken, "film": film, "effects": effects, "rain": rain}


def make(name):
    x = PARTS[name]()
    if name in ("valley", "city", "broken", "rain"):
        x = np.concatenate([x[-SR:], x, x[:SR]])
    save(name, x, "128k" if name in ("broken", "rain", "effects") else "160k")
    return name, round(len(x) / SR, 2)


if __name__ == "__main__":
    want = sys.argv[2:] or list(PARTS)
    with ProcessPoolExecutor(4) as pool:
        for r_ in pool.map(make, want):
            print(*r_, flush=True)
