import { units } from './course';
import { normalize, stripAccents } from './text';
import type { Tense } from './types';
import { parseForm, tenseById, type Parse } from './verbs';

/** text: что не так. unit: тема, в которой это правило объясняется. */
export type Why = { text: string; unit?: string };
/** glue: часть слова после дефиса, пробел перед ней не нужен. */
export type Mark = { w: string; ok: boolean; glue: boolean };

const SUBJECTS = new Set(['eu', 'tu', 'nós']);
type Tok = { w: string; at: number }; // at: номер слова в исходной строке
const split = (s: string): Tok[] => s.split(/\s+/).flatMap((raw, at) => normalize(raw).split(' ').filter(Boolean).map((w) => ({ w, at })));
const key = (t: Tok) => stripAccents(t.w);

/** Наибольшая общая подпоследовательность: какие слова ответа стоят на своих местах. */
function align(a: Tok[], b: Tok[]) {
  const n = a.length, m = b.length;
  const L = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = key(a[i]) === key(b[j]) ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const blocks: { extra: Tok[]; missing: Tok[] }[] = [];
  const hit = new Set<Tok>();
  let cur = { extra: [] as Tok[], missing: [] as Tok[] };
  const flush = () => { if (cur.extra.length || cur.missing.length) blocks.push(cur); cur = { extra: [], missing: [] }; };
  let i = 0, j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && key(a[i]) === key(b[j])) { flush(); hit.add(b[j]); i++; j++; }
    else if (j >= m || (i < n && L[i + 1][j] >= L[i][j + 1])) cur.extra.push(a[i++]);
    else cur.missing.push(b[j++]);
  }
  flush();
  return { blocks, hit, same: L[0][0] };
}

/** Правильный ответ по словам: что было верно, а что нет. null, если сравнивать почти нечего. */
export function marks(given: string, right: string): Mark[] | null {
  // В «ligo-te» неверным может быть только «te», поэтому дефис делит слово на части.
  const parts = right.split(/\s+/).flatMap((raw) => raw.split(/(?<=-)/).map((w, i) => ({ w, glue: i > 0 })));
  const b = parts.flatMap((p, at) => normalize(p.w).split(' ').filter(Boolean).map((w): Tok => ({ w, at })));
  const { hit, same } = align(split(given), b);
  if (b.length < 2 || same === 0) return null;
  return parts.map((p, at) => ({ ...p, ok: b.filter((t) => t.at === at).every((t) => hit.has(t) || SUBJECTS.has(t.w)) }));
}

const PREP = new Set(['a', 'de', 'em', 'para', 'por', 'com', 'sem', 'até', 'desde', 'entre', 'sobre']);
const ARTICLE: Record<string, 'm' | 'f'> = { o: 'm', os: 'm', um: 'm', uns: 'm', a: 'f', as: 'f', uma: 'f', umas: 'f' };
// Определители, по которым виден род: мужская форма и женская.
const GENDER: [string, string][] = [['o', 'a'], ['os', 'as'], ['um', 'uma'], ['do', 'da'], ['dos', 'das'], ['no', 'na'], ['nos', 'nas'], ['ao', 'à'], ['aos', 'às'], ['num', 'numa'], ['pelo', 'pela'], ['pelos', 'pelas'], ['meu', 'minha'], ['meus', 'minhas'], ['teu', 'tua'], ['teus', 'tuas'], ['seu', 'sua'], ['seus', 'suas'], ['nosso', 'nossa'], ['este', 'esta'], ['estes', 'estas'], ['esse', 'essa'], ['aquele', 'aquela'], ['dois', 'duas'], ['muito', 'muita'], ['muitos', 'muitas'], ['todo', 'toda'], ['todos', 'todas']];
/** С этих слов фраза может начаться ещё до подлежащего. */
const LEAD = new Set(['não', 'já', 'também', 'mas', 'e', 'então', 'por', 'favor', 'olhe', 'olha', 'me', 'te', 'se', 'lhe', 'nos']);
const ADVERB = new Set(['já', 'muito', 'tão', 'mais', 'bem', 'ainda', 'sempre']);
const MERGED: Record<string, string> = { do: 'de o', da: 'de a', dos: 'de os', das: 'de as', no: 'em o', na: 'em a', nos: 'em os', nas: 'em as', ao: 'a o', 'à': 'a a', aos: 'a os', 'às': 'a as', pelo: 'por o', pela: 'por a', pelos: 'por os', pelas: 'por as', num: 'em um', numa: 'em uma', deste: 'de este', desta: 'de esta', nesse: 'em esse', nessa: 'em essa' };
const PRON = new Set(['me', 'te', 'se', 'lhe', 'nos', 'lhes']);
const STATE: Why = { text: 'Ser говорит о том, каков человек или предмет вообще, estar о том, что с ним сейчас.', unit: 'u16' };
const HAVE = /(?<!\p{L})(anos|fome|sede|frio|calor|sono|pressa|medo|razão)(?!\p{L})/iu;
/** Сначала частные случаи, потом общее правило. */
const USE: Record<string, (Why & { when?: RegExp })[]> = {
  'ser estar': [
    { text: 'Действие прямо сейчас: estar a + глагол.', unit: 'u14', when: /(?<!\p{L})a \p{L}+r(?!\p{L})/u },
    { text: 'О погоде говорят через estar: está calor, está sol.', unit: 'u14', when: /(?<!\p{L})(calor|sol|vento|nublado)(?!\p{L})/iu }, STATE],
  'estar ser': [{ text: 'О времени говорят через ser: é uma hora, são três horas.', unit: 'u08', when: /hora|meio-dia|meia-noite/i }, STATE],
  'ser ficar': [{ text: 'Где находится здание или место, обычно говорят через ficar.', unit: 'u07', when: /(?<!\p{L})(onde|perto|longe|lado)(?!\p{L})/iu }],
  'estar ter': [{ text: 'Возраст, голод, холод и правоту по-португальски «имеют»: ter, а не estar.', unit: 'u05', when: HAVE }],
  'ser ter': [{ text: 'Возраст, голод, холод и правоту по-португальски «имеют»: ter, а не ser.', unit: 'u05', when: HAVE }],
};
const TIME: Record<Tense, string> = { pres: 'настоящее время', perf: 'прошедшее (один раз)', imp: 'прошедшее (обычно, тогда)', fut: 'будущее', cond: 'форма с «бы»', ip: 'личный инфинитив', conj: 'конъюнктив', fconj: 'форма для будущего после se и quando' };
/** Род существительных курса: слова записаны с артиклем. */
const nouns = new Map<string, 'm' | 'f'>([
  // Частые слова, которые в списках курса стоят без артикля.
  ...'casa mesa tarde manhã noite tosta pizza pausa informação senhora avó semana hora rua'.split(' ').map((w) => [w, 'f'] as [string, 'f']),
  ...'dia ano livro filme bolo banco mercado restaurante escritório prédio preço momento número técnico problema café senhor primo'.split(' ').map((w) => [w, 'm'] as [string, 'm']),
]);
for (const u of units) for (const w of u.words) for (const p of w.pt) { const m = p.toLowerCase().match(/^(o|a|os|as) ([\p{L}-]+)$/u); if (m) nouns.set(m[2], ARTICLE[m[1]]); }
const WHO = ['eu', 'tu', 'ele, ela, você', 'nós', 'eles, vocês'];
const PRONOUN: Record<string, number> = { eu: 0, tu: 1, ele: 2, ela: 2, 'você': 2, 'nós': 3, eles: 4, elas: 4, 'vocês': 4 };
/** Форма бывает общей для eu и ele: называем то лицо, которое есть во фразе, иначе оба. */
function who(x: Parse, form: string, text?: string): string {
  const all = parseForm(form).filter((p) => p.inf === x.inf && p.tense === x.tense).map((p) => p.person);
  const said = text && split(text).map((t) => PRONOUN[t.w]).find((p) => p !== undefined && all.includes(p));
  return typeof said === 'number' ? WHO[said] : [...new Set(all)].map((p) => WHO[p]).join(' или ');
}

/** Пара разборов с наибольшим сходством: у falamos это и настоящее, и прошедшее. */
function closest(a: Parse[], b: Parse[]): [Parse, Parse] | null {
  let best: [Parse, Parse] | null = null, top = -1;
  for (const x of a) for (const y of b) {
    if (x.inf !== y.inf) continue;
    const s = (x.tense === y.tense ? 2 : 0) + (x.person === y.person ? 2 : 0) + (x.tense === 'pres' ? 0.5 : 0) + (y.tense === 'pres' ? 0.5 : 0);
    if (s > top) { top = s; best = [x, y]; }
  }
  return best;
}

/** lone: перед глаголом нет подлежащего, то есть это может быть просьба. */
function verbs(g: string, r: string, right: string, lone: boolean): Why | null {
  const G = parseForm(g), R = parseForm(r);
  const ask = lone && R.some((x) => x.tense === 'conj' && x.person !== 3) && !/(?<!\p{L})(que|embora)(?!\p{L})/iu.test(right);
  const no = /(?<!\p{L})não(?!\p{L})/iu.test(right);
  if (ask && (G.some((x) => x.inf === R[0].inf) || R.some((x) => x.inf === g))) {
    if (R.every((x) => x.person === 1)) return { text: `Просьба на «ты» после não: ${no ? 'não ' : ''}${r}.`, unit: 'u27' };
    if (R.some((x) => x.inf === g)) return { text: `${g}: начальная форма. Вежливая просьба: ${r}.`, unit: 'u20' };
    return G.some((x) => x.tense === 'pres' && x.person === 2) && !no ? { text: `${g} говорят тому, с кем на «ты». Вежливая просьба: ${r}.`, unit: 'u20' } : { text: `Вежливая просьба: ${no ? 'não ' : ''}${r}.`, unit: 'u20' };
  }
  // Инфинитив совпадает с личным инфинитивом и будущим конъюнктива, поэтому проверяем его первым.
  if (R.some((x) => x.inf === g) && g !== r) { const x = R[0]; return { text: `Глагол нужно изменить: ${g}, но ${who(x, r, right)}: ${r}.`, unit: tenseById.get(x.tense)!.unit }; }
  if (G.some((x) => x.inf === r)) {
    if (/(?<!\p{L})(se|quando|assim que|enquanto)(?!\p{L})[^,]*$/iu.test(right.slice(0, right.toLowerCase().indexOf(r)))) return { text: `Когда речь о будущем, после se, quando и assim que нужна особая форма: ${r}.`, unit: 'u39' };
    return { text: `Здесь глагол стоит в начальной форме: ${r}.` };
  }
  const pair = closest(G, R);
  if (pair) {
    const [x, y] = pair, unit = tenseById.get(y.tense)!.unit;
    if (x.inf === 'ser' && x.tense === 'pres' && y.tense === 'pres' && /hora/i.test(right)) return { text: 'Час один, поэтому é uma hora, а дальше множественное: são duas horas.', unit: 'u08' };
    if (lone && y.person === 2 && y.tense === 'pres' && x.tense === 'conj') return { text: `${g} говорят тому, с кем на «вы». На «ты»: ${r}.`, unit: 'u27' };
    if (lone && y.person === 2 && x.tense === y.tense) return null; // «он делает» или «сделай»: по одной форме не понять
    if (x.tense === y.tense) return { text: `${g} говорят с ${who(x, g).replace('ele, ela, você', 'ele')}, а здесь ${who(y, r, right)}: ${r}.`, unit };
    if (x.tense === 'imp' && y.tense === 'perf') return { text: `${g} значит «обычно, тогда». Здесь действие случилось и закончилось: ${r}.`, unit: 'u26' };
    if (x.tense === 'perf' && y.tense === 'imp') return { text: `${g} значит «один раз и закончилось». Здесь описание или привычка: ${r}.`, unit: 'u26' };
    return { text: `${g}: ${TIME[x.tense]}. А здесь ${TIME[y.tense]}: ${r}.`, unit };
  }
  for (const x of G) for (const y of R) for (const u of USE[`${x.inf} ${y.inf}`] ?? []) if (!u.when || u.when.test(right)) return { text: u.text, unit: u.unit };
  return null;
}

/** Основы существительных и прилагательных курса. По одному окончанию глагол custa не отличить от прилагательного. */
const stem = (w: string) => w.replace(/(es|os|as|s|o|a|e)$/, '');
const nominal = new Set<string>();
for (const u of units) for (const w of u.words) for (const p of w.pt) { const t = p.toLowerCase().replace(/^(o|a|os|as) /, ''); if (/^[\p{L}-]+$/u.test(t) && !/r(-se)?$/.test(t)) nominal.add(stem(t)); }
const FORM: Record<string, [string, string]> = { o: ['мужской род', 'единственное число'], a: ['женский род', 'единственное число'], os: ['мужской род', 'множественное число'], as: ['женский род', 'множественное число'] };
function agree(g: string, r: string, afterBe: boolean): Why | null {
  if (g.length < 4 || stem(g) !== stem(r) || !(afterBe || nominal.has(stem(r)))) return null;
  const end = (w: string) => FORM[w.match(/(os|as|o|a)$/)?.[0] ?? ''], x = end(g), y = end(r);
  if (x && y) return { text: `Здесь ${y.filter((v, i) => v !== x[i]).join(' и ')}: ${r}.`, unit: x[0] !== y[0] ? 'u03' : 'u11' };
  if (r.endsWith('s') !== g.endsWith('s')) return { text: `Здесь ${r.endsWith('s') ? 'множественное' : 'единственное'} число: ${r}.`, unit: 'u11' };
  return null;
}

type Ctx = { next?: string; right: string; lone: boolean; afterBe: boolean };
function pairOf(g: string, r: string, { next, right, lone, afterBe }: Ctx): Why | null {
  const same = afterBe ? agree(g, r, true) : null; // «as contas estão pagas»: причастие, а не форма глагола pagar
  if (same) return same;
  const v = verbs(g, r, right, lone);
  if (v) return v;
  if (r === 'há' && parseForm(g).some((x) => x.inf === 'estar' || x.inf === 'ter')) return { text: 'Há: «есть, имеется» что-то неизвестное. Está: «находится» то, о чём уже знают.', unit: 'u12' };
  for (const [m, f] of GENDER) {
    if (!((g === m && r === f) || (g === f && r === m))) continue;
    const fem = r === f;
    if (next && nouns.get(next) === (fem ? 'f' : 'm')) return { text: `Слово ${next} ${fem ? 'женского' : 'мужского'} рода: ${r} ${next}.`, unit: 'u03' };
    // Короткие o и a бывают ещё предлогом и местоимением: без знакомого существительного рядом не гадаем.
    return /^([oa]s?|aos?|[àa]s?)$/.test(r) ? null : { text: `Здесь нужен ${fem ? 'женский' : 'мужской'} род: ${r}.`, unit: 'u03' };
  }
  if (MERGED[r] === g || MERGED[r]?.split(' ')[0] === g) return { text: `Предлог сливается с артиклем: ${MERGED[r].replace(' ', ' + ')} = ${r}.`, unit: 'u07' };
  if (PREP.has(g) && PREP.has(r)) return { text: `Здесь нужен другой предлог: ${r}, а не ${g}.` };
  return parseForm(r).length || parseForm(g).length ? null : agree(g, r, false);
}

/** Одна самая полезная причина ошибки. Если уверенности нет, возвращает null: ложное объяснение хуже молчания. */
export function explain(given: string, right: string): Why | null {
  const a = split(given).filter((t) => !SUBJECTS.has(t.w)), b = split(right).filter((t) => !SUBJECTS.has(t.w));
  if (!a.length || !b.length) return null;
  const sorted = (x: Tok[]) => x.map(key).sort().join(' ');
  const { blocks, same } = align(a, b);
  if (sorted(a) === sorted(b)) {
    if (!blocks.length) return null;
    const A = a.map((t) => t.w), B = b.map((t) => t.w);
    for (let i = 0; i < B.length - 1; i++) {
      // Местоимение и глагол поменялись местами.
      const swapped = A.some((w, k) => w === B[i + 1] && A[k + 1] === B[i]);
      if (swapped && PRON.has(B[i])) return { text: `После não, que, já, quem, ninguém и вопросов местоимение встаёт перед глаголом: ${B[i]} ${B[i + 1]}.`, unit: 'u24' };
      if (swapped && PRON.has(B[i + 1])) return { text: `Обычно местоимение идёт после глагола: ${B[i]}-${B[i + 1]}.`, unit: 'u24' };
    }
    return { text: 'Слова верные, но порядок другой.' };
  }
  const ger = a.find((t) => /[aei]ndo$/.test(t.w) && !b.some((x) => x.w === t.w));
  if (ger && b.some((t, i) => t.w === 'a' && /r$/.test(b[i + 1]?.w ?? ''))) return { text: `В Португалии говорят estar a + глагол. Форма ${ger.w} здесь звучит по-бразильски.`, unit: 'u14' };
  if (b.length > 2 && same < b.length / 3) return null; // совсем другая фраза

  for (const x of blocks) {
    const g = x.extra.map((t) => t.w), r = x.missing.map((t) => t.w);
    if (r.length === 1 && g.length === 2 && MERGED[r[0]] === g.join(' ')) return { text: `${g[0]} + ${g[1]} сливаются: ${r[0]}.`, unit: 'u07' };
    if (g.length !== r.length) continue;
    for (let i = 0; i < g.length; i++) {
      const at = b.indexOf(x.missing[i]), next = b[at + 1]?.w;
      const lone = split(right).filter((t) => t.at < x.missing[i].at).every((t) => LEAD.has(t.w));
      const prev = b[at - 1] && ADVERB.has(b[at - 1].w) ? b[at - 2] : b[at - 1];
      const be = !!prev && parseForm(prev.w).some((p) => p.inf === 'estar' || p.inf === 'ser' || p.inf === 'ficar');
      const w = pairOf(g[i], r[i], { next, right, lone, afterBe: be });
      if (w) return w;
    }
  }
  const missing = blocks.flatMap((x) => (x.extra.length ? [] : x.missing.map((t) => t.w))), extra = blocks.flatMap((x) => (x.missing.length ? [] : x.extra.map((t) => t.w)));
  const other = blocks.some((x) => x.extra.length && x.missing.length);
  if (other) return null;
  if (missing.length && !extra.length) return missing.length === 1 && ARTICLE[missing[0]] ? { text: `Не хватает артикля: ${missing[0]}.`, unit: 'u03' } : { text: `Не хватает: ${missing.join(', ')}.` };
  if (extra.length && !missing.length) return { text: `Лишнее: ${extra.join(', ')}.` };
  return null;
}
