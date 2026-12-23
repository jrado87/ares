"""Pozdrav po zagonu v obeh jezikih, sestavljen iz kratkih stavkov s premorom pred šalo.

python scripts/pozdrav.py kokoro-v1.0.onnx mapa-z-glasovi slovene-voice public/sound
"""
import json, pathlib, subprocess, sys, tempfile
import numpy as np

SR = 24000
GAPS = (.3, .95, .3)
EN = {"a_sir": "Hello, sir.", "a": "Hello.", "b": "How's the weather?", "c_sir": "Ah, sorry, sir.", "c": "Ah, sorry.", "d": "That part is on me."}
SL = {"sa": "Evo me!", "sb": "Kakšno je kaj vreme?", "sc": "Aja, pardon.", "sd": "To bi moral vedeti jaz."}
FILES = {"pozdrav-en-sir": ("a_sir", "b", "c_sir", "d"), "pozdrav-en": ("a", "b", "c", "d"), "pozdrav-sl": ("sa", "sb", "sc", "sd")}

model, voices, slovene, out = sys.argv[1:5]
here = pathlib.Path(__file__).parent


def read(path):
    raw = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", str(path), "-f", "f32le", "-ar", str(SR), "-ac", "1", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32)


with tempfile.TemporaryDirectory() as tmp:
    tmp = pathlib.Path(tmp)
    (tmp / "en.json").write_text(json.dumps(EN)); (tmp / "sl.json").write_text(json.dumps(SL))
    subprocess.run([sys.executable, here / "voice_synth.py", tmp / "en.json", model, voices, tmp], check=True)
    subprocess.run([sys.executable, here / "voice_synth_sl.py", tmp / "sl.json", slovene, tmp], check=True)
    for name, keys in FILES.items():
        parts = []
        for i, key in enumerate(keys):
            parts.append(read(tmp / f"{key}.mp3"))
            if i < len(GAPS):
                parts.append(np.zeros(int(SR * GAPS[i]), np.float32))
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-", "-c:a", "libmp3lame", "-b:a", "56k", f"{out}/{name}.mp3"], input=np.concatenate(parts).tobytes(), check=True)
