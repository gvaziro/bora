import { expect, test, vi } from 'vitest';
import { existsSync } from 'node:fs';
import { units, course } from '../src/lib/course';
import { allAudioOf, KINDS, lessonCards, makeLesson, makeReview, makeStageTest, soundAudio } from '../src/lib/lesson';
import { check, sameWords, normalize } from '../src/lib/text';
import { emptyState } from '../shared/merge.js';
import { audioKey } from '../shared/hash.js';
import type { Exercise, Progress } from '../src/lib/types';

const known = new Set([...units.flatMap(allAudioOf), ...soundAudio()].map((t) => t.trim()));
function verify(e: Exercise, where: string) {
  const at = `${where} ${e.t} ${JSON.stringify(e).slice(0, 200)}`;
  if ('options' in e) {
    const a = e.t === 'reply' ? e.line.pt : e.answer;
    expect(e.options, at).toContain(a);
    expect(new Set(e.options).size, at).toBe(e.options.length);
    expect(e.options.length, at).toBeGreaterThanOrEqual(2);
  }
  if (e.t === 'choice') expect(e.options.length, at).toBe(4);
  if (e.t === 'match') { expect(e.pairs.length, at).toBe(5); expect(new Set(e.pairs.map((p) => p.ru)).size, at).toBe(5); }
  if (e.t === 'build') { // ответ обязан складываться из плиток
    const pool = e.tiles.map(normalize);
    for (const w of normalize(e.answers[0]).split(' ')) { const i = pool.findIndex((t) => t === w || t.split(' ').includes(w)); expect(i, `${at} нет «${w}»`).toBeGreaterThanOrEqual(0); }
    if (e.dir === 'pt-ru') expect(sameWords(e.answers[0], e.answers[0])).toBe(true);
  }
  if (e.t === 'gap') expect(check(e.answer, [e.answer], true).ok, at).toBe(true);
  const say = 'say' in e ? [e.say] : e.t === 'speak' ? [e.pt] : e.t === 'type' || e.t === 'dictation' ? [e.answers[0]] : e.t === 'intro' ? [e.word.pt[0]] : [];
  for (const s of say) expect(known.has(s.trim()), `${at} нет озвучки «${s}»`).toBe(true);
}

test('все уроки всех тем собираются корректно', () => {
  for (const u of units) for (const k of KINDS) for (let i = 0; i < 4; i++) {
    const l = makeLesson(u, k.kind);
    expect(l.length, `${u.id} ${k.kind}`).toBeGreaterThanOrEqual(8);
    expect(new Set(l.map((e) => e.key)).size).toBe(l.length);
    l.forEach((e) => verify(e, `${u.id}:${k.kind}`));
  }
});
test('каждое слово и правило попадает в повторение', () => {
  for (const u of units) {
    const ids = KINDS.flatMap((k) => lessonCards(u, k.kind));
    expect(ids.sort()).toEqual([...u.words.map((w) => w.id), `g:${u.id}`].sort());
  }
});
test('повторение строится при любой прочности', () => {
  for (const s of [0, 2, 8, 12, 30, 200]) {
    const p = emptyState() as Progress;
    for (const u of units) { p.lessons[`${u.id}:phrases`] = { n: 1, best: 100, t: 1 }; for (const w of u.words) p.cards[w.id] = { due: 0, s, d: 5, r: 1, l: 0, st: 2, lr: 1 }; p.cards[`g:${u.id}`] = { due: 0, s, d: 5, r: 1, l: 0, st: 2, lr: 1 }; }
    const r = makeReview(Object.keys(p.cards), p);
    expect(r.length).toBeGreaterThanOrEqual(Object.keys(p.cards).length);
    r.forEach((e) => verify(e, `review s=${s}`));
  }
  expect(makeReview(['w:нет такого', 'g:u99'], emptyState() as Progress)).toEqual([]);
});
test('экзамен этапа: по три задания на тему', () => { for (const s of course.stages) { const t = makeStageTest(s); expect(t.length).toBe(24); t.forEach((e) => verify(e, s.id)); } });
test('для каждой фразы есть аудиофайл', () => { for (const t of known) expect(existsSync(`public/a/${audioKey(t)}.mp3`), t).toBe(true); });
test('у каждой награды свой номер', async () => {
  vi.stubGlobal('localStorage', { getItem: () => 'test', setItem: () => {} });
  const { ACHIEVEMENTS } = await import('../src/lib/store');
  const ids = ACHIEVEMENTS.map((a) => a.id);
  expect(new Set(ids).size).toBe(ids.length);
});
