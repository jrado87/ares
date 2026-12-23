"""Izvirna zvoka ob zagonu, v celoti izračunana: zagonski zvok in rockovski uvod z lastnim rifom. Brez posnetkov in vzorcev.
uporaba: python scripts/zvok.py public/sound"""
import pathlib, subprocess, sys
import numpy as np

SR = 44100
rng = np.random.default_rng(7)
hz = lambda midi: 440 * 2 ** ((midi - 69) / 12)

def band(x, lo=None, hi=None, order=4):
    f = np.fft.rfftfreq(len(x), 1 / SR); g = np.ones_like(f)
    if lo: g /= np.sqrt(1 + (lo / np.maximum(f, 1e-3)) ** (2 * order))
    if hi: g /= np.sqrt(1 + (f / hi) ** (2 * order))
    return np.fft.irfft(np.fft.rfft(x) * g, len(x))

def reverb(x, sec, wet):
    n = int(sec * SR); ir = rng.standard_normal(n) * np.exp(-np.arange(n) / SR * 5.5 / sec); ir = band(ir, 250, 6000, 2); ir /= np.sqrt((ir ** 2).sum())
    m = len(x) + n; return x + wet * np.fft.irfft(np.fft.rfft(x, m) * np.fft.rfft(ir, m), m)[:len(x)]

def add(buf, at, x, g=1.0):
    i = int(at * SR); n = min(len(x), len(buf) - i)
    if n > 0: buf[i:i + n] += g * x[:n]

def string(f, sec, mute=False):
    t = np.arange(int(sec * SR)) / SR; y = np.zeros_like(t); damp = 16 if mute else 1.1
    for k in range(1, 26):
        if k * f > 9000: break
        y += np.sin(np.pi * k * .13) / k * np.sin(2 * np.pi * k * f * np.sqrt(1 + 2e-4 * k * k) * t + rng.uniform(0, 6.28)) * np.exp(-t * damp * (1 + .16 * k))
    y[:60] *= np.linspace(0, 1, 60); r = min(len(y), 500); y[-r:] *= np.linspace(1, 0, r)
    return y

def machine():
    """Velik stroj se prebuja: nizko brnenje, releji, ki vklapljajo vse hitreje, turbina, sunek moči in umirjen akord."""
    n = int(12 * SR); t = np.arange(n) / SR; hit = 8.6; up = np.clip(t / hit, 0, 1); L, R = np.zeros(n), np.zeros(n); after = np.clip(t - hit, 0, None)
    # generator: vrtljaji rastejo, z njimi višina, svetlost in utripanje
    rpm = 27.5 + 27.5 * up ** 1.7; ph = 2 * np.pi * np.cumsum(rpm) / SR; beat = 1 - .35 * (1 - up) * (.5 + .5 * np.sin(2 * np.pi * np.cumsum(1.2 + 11 * up ** 2) / SR))
    for d, ch in ((-.13, L), (.13, R)):
        g = sum(np.sin(k * ph + d * 2 * np.pi * k * t) / k * np.clip(up * 9 - (k - 2) * .8, 0, 1) for k in range(1, 12))
        ch += .5 * np.tanh(1.3 * g) * beat * np.clip(t / .8, 0, 1) * np.exp(-after * .75)
    # turbina: tih, zračen pisk, ki se vzpenja
    for d, ch in ((0, L), (1.1, R)):
        w = 2 * np.pi * np.cumsum(180 * (9 ** up)) / SR; ch += .06 * up ** 1.6 * (np.sin(w + d) + .5 * np.sin(1.503 * w)) * np.exp(-after * 2.6)
    air = band(rng.standard_normal(n), 300, 7000, 2); L += .13 * air * up ** 4 * np.exp(-after * 3.2); R += .13 * np.roll(air, 700) * up ** 4 * np.exp(-after * 3.2)
    # releji: kovinski udarci, levo in desno, vedno bolj na gosto
    for i, at in enumerate((.35, 1.75, 2.95, 4.0, 4.9, 5.65, 6.3, 6.85, 7.3, 7.65, 7.95, 8.2)):
        tt = np.arange(int(1.1 * SR)) / SR; c = np.zeros_like(tt)
        for f, a, d in ((61, 1.1, 9), (173, .5, 13), (411, .35, 17), (967, .22, 24), (2210, .12, 40)): c += a * np.sin(2 * np.pi * f * (1 + .018 * (i % 3)) * tt) * np.exp(-tt * d)
        c += .5 * band(rng.standard_normal(len(tt)), 1200, 8000, 2) * np.exp(-tt * 90); p = .5 + (.32 if i % 2 else -.32); v = .62 - .02 * i; add(L, at, c, v * (1 - p) * 1.4); add(R, at + .004, c, v * p * 1.4)
    # sunek in odprt akord (D, A, E, H, Fis), ki pomeni: sistem teče
    tt = np.arange(int(2.4 * SR)) / SR; boom = np.sin(2 * np.pi * (38 * tt + 9 * (1 - np.exp(-tt * 9)))) * np.exp(-tt * 1.9) + .5 * band(rng.standard_normal(len(tt)), 60, 900, 2) * np.exp(-tt * 7)
    add(L, hit, boom, 1.25); add(R, hit, boom, 1.25)
    for m, p in ((38, .5), (45, .3), (52, .7), (59, .4), (66, .6)):
        env = np.clip(after / .12, 0, 1) * np.exp(-after * .55)
        for d, ch, w in ((-.35, L, 1 - p), (.35, R, p)):
            q = 2 * np.pi * (hz(m) + d) * t; ch += .26 * env * (.4 + w) * (np.sin(q) + .4 * np.sin(2 * q) + .15 * np.sin(3 * q))
    for i, m in enumerate((78, 83, 88)):
        tt = np.arange(int(2 * SR)) / SR; b = np.sin(2 * np.pi * hz(m) * tt) * np.exp(-tt * 3); b[:200] *= np.linspace(0, 1, 200); add(L, hit + .5 + i * .16, b, .11 - .02 * i); add(R, hit + .51 + i * .16, b, .07 + .02 * i)
    return reverb(L, 2.4, .5), reverb(R, 2.4, .5)

# Lastni rif v 16-inkah: (začetek, dolžina, polton nad osnovnim C#); None je pridušen udarec.
RIFF = [(0, 3, 0), (3, 1, None), (4, 1, None), (6, 4, 8), (10, 2, 7), (12, 1, None), (13, 1, None), (14, 2, 3),
        (16, 2, 0), (19, 1, None), (20, 1, None), (21, 3, 10), (24, 3, 8), (27, 1, None), (28, 4, 1)]
def rock(bpm=138):
    s = 60 / bpm / 4; END, STEPS = 96, (0, 0, 5); n = int((END * s + 2.3) * SR); out = []
    for side in (0, 1):  # dve ločeno odigrani kitari
        g = np.zeros(n)
        for rep, up in enumerate(STEPS):
            for a, d, k in RIFF:
                at = (rep * 32 + a) * s + rng.uniform(0, .006); det = 2 ** ((side * 7 - 3.5) / 1200)
                for iv, w in ((0, 1), (7, .8), (12, .5)):
                    add(g, at + iv * .0004, string(hz(37 + up + (k or 0) + iv) * det, d * s * (.9 if k is None else .97), k is None), w * (.8 if k is None else 1))
        for iv in (0, 7, 12, 19): add(g, END * s, string(hz(37 + iv) * (1 + side * .002), 2.2), 1)
        g = band(g, 85, None, 2); g = np.tanh(5.5 * g / np.abs(g).max() * 1.6); g = np.tanh(1.7 * band(g, 110, 5200, 3)); out.append(band(g, 95, 4300, 4))
    bass = np.zeros(n)
    for rep, up in enumerate(STEPS):
        for a, d, k in RIFF: add(bass, (rep * 32 + a) * s, string(hz(25 + up + (k or 0)), d * s * .95, k is None))
    add(bass, END * s, string(hz(25), 2.2)); bass = band(np.tanh(2.5 * bass / np.abs(bass).max()), 35, 900, 3)
    dr = np.zeros(n); t = np.arange(int(.35 * SR)) / SR; noise = lambda sec, lo, hi, d: band(rng.standard_normal(int(sec * SR)), lo, hi, 2) * np.exp(-np.arange(int(sec * SR)) / SR * d)
    kick = np.sin(2 * np.pi * (46 * t + 4.2 * (1 - np.exp(-t * 32)))) * np.exp(-t * 11) + .12 * noise(.35, 2500, 7000, 120); snare = .55 * np.sin(2 * np.pi * 188 * t) * np.exp(-t * 20) + .9 * noise(.35, 900, 9000, 15)
    for bar in range(6):
        for h in (0, 3, 6, 10): add(dr, (bar * 16 + h) * s, kick, 1.0)
        for h in (4, 12): add(dr, (bar * 16 + h) * s, snare, .75)
        for h in range(0, 16, 2): add(dr, (bar * 16 + h) * s, noise(.09, 6500, 15000, 45), .30 if h % 4 else .42)
    for h in (13, 14, 15): add(dr, (80 + h) * s, snare, .5 + .1 * (h - 13))
    for b in (0, 32, 64, 96): add(dr, b * s, noise(1.9, 3500, 14000, 2.4), .34)
    add(dr, END * s, kick, 1.0); add(dr, END * s, snare, .7); dr = reverb(dr, .5, .22)
    mid = .55 * bass + .62 * dr; return .46 * out[0] + .16 * out[1] + mid, .46 * out[1] + .16 * out[0] + mid

def save(f, lr, fade):
    x = np.stack(lr); x = np.tanh(x / np.abs(x).max() * 1.25); n = int(fade * SR); x[:, -n:] *= np.linspace(1, 0, n) ** 1.5; x *= .7 / np.abs(x).max()
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-", "-c:a", "libmp3lame", "-b:a", "128k", str(f)], input=x.T.astype(np.float32).tobytes(), check=True)
    print(f.name, round(x.shape[1] / SR, 2), "s")

if __name__ == "__main__":
    out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    save(out / "zagon.mp3", machine(), 1.6); save(out / "rock.mp3", rock(), 1.4)
