"""Озвучивает фразы курса голосом Piper (pt_PT, tugão) в public/a/*.mp3.

Запуск: python scripts/build-audio.py <путь к tugao.onnx>
Нужны: pip install piper-tts, ffmpeg в PATH. Готовые файлы не пересоздаются,
лишние удаляются.
"""
import io, json, re, subprocess, sys, wave
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "a"

# espeak путает открытые и закрытые гласные в этих формах, поэтому даём фонемы вручную.
FIX = {
    "pequeno": "pɨkˈenʊ", "pequena": "pɨkˈenɐ", "pequenos": "pɨkˈenʊʃ", "pequenas": "pɨkˈenɐʃ",
    "pequeno-almoço": "pɨkˈenʊ ɑlmˈosʊ",
    "pressa": "pɾˈɛsɐ", "depressa": "dɨpɾˈɛsɐ", "fecha": "fˈeʃɐ", "seca": "sˈekɐ",
    "gosto": "ɡˈɔʃtʊ", "começo": "kumˈɛsʊ", "quero": "kˈɛɾʊ", "queres": "kˈɛɾɨʃ", "querem": "kˈɛɾeɪm",
    "come": "kˈɔmɨ", "comes": "kˈɔmɨʃ", "comem": "kˈɔmeɪm", "tome": "tˈɔmɨ", "tomem": "tˈɔmeɪm",
    "fome": "fˈɔmɨ", "telefone": "tɨlɨfˈɔnɨ", "quem": "kˈeɪm", "porque": "pˈuɾkɨ", "foste": "fˈoʃtɨ",
    "este": "ˈeʃtɨ", "estes": "ˈeʃtɨʃ", "esse": "ˈesɨ", "neste": "nˈeʃtɨ", "olho": "ˈoʎʊ",
    "troco": "tɾˈokʊ", "concerto": "kõnsˈeɾtʊ", "ideia": "idˈeɪɐ", "ideias": "idˈeɪɐʃ", "ecrã": "ɛkɾˈɐ̃",
    "preocupar-se": "pɾiʲukupˈaɾsɨ", "convidei-os": "kõnvidˈeɪ uʃ", "conheço-a": "kõɲˈesʊ ɐ",
}
FIX_RE = re.compile(r"(?<![\w-])(" + "|".join(sorted(map(re.escape, FIX), key=len, reverse=True)) + r")(?![\w-])", re.I)

def prepare(text):
    t = text.replace("…", ".")
    if re.match(r"Almoço (sempre|ao|às)", t):  # глагол, а не «обед»
        t = "[[ ɑlmˈɔsʊ ]]" + t[6:]
    t = FIX_RE.sub(lambda m: f"[[ {FIX[m.group(1).lower()]} ]]", t)
    return t if re.search(r"[.!?]$", t) else t + "."

def stressed(text, vowel):
    """Форма глагола после местоимения: ставим под ударение ту гласную, которую подсказала таблица спряжений."""
    ph = "".join("".join(x) for x in voice.phonemize(text + "."))
    i = ph.rfind("ˈ")
    j = next((k for k in range(i + 1, len(ph)) if ph[k] in "eɛoɔiuaɐɨʊ"), -1)
    if i < 0 or j < 0 or ph[j] not in "eɛoɔɨ" or ph[j + 1:j + 2] in ("\u0303", "ɪ", "ʊ"):  # носовые и дифтонги не трогаем
        return text + "."
    return f"[[ {ph[:j]}{vowel}{ph[j + 1:]} ]]"

voice = cfg = None
def init(model):
    global voice, cfg
    import warnings; warnings.simplefilter("ignore")
    from piper import PiperVoice, SynthesisConfig
    voice = PiperVoice.load(model)
    cfg = SynthesisConfig(length_scale=1.08)

def render(item):
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        text = stressed(item["text"], item["v"]) if "v" in item else prepare(item["text"])
        voice.synthesize_wav(text, w, syn_config=cfg)
    dst = OUT / f"{item['key']}.mp3"
    af = "silenceremove=start_periods=1:start_threshold=-50dB,adelay=60,apad=pad_dur=0.12,volume=-1.5dB"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", "-", "-af", af, "-ac", "1", "-b:a", "48k", str(dst)], input=buf.getvalue(), check=True)
    return 1

if __name__ == "__main__":
    items = json.loads((ROOT / "scripts" / "audio-list.json").read_text("utf8"))
    OUT.mkdir(parents=True, exist_ok=True)
    keys = {i["key"] for i in items}
    for f in OUT.glob("*.mp3"):
        if f.stem not in keys: f.unlink()
    todo = [i for i in items if not (OUT / f"{i['key']}.mp3").exists()]
    print(f"всего {len(items)}, озвучить {len(todo)}", flush=True)
    with ProcessPoolExecutor(4, initializer=init, initargs=(sys.argv[1],)) as ex:
        for n, _ in enumerate(ex.map(render, todo, chunksize=8), 1):
            if n % 300 == 0: print(n, flush=True)
    size = sum(f.stat().st_size for f in OUT.glob("*.mp3"))
    print(f"готово: {len(list(OUT.glob('*.mp3')))} файлов, {size/1e6:.1f} МБ")
