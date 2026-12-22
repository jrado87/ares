"""Izdela glasovni paket iz catalog.json (Kokoro-82M, Apache-2.0). Navodila: README.md, poglavje Glas.

uporaba: python voice_synth.py catalog.json kokoro-v1.0.onnx <mapa-z-glasovi.bin> <izhodna-mapa> [delež] [deležev]
"""
import importlib.resources as r, json, pathlib, subprocess, sys
import numpy as np, onnxruntime as ort, kokoro_onnx
from misaki import en, espeak

cat, model, voices, out = sys.argv[1:5]
part, parts = (int(x) for x in (sys.argv[5:7] or (0, 1)))
MIX = {"bm_george": 0.5, "bm_lewis": 0.5}   # lastna mešanica dveh sintetičnih britanskih glasov
g2p = en.G2P(trf=False, british=True, fallback=espeak.EspeakFallback(british=True))
vocab = json.load(open(r.files(kokoro_onnx) / "config.json"))["vocab"]
style = sum(np.fromfile(f"{voices}/{n}.bin", np.float32).reshape(-1, 1, 256) * w for n, w in MIX.items())
opt = ort.SessionOptions(); opt.intra_op_num_threads = 2 if parts > 1 else 0
sess = ort.InferenceSession(model, opt)
out = pathlib.Path(out); out.mkdir(parents=True, exist_ok=True)
items = list(json.load(open(cat)).items())[part::parts]
for n, (key, text) in enumerate(items):
    f = out / f"{key}.mp3"
    if f.exists() and f.stat().st_size: continue
    ph, _ = g2p(text)
    if "❓" in ph: sys.exit(f"neznana izgovorjava: {text} -> {ph}")
    ids = [0] + [vocab[c] for c in ph if c in vocab] + [0]
    a = sess.run(None, {"tokens": [ids], "style": style[len(ids) - 2], "speed": np.array([0.94], np.float32)})[0].ravel()
    loud = np.flatnonzero(np.abs(a) > 0.008)
    a = a[max(0, loud[0] - 960): loud[-1] + 2400].copy()
    a[:480] *= np.linspace(0, 1, 480); a[-1200:] *= np.linspace(1, 0, 1200)
    rms = np.sqrt((a[np.abs(a) > 0.01] ** 2).mean()); a *= min(0.11 / rms, 0.92 / np.abs(a).max())
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "f32le", "-ar", "24000", "-ac", "1", "-i", "-",
                    "-c:a", "libmp3lame", "-b:a", "40k", "-write_xing", "0", "-id3v2_version", "0", str(f)], input=a.astype(np.float32).tobytes(), check=True)
    if n % 50 == 0: print(n, "/", len(items), flush=True)
print("konec", part)
