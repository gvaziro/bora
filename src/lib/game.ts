import { course } from './course';
import { dayKey, dayStats, getProgress, streak, totals, update } from './store';
import type { DayStats, Progress, Slot, Stop } from './types';

// ——— дорога домой ———
// Очки за занятия и есть километры. Петух идёт из Фару в Барселуш, а потом на острова.
export const km = (p: Progress) => totals(p).xp;
export const stopsAt = (n: number) => course.trip.filter((s) => s.km <= n);
export function trip(n: number): { at: Stop; next?: Stop; part: number; left: number } {
  const at = stopsAt(n).at(-1)!, next = course.trip[course.trip.indexOf(at) + 1];
  return { at, next, part: next ? (n - at.km) / (next.km - at.km) : 1, left: next ? next.km - n : 0 };
}

// ——— зёрна ———
const GIFT = 10; // за награду и за каждую новую остановку
export const grains = (p: Progress) => Math.max(0, totals(p).grains + Object.values(p.ledger).reduce((a, x) => a + x, 0) + GIFT * Object.keys(p.ach).length + GIFT * (stopsAt(km(p)).length - 1));
const post = (key: string, n: number) => { const p = getProgress(); if (!(key in p.ledger)) update({ ledger: { ...p.ledger, [key]: n } }); };

// ——— гардероб ———
export type Item = { id: string; slot: Slot; pt: string; ru: string; cost: number };
export const ITEMS: Item[] = [
  { id: 'laco', slot: 'head', pt: 'o laço', ru: 'бант', cost: 20 },
  { id: 'palha', slot: 'head', pt: 'o chapéu de palha', ru: 'соломенная шляпа', cost: 30 },
  { id: 'boina', slot: 'head', pt: 'a boina', ru: 'берет', cost: 45 },
  { id: 'gorro', slot: 'head', pt: 'o gorro', ru: 'вязаная шапка', cost: 60 },
  { id: 'flores', slot: 'head', pt: 'a coroa de flores', ru: 'венок из цветов', cost: 90 },
  { id: 'cartola', slot: 'head', pt: 'a cartola', ru: 'цилиндр', cost: 140 },
  { id: 'coroa', slot: 'head', pt: 'a coroa', ru: 'корона', cost: 300 },
  { id: 'redondos', slot: 'eyes', pt: 'os óculos redondos', ru: 'круглые очки', cost: 25 },
  { id: 'sol', slot: 'eyes', pt: 'os óculos de sol', ru: 'солнечные очки', cost: 40 },
  { id: 'coracoes', slot: 'eyes', pt: 'os óculos de corações', ru: 'очки-сердечки', cost: 80 },
  { id: 'cachecol', slot: 'neck', pt: 'o cachecol', ru: 'шарф', cost: 35 },
  { id: 'gravata', slot: 'neck', pt: 'a gravata', ru: 'галстук', cost: 55 },
  { id: 'colar', slot: 'neck', pt: 'o colar de pérolas', ru: 'жемчужные бусы', cost: 120 },
  { id: 'gelado', slot: 'wing', pt: 'o gelado', ru: 'мороженое', cost: 25 },
  { id: 'cravos', slot: 'wing', pt: 'os cravos', ru: 'гвоздики', cost: 70 },
  { id: 'guitarra', slot: 'wing', pt: 'a guitarra portuguesa', ru: 'португальская гитара', cost: 200 },
];
export const itemById = new Map(ITEMS.map((x) => [x.id, x]));
export const owned = (p: Progress, id: string) => `buy:${id}` in p.ledger;
export function buy(x: Item): boolean {
  const p = getProgress();
  if (owned(p, x.id) || grains(p) < x.cost) return false;
  update({ ledger: { ...p.ledger, [`buy:${x.id}`]: -x.cost }, settings: { ...p.settings, wear: { ...p.settings.wear, [x.slot]: x.id }, t: Date.now() } });
  return true;
}
/** Надеть или снять. Показываем только купленное: настройки могли прийти с другого устройства раньше покупки. */
export function wear(x: Item) {
  const p = getProgress(), { [x.slot]: now, ...rest } = p.settings.wear;
  update({ settings: { ...p.settings, wear: now === x.id ? rest : { ...rest, [x.slot]: x.id }, t: Date.now() } });
}
export const outfit = (p: Progress) => Object.values(p.settings.wear).filter((id): id is string => !!id && owned(p, id));

// ——— задания дня ———
export type Quest = { id: string; icon: string; title: string; goal: number; now: (d: DayStats) => number };
const Q = (id: string, icon: string, title: string, goal: number, now: Quest['now'], ok?: (p: Progress) => boolean) => ({ id, icon, title, goal, now, ok });
/** По одному из каждой группы: лёгкое, на память и что-нибудь необычное. Так день не превращается в беготню за очками. */
const POOL = [
  [Q('lessons2', 'path', 'Пройти 2 урока', 2, (d) => d.lessons), Q('km40', 'map', 'Пройти 40 км', 40, (d) => d.xp), Q('words8', 'words1', 'Узнать 8 новых слов', 8, (d) => d.words)],
  [Q('reviews20', 'practice', 'Повторить 20 карточек', 20, (d) => d.reviews, (p) => Object.keys(p.cards).length >= 20), Q('combo10', 'final', '10 верных ответов подряд', 10, (d) => d.combo), Q('perfect1', 'star', 'Урок без единой ошибки', 1, (d) => d.perfect)],
  [Q('read1', 'book', 'Прочитать рассказ или главу', 1, (d) => d.read), Q('speak5', 'mic', 'Сказать вслух 5 фраз', 5, (d) => d.speak, (p) => p.settings.speak), Q('verbs1', 'grammar', 'Потренировать глаголы', 1, (d) => d.verbs)],
];
const questById = new Map<string, Quest>(POOL.flat().map((q) => [q.id, q]));
export const QUEST_GIFT = 5, CHEST_GIFT = 15;
const dice = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h ^ (h >>> 15)) >>> 0; };
export function pickQuests(p: Progress, day: string): string[] {
  return POOL.map((g, i) => { const can = g.filter((q) => !q.ok || q.ok(p)); return can[dice(`${day}:${i}`) % can.length].id; });
}
export function quests(p: Progress, day = dayKey()) {
  const ids = p.quest.day === day ? p.quest.ids : pickQuests(p, day), d = dayStats(p, day);
  return ids.flatMap((id) => questById.get(id) ?? []).map((q) => ({ ...q, have: Math.min(q.goal, q.now(d)), done: q.now(d) >= q.goal }));
}
/** Список на день записываем сразу: иначе он сменился бы посреди дня, когда открылось новое задание. */
export function fixQuests() { const p = getProgress(), day = dayKey(); if (p.quest.day !== day) update({ quest: { day, ids: pickQuests(p, day) } }); }

// ——— уговор ———
// Ставишь зёрна на то, что не пропустишь N дней. Заморозки считаются, а проигрыш проходит тихо.
export const DEALS = [{ n: 7, back: 60 }, { n: 14, back: 130 }, { n: 30, back: 300 }];
export const STAKE = 20;
export function deal(p: Progress): { key: string; n: number; back: number; done: number } | null {
  const key = Object.keys(p.ledger).filter((k) => k.startsWith('bet:')).sort((a, b) => a.slice(4, 14).localeCompare(b.slice(4, 14))).at(-1);
  if (!key || key.replace('bet:', 'win:') in p.ledger) return null;
  const n = Number(key.split(':')[2]), { frozen } = streak(p), today = dayKey();
  const cur = new Date(`${key.slice(4, 14)}T12:00:00`);
  let done = 0;
  for (let k = dayKey(+cur); k <= today && done < n; cur.setDate(cur.getDate() + 1), k = dayKey(+cur)) {
    const d = dayStats(p, k);
    if (d.lessons + d.reviews > 0 || frozen.has(k)) done++;
    else if (k !== today) return null;
  }
  return { key, n, back: DEALS.find((x) => x.n === n)?.back ?? 0, done };
}
export function makeDeal(n: number): boolean {
  const p = getProgress();
  if (deal(p) || grains(p) < STAKE) return false;
  post(`bet:${dayKey()}:${n}`, -STAKE);
  return true;
}

/** После занятия раздаём награды за задания и уговор. Возвращаем, что случилось, чтобы показать в финале урока. */
export function settle() {
  const got: { text: string; n: number }[] = [];
  const day = dayKey(), q = quests(getProgress(), day);
  for (const x of q) if (x.done && !(`q:${day}:${x.id}` in getProgress().ledger)) { post(`q:${day}:${x.id}`, QUEST_GIFT); got.push({ text: x.title, n: QUEST_GIFT }); }
  if (q.length && q.every((x) => x.done) && !(`c:${day}` in getProgress().ledger)) { post(`c:${day}`, CHEST_GIFT); got.push({ text: 'Все задания дня', n: CHEST_GIFT }); }
  const b = deal(getProgress());
  if (b && b.done >= b.n) { post(b.key.replace('bet:', 'win:'), b.back); got.push({ text: `Уговор на ${b.n} дней выполнен`, n: b.back }); }
  return got;
}
