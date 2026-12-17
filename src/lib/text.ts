import { course } from './course';

export const stripAccents = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '');

export function normalize(s: string): string {
  return s.toLowerCase().normalize('NFC').replace(/ё/g, 'е')
    .replace(/[’‘`´]/g, "'").replace(/[-‐–—]/g, ' ')
    .replace(/[.,!?…:;"«»“”()']/g, ' ')
    .replace(/\s+/g, ' ').trim();
}

const ARTICLES = new Set(['o', 'a', 'os', 'as', 'um', 'uma']);
const SUBJECTS = new Set(['eu', 'tu', 'nós']);

/** Все слова курса. Если ученик написал другое настоящее слово, это ошибка, а не опечатка. */
const lexicon = new Set<string>();
for (const st of course.stages) for (const u of st.units) {
  const all = [
    ...u.words.flatMap((w) => w.pt), ...u.phrases.flatMap((p) => p.pt),
    ...u.dialogue.lines.map((l) => l.pt), ...u.drills.flatMap((d) => d.options),
    ...u.tip.body.flatMap((l) => [...l.matchAll(/\{([^}]+)\}/g)].map((m) => m[1])),
  ];
  for (const t of all) for (const w of normalize(t).split(' ')) lexicon.add(stripAccents(w));
}
for (const k of course.packs) for (const x of k.words) for (const t of [...x.pt, x.ex!.pt]) for (const w of normalize(t).split(' ')) lexicon.add(stripAccents(w));

export function distance(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 2) return 9;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  let before: number[] = [];
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      // перестановка соседних букв считается одной опечаткой
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) cur[j] = Math.min(cur[j], before[j - 2] + 1);
    }
    before = prev;
    prev = cur;
  }
  return prev[b.length];
}

/** Равноправные варианты, которые не хочется перечислять в каждой фразе курса. */
const canon = (s: string) => s
  .replace(/\bse faz favor\b/g, 'por favor')
  .replace(/\b(segunda|ter[cç]a|quarta|quinta|sexta) feira\b/g, '$1')
  .replace(/(^| )(ter|tenho|tens|tem|temos|t[êe]m|tive|teve) que(?= )/g, '$1$2 de')
  .replace(/(^| )(onde|quando|como|quem|que|porque|quanto|qual|quais)( \p{L}+)? é que(?= )/gu, '$1$2$3')
  .replace(/ do que /g, ' que ');

export type Verdict = { ok: boolean; note?: 'accent' | 'typo' | 'article' };

function compareOne(input: string, answer: string, strict: boolean): Verdict {
  const a = normalize(input), b = normalize(answer);
  if (!a) return { ok: false };
  if (a === b) return { ok: true };
  const x = stripAccents(a), y = stripAccents(b);
  if (x === y) return { ok: true, note: 'accent' };
  if (strict) return { ok: false };
  if (canon(a) === canon(b)) return { ok: true };
  if (stripAccents(canon(a)) === stripAccents(canon(b))) return { ok: true, note: 'accent' };

  const tx = x.split(' '), ty = y.split(' ');
  // «Eu sou» и «Sou» одинаково верны. Но только если осталось что сравнивать.
  const split = (s: string) => {
    const all = s.split(' '), rest = all.filter((w) => !SUBJECTS.has(w));
    return rest.length ? { subj: all.filter((w) => SUBJECTS.has(w)).join(), rest: rest.map(stripAccents) } : { subj: '', rest: all.map(stripAccents) };
  };
  const sa = split(a), sb = split(b);
  if (sa.subj && sb.subj && sa.subj !== sb.subj) return { ok: false };
  const dx = sa.rest, dy = sb.rest;
  if (dx.join(' ') === dy.join(' ')) return { ok: true };

  // Забыт артикль у отдельного слова: принимаем с напоминанием, но чужой артикль это ошибка.
  if (ARTICLES.has(ty[0]) && ty.length <= 3 && tx.join(' ') === ty.slice(1).join(' ')) return { ok: true, note: 'article' };

  if (dx.length !== dy.length) return { ok: false };
  let typos = 0;
  for (let i = 0; i < dx.length; i++) {
    if (dx[i] === dy[i]) continue;
    if (dy[i].length < 4 || lexicon.has(dx[i]) || distance(dx[i], dy[i]) > 1) return { ok: false };
    typos++;
  }
  return typos <= 1 + Math.floor(dy.length / 5) ? { ok: true, note: 'typo' } : { ok: false };
}

export function check(input: string, answers: string[], strict = false): Verdict & { best: string } {
  let soft: (Verdict & { best: string }) | null = null;
  for (const ans of answers) {
    const v = compareOne(input, ans, strict);
    if (v.ok && !v.note) return { ok: true, best: ans };
    if (v.ok && !soft) soft = { ...v, best: ans };
  }
  if (soft || answers.length < 2) return soft ?? { ok: false, best: answers[0] };
  // Показываем тот правильный вариант, к которому ученик был ближе.
  const mine = new Set(stripAccents(normalize(input)).split(' '));
  const score = (a: string) => { const t = stripAccents(normalize(a)).split(' '); return t.filter((w) => mine.has(w)).length / Math.max(t.length, mine.size); };
  return { ok: false, best: answers.reduce((a, b) => (score(b) > score(a) ? b : a)) };
}

/** Русский порядок слов свободный: сравниваем набор слов, а не их последовательность. */
export const sameWords = (a: string, b: string) =>
  normalize(a).split(' ').sort().join(' ') === normalize(b).split(' ').sort().join(' ');

const proper = { pt: new Set(course.proper), ru: new Set(course.properRu) };
export function tokens(s: string, lang: 'pt' | 'ru' = 'pt'): string[] {
  return s.split(/\s+/).map((w) => w.replace(/^[«"(]+|[.,!?…:;»")]+$/g, '')).filter((w) => /[\p{L}\d]/u.test(w))
    .map((w, i) => {
      const starts = i === 0 || /[.!?…]$/.test(s.split(/\s+/)[i - 1] ?? '');
      return !starts || proper[lang].has(w) ? w : w[0].toLowerCase() + w.slice(1);
    });
}

/** Доля узнанных слов для проверки речи. */
export function heard(said: string, target: string): { score: number; words: { w: string; hit: boolean }[] } {
  const pool = stripAccents(normalize(said)).split(' ');
  const words = target.split(/\s+/).filter((w) => /[\p{L}\d]/u.test(w)).map((w) => {
    const parts = stripAccents(normalize(w)).split(' ');
    const hit = parts.every((p) => {
      const i = pool.findIndex((x) => x === p || (p.length > 3 && distance(x, p) <= 1));
      if (i < 0) return false;
      pool.splice(i, 1);
      return true;
    });
    return { w, hit };
  });
  return { score: words.length ? words.filter((x) => x.hit).length / words.length : 0, words };
}
