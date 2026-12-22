"""Slovenski glasovni paket: glas sl_SI-artur-sloleks-medium z naglasi iz slovarja Sloleks 3.1 (CC BY-SA 4.0).
uporaba: python voice_synth_sl.py catalog-sl.json mapa-glasu izhodna-mapa [globina] [del] [delov]
mapa-glasu je razpakiran slovene-voice.tar.gz iz izdaj projekta dl1ch/open-slovene-speech; globina 0.95 glas malenkost zniža.
Naglasov ne ugibamo: če besede ni v slovarju, jo je treba dodati v EXTRA."""
import json, lzma, pathlib, re, subprocess, sys, unicodedata
import numpy as np, onnxruntime as ort

# Popravki: besede zunaj slovarja in enakopisnice, pri katerih naši stavki rabijo drug izgovor.
EXTRA: dict[str, str] = json.loads((pathlib.Path(__file__).parent / "izgovor-sl.json").read_text("utf-8"))
# Znaki, ki jih model nima, v enakem zapisu, kot je bil učen.
SUBST = [("ʧ", "tʃ"), ("ʣ", "dz"), ("ʤ", "dʒ"), ("ⁿ", "n"), ("ˡ", "l"), ("/", "")]
VOWELS, MARKS = "aeiouɛɔəɪ", "ˈˌ"

def words(text): return re.findall(r"[^\W\d_]+", text.lower())

def load_lexicon(path, need):
    lex = {}
    with lzma.open(path, "rt", encoding="utf-8") as f:
        for line in f:
            w, ipa, *_ = line.rstrip("\n").split("\t")
            if w in need: lex[w] = ipa
    return {**lex, **EXTRA}

def elide(parts):
    """Enak samoglasnik na meji besed (»obleka a«) izgovorimo enkrat, sicer ga model podvoji."""
    out = parts[:1]
    for w in parts[1:]:
        prev, body = out[-1], w.lstrip(MARKS)
        if prev[-1] in VOWELS and body[0] == prev[-1] and not body[1:].startswith("\u032f"):
            if body is not w and len(w) != len(body) or body[1:2] == "ː": out[-1] = prev[:-1]
            else: w = body[1:]
        out.append(w)
    return " ".join(out)

def phonemes(sentence, lex):
    parts = []
    for tok in sentence.replace("-", " ").split():
        w = "".join(words(tok))
        if not w: continue
        parts.append(unicodedata.normalize("NFD", lex[w]) + "".join(c for c in tok if c in ',.!?;:'))
    ipa = elide(parts)
    for a, b in SUBST: ipa = ipa.replace(a, b)
    return unicodedata.normalize("NFD", ipa)

class Voice:
    def __init__(self, root, texts, depth=1.0, threads=0):
        root = pathlib.Path(root); model = next((root / "model").glob("*.onnx"))
        cfg = json.loads(pathlib.Path(f"{model}.json").read_text("utf-8"))
        need = {w for t in texts for w in words(t)}
        self.lex = load_lexicon(root / "lexicon" / "sl_pronunciation.tsv.xz", need)
        missing = sorted(need - self.lex.keys())
        if missing: sys.exit(f"V slovarju ni: {', '.join(missing)}. Dodajte jih v izgovor-sl.json.")
        self.ids, self.sr, self.depth = cfg["phoneme_id_map"], cfg["audio"]["sample_rate"], depth
        opt = ort.SessionOptions(); opt.intra_op_num_threads = threads
        self.sess = ort.InferenceSession(str(model), opt, providers=["CPUExecutionProvider"])

    def sentence(self, s):
        ph = phonemes(s, self.lex); lost = {c for c in ph if c not in self.ids}
        if lost: sys.exit(f"neznani glasovi {lost}: {s} -> {ph}")
        ids = self.ids["^"] + self.ids["_"] + [i for c in ph for i in self.ids[c] + self.ids["_"]] + self.ids["$"]
        a = self.sess.run(None, {"input": np.array([ids], np.int64), "input_lengths": np.array([len(ids)], np.int64), "scales": np.array([0.667, 0.96 * self.depth, 0.85], np.float32)})[0].ravel()
        if self.depth != 1:  # nižji glas s prevzorčenjem; trajanje je že upoštevano v tempu
            a = np.interp(np.arange(0, len(a) - 1, self.depth), np.arange(len(a)), a)
        loud = np.flatnonzero(np.abs(a) > 0.012 * np.abs(a).max())
        a = a[max(0, loud[0] - 880): loud[-1] + 2200].copy()
        a[:440] *= np.linspace(0, 1, 440); a[-1100:] *= np.linspace(1, 0, 1100)
        rms = np.sqrt((a[np.abs(a) > 0.01] ** 2).mean()); a *= min(0.11 / rms, 0.92 / np.abs(a).max())
        return a

    def say(self, text, pause=0.3):
        """Med povedmi pusti premolk: šala ga potrebuje."""
        out = []
        for s in re.split(r"(?<=[.!?])\s+", text.strip()):
            if out: out.append(np.zeros(int(self.sr * pause)))
            out.append(self.sentence(s))
        return np.concatenate(out)

def write(f, a, sr, kbps="40k"):
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "f32le", "-ar", str(sr), "-ac", "1", "-i", "-",
                    "-c:a", "libmp3lame", "-b:a", kbps, "-write_xing", "0", "-id3v2_version", "0", str(f)], input=a.astype(np.float32).tobytes(), check=True)

if __name__ == "__main__":
    cat, root, out = json.load(open(sys.argv[1])), sys.argv[2], pathlib.Path(sys.argv[3])
    out.mkdir(parents=True, exist_ok=True)
    depth, part, parts = (float(sys.argv[4]) if len(sys.argv) > 4 else 1.0), *((int(x) for x in sys.argv[5:7]) if len(sys.argv) > 6 else (0, 1))
    v = Voice(root, cat.values(), depth, 1 if parts > 1 else 0)
    for key, text in list(cat.items())[part::parts]:
        f = out / f"{key}.mp3"
        if not (f.exists() and f.stat().st_size): write(f, v.say(text), v.sr)
    print("konec")
