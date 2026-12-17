import { expect, test } from 'vitest';
import { existsSync } from 'node:fs';
import { audioKey } from '../shared/hash.js';
import { course, packs, units } from '../src/lib/course';
import { CALM, feel, MOODS, moodGrains } from '../src/lib/game';
import { look } from '../src/lib/gram';
import { pluralOf } from '../src/lib/lexico';
import { allAudioOf, packAudio, storyAudio, talkAudio, tripAudio, wardrobeAudio } from '../src/lib/lesson';
import { Sentence, tokens } from '../src/lib/sentence';
import { rate } from '../src/lib/srs';
import { forms } from '../src/lib/verbs';

/** Разбор слова w во фразе. Если слово встречается не раз, берём номер nth. */
const at = (text: string, ru: string, w: string, nth = 0) => {
  const i = tokens(text).map((t, n) => [t.raw.toLowerCase(), n] as const).filter(([x]) => x === w.toLowerCase())[nth]?.[1];
  expect(i, `${w} в «${text}»`).toBeDefined();
  return look(text, i!, ru);
};
const why = (text: string, ru: string, w: string, nth = 0) => at(text, ru, w, nth).why.join(' ');

test('у каждого португальского слова курса есть перевод и часть речи', () => {
  const texts = new Set([
    ...units.flatMap(allAudioOf), ...storyAudio(), ...packAudio(), ...talkAudio(), ...tripAudio(), ...wardrobeAudio(),
    ...units.flatMap((u) => [...u.words.flatMap((w) => w.pt), ...u.phrases.flatMap((p) => p.pt), ...u.drills.flatMap((d) => [d.text, d.text.replace('___', d.options[0])])]), ...packs.flatMap((k) => k.words.flatMap((w) => w.pt)),
    ...units.flatMap((u) => u.tip.body.flatMap((l) => [...l.matchAll(/\{([^}]+)\}/g)].map((m) => m[1]))),
  ]);
  const lost = new Set<string>();
  let n = 0;
  for (const t of texts) new Sentence(t, '').reads.forEach((list, i) => {
    const k = tokens(t)[i];
    // Окончания вроде «-ar» в правилах и числа цифрами словами не считаем.
    if (k.w === '___' || /^\d/.test(k.w) || (t[k.at - 1] === '-' && !k.tail)) return;
    n++;
    if (!list.length && !k.tail) lost.add(`${k.raw} (${t})`);
  });
  expect(n).toBeGreaterThan(15000);
  expect([...lost].join("; ")).toBe("");
});
test('объяснения не падают и не пусты у глаголов, артиклей и местоимений', () => {
  let n = 0;
  for (const s of course.stories) for (const l of s.lines) tokens(l.pt).forEach((_, i) => {
    const x = look(l.pt, i, l.ru);
    expect(x.ru || x.name, `${x.word}: ${l.pt}`).toBeTruthy();
    if (x.read?.p === 'v' || /артикль|частица|вместо/.test(x.name)) { n++; expect(x.why.length, `${x.word}: ${l.pt}`).toBeGreaterThan(0); }
    for (const t of x.why) { expect(t).not.toMatch(/undefined|null|NaN|\*\*\*\*/); expect((t.match(/\*\*/g) ?? []).length % 2, t).toBe(0); }
    if (x.unit) expect(units.some((u) => u.id === x.unit)).toBe(true);
  });
  expect(n).toBeGreaterThan(1400);
});
test('глагол: лицо, время и начальная форма', () => {
  const moro = at('Agora moro em Lisboa.', 'Теперь я живу в Лиссабоне.', 'moro');
  expect(moro).toMatchObject({ lemma: 'morar', verb: { inf: 'morar', tense: 'pres', who: 0 } });
  expect(moro.why.join(' ')).toContain('-o');
  expect(at('A minha irmã trabalhou no Porto.', 'Моя сестра работала в Порту.', 'trabalhou').verb).toEqual({ inf: 'trabalhar', tense: 'perf', who: 2 });
  expect(why('A minha irmã trabalhou no Porto.', 'Моя сестра работала в Порту.', 'trabalhou')).toContain('irmã');
  expect(at('Quero que venhas comigo.', 'Хочу, чтобы ты пошёл со мной.', 'venhas')).toMatchObject({ unit: 'u38', verb: { inf: 'vir', tense: 'conj', who: 1 } });
  expect(at('Se tiver tempo, vou.', 'Если будет время, пойду.', 'tiver')).toMatchObject({ unit: 'u39', lemma: 'ter' });
  // Одна форма у двух глаголов: решает то, что стоит рядом.
  expect(at('Fui ao médico.', 'Я ходил к врачу.', 'fui').lemma).toBe('ir');
  expect(at('A festa foi ótima.', 'Праздник был отличный.', 'foi').lemma).toBe('ser');
});
test('перевод глагола берётся в той форме, в какой он стоит в переводе фразы', () => {
  expect(at('Volto às oito.', 'Я возвращаюсь в восемь.', 'volto').here).toBe('возвращаюсь');
  expect(at('A Ana trabalha num banco.', 'Ана работает в банке.', 'trabalha').here).toBe('работает');
  expect(at('A Ana trabalha num banco.', 'У Аны работа в банке.', 'trabalha').here).toBeUndefined();
});
test('артикль, предлог и местоимение объясняются соседним словом', () => {
  expect(why('A casa é grande.', 'Дом большой.', 'a')).toContain('casa');
  expect(at('Moro no Porto.', 'Живу в Порту.', 'no').name).toBe('em + o');
  expect(at('Vejo-a todos os dias.', 'Вижу её каждый день.', 'a').ru).toMatch(/её/);
  expect(at('Chamo-me Rui.', 'Меня зовут Руй.', 'me').why.length).toBeGreaterThan(0);
  expect(at('Eu não como carne.', 'Я не ем мясо.', 'como').lemma).toBe('comer');
  expect(at('Como estás?', 'Как дела?', 'como').ru).toBe('как');
  expect(why('A minha mãe é simpática.', 'Моя мама приятная.', 'minha')).toContain('mãe');
  expect(why('As casas são bonitas.', 'Дома красивые.', 'bonitas')).toContain('casas');
});
test('выражение узнаётся целиком, а слово с двумя значениями по соседям', () => {
  expect(at('De repente, começou a chover.', 'Вдруг начался дождь.', 'repente').phrase?.pt).toBe('de repente');
  expect(at('Morava numa quinta perto de Sintra.', 'Он жил на ферме недалеко от Синтры.', 'quinta').ru).toMatch(/ферма/);
  expect(at('Vejo-te na quinta.', 'Увидимся в четверг.', 'quinta').ru).toMatch(/четверг/);
  expect(at('Respiro mal.', 'Мне тяжело дышать.', 'mal').name).toBe('наречие');
});
test('подсказка в задании с пропуском не выдаёт ответ', () => {
  for (const u of units) for (const d of u.drills) tokens(d.text).forEach((k, i) => {
    if (k.w === '___') return;
    const x = look(d.text, i, ''), right = d.options[0].toLowerCase();
    if (right.length > 3 && !d.text.toLowerCase().includes(right)) expect(x.why.join(' ').toLowerCase().split(/[^a-zà-ú-]+/), `${k.raw}: ${d.text}`).not.toContain(right);
  });
});
test('подсмотренное слово возвращается раньше, чем отвеченное по памяти', () => {
  const now = Date.UTC(2026, 0, 10), day = 86400000;
  let card = rate(undefined, 0, now);
  for (let i = 1; i < 4; i++) card = rate(card, 0, card.due + day / 2);
  const t = card.due + day / 2;
  expect(rate(card, 0, t, true).due).toBeLessThan(rate(card, 0, t).due);
  expect(rate(card, 0, t, true).due).toBeGreaterThan(rate(card, 1, t).due);
});
test('несуществующая форма так и называется', () => { for (const w of ['pãos', 'pagei', 'fazi']) expect(look(w, 0)).toMatchObject({ ru: '', name: '', why: [] }); });
test('множественное число и редкие спряжения', () => {
  expect(['pão', 'mão', 'animal', 'hotel', 'fácil', 'jardim', 'mulher', 'português', 'lápis', 'quarta-feira'].map(pluralOf)).toEqual(['pães', 'mãos', 'animais', 'hotéis', 'fáceis', 'jardins', 'mulheres', 'portugueses', '', 'quartas-feiras']);
  expect(forms('sentir').pres.join(' ')).toBe('sinto sentes sente sentimos sentem');
  expect(forms('pedir').conj.join(' ')).toBe('peça peças peça peçamos peçam');
  expect(forms('cair').pres.join(' ')).toBe('caio cais cai caímos caem');
});

test('настроение петуха: ошибки злят, верные ответы успокаивают', () => {
  let m = { mood: 0, run: 0 };
  for (let i = 1; i < 9; i++) { m = feel(m, false); expect(m.mood).toBe(Math.min(i, MOODS.length - 1)); }
  for (let i = 0; i < CALM; i++) m = feel(m, true);
  expect(m.mood).toBe(MOODS.length - 2);
  for (let i = 0; i < 40; i++) m = feel(m, true);
  expect(m.mood).toBe(0);
  expect(MOODS.map((_, i) => moodGrains(i))).toEqual([3, 2, 1, 0, 0, 0]);
});
test('у каждого настроения есть что сказать, и всё это озвучено', () => {
  const { moods } = course.wardrobe;
  // После первой ошибки петух молчит: ругаться ещё рано.
  for (let m = 0; m < MOODS.length; m++) if (m !== 1) expect(moods.filter((x) => x.mood === m).length, `настроение ${m}`).toBeGreaterThanOrEqual(3);
  for (const x of moods) expect(existsSync(`public/a/${audioKey(x.pt)}.mp3`), x.pt).toBe(true);
});
