export type Word = { id: string; pt: string[]; ru: string[]; note?: string };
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
export type Stage = { id: string; title: string; level: string; goal: string; units: Unit[] };
export type SoundSet = { id: string; title: string; hint: string; pairs: [string, string, string, string][] };

/** Карточка интервального повторения (FSRS), поля сокращены ради размера синхронизации. */
export type Card = { due: number; s: number; d: number; r: number; l: number; st: number; lr: number };
export type DayStats = { xp: number; ms: number; lessons: number; reviews: number; speak: number; perfect: number };
export type Settings = {
  t: number; goalMin: number; hearts: boolean; speak: boolean; altVoice: boolean;
  sounds: boolean; theme: 'auto' | 'light' | 'dark'; onboarded: boolean;
};
export type Progress = {
  v: 1; epoch: number;
  cards: Record<string, Card>;
  lessons: Record<string, { n: number; best: number; t: number }>;
  days: Record<string, Record<string, Partial<DayStats>>>;
  skipped: Record<string, number>;
  ach: Record<string, number>;
  hearts: { n: number; t: number };
  settings: Settings;
};

export type LessonKind = 'words1' | 'words2' | 'grammar' | 'phrases' | 'dialogue' | 'final';

type Base = { key: string; card?: string; again?: boolean };
export type Exercise = Base & (
  | { t: 'intro'; word: Word }
  | { t: 'tip'; unit: Unit }
  | { t: 'choice'; dir: 'pt-ru' | 'ru-pt' | 'audio-ru'; prompt: string; say: string; answer: string; options: string[] }
  | { t: 'match'; pairs: { pt: string; ru: string }[] }
  | { t: 'type'; prompt: string; answers: string[]; strict?: boolean }
  | { t: 'dictation'; answers: string[]; ru: string }
  | { t: 'build'; dir: 'ru-pt' | 'audio-pt' | 'pt-ru'; prompt: string; say: string; answers: string[]; tiles: string[] }
  | { t: 'gap'; text: string; ru: string; hint?: string; options: string[]; answer: string; typed: boolean; label: string; say: string }
  | { t: 'speak'; pt: string; ru: string }
  | { t: 'story'; unit: Unit }
  | { t: 'quiz'; q: string; answer: string; options: string[]; unit: Unit }
  | { t: 'reply'; before: Line[]; line: Line; options: string[] }
  | { t: 'speed'; items: { pt: string; ru: string; wrong: string[]; card: string }[] }
);
