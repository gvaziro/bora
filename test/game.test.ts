import { existsSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { audioKey } from '../shared/hash.js';
import { emptyState, mergeState, validState } from '../shared/merge.js';
import { course, units } from '../src/lib/course';
import { DEALS, deal, grains, ITEMS, km, outfit, owned, pickQuests, quests, STAKE, stopsAt, trip } from '../src/lib/game';
import { KINDS, lessonId, makeSpeaking, tripAudio } from '../src/lib/lesson';
import { dayKey, dayStats, nextLesson, PALETTES, streak } from '../src/lib/store';
import type { Progress } from '../src/lib/types';
import { hasScene } from '../src/ui/scenes';

const st = (o: Partial<Progress> = {}): Progress => ({ ...(emptyState() as Progress), ...o });
const ago = (n: number) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - n); return dayKey(+d); };
/** Дни: сколько уроков было n дней назад. */
const history = (x: Record<number, number>) => Object.fromEntries(Object.entries(x).map(([n, lessons]) => [ago(Number(n)), { pc: { lessons, xp: 10 * lessons } }])) as Progress['days'];
const range = (a: number, b: number) => Object.fromEntries(Array.from({ length: a - b + 1 }, (_, i) => [b + i, 1]));

test('дорога: остановки идут по возрастанию, у каждой есть картинка и запись', () => {
  expect(course.trip.length).toBe(24);
  expect(course.trip[0].km).toBe(0);
  course.trip.forEach((s, i) => { if (i) expect(s.km).toBeGreaterThan(course.trip[i - 1].km); expect(hasScene(s.scene), s.scene).toBe(true); expect(s.fact.length).toBeGreaterThan(20); });
  expect(new Set(course.trip.map((s) => s.id)).size).toBe(24);
  for (const t of tripAudio()) expect(existsSync(`public/a/${audioKey(t)}.mp3`), t).toBe(true);
});
test('дорога: место и остаток считаются верно на всём пути', () => {
  for (let n = 0; n <= course.trip.at(-1)!.km + 50; n += 7) {
    const t = trip(n);
    expect(t.at.km).toBeLessThanOrEqual(n); expect(t.part).toBeGreaterThanOrEqual(0); expect(t.part).toBeLessThanOrEqual(1);
    if (t.next) { expect(t.next.km).toBeGreaterThan(n); expect(n + t.left).toBe(t.next.km); }
  }
});

test('ни один урок не заперт: следующий всегда идёт за тем, где занимались', () => {
  expect(nextLesson(st())).toMatchObject({ unit: units[0], kind: 'words1' });
  // Начали с середины курса: дальше ведём оттуда, а не возвращаем в начало.
  const p = st({ lessons: { [lessonId(units[20], 'grammar')]: { n: 1, best: 90, t: 5 } } });
  expect(nextLesson(p)!.unit).toBe(units[20]);
  expect(nextLesson(p, { unit: units[20], kind: 'grammar' })).toMatchObject({ unit: units[20], kind: 'phrases' });
  // Прошли последний урок курса: предлагаем пропущенное с начала.
  const end = st({ lessons: Object.fromEntries(KINDS.map((k) => [lessonId(units.at(-1)!, k.kind), { n: 1, best: 90, t: 9 }])) });
  expect(nextLesson(end)).toMatchObject({ unit: units[0], kind: 'words1' });
  const all = st({ skipped: Object.fromEntries(units.map((u) => [u.id, 1])) });
  expect(nextLesson(all)).toBe(null);
  expect(makeSpeaking(st()).length).toBeGreaterThan(0);
});

test('задания дня: по одному из каждой группы и одинаковые на всех устройствах', () => {
  const p = st(), seen = new Set<string>();
  for (let i = 0; i < 60; i++) { const ids = pickQuests(p, ago(i)); expect(ids.length).toBe(3); expect(new Set(ids).size).toBe(3); expect(pickQuests(p, ago(i))).toEqual(ids); ids.forEach((x) => seen.add(x)); }
  expect(seen.has('reviews20')).toBe(false); // новичку ещё нечего повторять
  expect(seen.size).toBeGreaterThan(6);
  const day = ago(0), q = st({ quest: { day, ids: ['lessons2', 'combo10', 'read1'] }, days: { [day]: { pc: { lessons: 1, combo: 7 }, tel: { lessons: 1, combo: 12, read: 1 } } } });
  expect(dayStats(q, day).combo).toBe(12);
  expect(quests(q).map((x) => x.done)).toEqual([true, true, true]);
});

test('зёрна: слияние двух устройств не удваивает награду и не теряет покупку', () => {
  const day = ago(0), base = { days: { [day]: { pc: { xp: 30, grains: 40 } } } };
  const a = st({ ...base, ledger: { [`q:${day}:read1`]: 5, 'buy:laco': -20 } }), b = st({ ...base, ledger: { [`q:${day}:read1`]: 5, [`c:${day}`]: 15 } });
  const m = mergeState(a, b) as Progress;
  expect(m).toEqual(mergeState(b, a));
  expect(grains(m)).toBe(40 + 5 + 15 - 20);
  expect(owned(m, 'laco')).toBe(true);
  expect(outfit({ ...m, settings: { ...m.settings, wear: { head: 'laco', eyes: 'sol' } } })).toEqual(['laco']);
  expect(grains(st({ ledger: { 'buy:coroa': -300 } }))).toBe(0);
});
test('старый прогресс без новых полей принимается', () => {
  const { ledger: _l, quest: _q, ...old } = st({ days: history({ 0: 1 }) }) as Progress & Record<string, unknown>;
  expect(validState(old)).toBe(true);
  const m = mergeState(st(), old as Progress) as Progress;
  expect(m.ledger).toEqual({}); expect(km(m)).toBe(10); expect(quests(m).length).toBe(3);
  expect(validState({ ...old, ledger: { x: 'y' } } as never)).toBe(false);
});

test('серия: заморозка, а потом возврат двумя уроками', () => {
  expect(streak(st({ days: history(range(4, 0)) }))).toMatchObject({ run: 5, today: true, rescue: null });
  // Одна заморозка есть сразу, она закрывает первый пропуск.
  expect(streak(st({ days: history({ ...range(5, 3), 1: 1 }) })).run).toBe(4);
  // Второй пропуск подряд закрывать нечем: сегодня серию можно вернуть двумя уроками.
  const gap = { ...range(8, 5), 3: 1, 2: 1 };
  const s = streak(st({ days: history(gap) }));
  expect(s.rescue).toEqual({ run: 6, left: 2 });
  expect(streak(st({ days: history({ ...gap, 0: 1 }) })).rescue).toEqual({ run: 6, left: 1 });
  const back = streak(st({ days: history({ ...gap, 0: 2 }) }));
  expect(back.run).toBe(7); expect(back.rescue).toBe(null);
});
test('уговор: считает дни, а после пропуска тихо заканчивается', () => {
  const bet = (n: number, days: Progress['days']) => deal(st({ days, ledger: { [`bet:${ago(n)}:7`]: -STAKE } }));
  expect(bet(3, history(range(3, 0)))).toMatchObject({ n: 7, done: 4, back: DEALS[0].back });
  expect(bet(6, history(range(6, 0)))!.done).toBe(7);
  expect(bet(2, history({ 2: 1 }))).not.toBe(null); // пропуск закрыла заморозка
  expect(bet(6, history({ 6: 1, 0: 1 }))).toBe(null);
  expect(deal(st({ days: history(range(6, 0)), ledger: { [`bet:${ago(6)}:7`]: -STAKE, [`win:${ago(6)}:7`]: 60 } }))).toBe(null);
});

test('каждую вещь можно нарисовать, у каждой темы есть свои цвета', () => {
  const art = readFileSync('src/ui/art.tsx', 'utf8'), css = readFileSync('src/styles.css', 'utf8');
  for (const x of ITEMS) expect(art, x.id).toMatch(new RegExp(`^  ${x.id}: \\(\\) =>`, 'm'));
  expect(stopsAt(0).length).toBe(1);
  const look = (sel: string) => Object.fromEntries([...css.slice(css.indexOf(`${sel} { --bg`)).split('}')[0].matchAll(/--([\w-]+): (#[0-9a-f]{6})/g)].map((m) => [m[1], m[2]]));
  const lum = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
  const contrast = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
  for (const c of PALETTES) for (const dark of [false, true]) {
    const v = look(`[data-color='${c.id}']${dark ? "[data-theme='dark']" : ''}`), name = `${c.id} ${dark ? 'dark' : 'light'}`;
    expect(v.bg, name).toBe(c.bg[dark ? 1 : 0]);
    for (const [text, back] of [['ink', 'bg'], ['ink', 'card'], ['ink', 'soft'], ['muted', 'bg'], ['muted', 'card'], ['muted', 'soft'], ['accent-ink', 'bg'], ['accent-ink', 'card'], ['accent-ink', 'soft'], ['hero-ink', 'hero'], ['cta-ink', 'cta'], ['sun-ink', 'sun'], ['red', 'card'], ['green', 'card']]) expect(contrast(v[text], v[back]), `${name}: ${text} на ${back}`).toBeGreaterThanOrEqual(4.5);
    expect(contrast('#ffffff', v.accent), name).toBeGreaterThanOrEqual(4.5);
  }
});
