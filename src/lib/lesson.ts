import { course, isPack, packs, type Place, unitById, unitIndex, units, wordById } from './course';
import { normalize, stripAccents, tokens } from './text';
import type { Card, Drill, Exercise, LessonKind, Own, Pack, Phrase, Progress, Stage, Story, Talk, Tense, Unit, Word } from './types';
import { tenseById, verbByInf, verbTask } from './verbs';

export const KINDS: { kind: LessonKind; title: string; about: string }[] = [
  { kind: 'words1', title: 'Новые слова', about: 'Первая половина слов темы' },
  { kind: 'words2', title: 'Ещё слова', about: 'Вторая половина и повтор первой' },
  { kind: 'grammar', title: 'Грамматика', about: 'Правило и тренировка вперемешку со старым' },
  { kind: 'phrases', title: 'Фразы', about: 'Собираем и пишем предложения' },
  { kind: 'dialogue', title: 'Диалог', about: 'Слушаем, понимаем, отвечаем' },
  { kind: 'final', title: 'Беглость', about: 'Вспоминаем всё быстро и вслух' },
];
export const lessonId = (u: Unit, k: LessonKind) => `${u.id}:${k}`;

// ——— мелкие помощники ———
export function shuffle<T>(a: readonly T[]): T[] {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; }
  return r;
}
const sample = <T,>(a: readonly T[], n: number) => shuffle(a).slice(0, n);
const uniq = <T,>(a: T[]) => [...new Set(a)];
let seq = 0;
const key = () => `e${++seq}`;
export const ruOf = (w: Word) => w.ru.join(', ');

const before = (u: Unit) => units.slice(0, unitIndex.get(u.id)!);
const half = (u: Unit) => Math.ceil(u.words.length / 2);

function around(from: Place): Word[] {
  if (isPack(from)) return [...shuffle(from.words), ...shuffle(packs.filter((k) => k !== from && k.group === from.group).flatMap((k) => k.words))];
  const i = unitIndex.get(from.id)!;
  return [...shuffle(from.words), ...shuffle(units.slice(Math.max(0, i - 3), i).flatMap((u) => u.words)), ...shuffle(units.slice(i + 1, i + 3).flatMap((u) => u.words))];
}
/** Неверные варианты: сперва из той же темы, потом из соседних, без совпадений по смыслу. */
function distractors(w: Word, side: 'pt' | 'ru', n: number, from: Place): string[] {
  const near = around(from);
  const mine = new Set(w.ru.map(normalize));
  const ok = near.filter((x) => x.id !== w.id && !x.ru.some((r) => mine.has(normalize(r))) && normalize(x.pt[0]) !== normalize(w.pt[0]));
  // Похожие по форме (артикль, глагол) отвлекают честнее, чем случайные.
  const shape = (p: string) => (/^(o|a|os|as) /.test(p) ? 'n' : /[aei]r$/.test(p) ? 'v' : 'x');
  const same = ok.filter((x) => shape(x.pt[0]) === shape(w.pt[0]));
  const list = [...same.slice(0, n), ...ok].map((x) => (side === 'pt' ? x.pt[0] : ruOf(x)));
  return uniq(list).filter((x) => x !== (side === 'pt' ? w.pt[0] : ruOf(w))).slice(0, n);
}

// ——— упражнения со словом ———
const intro = (w: Word): Exercise => ({ key: key(), t: 'intro', word: w });
function choice(w: Word, u: Place, dir: 'pt-ru' | 'ru-pt' | 'audio-ru'): Exercise {
  const side = dir === 'ru-pt' ? 'pt' : 'ru';
  const answer = side === 'pt' ? w.pt[0] : ruOf(w);
  return { key: key(), card: w.id, t: 'choice', dir, prompt: dir === 'ru-pt' ? ruOf(w) : w.pt[0], say: w.pt[0], answer, options: shuffle([answer, ...distractors(w, side, 3, u)]) };
}
const typeWord = (w: Word): Exercise => ({ key: key(), card: w.id, t: 'type', prompt: ruOf(w) + (w.note ? ` (${w.note})` : ''), answers: w.pt });

// ——— упражнения с фразой ———
const bare = (s: string) => normalize(s).split(' ');
const core = (w: Word) => bare(w.pt[0]).filter((t) => !['o', 'a', 'os', 'as', 'um', 'uma', 'de', 'se', 'é'].includes(t));
export const phraseHas = (p: Phrase, w: Word) => {
  const c = core(w), t = bare(p.pt[0]);
  return c.length > 0 && c.every((x) => t.includes(x));
};

function build(p: Phrase, u: { phrases: Phrase[] }, dir: 'ru-pt' | 'audio-pt' | 'pt-ru', card?: string): Exercise {
  const lang = dir === 'pt-ru' ? 'ru' : 'pt';
  const text = (x: Phrase) => (lang === 'ru' ? x.ru : x.pt[0]);
  const right = tokens(text(p), lang);
  const have = new Set(right.map((t) => t.toLowerCase()));
  const extra = uniq(shuffle(u.phrases.filter((x) => x !== p).flatMap((x) => tokens(text(x), lang)))).filter((t) => !have.has(t.toLowerCase()) && t.length > 1);
  const n = Math.min(4, Math.max(2, 9 - right.length));
  return { key: key(), card, t: 'build', dir, prompt: dir === 'pt-ru' ? p.pt[0] : p.ru, say: p.pt[0], answers: lang === 'ru' ? [p.ru] : p.pt, tiles: shuffle([...right, ...extra.slice(0, n)]) };
}
const typePhrase = (p: Phrase, card?: string): Exercise => ({ key: key(), card, t: 'type', prompt: p.ru, answers: p.pt });
const dictation = (p: Phrase, card?: string): Exercise => ({ key: key(), card, t: 'dictation', answers: [p.pt[0]], ru: p.ru });
const speak = (p: { pt: string; ru: string }): Exercise => ({ key: key(), t: 'speak', pt: p.pt, ru: p.ru });

/** Пропуск в знакомой фразе: слово вспоминается в контексте, а не само по себе. */
function cloze(p: Phrase, w: Word, u: Unit, typed: boolean): Exercise | null {
  const target = core(w).sort((a, b) => b.length - a.length)[0];
  if (!target || target.length < 3) return null;
  const m = p.pt[0].match(new RegExp(`(?<![\\p{L}-])${target.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}-])`, 'iu'));
  if (!m) return null;
  const word = m[0].toLowerCase();
  const pool = uniq([...u.words, ...before(u).slice(-2).flatMap((x) => x.words)].filter((x) => x.id !== w.id).map((x) => core(x).sort((a, b) => b.length - a.length)[0]).filter((x): x is string => !!x && x.length > 2 && x !== word));
  if (pool.length < 2) return null;
  return { key: key(), card: w.id, t: 'gap', label: 'Вставь слово', text: p.pt[0].replace(m[0], '___'), ru: p.ru, options: shuffle([word, ...sample(pool, 2)]), answer: word, typed, say: p.pt[0] };
}
const drill = (d: Drill, u: Unit, typed: boolean): Exercise => ({ key: key(), card: `g:${u.id}`, t: 'gap', label: 'Выбери форму', text: d.text, ru: d.ru, hint: d.hint, options: shuffle(d.options), answer: d.options[0], typed, say: d.text.replace('___', d.options[0]) });

/** Фразы, в которых меньше всего незнакомых слов, идут первыми. */
function easiest(u: Unit, introduced: Word[], n: number): Phrase[] {
  const seen = new Set<string>();
  for (const x of before(u)) for (const t of [...x.words.flatMap((w) => w.pt), ...x.phrases.flatMap((p) => p.pt)]) bare(t).forEach((k) => seen.add(k));
  for (const w of introduced) for (const t of w.pt) bare(t).forEach((k) => seen.add(k));
  return u.phrases.map((p) => {
    const t = bare(p.pt[0]);
    const isNew = introduced.some((w) => phraseHas(p, w));
    return { p, cost: t.filter((x) => !seen.has(x)).length + t.length * 0.08 - (isNew ? 1 : 0) };
  }).sort((a, b) => a.cost - b.cost).slice(0, n).map((x) => x.p);
}

/** Старые темы подмешиваются: недавние чаще, но и далёкие попадаются. */
function olderDrills(u: Unit, n: number): Exercise[] {
  const prev = before(u);
  const pick = uniq([...sample(prev.slice(-3), 2), ...sample(prev, n)]).slice(0, n);
  return pick.map((x) => drill(sample(x.drills, 1)[0], x, unitIndex.get(u.id)! - unitIndex.get(x.id)! > 3));
}

function wordsLesson(u: Unit, part: 0 | 1): Exercise[] {
  const h = half(u);
  const now = part ? u.words.slice(h) : u.words.slice(0, h);
  const out: Exercise[] = [];
  if (part) for (const w of sample(u.words.slice(0, h), 3)) out.push(typeWord(w));
  for (let i = 0; i < now.length; i += 3) {
    const chunk = now.slice(i, i + 3);
    chunk.forEach((w) => out.push(intro(w)));
    shuffle(chunk).forEach((w, j) => out.push(choice(w, u, j % 2 ? 'audio-ru' : 'pt-ru')));
    // Возврат к предыдущей тройке: первое вспоминание с небольшим промежутком.
    if (i >= 3) out.push(choice(now[i - 3 + Math.floor(Math.random() * 3)], u, 'ru-pt'));
  }
  out.push(match(now, u));
  const ph = easiest(u, part ? u.words : now, 4);
  if (ph[0]) out.push(build(ph[0], u, 'pt-ru'));
  shuffle(now).slice(0, 5).forEach((w) => out.push(typeWord(w)));
  if (ph[1]) out.push(build(ph[1], u, 'ru-pt'));
  if (ph[2]) out.push(build(ph[2], u, 'audio-pt'));
  if (ph[0]) out.push(speak({ pt: ph[0].pt[0], ru: ph[0].ru }));
  return out;
}
function match(words: Word[], u: Place): Exercise {
  const pairs: { pt: string; ru: string }[] = [];
  for (const w of [...shuffle(words), ...shuffle(u.words)]) {
    const p = { pt: w.pt[0], ru: ruOf(w) };
    if (pairs.length < 5 && !pairs.some((x) => x.pt === p.pt || x.ru === p.ru)) pairs.push(p);
  }
  return { key: key(), t: 'match', pairs };
}

function grammarLesson(u: Unit): Exercise[] {
  const d = shuffle(u.drills);
  const ph = shuffle(u.phrases);
  return [
    { key: key(), t: 'tip', unit: u },
    ...d.slice(0, 4).map((x) => drill(x, u, false)),
    build(ph[0], u, 'ru-pt'),
    ...mix(d.slice(4).map((x) => drill(x, u, true)), olderDrills(u, 3)),
    build(ph[1], u, 'audio-pt'),
    typePhrase(ph[2]),
  ];
}
function mix<T>(a: T[], b: T[]): T[] {
  const out: T[] = [];
  for (let i = 0; i < Math.max(a.length, b.length); i++) { if (a[i]) out.push(a[i]); if (b[i]) out.push(b[i]); }
  return out;
}

function phrasesLesson(u: Unit): Exercise[] {
  const ph = shuffle(u.phrases);
  const old = before(u).slice(-6).flatMap((x) => x.phrases.map((p) => ({ p, x })));
  const gaps = shuffle(u.words).flatMap((w) => { const p = u.phrases.find((q) => phraseHas(q, w)); const g = p && cloze(p, w, u, false); return g ? [g] : []; }).slice(0, 2);
  const rest = sample(old, 2);
  return [
    build(ph[0], u, 'pt-ru'), build(ph[1], u, 'ru-pt'), gaps[0], build(ph[2], u, 'audio-pt'), speak({ pt: ph[1].pt[0], ru: ph[1].ru }),
    rest[0] && build(rest[0].p, rest[0].x, 'ru-pt'), build(ph[3], u, 'ru-pt'), gaps[1], typePhrase(ph[4]), dictation(ph[5]),
    rest[1] && typePhrase(rest[1].p), typePhrase(ph[6]), dictation(ph[7]), speak({ pt: ph[4].pt[0], ru: ph[4].ru }),
  ].filter((x): x is Exercise => !!x);
}

function dialogueLesson(u: Unit): Exercise[] {
  const L = u.dialogue.lines;
  // Роль: отвечаем за второго собеседника, вариант выбираем из реплик этого же диалога.
  const turns = L.map((l, i) => i).filter((i) => i > 0 && L[i].who !== L[i - 1].who);
  const replies = sample(turns, 3).sort((a, b) => a - b).map((i): Exercise => ({
    key: key(), t: 'reply', before: L.slice(Math.max(0, i - 2), i), line: L[i],
    options: shuffle([L[i].pt, ...sample(L.filter((_, j) => j !== i && Math.abs(j - i) > 1).map((l) => l.pt), 2)]),
  }));
  const asPhrase = (i: number): Phrase => ({ id: `${u.id}l${i}`, pt: [L[i].pt], ru: L[i].ru });
  const short = L.map((_, i) => i).filter((i) => tokens(L[i].pt).length >= 3 && tokens(L[i].pt).length <= 10);
  const s = sample(short, 3);
  return [
    { key: key(), t: 'story', unit: u },
    ...u.quiz.map((q): Exercise => ({ key: key(), t: 'quiz', q: q.q, answer: q.options[0], options: shuffle(q.options), unit: u })),
    ...replies,
    ...(s[0] !== undefined ? [build(asPhrase(s[0]), u, 'audio-pt')] : []),
    ...(s[1] !== undefined ? [build(asPhrase(s[1]), u, 'ru-pt')] : []),
    ...s.slice(0, 2).map((i) => speak({ pt: L[i].pt, ru: L[i].ru })),
  ];
}

export function speedItems(pool: { word: Word; place: Place }[], n = 40) {
  const list = shuffle(pool);
  while (list.length && list.length < n) list.push(...shuffle(pool));
  return list.slice(0, n).map(({ word, place }) => ({ pt: word.pt[0], ru: ruOf(word), wrong: distractors(word, 'ru', 2, place), card: word.id }));
}

function finalLesson(u: Unit): Exercise[] {
  const ph = shuffle(u.phrases);
  const d = shuffle(u.drills);
  const pool = [...before(u).slice(-2), u].flatMap((x) => x.words.map((word) => ({ word, place: x })));
  return [
    ...shuffle(u.words).slice(0, 4).map(typeWord),
    typePhrase(ph[0]), drill(d[0], u, true), dictation(ph[1]), drill(d[1], u, true), speak({ pt: ph[2].pt[0], ru: ph[2].ru }),
    typePhrase(ph[2]), ...olderDrills(u, 2), dictation(ph[3]), typePhrase(ph[4]), speak({ pt: ph[0].pt[0], ru: ph[0].ru }),
    { key: key(), t: 'speed', items: speedItems(pool) },
  ];
}

// ——— наборы слов ———
export const PARTS = [0, 1, 2];
export const partId = (k: Pack, part: number) => `${k.id}:${part + 1}`;
export const partWords = (k: Pack, part: number) => k.words.slice(Math.round((k.words.length * part) / 3), Math.round((k.words.length * (part + 1)) / 3));
const example = (w: Word): Phrase => ({ id: w.id, pt: [w.ex!.pt], ru: w.ex!.ru });
/** Слово в том виде, в каком оно стоит в примере. */
export const inExample = (w: Word) => { const [from, len] = w.ex!.at, t = w.ex!.pt.slice(from, from + len); return /\p{Lu}/u.test(w.pt[0]) ? t : t.toLowerCase(); };
/** Форма в примере совпадает с начальной, её честно просить вписать с первых дней. */
const sameForm = (w: Word) => w.pt.some((x) => ` ${normalize(x)} `.includes(` ${normalize(inExample(w))} `));

function gapIn(w: Word, k: Pack, typed: boolean): Exercise {
  const { pt, ru, at: [from, len] } = w.ex!, answer = inExample(w);
  const kind = (x: Word) => (/^(o|os) /.test(x.pt[0]) ? 'o' : /^(a|as) /.test(x.pt[0]) ? 'a' : /r(-se)?$/.test(x.pt[0]) ? 'v' : 'x');
  const rest = shuffle(k.words.filter((x) => x !== w && normalize(inExample(x)) !== normalize(answer)));
  const wrong = [...rest.filter((x) => kind(x) === kind(w)), ...rest.filter((x) => kind(x) !== kind(w))].slice(0, 2);
  return {
    key: key(), card: w.id, t: 'gap', label: 'Вставь слово', text: `${pt.slice(0, from)}___${pt.slice(from + len)}`, ru, typed, say: pt, answer,
    options: shuffle([answer, ...wrong.map(inExample)]), mean: Object.fromEntries(wrong.map((x) => [inExample(x), `${x.pt[0]} значит «${ruOf(x)}».`])), ...(typed ? { hint: ruOf(w) } : {}),
  };
}

/** Часть набора: восемь слов. Сначала в лицо, потом в предложении, в конце по памяти. */
export function makePack(k: Pack, part: number): Exercise[] {
  const now = partWords(k, part), before = k.words.slice(0, k.words.indexOf(now[0]));
  const out: Exercise[] = sample(before, 3).map(typeWord);
  for (let i = 0; i < now.length; i += 4) {
    const chunk = now.slice(i, i + 4);
    chunk.forEach((w) => out.push({ key: key(), t: 'intro', word: w, skippable: true }));
    shuffle(chunk).forEach((w, j) => out.push(choice(w, k, j % 2 ? 'audio-ru' : 'pt-ru')));
    if (i) sample(now.slice(0, i), 2).forEach((w) => out.push(choice(w, k, 'ru-pt')));
  }
  const order = shuffle(now), phrases = k.words.map(example);
  out.push(match(now, k));
  order.slice(0, 4).forEach((w) => out.push(gapIn(w, k, false)));
  order.slice(4).forEach((w) => out.push(typeWord(w)));
  const fit = order.filter((w) => tokens(w.ex!.pt).length >= 3);
  if (fit[0]) out.push(build(example(fit[0]), { phrases }, 'ru-pt', fit[0].id));
  order.slice(0, 2).forEach((w) => out.push(sameForm(w) ? gapIn(w, k, true) : typeWord(w)));
  if (fit[1]) out.push(speak({ pt: fit[1].ex!.pt, ru: fit[1].ex!.ru }));
  return out;
}

/** Повторение слова из набора: контекстом всегда служит его собственный пример. */
function packTask(w: Word, k: Pack, s: number): Exercise {
  const r = Math.random(), phrases = k.words.map(example), long = tokens(w.ex!.pt).length >= 3;
  if (s < 4) return r < 0.3 ? choice(w, k, 'ru-pt') : r < 0.55 ? choice(w, k, 'audio-ru') : r < 0.8 ? gapIn(w, k, false) : typeWord(w);
  if (s < 15) return r < 0.25 && long ? build(example(w), { phrases }, r < 0.12 ? 'audio-pt' : 'ru-pt', w.id) : r < 0.6 ? gapIn(w, k, sameForm(w)) : typeWord(w);
  return r < 0.2 && long ? dictation(example(w), w.id) : r < 0.55 ? gapIn(w, k, true) : typeWord(w);
}

export function makeLesson(u: Unit, kind: LessonKind): Exercise[] {
  switch (kind) {
    case 'words1': return wordsLesson(u, 0);
    case 'words2': return wordsLesson(u, 1);
    case 'grammar': return grammarLesson(u);
    case 'phrases': return phrasesLesson(u);
    case 'dialogue': return dialogueLesson(u);
    case 'final': return finalLesson(u);
  }
}

/** Карточки, которые появляются в повторении после урока. */
export function lessonCards(u: Unit, kind: LessonKind): string[] {
  const h = half(u);
  if (kind === 'words1') return u.words.slice(0, h).map((w) => w.id);
  if (kind === 'words2') return u.words.slice(h).map((w) => w.id);
  if (kind === 'grammar') return [`g:${u.id}`];
  return [];
}

/** Повторение: чем прочнее слово, тем труднее задание. */
export function reviewFor(id: string, c: Card | undefined, p: Progress): Exercise[] {
  if (id.startsWith('g:')) {
    const u = unitById.get(id.slice(2));
    return u ? sample(u.drills, 2).map((d, i) => drill(d, u, i === 1 || (c?.s ?? 0) > 10)) : [];
  }
  if (id.startsWith('v:')) {
    const [, inf, tense] = id.split(':');
    return verbByInf.has(inf) && tenseById.has(tense as Tense) ? [verbTask(inf, tense as Tense, (c?.s ?? 0) >= 3)] : [];
  }
  if (id.startsWith('m:')) return ownTasks(id, c, p);
  const hit = wordById.get(id);
  if (!hit) return []; // слово убрали из курса
  const { word: w, place: u } = hit;
  const s = c?.s ?? 0;
  if (isPack(u)) return [packTask(w, u, s)];
  // Контекст берём только из тем, до которых ученик уже дошёл.
  const ctx = units.filter((x) => x === u || p.lessons[`${x.id}:phrases`]).flatMap((x) => x.phrases).filter((q) => phraseHas(q, w));
  const phrase = sample(ctx, 1)[0];
  const r = Math.random();
  if (s < 4) return [r < 0.35 ? choice(w, u, 'ru-pt') : r < 0.65 ? choice(w, u, 'audio-ru') : typeWord(w)];
  if (phrase && s < 15) return [(r < 0.5 && cloze(phrase, w, u, r < 0.25)) || (r < 0.75 ? build(phrase, u, r < 0.6 ? 'audio-pt' : 'ru-pt', w.id) : typeWord(w))];
  if (phrase && r < 0.55) return [r < 0.2 ? dictation(phrase, w.id) : r < 0.4 ? typePhrase(phrase, w.id) : cloze(phrase, w, u, true) ?? typeWord(w)];
  return [typeWord(w)];
}
/** Своё слово: сначала узнать, потом вспомнить. Если оно взято из истории, вставляем его в то же предложение. */
function ownTasks(id: string, c: Card | undefined, p: Progress): Exercise[] {
  const o = p.own[id];
  if (!o || o.del) return [];
  const s = c?.s ?? 0, r = Math.random();
  if (o.ctx && s >= 3 && r < 0.5) {
    const m = o.ctx.match(new RegExp(`(?<![\\p{L}-])${o.pt.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}-])`, 'iu'));
    if (m) return [{ key: key(), card: id, t: 'gap', label: 'Вставь слово', text: o.ctx.replace(m[0], '___'), ru: o.ru, options: [m[0].toLowerCase()], answer: m[0].toLowerCase(), typed: true, say: o.ctx }];
  }
  if (s < 3 && r < 0.6) {
    const back = r < 0.3;
    const side = (x: Own) => (back ? x.pt : x.ru), mine = new Set([o.pt, o.ru].map(normalize));
    const others = [...shuffle(Object.values(p.own).filter((x) => !x.del)), ...shuffle(units[0].words).map((w) => ({ pt: w.pt[0], ru: ruOf(w), t: 0 }))];
    const wrong = uniq(others.filter((x) => !mine.has(normalize(x.pt)) && !mine.has(normalize(x.ru))).map(side)).slice(0, 3);
    return [{ key: key(), card: id, t: 'choice', dir: back ? 'ru-pt' : 'pt-ru', prompt: back ? o.ru : o.pt, say: o.pt, answer: side(o), options: shuffle([side(o), ...wrong]) }];
  }
  return [{ key: key(), card: id, t: 'type', prompt: o.ru, answers: [o.pt] }];
}
export const makeReview = (ids: string[], p: Progress) => shuffle(ids).flatMap((id) => reviewFor(id, p.cards[id], p));

// ——— истории и роли ———
export const storyId = (s: Story) => `${s.id}:read`;
export const makeStory = (s: Story): Exercise[] => [
  { key: key(), t: 'read', story: s },
  ...s.quiz.map((q): Exercise => ({ key: key(), t: 'quiz', q: q.q, answer: q.options[0], options: shuffle(q.options), story: s })),
];
/** Один и тот же диалог три раза, подсказок каждый раз меньше. */
export const makeRole = (unit: Unit, who: string): Exercise[] => [1, 2, 3].map((round) => ({ key: key(), t: 'role', unit, who, round }));

export const makeTalk = (talk: Talk): Exercise[] => [{ key: key(), t: 'talk', talk }];

/** Экзамен этапа: по три задания из каждой темы, без подсказок. */
export function makeStageTest(s: Stage): Exercise[] {
  return shuffle(s.units.flatMap((u) => {
    const d = sample(u.drills, 1)[0], p = sample(u.phrases.filter((x) => tokens(x.pt[0]).length >= 3), 1)[0], w = sample(u.words, 1)[0];
    return [drill(d, u, false), build(p, u, Math.random() < 0.5 ? 'ru-pt' : 'audio-pt'), choice(w, u, 'ru-pt')];
  })).map((e) => ({ ...e, card: undefined }));
}

/** Фразы для тренировки речи: из пройденного, иначе из первой темы. */
export function makeSpeaking(p: Progress, n = 10): Exercise[] {
  const done = units.filter((u) => p.lessons[`${u.id}:words1`] || p.skipped[u.id]);
  return sample((done.length ? done : units.slice(0, 1)).flatMap((u) => u.phrases), n).map((x) => speak({ pt: x.pt[0], ru: x.ru }));
}

export const allAudioOf = (u: Unit): string[] => uniq([
  ...u.words.map((w) => w.pt[0]), ...u.phrases.map((p) => p.pt[0]), ...u.dialogue.lines.map((l) => l.pt),
  ...u.drills.map((d) => d.text.replace('___', d.options[0])),
  ...u.tip.body.flatMap((l) => [...l.matchAll(/\{([^}]+)\}/g)].map((m) => m[1])),
]);
export const storyAudio = () => course.stories.flatMap((s) => s.lines.map((l) => l.pt));
export const packAudio = () => packs.flatMap((k) => k.words.flatMap((w) => [w.pt[0], w.ex!.pt]));
export const talkAudio = () => course.talks.flatMap((t) => [...t.points, ...t.useful].map((x) => x.pt));
export const wardrobeAudio = () => [...course.wardrobe.sets, ...course.wardrobe.items, ...course.wardrobe.says, ...course.wardrobe.moods].map((x) => x.pt);
export const tripAudio = () => course.trip.flatMap((s) => [s.name, s.pt]);
export const soundAudio = () => uniq(course.sounds.flatMap((g) => g.pairs.flatMap((p) => [p[0], p[2]])));
export const plain = (s: string) => stripAccents(normalize(s));
