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

const unitIds = new Set(stages.flatMap((s) => s.units.map((u) => u.id)));

// ——— наборы слов ———
// Строка: «o comprimido = таблетка # пометка | Tomo um *comprimido* por dia. = Я пью одну таблетку в день.»
// Звёздочками выделено слово примера, вместо которого потом будет пропуск.
const packs = [];
/** Номер набора или рассказа берём из названия: порядок в файлах можно менять, прогресс не пострадает. */
const slug = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
{
  const bySense = new Map();
  const sense = (w, where) => { for (const r of w.ru) { const k = r.toLowerCase(); if (!bySense.has(k)) bySense.set(k, []); bySense.get(k).push({ w, where }); } };
  for (const s of stages) for (const u of s.units) for (const w of u.words) sense(w, u.id);
  for (const file of readdirSync('content/palavras').filter((f) => f.endsWith('.txt')).sort()) {
    let group = '', pack;
    readFileSync(`content/palavras/${file}`, 'utf8').split(/\r?\n/).forEach((raw, i) => {
      const line = raw.trim(), at = `${file}:${i + 1}`;
      if (!line) return;
      if (line.startsWith('@@ ')) { group = line.slice(3); return; }
      if (line.startsWith('### ')) {
        const [title, ru, icon, after] = line.slice(4).split(' | ');
        if (!unitIds.has(after)) fail(at, `нет темы ${after}`);
        pack = { id: `k:${slug(title)}`, group, title, ru, icon, after, words: [] };
        if (packs.some((k) => k.id === pack.id)) fail(at, `набор «${title}» уже есть`);
        packs.push(pack);
        return;
      }
      const cut = line.indexOf(' | ');
      if (cut < 0) return fail(at, 'нет примера');
      const [main, note] = line.slice(0, cut).split(' # ');
      const ex = line.slice(cut + 3);
      const eq = main.lastIndexOf(' = '), xq = ex.lastIndexOf(' = ');
      if (eq < 0 || xq < 0) return fail(at, 'нет « = »');
      const pt = splitAlt(main.slice(0, eq)), ru = main.slice(eq + 3).split(';').map((x) => x.trim());
      const marked = ex.slice(0, xq).trim(), m = marked.match(/^([^*]*)\*([^*]+)\*([^*]*)$/);
      if (!m) return fail(at, 'в примере нужно выделить одно слово');
      const id = `w:${pt[0].toLowerCase()}`;
      if (seenWords.has(id)) fail(at, `слово «${pt[0]}» уже есть в ${seenWords.get(id)}`);
      seenWords.set(id, pack.id);
      const text = m[1] + m[2] + m[3];
      const word = { id, pt, ru, ...(note ? { note: note.trim() } : {}), ex: { pt: text, ru: ex.slice(xq + 3).trim(), at: [m[1].length, m[2].length] } };
      pack.words.push(word);
      sense(word, pack.id);
      say(pt[0]);
      say(text);
    });
  }
  // «Напиши по-португальски: …» честно только тогда, когда перевод ведёт к одному слову.
  for (const [ru, list] of bySense) {
    if (list.length < 2 || !list.some((x) => x.where.startsWith('k'))) continue;
    const bare = list.filter((x) => !x.w.note);
    if (bare.length > 1) fail(ru, `один перевод у ${list.map((x) => `${x.w.pt[0]} (${x.where})`).join(', ')}: нужна пометка`);
  }
  for (const k of packs) if (k.words.length < 21 || k.words.length > 27) fail(k.title, `слов ${k.words.length}, а нужно 21–27`);
}

// ——— истории ———
// historias.txt: главы про петуха, по порядку. contos.txt: отдельные рассказы, к ним приписаны наборы слов.
const stories = [];
for (const file of ['historias.txt', 'contos.txt']) {
  let st, sec;
  readFileSync(`content/${file}`, 'utf8').split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim(), at = `${file}:${i + 1}`;
    if (!line) return;
    if (line.startsWith('### ')) {
      const [title, ru, after, icon, from] = line.slice(4).split(' | ');
      if (!unitIds.has(after)) fail(at, `нет темы ${after}`);
      const used = from?.split('; ').map((n) => packs.find((k) => k.title === n)?.id ?? fail(at, `нет набора «${n}»`));
      st = { id: used ? `c:${slug(title)}` : `h${String(stories.length + 1).padStart(2, '0')}`, ...(used ? { packs: used } : {}), title, ru, after, icon, lines: [], gloss: {}, quiz: [] };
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
/** Множественное число и женский род по обычным правилам. */
const plural = (x) => {
  const p = (s) => (/ão$/.test(s) ? [s.replace(/ão$/, 'ões'), `${s}s`] : /m$/.test(s) ? [s.replace(/m$/, 'ns')] : /[aeou]l$/.test(s) ? [s.replace(/l$/, 'is').replace(/eis$/, 'éis')] : /il$/.test(s) ? [s.replace(/il$/, 'is'), s.replace(/il$/, 'eis')] : /vel$/.test(s) ? [s.replace(/vel$/, 'veis')] : /[rz]$/.test(s) ? [`${s}es`] : /s$/.test(s) ? [] : [`${s}s`]);
  return [...(/vel$/.test(x) ? [x.replace(/vel$/, 'veis')] : []), ...p(x), ...(/o$/.test(x) ? [x.replace(/o$/, 'a'), x.replace(/o$/, 'as')] : [])];
};
const base = {};
for (const line of readFileSync('content/palavras-base.txt', 'utf8').split(/\r?\n/)) {
  if (!line.trim() || line.startsWith('#')) continue;
  const [pt, ru] = line.split(' = ');
  for (const w of pt.split(',')) base[w.trim()] = ru.trim();
}
// Каждое слово истории должно переводиться по касанию: из глоссария этой и прошлых глав, слов курса, служебных слов или таблицы глаголов.
{
  const NAMES = /^(marta|rui|miguel|antónio|rosa|bruno|sofia|clara|olga|artur|teresa|pedro|joana|alfama|porto|braga|algarve|tejo|faro|coimbra|zé|inês|nina|tiago|amélia|duarte|américo|elvis|lisboa|riga|portugal|sintra|frança)$/;
  const dict = {};
  // «o tio / a tia = дядя; тётя»: у каждого рода свой перевод.
  const sense = (w, p) => (w.pt.length === 2 && w.ru.length === 2 && w.pt[0].startsWith('o ') && w.pt[1].startsWith('a ') ? w.ru[w.pt.indexOf(p)] : w.ru.join(', '));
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
    if (t.length === 1 || (t.length === 2 && /^(o|a|os|as)$/.test(t[0]))) dict[t.at(-1)] = sense(w, p);
  }
  for (const [k, v] of Object.entries(base)) dict[k] = v;
  for (const s of stages) for (const u of s.units) for (const w of u.words) for (const p of w.pt) {
    const t = p.toLowerCase().split(/\s+/);
    if (t.length === 2 && /^(o|a)$/.test(t[0])) for (const f of plural(t[1]).filter((x) => /s$/.test(x) && !(/o$/.test(t[1]) && /as$/.test(x)))) dict[f] ??= sense(w, p);
  }
  // Слова наборов. Одна запись бывает и существительным, и глаголом (penso: пластырь и «думаю»), тогда показываем оба смысла.
  const known = new Set([...Object.keys(base), ...stages.flatMap((s) => s.units.flatMap((u) => u.words.flatMap((w) => w.pt.map((p) => p.toLowerCase().split(/\s+/).at(-1)))))]);
  const add = (f, ru) => {
    if (known.has(f) && dict[f]) return;
    dict[f] = !dict[f] ? ru : dict[f].includes(ru) ? dict[f] : /^\S+: /.test(dict[f]) ? `${ru} или ${dict[f]}` : `${dict[f]} или ${ru}`;
  };
  const single = packs.flatMap((k) => k.words).flatMap((w) => w.pt.map((p) => ({ w, t: p.toLowerCase().replace(/[!?.…]/g, '').split(/\s+/), ru: sense(w, p) })))
    .filter(({ t }) => t.length === 1 || (t.length === 2 && /^(o|a|os|as)$/.test(t[0]))).map((x) => ({ ...x, one: x.t.at(-1), bare: x.t.length === 1 }));
  const isVerb = (x) => x.bare && /[aeiô]r(-se)?$/.test(x.one) && !/^(particular|familiar|regular)$/.test(x.one);
  for (const x of single) add(x.one.replace('-se', ''), x.ru);
  for (const x of single) if (!isVerb(x)) for (const f of plural(x.one)) if (/s$/.test(f) && !(/o$/.test(x.one) && /as$/.test(f))) add(f, x.ru);
  for (const x of single) if (!isVerb(x) && x.bare && /o$/.test(x.one)) for (const f of [x.one.replace(/o$/, 'a'), x.one.replace(/o$/, 'as')]) add(f, x.ru);
  for (const x of single) if (isVerb(x)) {
    const inf = x.one.replace('-se', '');
    if (VERBS.some((v) => v.inf === inf)) continue;
    const forms = conjugate(inf);
    for (const tense of ['pres', 'perf', 'imp', 'conj']) for (const f of new Set(forms[tense])) add(f, `${x.one}: ${x.ru} (${TENSES.find((y) => y.id === tense).ru}, ${PERSONS.filter((_, j) => forms[tense][j] === f).join(' / ')})`);
  }
  const CLITIC = /-(o|a|os|as|me|te|se|lhe|nos|lhes|lo|la|los|las)$/;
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
    if (st.packs) {
      // Рассказ нужен ради встреч со словами наборов, поэтому их в нём должно быть не меньше десяти.
      const text = ` ${st.lines.map((l) => l.pt.toLowerCase().replace(/[^\p{L}-]+/gu, ' ')).join(' ')} `;
      const met = packs.filter((k) => st.packs.includes(k.id)).flatMap((k) => k.words).filter((w) => { const one = w.pt[0].toLowerCase().replace(/^(o|a|os|as) /, '').replace(/-se$/, ''); return [one, ...plural(one), ...(/[aei]r$/.test(one) ? ['pres', 'perf', 'imp', 'conj'].flatMap((x) => conjugate(one)[x]) : [])].some((f) => text.includes(` ${f} `) || text.includes(` ${f}-`)); });
      st.met = met.length;
      if (met.length < 10) fail(st.title, `слов из наборов только ${met.length}: ${met.map((w) => w.pt[0]).join(', ')}`);
    }
    if (miss.size) fail(st.title, `нет перевода: ${[...miss].join(', ')}`);
    for (const [g, ru] of Object.entries(st.gloss)) if (!g.includes(' ')) dict[g] ??= ru; // дальше слово считается знакомым
    delete st.gloss;
  }
}

// ——— рассказ на время ———
const talks = [];
{
  const file = 'monologos.txt';
  let t, sec;
  readFileSync(`content/${file}`, 'utf8').split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim(), at = `${file}:${i + 1}`;
    if (!line) return;
    if (line.startsWith('### ')) {
      const [title, ru, icon, after, secs] = line.slice(4).split(' | ');
      if (!unitIds.has(after)) fail(at, `нет темы ${after}`);
      t = { id: `t:${slug(title)}`, title, ru, icon, after, secs: (secs ?? '').split(',').map(Number), points: [], useful: [] };
      if (t.secs.length !== 3 || !t.secs.every((x, n) => x > 0 && (!n || x < t.secs[n - 1]))) fail(at, 'нужны три убывающих времени в секундах');
      talks.push(t); sec = 'points';
      return;
    }
    if (line === '[useful]') { sec = 'useful'; return; }
    const eq = line.lastIndexOf(' = ');
    if (eq < 0) return fail(at, 'нет « = »');
    t[sec].push({ pt: line.slice(0, eq).trim(), ru: line.slice(eq + 3).trim() });
    say(line.slice(0, eq));
  });
  for (const x of talks) if (x.points.length < 3 || x.points.length > 5 || x.useful.length < 4) fail(x.title, 'нужно 3–5 вопросов и хотя бы 4 полезные фразы');
}

// ——— дорога петуха домой: километры те же, что очки за занятия ———
const trip = [];
readFileSync('content/viagem.txt', 'utf8').split(/\r?\n/).forEach((raw, i) => {
  const line = raw.trim(), at = `viagem.txt:${i + 1}`;
  if (!line) return;
  if (line.startsWith('### ')) {
    const [id, name, ru, km, scene] = line.slice(4).split(' | ');
    if (!scene || !(Number(km) >= 0) || (trip.length && Number(km) <= trip.at(-1).km)) fail(at, 'нужны имя, перевод, растущие километры и картинка');
    trip.push({ id, name, ru, km: Number(km), scene });
  } else if (line.startsWith('> ')) trip.at(-1).fact = line.slice(2);
  else { const eq = line.lastIndexOf(' = '); if (eq < 0) return fail(at, 'нет « = »'); Object.assign(trip.at(-1), { pt: line.slice(0, eq), tr: line.slice(eq + 3) }); say(line.slice(0, eq)); say(trip.at(-1).name); }
});
for (const s of trip) if (!s.pt || !s.fact) fail(s.id, 'нужны фраза с переводом и факт');

// ——— гардероб петуха и его реплики ———
const SLOTS = ['skin', 'head', 'eyes', 'neck', 'back', 'wing', 'feet', 'pet'];
const wardrobe = { sets: [], items: [], says: [], moods: [] };
{
  let set = null, talk = '';
  readFileSync('content/guarda-roupa.txt', 'utf8').split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim(), at = `guarda-roupa.txt:${i + 1}`;
    if (!line || line.startsWith('# ')) return;
    if (line.startsWith('### ')) {
      const [id, pt, ru] = line.slice(4).split(' | ');
      talk = id === 'falas' || id === 'ralhos' ? id : ''; set = ru ? id : null;
      if (set) { wardrobe.sets.push({ id, pt, ru }); say(pt); }
      return;
    }
    if (talk) {
      const eq = line.lastIndexOf(' = ');
      if (eq < 0) return fail(at, 'нет « = »');
      const [, mood, pt] = line.slice(0, eq).match(/^(?:(\d) \| )?(.+)$/), ru = line.slice(eq + 3);
      if (!mood === (talk === 'ralhos')) return fail(at, 'у ругани впереди нужен номер настроения');
      if (mood) wardrobe.moods.push({ mood: Number(mood), pt, ru }); else wardrobe.says.push({ pt, ru });
      say(pt);
      return;
    }
    const [id, slot, pt, ru, rarity, cost, how] = line.split(' | ');
    if (!/^[a-z]+$/.test(id) || !SLOTS.includes(slot) || !ru || !(rarity >= 1 && rarity <= 4)) return fail(at, 'нужны id, место, название, перевод и редкость');
    if (wardrobe.items.some((x) => x.id === id)) fail(at, `вещь ${id} уже есть`);
    const [way, val] = how?.includes(':') ? [how.slice(0, how.indexOf(':')), how.slice(how.indexOf(':') + 1)] : [how];
    if (!(Number(cost) > 0) === !way) fail(at, 'у вещи должна быть или цена, или особый способ её получить');
    wardrobe.items.push({ id, slot, pt, ru, rarity: Number(rarity), cost: Number(cost), ...(way === 'prize' ? { prize: set } : set ? { set } : {}), ...(way === 'ach' ? { ach: val } : way === 'month' ? { month: Number(val) } : {}) });
    say(pt);
  });
  for (const s of wardrobe.sets) if (wardrobe.items.filter((x) => x.set === s.id).length < 3 || wardrobe.items.filter((x) => x.prize === s.id).length !== 1) fail(s.id, 'в наборе нужны три вещи и одна расцветка');
  for (const m of [0, 2, 3, 4, 5]) if (wardrobe.moods.filter((x) => x.mood === m).length < 4) fail('guarda-roupa.txt', `мало реплик для настроения ${m}`);
  for (let m = 1; m <= 12; m++) if (wardrobe.items.filter((x) => x.month === m).length !== 1) fail('guarda-roupa.txt', `нужна одна вещь месяца ${m}`);
}

// ——— слова вне списков: для перевода по касанию ———
const extra = [];
readFileSync('content/palavras-extra.txt', 'utf8').split(/\r?\n/).forEach((raw, i) => {
  const line = raw.trim();
  if (!line || line.startsWith('#')) return;
  const bar = line.indexOf(' | '), eq = line.lastIndexOf(' = '), tag = line.slice(0, bar);
  if (bar < 0 || eq < 0 || !/^(x|adv|name|v|a|n[mfb]p?|frase)$/.test(tag)) return fail(`palavras-extra.txt:${i + 1}`, 'нужно: вид | формы = перевод');
  extra.push([tag, line.slice(bar + 3, eq), line.slice(eq + 3)]);
});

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
const examples = packs.flatMap((k) => k.words.map((w) => w.ex));
const proper = names([...every((p) => p.pt, (l) => l.pt), ...examples.map((x) => x.pt)]), properRu = names([...every((p) => [p.ru], (l) => l.ru), ...examples.map((x) => x.ru)]);

mkdirSync('src/generated', { recursive: true });
writeFileSync('src/generated/course.json', JSON.stringify({ stages, packs, talks, trip, wardrobe, extra, proper, properRu, sounds: pairs, stories }));
writeFileSync('scripts/audio-list.json', JSON.stringify([...audio].map(([key, text]) => ({ key, text, ...(vowels.has(key) ? { v: vowels.get(key) } : {}) })), null, 0));
const n = (f) => stages.reduce((a, s) => a + s.units.reduce((b, u) => b + f(u), 0), 0);
console.log(`этапов ${stages.length}, тем ${unitNo}, слов ${n((u) => u.words.length)}, фраз ${n((u) => u.phrases.length)}, упражнений ${n((u) => u.drills.length)}, реплик ${n((u) => u.dialogue.lines.length)}, наборов ${packs.length} (слов ${packs.reduce((a, k) => a + k.words.length, 0)}), историй ${stories.length}, тем для рассказа ${talks.length}, остановок ${trip.length}, вещей ${wardrobe.items.length}, глаголов ${VERBS.length}, аудио ${audio.size}`);
