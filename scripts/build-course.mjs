// Собирает content/*.txt в src/generated/course.json и список фраз для озвучки.
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { audioKey } from '../shared/hash.js';

const errors = [];
const fail = (where, msg) => errors.push(`${where}: ${msg}`);
const stages = [];
const audio = new Map();
const say = (t) => { const s = t.trim(); if (s) audio.set(audioKey(s), s); };
const seenWords = new Map();
const splitAlt = (s) => s.split(' / ').map((x) => x.trim()).filter(Boolean);
export const stripHint = (s) => s.replace(/\s*\([^)]*\)/g, '').trim();

let unitNo = 0;
for (const file of readdirSync('content').filter((f) => f.endsWith('.txt')).sort()) {
  const lines = readFileSync(`content/${file}`, 'utf8').split(/\r?\n/);
  let stage, unit, sec;
  lines.forEach((raw, i) => {
    const line = raw.trimEnd();
    const at = `${file}:${i + 1}`;
    if (!line.trim()) return;
    if (line.startsWith('@@ ')) {
      const [title, level, goal] = line.slice(3).split(' | ');
      stage = { id: `s${stages.length + 1}`, title, level, goal, units: [] };
      stages.push(stage);
      return;
    }
    if (line.startsWith('=== ')) {
      const [title, ru, icon] = line.slice(4).split(' | ');
      unitNo++;
      unit = { id: `u${String(unitNo).padStart(2, '0')}`, title, ru, icon, goal: '', words: [], phrases: [], tip: { title: '', body: [] }, drills: [], dialogue: { title: '', lines: [] }, quiz: [] };
      stage.units.push(unit);
      sec = null;
      return;
    }
    if (line.startsWith('goal: ')) { unit.goal = line.slice(6); return; }
    const head = line.match(/^\[(\w+)\]\s*(.*)$/);
    if (head) {
      sec = head[1];
      if (sec === 'tip') unit.tip.title = head[2];
      if (sec === 'dialogue') unit.dialogue.title = head[2];
      return;
    }
    if (sec === 'words') {
      const [main, note] = line.split(' # ');
      const eq = main.lastIndexOf(' = ');
      if (eq < 0) return fail(at, 'нет « = »');
      const pt = splitAlt(main.slice(0, eq));
      const ru = main.slice(eq + 3).split(';').map((x) => x.trim());
      const id = `w:${pt[0].toLowerCase()}`;
      if (seenWords.has(id)) fail(at, `слово «${pt[0]}» уже есть в ${seenWords.get(id)}`);
      seenWords.set(id, unit.id);
      unit.words.push({ id, pt, ru, ...(note ? { note: note.trim() } : {}) });
      say(pt[0]);
    } else if (sec === 'phrases') {
      const eq = line.lastIndexOf(' = ');
      if (eq < 0) return fail(at, 'нет « = »');
      const pt = splitAlt(line.slice(0, eq));
      unit.phrases.push({ id: `${unit.id}p${unit.phrases.length}`, pt, ru: line.slice(eq + 3).trim() });
      say(pt[0]);
    } else if (sec === 'drills') {
      const [left, rest] = line.split(' | ');
      const eq = rest ? rest.lastIndexOf(' = ') : -1;
      if (eq < 0 || left.split('___').length !== 2) return fail(at, 'упражнение: нужен один пропуск, « | » и « = »');
      const options = rest.slice(0, eq).split(';').map((x) => x.trim());
      if (options.length !== 3 || new Set(options).size !== 3) fail(at, `нужно 3 разных варианта: ${options}`);
      for (const o of options.slice(1)) if (/ (a|de|em|o)$/.test(o)) fail(at, `странный вариант «${o}»`);
      const hint = left.match(/\(([^)]*)\)/)?.[1];
      const text = stripHint(left);
      unit.drills.push({ id: `${unit.id}d${unit.drills.length}`, text, options, ru: rest.slice(eq + 3).trim(), ...(hint ? { hint } : {}) });
      say(text.replace('___', options[0]));
    } else if (sec === 'dialogue') {
      const m = line.match(/^([^:]+): (.*)$/);
      const eq = m ? m[2].lastIndexOf(' = ') : -1;
      if (eq < 0) return fail(at, 'диалог: «Имя: текст = перевод»');
      unit.dialogue.lines.push({ who: m[1], pt: m[2].slice(0, eq).trim(), ru: m[2].slice(eq + 3).trim() });
      say(m[2].slice(0, eq));
    } else if (sec === 'quiz') {
      const [q, opts] = line.split(' | ');
      const options = (opts || '').split(';').map((x) => x.trim());
      if (options.length < 2) return fail(at, 'вопрос без вариантов');
      unit.quiz.push({ q, options });
    } else if (sec === 'tip') {
      unit.tip.body.push(line);
      for (const m of line.matchAll(/\{([^}]+)\}/g)) say(m[1]);
      if ((line.match(/\{/g) || []).length !== (line.match(/\}/g) || []).length) fail(at, 'непарные скобки');
    } else fail(at, 'строка вне раздела');
  });
}

for (const s of stages) for (const u of s.units) {
  if (u.words.length < 10) fail(u.id, `мало слов: ${u.words.length}`);
  if (u.phrases.length < 8) fail(u.id, `мало фраз: ${u.phrases.length}`);
  if (u.drills.length < 7) fail(u.id, `мало упражнений: ${u.drills.length}`);
  if (u.quiz.length < 3) fail(u.id, 'мало вопросов к диалогу');
}

const pairs = JSON.parse(readFileSync('content/sounds.json', 'utf8'));
for (const g of pairs) for (const p of g.pairs) { say(p[0]); say(p[2]); }

if (errors.length) { console.error(errors.join('\n')); process.exit(1); }

// Имена собственные: слова, которые пишутся с большой буквы в середине фразы.
const names = (texts) => {
  const out = new Set();
  for (const t of texts) for (const part of t.split(/[.!?…]\s*/)) part.split(/\s+/).slice(1).forEach((w) => { const c = w.replace(/[.,!?…:;]/g, ''); if (/^\p{Lu}/u.test(c)) out.add(c); });
  return [...out].sort();
};
const every = (f, g) => stages.flatMap((s) => s.units.flatMap((u) => [...u.phrases.flatMap(f), ...u.dialogue.lines.map(g)]));
const proper = names(every((p) => p.pt, (l) => l.pt)), properRu = names(every((p) => [p.ru], (l) => l.ru));

mkdirSync('src/generated', { recursive: true });
writeFileSync('src/generated/course.json', JSON.stringify({ stages, proper, properRu, sounds: pairs }));
writeFileSync('scripts/audio-list.json', JSON.stringify([...audio].map(([key, text]) => ({ key, text })), null, 0));
const n = (f) => stages.reduce((a, s) => a + s.units.reduce((b, u) => b + f(u), 0), 0);
console.log(`этапов ${stages.length}, тем ${unitNo}, слов ${n((u) => u.words.length)}, фраз ${n((u) => u.phrases.length)}, упражнений ${n((u) => u.drills.length)}, реплик ${n((u) => u.dialogue.lines.length)}, аудио ${audio.size}`);
