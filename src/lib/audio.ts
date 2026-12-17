import { audioKey, VOICE } from '../../shared/hash.js';
import { units } from './course';
import { allAudioOf, packAudio, soundAudio, storyAudio, talkAudio, tripAudio, wardrobeAudio } from './lesson';
import { verbAudio } from './verbs';

const url = (text: string) => `/a/${audioKey(text)}.mp3`;
const CACHE = `bora-audio-v${VOICE}`, VER = `?v=${VOICE}`;

// Один элемент на всё приложение: iOS разрешает звук только тому, который запустили касанием.
const el = new Audio();
let unlocked = false;
let token = 0;
let finish: (() => void) | null = null;

// Записи есть для всего курса, но не для слов, которые ученик добавил сам.
let all: Set<string> | null = null;
const recorded = () => (all ??= new Set([...units.flatMap(allAudioOf), ...soundAudio(), ...storyAudio(), ...tripAudio(), ...wardrobeAudio(), ...verbAudio(), ...packAudio(), ...talkAudio()].map((t) => t.trim())));
/** Есть живая запись, а не голос устройства. */
export const hasClip = (text: string) => recorded().has(text.trim());
export const canSay = (text: string) => !!text && (recorded().has(text.trim()) || !!deviceVoice());

const blobs = new Map<string, Promise<string>>();
function load(text: string): Promise<string> {
  const u = url(text);
  let b = blobs.get(u);
  if (!b) {
    b = fetch(u + VER).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.blob(); }).then((x) => URL.createObjectURL(x));
    b.catch(() => blobs.delete(u));
    blobs.set(u, b);
    if (blobs.size > 80) { const [k, v] = blobs.entries().next().value!; blobs.delete(k); v.then(URL.revokeObjectURL, () => {}); }
  }
  return b;
}
export const preload = (texts: string[]) => texts.filter((t) => recorded().has(t.trim())).forEach((t) => void load(t).catch(() => {}));

export function unlockAudio() {
  if (unlocked) return;
  unlocked = true;
  try { ctx ??= new AudioContext(); void ctx.resume(); } catch { /* без сигналов тоже можно */ } // заранее, чтобы первое касание не опоздало
  el.src = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
  el.play().catch(() => { unlocked = false; });
}

export function stopAudio() {
  token++;
  el.pause();
  window.speechSynthesis?.cancel();
  finish?.();
  finish = null;
}

/** Голос телефона берём только европейский: бразильский испортит произношение. */
export function deviceVoice(): SpeechSynthesisVoice | undefined {
  return window.speechSynthesis?.getVoices().find((v) => v.lang.replace('_', '-').toLowerCase() === 'pt-pt');
}
window.speechSynthesis?.getVoices(); // список голосов подгружается асинхронно

function speakDevice(text: string, slow: boolean): Promise<void> {
  return new Promise((done) => {
    const v = deviceVoice();
    if (!v) return done();
    const u = new SpeechSynthesisUtterance(text);
    u.voice = v; u.lang = v.lang; u.rate = slow ? 0.65 : 0.95;
    u.onend = u.onerror = () => done();
    finish = done;
    speechSynthesis.speak(u);
    setTimeout(done, 3000 + text.length * 160); // onend иногда не приходит
  });
}

/** Проигрывает фразу и ждёт конца. Возвращает false, если звука нет совсем. */
export function play(text: string, opt: { slow?: boolean; alt?: boolean } = {}): Promise<boolean> {
  return (current = start(text, opt));
}
let current: Promise<unknown> = Promise.resolve();
/** Ждёт, пока договорит текущая фраза, даже если за это время её включили ещё раз. */
export async function silence() {
  let p;
  do { p = current; await p; } while (p !== current);
}
async function start(text: string, opt: { slow?: boolean; alt?: boolean }): Promise<boolean> {
  stopAudio();
  if (!text) return false;
  const mine = ++token;
  if ((opt.alt || !recorded().has(text.trim())) && deviceVoice()) { await speakDevice(text, !!opt.slow); return true; }
  if (!recorded().has(text.trim())) return false;
  try {
    const src = await load(text);
    if (mine !== token) return true;
    el.src = src;
    el.preservesPitch = true;
    el.playbackRate = opt.slow ? 0.7 : 1;
    await new Promise<void>((done, fail) => {
      finish = done;
      el.onended = () => done();
      el.onerror = () => fail(new Error('audio'));
      el.play().catch(fail);
    });
    return true;
  } catch (e) {
    if (mine !== token) return true;
    if ((e as Error).name === 'NotAllowedError') return true; // браузер ждёт касания, кнопка звука на экране
    if (!deviceVoice()) return false;
    await speakDevice(text, !!opt.slow);
    return true;
  }
}

// ——— короткие сигналы ———
let ctx: AudioContext | null = null;
function tone(notes: [number, number, number][], type: OscillatorType = 'sine', vol = 0.12) {
  try {
    ctx ??= new AudioContext();
    void ctx.resume();
    for (const [f, at, len] of notes) {
      const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at;
      o.type = type; o.frequency.value = f;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + len);
      o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + len);
    }
  } catch { /* без звука тоже можно */ }
}
/** Щипок, похожий на маримбу: мягкое начало, короткий звонкий призвук, быстрое затухание. */
function pluck(f: number, vol: number) {
  tone([[f, 0, 0.22]], 'sine', vol);
  tone([[f * 3.98, 0, 0.05]], 'sine', vol * 0.35);
}
const SCALE = [0, 2, 4, 7, 9]; // пентатоника: любые ноты подряд звучат складно
export const fx = {
  /** Касание слова. n: каким по счёту оно встало во фразу, с каждым словом нота выше. */
  tap: (n = 0) => { const i = Math.min(n, 11); pluck(523.25 * 2 ** ((SCALE[i % 5] + 12 * Math.floor(i / 5)) / 12), 0.13); },
  /** Слово вернулось на место. */
  untap: (n = 0) => { const i = Math.min(n, 11); pluck(261.63 * 2 ** ((SCALE[i % 5] + 12 * Math.floor(i / 5)) / 12), 0.1); },
  /** combo: чем длиннее цепочка верных ответов, тем выше звук. */
  right: (combo = 0) => { const k = 2 ** (Math.min(combo, 12) / 12); tone([[660 * k, 0, 0.12], [988 * k, 0.09, 0.22]]); },
  coin: () => tone([[1319, 0, 0.08], [1760, 0.07, 0.25]], 'sine', 0.09),
  rattle: () => tone([0, 0.14, 0.28, 0.42].flatMap((t) => [[150, t, 0.06], [210, t + 0.05, 0.05]] as [number, number, number][]), 'triangle', 0.16),
  /** Сундук открылся. Чем реже вещь, тем длиннее и выше мелодия. */
  open: (rarity = 1) => tone([523, 659, 784, 1047, 1319, 1568].slice(0, 2 + rarity).map((f, i) => [f, i * 0.09, 0.3] as [number, number, number]).concat(rarity > 2 ? [[2093, 0.55, 0.7], [2637, 0.62, 0.8]] : []), 'sine', 0.1),
  crow: () => tone([[440, 0, 0.09], [587, 0.09, 0.09], [880, 0.18, 0.3], [700, 0.42, 0.22]], 'triangle', 0.07),
  wrong: () => tone([[220, 0, 0.18], [175, 0.12, 0.25]], 'triangle'),
  /** Петух сердится. mad: уже в ярости. */
  grumble: (mad = false) => tone(mad ? [[392, 0, 0.09], [294, 0.07, 0.1], [392, 0.16, 0.09], [247, 0.23, 0.12], [165, 0.34, 0.3]] : [[262, 0, 0.1], [208, 0.09, 0.12], [156, 0.2, 0.26]], 'sawtooth', mad ? 0.06 : 0.045),
  done: () => tone([[523, 0, 0.18], [659, 0.12, 0.18], [784, 0.24, 0.18], [1047, 0.36, 0.4]]),
};

// ——— загрузка для занятий без сети ———
export const audioList = () => [...recorded()].map(url);
export async function audioReady(): Promise<{ have: number; all: number }> {
  const all = audioList();
  if (!('caches' in window)) return { have: 0, all: all.length };
  const keys = new Set((await (await caches.open(CACHE)).keys()).map((r) => new URL(r.url).pathname));
  return { have: all.filter((u) => keys.has(u)).length, all: all.length };
}
export async function downloadAudio(onProgress: (have: number, all: number) => void, signal: AbortSignal) {
  const c = await caches.open(CACHE);
  const all = audioList();
  const keys = new Set((await c.keys()).map((r) => new URL(r.url).pathname));
  const todo = all.filter((u) => !keys.has(u));
  let have = all.length - todo.length;
  onProgress(have, all.length);
  const worker = async () => {
    for (let u = todo.shift(); u && !signal.aborted; u = todo.shift()) {
      const r = await fetch(u + VER, { signal });
      if (!r.ok) throw new Error('Не удалось скачать звук');
      await c.put(u, r);
      onProgress(++have, all.length);
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker));
}
