import { expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import { course, units } from '../src/lib/course';
import { makeReview, makeRole, makeStory, storyAudio } from '../src/lib/lesson';
import { forms, makeVerbs, openTenses, parseForm, PERSONS, TENSES, VERBS, VERB_TASKS, verbAudio, verbCard, verbTask } from '../src/lib/verbs';
import { explain, marks } from '../src/lib/explain';
import { check } from '../src/lib/text';
import { emptyState, mergeState, validState } from '../shared/merge.js';
import { audioKey, wordKey } from '../shared/hash.js';
import { existsSync } from 'node:fs';
import { dueCards } from '../src/lib/srs';
import type { Exercise, Progress, Tense } from '../src/lib/types';

// Выписано вручную, чтобы не проверять код самим собой.
const SPOT: [string, Tense, string][] = [
  ['falar', 'perf', 'falei falaste falou falámos falaram'], ['ficar', 'perf', 'fiquei ficaste ficou ficámos ficaram'], ['pagar', 'conj', 'pague pagues pague paguemos paguem'],
  ['começar', 'perf', 'comecei começaste começou começámos começaram'], ['conhecer', 'pres', 'conheço conheces conhece conhecemos conhecem'], ['ouvir', 'conj', 'ouça ouças ouça ouçamos ouçam'],
  ['fazer', 'fut', 'farei farás fará faremos farão'], ['dizer', 'cond', 'diria dirias diria diríamos diriam'], ['trazer', 'fconj', 'trouxer trouxeres trouxer trouxermos trouxerem'],
  ['ser', 'fconj', 'for fores for formos forem'], ['ver', 'fconj', 'vir vires vir virmos virem'], ['vir', 'fconj', 'vier vieres vier viermos vierem'], ['pôr', 'imp', 'punha punhas punha púnhamos punham'],
  ['pôr', 'ip', 'pôr pores pôr pormos porem'], ['sair', 'ip', 'sair saíres sair sairmos saírem'], ['sair', 'perf', 'saí saíste saiu saímos saíram'], ['dar', 'conj', 'dê dês dê dêmos deem'],
  ['ir', 'conj', 'vá vás vá vamos vão'], ['ter', 'pres', 'tenho tens tem temos têm'], ['vir', 'pres', 'venho vens vem vimos vêm'], ['dormir', 'conj', 'durma durmas durma durmamos durmam'],
  ['conseguir', 'pres', 'consigo consegues consegue conseguimos conseguem'], ['subir', 'pres', 'subo sobes sobe subimos sobem'], ['perder', 'pres', 'perco perdes perde perdemos perdem'], ['saber', 'perf', 'soube soubeste soube soubemos souberam'],
];
test('спряжения совпадают с выписанными формами', () => { for (const [inf, t, want] of SPOT) expect(forms(inf)[t].join(' '), `${inf} ${t}`).toBe(want); });
test('у каждого глагола полная таблица', () => {
  for (const v of VERBS) for (const t of TENSES) { const f = forms(v.inf)[t.id]; expect(f.length).toBe(5); f.forEach((x) => expect(x, `${v.inf} ${t.id}`).toMatch(/^[a-zàáâãçéêíóôõú]+$/)); }
});
test('формы из упражнений курса есть в таблицах', () => {
  // Курс писался отдельно от таблиц, поэтому это независимая сверка.
  let seen = 0;
  for (const u of units) for (const d of u.drills) { const m = d.text.match(/(?:^|\s)(eu|tu|nós) ___/i); if (!m) continue; const who = m[1].toLowerCase(), p = parseForm(d.options[0]); if (!p.length) continue; seen++; expect(p.some((x) => PERSONS[x.person] === who), `${d.text} ${d.options[0]}`).toBe(true); }
  expect(seen).toBeGreaterThan(30);
});

const passed = (): Progress => { const p = emptyState() as Progress; for (const u of units) p.skipped[u.id] = 1; return p; };
const sane = (e: Exercise) => {
  if (e.t !== 'gap') throw new Error(e.t);
  expect(e.options, e.text).toContain(e.answer); expect(new Set(e.options).size).toBe(e.options.length); expect(e.options.length).toBe(4);
  const right = e.options.filter((o) => check(o, [e.answer], true).ok); expect(right, `${e.text} ${e.options}`).toEqual([e.answer]);
};
test('тренажёр: времена вперемешку, один верный вариант', () => {
  for (const v of VERBS) for (const t of TENSES) for (let i = 0; i < 5; i++) sane(verbTask(v.inf, t.id, false, i));
  const p = passed(), all = openTenses(p).map((t) => t.id);
  expect(all.length).toBe(8);
  const first = makeVerbs(p, all); expect(first.length).toBe(VERB_TASKS); first.forEach(sane);
  for (const v of VERBS) for (const t of all) p.cards[verbCard(v.inf, t)] = { due: 0, s: 3, d: 5, r: 1, l: 0, st: 2, lr: 1 };
  const l = makeVerbs(p, all); expect(l.length).toBe(VERB_TASKS);
  const tense = (e: Exercise) => (e.t === 'gap' ? e.verb!.tense : ''); expect(new Set(l.map(tense)).size).toBeGreaterThan(2);
  // Тренажёр открыт всегда: у новичка он берёт первые глаголы курса, причём в любом времени.
  for (const t of TENSES) { const x = makeVerbs(emptyState() as Progress, [t.id]); expect(x.length, t.id).toBe(VERB_TASKS); x.forEach(sane); }
});
test('на старте тренажёр берёт только пройденное', () => {
  const p = emptyState() as Progress; for (const u of units.slice(0, 10)) p.skipped[u.id] = 1;
  expect(openTenses(p).map((t) => t.id)).toEqual(['pres']);
  for (const e of makeVerbs(p, ['pres'])) expect(e.t === 'gap' && e.verb!.tense).toBe('pres');
});

test('объяснения ошибок', () => {
  const t = (g: string, r: string) => explain(g, r)?.text ?? '';
  expect(t('Eu fala português', 'Eu falo português')).toMatch(/fala говорят с ele.*eu: falo/);
  expect(t('Ontem eu vou ao museu', 'Ontem eu fui ao museu')).toMatch(/настоящее.*прошедшее.*fui/);
  expect(t('Quando era pequeno, eu morei numa aldeia', 'Quando era pequeno, eu morava numa aldeia')).toMatch(/описание или привычка/);
  expect(explain('Eu sou cansada hoje', 'Eu estou cansada hoje')).toMatchObject({ unit: 'u16' });
  expect(t('Vou a o supermercado', 'Vou ao supermercado')).toMatch(/a \+ o сливаются: ao/);
  expect(t('Estou lendo um livro', 'Estou a ler um livro')).toMatch(/бразильски/);
  expect(explain('Me chamo Ana', 'Chamo-me Ana')).toMatchObject({ unit: 'u24' });
  expect(t('O casa é grande', 'A casa é grande')).toMatch(/casa женского рода/);
  expect(t('Um mesa, por favor', 'Uma mesa, por favor')).toMatch(/mesa женского рода/);
  expect(t('Gosto café', 'Gosto de café')).toBe('Не хватает: de.');
  expect(t('Eu querer um café', 'Eu quero um café')).toMatch(/нужно изменить/);
  expect(t('Vou por Lisboa', 'Vou para Lisboa')).toMatch(/другой предлог: para/);
});
test('объяснения, которые раньше вводили в заблуждение', () => {
  const t = (g: string, r: string) => explain(g, r)?.text ?? '';
  expect(t('Quanto custo isto?', 'Quanto custa isto?')).not.toMatch(/род/); // глагол, а не прилагательное
  expect(t('Eu levanta-me às sete', 'Eu levanto-me às sete')).not.toMatch(/род/);
  expect(t('As contas já estão pago', 'As contas já estão pagas')).toMatch(/женский род и множественное/);
  expect(t('Não faz isso!', 'Não faças isso!')).toMatch(/на «ты» после não: não faças/);
  expect(t('Venha cá!', 'Vem cá!')).toMatch(/на «вы».*На «ты»/);
  expect(t('Nós vão para o Porto', 'Nós vamos para o Porto')).toMatch(/nós: vamos/);
  expect(t('Quando era pequeno, eu moravas numa aldeia', 'Quando era pequeno, eu morava numa aldeia')).toMatch(/moravas говорят с tu.*eu: morava/);
  expect(t('Duvido que ele dizer a verdade', 'Duvido que ele diga a verdade')).toMatch(/ele, ela, você: diga/);
  expect(t('Não ouço-te bem', 'Não te ouço bem')).toMatch(/перед глаголом: te ouço/);
});
test('объяснение молчит, когда причина неясна', () => {
  expect(explain('sim', 'Onde fica a farmácia?')).toBeNull();
  expect(explain('', 'Bom dia')).toBeNull();
  expect(explain('Quero uma mesa', 'Quero uma cadeira')).toBeNull();
  expect(explain('Vens cá!', 'Vem cá!')).toBeNull(); // просьба на «ты», а не «он»
});
test('разбор по словам отмечает только неверные', () => {
  expect(marks('Vou no Porto amanhã', 'Vou ao Porto amanhã')!.filter((m) => !m.ok).map((m) => m.w)).toEqual(['ao']);
  expect(marks('Sou a Ana', 'Eu sou a Ana')!.every((m) => m.ok)).toBe(true); // «eu» можно опустить
  expect(marks('Ligo-me amanhã', 'Ligo-te amanhã.')).toEqual([{ w: 'Ligo-', ok: true, glue: false }, { w: 'te', ok: false, glue: true }, { w: 'amanhã.', ok: true, glue: false }]);
  expect(marks('xxx', 'Bom dia')).toBeNull();
});
test('верные упражнения никогда не получают объяснение', () => { for (const u of units) for (const p of u.phrases) for (const a of p.pt) expect(explain(a, a), a).toBeNull(); });

test('истории: слова, вопросы, записи', () => {
  const chapters = course.stories.filter((s) => !s.packs), tales = course.stories.filter((s) => s.packs); expect(chapters.length).toBe(10);
  for (const list of [chapters, tales]) { const order = list.map((s) => s.after); expect([...order].sort()).toEqual(order); }
  for (const s of course.stories) {
    expect(s.lines.length).toBeGreaterThan(10); expect(s.quiz.length).toBe(3);
    const ex = makeStory(s); expect(ex.length).toBe(4);
    for (const q of s.quiz) expect(new Set(q.options).size).toBe(3);
    for (const l of s.lines) for (const w of l.pt.split(/\s+/)) if (!s.dict[wordKey(w)]) expect(w, l.pt).toMatch(/^«?\p{Lu}/u); // без перевода только имена
  }
});
test('роль: три круга, роль есть в диалоге', () => { for (const u of units) { const who = u.dialogue.lines[1].who, r = makeRole(u, who); expect(r.length).toBe(3); expect(u.dialogue.lines.some((l) => l.who === who)).toBe(true); } });
test('озвучены все истории и формы', () => { for (const t of [...storyAudio(), ...verbAudio()]) expect(existsSync(`public/a/${audioKey(t)}.mp3`), t).toBe(true); });

test('свои слова: слияние, удаление, повторение', () => {
  const a = emptyState() as Progress, b = emptyState() as Progress, card = { due: 0, s: 1, d: 5, r: 1, l: 0, st: 2, lr: 1 };
  a.own['m:1'] = { pt: 'a chave', ru: 'ключ', t: 1 }; a.cards['m:1'] = card;
  b.own['m:1'] = { pt: '', ru: '', t: 2, del: true }; b.own['m:2'] = { pt: 'o talho', ru: 'мясная лавка', t: 1 };
  const x = mergeState(a, b), y = mergeState(b, a); expect(x).toEqual(y); expect(x.own['m:1'].del).toBe(true); expect(Object.keys(x.own).length).toBe(2);
  expect(dueCards(a)).toEqual(['m:1']); expect(dueCards(x)).toEqual([]); // карточка вернулась с другого устройства, а слова уже нет
  for (let i = 0; i < 60; i++) for (const s of [0, 2, 5, 30]) { a.own['m:1'].ctx = 'Onde está a chave?'; a.cards['m:1'] = { ...card, s }; const [e] = makeReview(['m:1'], a); expect(e.card).toBe('m:1'); if (e.t === 'choice') { expect(e.options).toContain(e.answer); expect(e.options.length).toBe(4); } if (e.t === 'gap') expect(e.text).toBe('Onde está ___?'); }
  const old = emptyState() as Partial<Progress>; delete old.own; expect(validState(old)).toBe(true); // состояние до появления своих слов
  expect(mergeState(old, b).own['m:2'].pt).toBe('o talho');
  expect(validState({ ...emptyState(), own: { z: { pt: 'x'.repeat(500), ru: '', t: 1 } } })).toBe(false); expect(validState({ ...emptyState(), own: { z: 5 } })).toBe(false);
});
test('глагольные карточки попадают в повторение, чужие не ломают его', () => {
  const p = passed(); expect(makeReview(['v:fazer:perf'], p).length).toBe(1); expect(makeReview(['v:нет:perf', 'v:fazer:zzz', 'm:нет'], p)).toEqual([]);
});
test('исходник историй без пропусков', () => { for (const f of ['historias', 'contos']) expect(readFileSync(`content/${f}.txt`, 'utf8')).not.toMatch(/»,\s+[а-яё]/); });
