"""Озвучивает фразы курса женским голосом F07 (tiny-voca-pt-pt 2.1, Apache 2.0) в public/a/*.mp3.

Запуск: python scripts/build-audio.py <папка с tiny-voca-pt-pt-2.1.onnx и .json> <папка docs из github.com/joseruimemory/tiny-voca-pt-pt>
Нужны: node и ffmpeg в PATH, pip install numpy onnxruntime.
Готовые файлы не пересоздаются, лишние удаляются. Чтобы перезаписать всё, добавь --all.

После полной перезаписи подними VOICE в shared/hash.js, иначе на телефонах останутся старые записи.
"""
import io, json, subprocess, sys, wave
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "a"
SPEED = 0.93   # чуть медленнее обычной речи
PAUSE = 0.28   # между предложениями, секунды
LOUD = 0.11    # средняя громкость речи, чтобы записи не прыгали


class Voice:
    """Запуск модели. Подъём тона в вопросах «да или нет» переписан на Python из docs/subida.js того же проекта (© 2026 José Rui, Apache 2.0)."""

    def __init__(self, folder):
        import onnxruntime as ort
        o = ort.SessionOptions(); o.intra_op_num_threads = 1
        self.net = ort.InferenceSession(f"{folder}/tiny-voca-pt-pt-2.1.onnx", o, providers=["CPUExecutionProvider"])
        self.cfg = json.loads(Path(folder, "tiny-voca-pt-pt-2.1.json").read_text("utf8"))
        self.names = [x.name for x in self.net.get_outputs()]
        self.rate = self.cfg["sample_rate"]

    def run(self, ids, stress, noise, offset=None):
        import numpy as np
        zero, one = np.zeros((1, 1), np.float32), lambda v: np.array([v], np.float32)
        out = self.net.run(None, dict(
            tokens=np.array([ids], np.int64), stress=np.array([stress], np.int64), voice=np.array([0], np.int64), speed=one(SPEED),
            pitch_shift=one(0), pitch_range=one(1), noise=noise[None], pitch_offset=zero if offset is None else offset[None].astype(np.float32), voice_boost=zero))
        return dict(zip(self.names, out))

    def say(self, ids, stress, rise):
        import numpy as np
        hop = self.cfg["hop"]
        noise = np.random.default_rng(0).standard_normal(hop * min(self.cfg["max_frames"], int(24 * len(ids) / SPEED) + 64)).astype(np.float32)
        o = self.run(ids, stress, noise)
        length = o["durations"].ravel().astype(int); n = int(length.sum())
        offset = self.rise(o, ids, stress, length, n) if rise else None
        if offset is not None: o = self.run(ids, stress, noise, offset)
        return o["audio"].ravel()[:n * hop]

    def rise(self, o, ids, stress, length, n):
        import numpy as np
        R, frame = self.cfg["rise"], self.cfg["hop"] / self.rate
        db = 20 / np.log(10) * R["energy_scale"]
        pitch, voiced, energy, ratio = (o[k].ravel()[:n] for k in ("pitch", "voicing", "energy", "voice_ratio"))
        start = np.concatenate([[0], np.cumsum(length)[:-1]]); vowels = set(R["vowel_tokens"])
        tonic = [k for k, t in enumerate(ids) if t in vowels and stress[k] == 1]; v = np.nonzero(voiced > 0)[0]
        if not tonic or len(v) < 3: return None
        gate = np.quantile(energy, .95) - R["gate_db"] / db
        heard = [i for i in v if energy[i] > gate and ratio[i] > R["voice_db"]]
        a, b = int(start[tonic[-1]]), int(heard[-1] if heard else v[-1])
        if (b - a) * frame <= R["shortest"]: return None
        smooth = np.array([pitch[max(0, i - 1):i + 2].mean() for i in range(n)]); middle = np.sort(pitch[v])[(len(v) - 1) >> 1]
        i = np.arange(n); target = np.array(R["target"]) * np.log(2) / 12 * R["scale"]
        d = np.maximum(middle + np.interp(np.clip((i - a) / (b - a), 0, 1), R["points"], target) - smooth, 0)
        lead = max(1, round(R["lead"] / frame)); first, last = d[a], d[b]
        return np.where(i < a, np.clip((i - (a - lead)) / lead, 0, 1) * first, np.where(i > b, last, d))


voice = None
def init(folder):
    global voice
    voice = Voice(folder)

def render(item):
    import numpy as np
    gap, parts = np.zeros(int(PAUSE * voice.rate), np.float32), []
    for p in item["parts"]: parts += [gap, voice.say(p["ids"], p["stress"], p["rise"])]
    x = np.concatenate(parts[1:])
    frames = np.sqrt((x[:len(x) // 480 * 480].reshape(-1, 480) ** 2).mean(1)); speech = frames[frames > frames.max() * .1]
    x = x * (LOUD / np.sqrt((speech ** 2).mean())); x = x * min(1, .97 / np.abs(x).max())
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(voice.rate); w.writeframes((x * 32767).astype(np.int16).tobytes())
    af = "silenceremove=start_periods=1:start_threshold=-50dB,adelay=60,apad=pad_dur=0.12"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", "-", "-af", af, "-ac", "1", "-b:a", "48k", str(OUT / f"{item['key']}.mp3")], input=buf.getvalue(), check=True)
    return len(x) / voice.rate

if __name__ == "__main__":
    model, docs = sys.argv[1:3]
    source = (ROOT / "scripts" / "audio-list.json").read_bytes()
    items = json.loads(subprocess.run(["node", str(ROOT / "scripts" / "voice-text.cjs"), docs], input=source, capture_output=True, check=True).stdout)
    OUT.mkdir(parents=True, exist_ok=True)
    keys = {i["key"] for i in items}
    for f in OUT.glob("*.mp3"):
        if f.stem not in keys: f.unlink()
    todo = items if "--all" in sys.argv else [i for i in items if not (OUT / f"{i['key']}.mp3").exists()]
    print(f"всего {len(items)}, озвучить {len(todo)}", flush=True)
    total = 0
    with ProcessPoolExecutor(4, initializer=init, initargs=(model,)) as ex:
        for n, sec in enumerate(ex.map(render, todo, chunksize=8), 1):
            total += sec
            if n % 500 == 0: print(n, flush=True)
    size = sum(f.stat().st_size for f in OUT.glob("*.mp3"))
    print(f"готово: {len(list(OUT.glob('*.mp3')))} файлов, {size / 1e6:.1f} МБ, записано {total / 60:.0f} мин звука")
