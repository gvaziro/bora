import { expect, test } from 'vitest';
import { check, heard, sameWords, tokens } from '../src/lib/text';

const ok = (i: string, a: string | string[], strict = false) => check(i, [a].flat(), strict);
test('точный ответ без оглядки на регистр и знаки', () => {
  expect(ok('ola tudo bem', 'Olá, tudo bem?')).toMatchObject({ ok: true, note: 'accent' });
  expect(ok('OLÁ, TUDO BEM', 'Olá, tudo bem?')).toEqual({ ok: true, best: 'Olá, tudo bem?' });
});
test('местоимение можно опустить, но не подменить', () => {
  expect(ok('Sou a Ana', 'Eu sou a Ana').ok).toBe(true);
  expect(ok('Eu moro em Lisboa', 'Moro em Lisboa.').ok).toBe(true);
  expect(ok('Tu moro em Lisboa', 'Eu moro em Lisboa').ok).toBe(false);
  expect(ok('Ele é de Lisboa', 'Ela é de Lisboa').ok).toBe(false);
});
test('опечатка прощается, другая форма глагола нет', () => {
  expect(ok('Trabalho num escritorrio', 'Trabalho num escritório.')).toMatchObject({ ok: true, note: 'typo' });
  expect(ok('Fala um pouco de português', 'Falo um pouco de português.').ok).toBe(false);
  expect(ok('trabalha', 'trabalho', true).ok).toBe(false);
});
test('артикль: забытый прощается, чужой нет', () => {
  expect(ok('leite', 'o leite')).toMatchObject({ ok: true, note: 'article' });
  expect(ok('a leite', 'o leite').ok).toBe(false);
});
test('равноправные варианты', () => {
  expect(ok('Um café, se faz favor', 'Um café, por favor.').ok).toBe(true);
  expect(ok('Hoje é segunda', 'Hoje é segunda-feira.').ok).toBe(true);
  expect(ok('Onde é que fica a estação', 'Onde fica a estação?').ok).toBe(true);
  expect(ok('Tenho que estudar', 'Tenho de estudar').ok).toBe(true);
  expect(ok('que', 'de', true).ok).toBe(false);
  expect(ok('que', 'do que', true).ok).toBe(false);
});
test('пустой ответ и чушь не проходят', () => { expect(ok('  ', 'sim').ok).toBe(false); expect(ok('xyz', 'sim').ok).toBe(false); });
test('русский порядок слов свободный', () => { expect(sameWords('дома я', 'Я дома.')).toBe(true); expect(sameWords('я дом', 'Я дома.')).toBe(false); });
test('имена не теряют большую букву', () => {
  expect(tokens('Ana, és de Lisboa?')).toEqual(['Ana', 'és', 'de', 'Lisboa']);
  expect(tokens('Olá! Tudo bem?')).toEqual(['olá', 'tudo', 'bem']);
});
test('речь: считаем узнанные слова', () => {
  expect(heard('queria um café por favor', 'Queria um café, por favor.').score).toBe(1);
  expect(heard('queria um chá', 'Queria um café, por favor.').score).toBeCloseTo(0.4);
});
