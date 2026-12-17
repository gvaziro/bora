// Собирает content/*.txt в src/generated/course.json и список фраз для озвучки.
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { audioKey, wordKey } from '../shared/hash.js';
import { PERSONS, TENSES, VERBS, VOICED, conjugate, sayForm, stressed } from '../shared/verbs.js';

const errors = [];
const fail = (where, msg) => errors.push(`${where}: ${msg}`);
const stages = [];
const audio = new Map();
const vowels = new Map(); // подсказки синтезатору, какая гласная под ударением
const say = (t) => { const s = t.trim(); if (s) audio.set(audioKey(s), s); };
const seenWords = new Map();
const splitAlt = (s) => s.split(' / ').map((x) => x.trim()).filter(Boolean);
export const stripHint = (s) => s.replace(/\s*\([^)]*\)/g, '').trim();

let unitNo = 0;
for (const file of readdirSync('content').filter((f) => /^\d.*\.txt$/.test(f)).sort()) {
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

// ——— истории ———
const unitIds = new Set(stages.flatMap((s) => s.units.map((u) => u.id)));
const stories = [];
{
  const file = 'historias.txt';
  let st, sec;
  readFileSync(`content/${file}`, 'utf8').split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim(), at = `${file}:${i + 1}`;
    if (!line) return;
    if (line.startsWith('### ')) {
      const [title, ru, after, icon] = line.slice(4).split(' | ');
      if (!unitIds.has(after)) fail(at, `нет темы ${after}`);
      st = { id: `h${String(stories.length + 1).padStart(2, '0')}`, title, ru, after, icon, lines: [], gloss: {}, quiz: [] };
      stories.push(st);
      return;
    }
    const head = line.match(/^\[(\w+)\]$/);
    if (head) { sec = head[1]; return; }
    if (sec === 'quiz') {
      const [q, opts] = line.split(' | ');
      const options = (opts || '').split(';').map((x) => x.trim());
      if (options.length !== 3) return fail(at, 'у вопроса должно быть 3 варианта');
      st.quiz.push({ q, options });
      return;
    }
    const eq = line.lastIndexOf(' = ');
    if (eq < 0) return fail(at, 'нет « = »');
    const pt = line.slice(0, eq).trim(), ru = line.slice(eq + 3).trim();
    if (sec === 'gloss') st.gloss[pt.toLowerCase()] = ru;
    else { st.lines.push({ pt, ru }); say(pt); }
  });
}
const base = {};
for (const line of readFileSync('content/palavras-base.txt', 'utf8').split(/\r?\n/)) {
  if (!line.trim() || line.startsWith('#')) continue;
  const [pt, ru] = line.split(' = ');
  for (const w of pt.split(',')) base[w.trim()] = ru.trim();
}
// Каждое слово истории должно переводиться по касанию: из глоссария этой и прошлых глав, слов курса, служебных слов или таблицы глаголов.
{
  const NAMES = /^(nina|tiago|amélia|duarte|américo|elvis|lisboa|riga|portugal|sintra|frança)$/;
  const dict = {};
  // Одна форма бывает у нескольких лиц, времён и даже глаголов (fui: ser и ir), поэтому сначала собираем все разборы.
  const parsed = new Map();
  for (const v of VERBS) {
    const t = conjugate(v.inf);
    for (const tense of TENSES) t[tense.id].forEach((f, i) => {
      if (f === v.inf) return;
      if (!parsed.has(f)) parsed.set(f, new Map());
      const byVerb = parsed.get(f);
      if (!byVerb.has(v)) byVerb.set(v, new Map());
      const byTense = byVerb.get(v);
      byTense.set(tense, [...(byTense.get(tense) ?? []), PERSONS[i]]);
    });
  }
  for (const [f, byVerb] of parsed) dict[f] = [...byVerb].map(([v, byTense]) => {
    const list = [...byTense].filter(([t]) => byTense.size === 1 || !/^(ip|fconj)$/.test(t.id));
    return `${v.inf}: ${v.ru} (${list.map(([t, who]) => `${t.id === 'conj' && !who.includes('tu') ? 'конъюнктив или просьба' : t.ru}, ${who.join(' / ')}`).join('; ')})`;
  }).join(' или ');
  for (const v of VERBS) dict[v.inf] = v.ru;
  for (const s of stages) for (const u of s.units) for (const w of u.words) for (const p of w.pt) {
    const t = p.toLowerCase().replace(/[!?.…]/g, '').split(/\s+/);
    if (t.length === 1 || (t.length === 2 && /^(o|a|os|as)$/.test(t[0]))) dict[t.at(-1)] = w.ru.join(', ');
  }
  for (const [k, v] of Object.entries(base)) dict[k] = v;
  const CLITIC = /-(o|a|os|as|me|te|se|lhe|nos|lhes)$/;
  for (const st of stories) {
    for (const [g, ru] of Object.entries(st.gloss)) {
      if (!st.lines.some((l) => l.pt.toLowerCase().includes(g))) fail(st.title, `лишнее в глоссарии: ${g}`);
    }
    // Выражение из нескольких слов показываем при касании любого его значимого слова вместе с собственным переводом.
    const own = { ...dict };
    for (const [g, ru] of Object.entries(st.gloss)) if (!g.includes(' ')) own[g] = ru;
    for (const [g, ru] of Object.entries(st.gloss)) if (g.includes(' ')) for (const w of g.split(' ')) if (w.length > 2) own[w] = `${g}: ${ru}${own[w] ? `. Отдельно: ${own[w]}` : ''}`;
    const miss = new Set();
    st.dict = {};
    for (const l of st.lines) for (const raw of l.pt.split(/\s+/)) {
      const w = wordKey(raw);
      if (!w || NAMES.test(w)) continue;
      const ru = own[w] ?? own[w.replace(CLITIC, '')];
      if (ru) st.dict[w] = ru; else miss.add(w);
    }
    if (miss.size) fail(st.title, `нет перевода: ${[...miss].join(', ')}`);
    for (const [g, ru] of Object.entries(st.gloss)) if (!g.includes(' ')) dict[g] ??= ru; // дальше слово считается знакомым
    delete st.gloss;
  }
}

// ——— глаголы ———
for (const v of VERBS) {
  if (!unitIds.has(v.unit)) fail(v.inf, `нет темы ${v.unit}`);
  const t = conjugate(v.inf);
  for (const tense of VOICED) t[tense].forEach((f, i) => { const s = sayForm(tense, i, f); say(s); const o = stressed(v, tense, i, f); if (o) vowels.set(audioKey(s), o); });
}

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
writeFileSync('src/generated/course.json', JSON.stringify({ stages, proper, properRu, sounds: pairs, stories }));
writeFileSync('scripts/audio-list.json', JSON.stringify([...audio].map(([key, text]) => ({ key, text, ...(vowels.has(key) ? { v: vowels.get(key) } : {}) })), null, 0));
const n = (f) => stages.reduce((a, s) => a + s.units.reduce((b, u) => b + f(u), 0), 0);
console.log(`этапов ${stages.length}, тем ${unitNo}, слов ${n((u) => u.words.length)}, фраз ${n((u) => u.phrases.length)}, упражнений ${n((u) => u.drills.length)}, реплик ${n((u) => u.dialogue.lines.length)}, историй ${stories.length}, глаголов ${VERBS.length}, аудио ${audio.size}`);
