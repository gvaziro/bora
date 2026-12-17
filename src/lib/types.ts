/** ex: пример из набора слов. at: где в нём само слово (начало и длина), на этом месте делаем пропуск. */
export type Word = { id: string; pt: string[]; ru: string[]; note?: string; ex?: { pt: string; ru: string; at: [number, number] } };
/** Тематический набор слов вне основного пути. after: тема, после которой он по силам. */
export type Pack = { id: string; group: string; title: string; ru: string; icon: string; after: string; words: Word[] };
/** Рассказ на время: secs это длина трёх кругов. */
export type Talk = { id: string; title: string; ru: string; icon: string; after: string; secs: number[]; points: { pt: string; ru: string }[]; useful: { pt: string; ru: string }[] };
/** Остановка на дороге петуха домой. km: сколько очков нужно, чтобы до неё дойти. */
export type Stop = { id: string; name: string; ru: string; km: number; scene: string; pt: string; tr: string; fact: string };
/** Вещь петуха. cost: цена, у особых вещей 0. set: из какого набора. Особые вещи дают за набор целиком (prize), за награду (ach) или за задания месяца (month). */
export type Item = { id: string; slot: Slot; pt: string; ru: string; rarity: 1 | 2 | 3 | 4; cost: number; set?: string; prize?: string; ach?: string; month?: number };
export type Outfit = { id: string; pt: string; ru: string };
export type Phrase = { id: string; pt: string[]; ru: string };
export type Drill = { id: string; text: string; options: string[]; ru: string; hint?: string };
export type Line = { who: string; pt: string; ru: string };
export type Unit = {
  id: string; title: string; ru: string; icon: string; goal: string;
  words: Word[]; phrases: Phrase[]; drills: Drill[];
  tip: { title: string; body: string[] };
  dialogue: { title: string; lines: Line[] };
  quiz: { q: string; options: string[] }[];
};
/** packs: наборы, слова которых встречаются в рассказе. У глав истории про петуха их нет. */
export type Story = { id: string; packs?: string[]; title: string; ru: string; after: string; icon: string; lines: { pt: string; ru: string }[]; quiz: { q: string; options: string[] }[]; dict: Record<string, string> };
export type Stage = { id: string; title: string; level: string; goal: string; units: Unit[] };
export type SoundSet = { id: string; title: string; hint: string; pairs: [string, string, string, string][] };

/** Карточка интервального повторения (FSRS), поля сокращены ради размера синхронизации. */
export type Card = { due: number; s: number; d: number; r: number; l: number; st: number; lr: number };
/** xp: километры пути. grains: зёрна за занятия. combo: самая длинная цепочка верных ответов. read, verbs, words: прочитанные тексты, тренировки глаголов, новые слова. */
export type DayStats = { xp: number; ms: number; lessons: number; reviews: number; speak: number; perfect: number; grains: number; combo: number; read: number; verbs: number; words: number };
export type Palette = 'rosa' | 'azul' | 'lavanda' | 'menta' | 'pessego';
export type Slot = 'skin' | 'head' | 'eyes' | 'neck' | 'back' | 'wing' | 'feet' | 'pet';
export type Settings = {
  t: number; goalMin: number; hearts: boolean /* петух следит за уроком; раньше здесь были сердечки */; speak: boolean; altVoice: boolean;
  sounds: boolean; theme: 'auto' | 'light' | 'dark'; onboarded: boolean;
  color: Palette; wear: Partial<Record<Slot, string>>;
  quick: boolean; // после верного ответа сразу дальше
  haptic: boolean; // вибрация под пальцем
  wish?: string; // вещь, на которую ученик копит
};
/** Слово, которое ученик записал сам. ctx: предложение, из которого оно взято. */
export type Own = { pt: string; ru: string; ctx?: string; t: number; del?: boolean };
export type Progress = {
  v: 1; epoch: number;
  cards: Record<string, Card>;
  lessons: Record<string, { n: number; best: number; t: number }>;
  days: Record<string, Record<string, Partial<DayStats>>>;
  skipped: Record<string, number>;
  ach: Record<string, number>;
  own: Record<string, Own>;
  hearts: { n: number; t: number }; // больше не используется, нужно старым копиям
  /** Зёрна помимо уроков: награды с плюсом, покупки с минусом. Ключ говорит за что, поэтому дважды не начислится. */
  ledger: Record<string, number>;
  quest: { day: string; ids: string[] };
  settings: Settings;
};

export type Tense = 'pres' | 'perf' | 'imp' | 'fut' | 'cond' | 'ip' | 'conj' | 'fconj';
export type LessonKind = 'words1' | 'words2' | 'grammar' | 'phrases' | 'dialogue' | 'final';

type Base = { key: string; card?: string; again?: boolean };
export type Exercise = Base & (
  | { t: 'intro'; word: Word; skippable?: boolean }
  | { t: 'tip'; unit: Unit }
  | { t: 'choice'; dir: 'pt-ru' | 'ru-pt' | 'audio-ru'; prompt: string; say: string; answer: string; options: string[] }
  | { t: 'match'; pairs: { pt: string; ru: string }[] }
  | { t: 'type'; prompt: string; answers: string[]; strict?: boolean }
  | { t: 'dictation'; answers: string[]; ru: string }
  | { t: 'build'; dir: 'ru-pt' | 'audio-pt' | 'pt-ru'; prompt: string; say: string; answers: string[]; tiles: string[] }
  | { t: 'gap'; text: string; ru: string; hint?: string; options: string[]; answer: string; typed: boolean; label: string; say: string; mean?: Record<string, string>; verb?: { inf: string; tense: Tense; person: number } }
  | { t: 'speak'; pt: string; ru: string }
  | { t: 'story'; unit: Unit }
  | { t: 'read'; story: Story }
  | { t: 'role'; unit: Unit; who: string; round: number }
  | { t: 'talk'; talk: Talk }
  | { t: 'quiz'; q: string; answer: string; options: string[]; unit?: Unit; story?: Story }
  | { t: 'reply'; before: Line[]; line: Line; options: string[] }
  | { t: 'speed'; items: { pt: string; ru: string; wrong: string[]; card: string }[] }
);
