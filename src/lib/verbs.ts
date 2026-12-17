import { conjugate, PERSONS, sayForm, TENSES as T, VERBS as V, VOICED } from '../../shared/verbs.js';
import type { Exercise, Progress, Tense } from './types';

export type Verb = { inf: string; ru: string; unit: string };
export type TenseInfo = { id: Tense; pt: string; ru: string; unit: string; lead: string };
export const VERBS = V as Verb[];
export const TENSES = T as TenseInfo[];
export { PERSONS };
export const verbByInf = new Map(VERBS.map((v) => [v.inf, v]));
export const tenseById = new Map(TENSES.map((t) => [t.id, t]));

const memo = new Map<string, Record<Tense, string[]>>();
export function forms(inf: string): Record<Tense, string[]> {
  let f = memo.get(inf);
  if (!f) memo.set(inf, (f = conjugate(inf) as Record<Tense, string[]>));
  return f;
}
/** Запись есть не для всех времён: остальные регулярны и на слух повторяют инфинитив. */
export const sayVerb = (inf: string, tense: Tense, person: number) => (VOICED.includes(tense) ? sayForm(tense, person, forms(inf)[tense][person]) : '');
export const verbAudio = () => VERBS.flatMap((v) => (VOICED as Tense[]).flatMap((t) => PERSONS.map((_, i) => sayVerb(v.inf, t, i))));

/** Все разборы формы: fui это и ser, и ir. */
export type Parse = { inf: string; tense: Tense; person: number };
let index: Map<string, Parse[]> | null = null;
export function parseForm(form: string): Parse[] {
  if (!index) {
    index = new Map();
    for (const v of VERBS) for (const t of TENSES) forms(v.inf)[t.id].forEach((f, person) => {
      const list = index!.get(f) ?? [];
      list.push({ inf: v.inf, tense: t.id, person });
      index!.set(f, list);
    });
  }
  return index.get(form) ?? [];
}

// ——— тренажёр ———
export const verbCard = (inf: string, tense: Tense) => `v:${inf}:${tense}`;
const reached = (p: Progress, unit: string, kind: string) => !!p.skipped[unit] || !!p.lessons[`${unit}:${kind}`];
export const openTenses = (p: Progress) => TENSES.filter((t) => reached(p, t.unit, 'grammar'));
/** Глаголы из пройденных тем. Пока их мало, добавляем первые по курсу: тренажёр открыт всегда. */
export const openVerbs = (p: Progress) => { const met = VERBS.filter((v) => reached(p, v.unit, 'words2')); return met.length >= 6 ? met : [...new Set([...met, ...VERBS.slice(0, 12)])]; };

const mix = <X,>(a: readonly X[]) => { const r = [...a]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };
const bare = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '');
const up = (s: string) => s[0].toUpperCase() + s.slice(1);
let seq = 0;

export function verbTask(inf: string, tense: Tense, typed: boolean, person = Math.floor(Math.random() * 5)): Exercise {
  const t = tenseById.get(tense)!, f = forms(inf), answer = f[tense][person];
  // Отвлекают соседние лица и другие времена того же глагола. Пары вроде falamos и falámos различает только ударение, их не предлагаем.
  const pool = [...mix(f[tense]), ...mix((['pres', 'perf', 'imp', 'conj'] as Tense[]).map((x) => f[x][person])), ...mix(f.pres), ...mix(f.imp)];
  const used = new Set([bare(answer)]), options = [answer];
  for (const o of pool) if (options.length < 4 && !used.has(bare(o))) { used.add(bare(o)); options.push(o); }
  return {
    key: `v${++seq}`, card: verbCard(inf, tense), t: 'gap', label: 'Выбери форму', text: up(`${t.lead}${PERSONS[person]} ___`), ru: '', options: mix(options), answer, typed,
    say: sayVerb(inf, tense, person), verb: { inf, tense, person },
  };
}

export const VERB_TASKS = 12;
const FRESH = 4;
/** Времена идут вперемешку: так труднее, зато через неделю помнится больше. Новых карточек за раз мало, чтобы не завалить повторение. */
export function makeVerbs(p: Progress, only: Tense[], now = Date.now()): Exercise[] {
  const all = openVerbs(p).flatMap((v) => only.map((t) => ({ inf: v.inf, t, c: p.cards[verbCard(v.inf, t)] })));
  const old = all.filter((x) => x.c).sort((a, b) => Number(b.c.due <= now) - Number(a.c.due <= now) || a.c.s - b.c.s);
  const fresh = mix(all.filter((x) => !x.c)).slice(0, Math.max(FRESH, Math.ceil((VERB_TASKS - old.length) / 2)));
  const first = fresh.map((x) => { const i = Math.floor(Math.random() * 5); return [verbTask(x.inf, x.t, false, i), verbTask(x.inf, x.t, true, (i + 1 + Math.floor(Math.random() * 4)) % 5)]; });
  const rest = old.slice(0, Math.max(0, VERB_TASKS - first.length * 2)).map((x) => verbTask(x.inf, x.t, true));
  // Знакомство в первой половине, письменный ответ во второй: между ними успевают пройти другие глаголы.
  const half = Math.ceil(rest.length / 2);
  return [...spread([...first.map((x) => x[0]), ...rest.slice(0, half)]), ...spread([...first.map((x) => x[1]), ...rest.slice(half)])].slice(0, VERB_TASKS);
}
function spread(list: Exercise[]): Exercise[] {
  const left = mix(list), out: Exercise[] = [];
  const tense = (e?: Exercise) => (e?.t === 'gap' ? e.verb?.tense : undefined);
  while (left.length) { const i = left.findIndex((e) => tense(e) !== tense(out.at(-1))); out.push(...left.splice(Math.max(0, i), 1)); }
  return out;
}
