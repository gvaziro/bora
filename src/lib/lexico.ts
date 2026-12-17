// Словарь всех форм: по слову из текста говорит, что это может быть.
// Модуль не знает о приложении: им пользуется и сборка курса, чтобы ни одно слово не осталось без перевода.
import { conjugate, gerund, ifForms, participles, TENSES, VERBS } from '../../shared/verbs.js';

export type VTense = 'pres' | 'perf' | 'imp' | 'fut' | 'cond' | 'ip' | 'conj' | 'fconj' | 'iconj';
export type Gender = 'm' | 'f' | 'mf';
/** n существительное, a прилагательное, v личная форма глагола, inf, pp причастие, ger, adv, x остальное, name имя. */
export type Pos = 'n' | 'a' | 'v' | 'inf' | 'pp' | 'ger' | 'adv' | 'x' | 'name';
/** l: начальная форма. who: лица глагола, 0 eu … 4 eles. base: форма прямо из курса, а не выведенная. */
export type Read = { p: Pos; l: string; ru: string; g?: Gender; n?: 's' | 'p'; t?: VTense; who?: number[]; note?: string };
export type Source = { pt: string[]; ru: string[] };
export type Lexicon = { get(w: string): Read[]; phrases: { pt: string; ru: string; toks: string[] }[]; verb: Map<string, string>; /** женская форма прилагательного */ pair: Map<string, string> };

const AO: Record<string, string> = { 'mão': 'mãos', 'irmão': 'irmãos', 'cidadão': 'cidadãos', 'grão': 'grãos', 'chão': 'chãos', 'órgão': 'órgãos', 'órfão': 'órfãos', 'pão': 'pães', 'cão': 'cães', 'alemão': 'alemães', 'capitão': 'capitães', 'são': 'sãos' };
/** Множественное число одного слова. Пустая строка: форма не меняется. */
export function pluralOf(w: string): string {
  const cut = w.match(/^(.+?)(-.+)$/);
  if (cut && !/^(guarda|porta|abre|quebra|saca|lava|para|e|t|raio)$/.test(cut[1])) return cut[2] === '-feira' ? `${pluralOf(cut[1])}-feiras` : cut[2] === '-almoço' ? `${pluralOf(cut[1])}-almoços` : `${pluralOf(cut[1])}${cut[2]}`;
  for (const k in AO) if (w === k || w.endsWith(`-${k}`) || (k.length > 3 && w.endsWith(k))) return w.slice(0, -k.length) + AO[k];
  if (/ão$/.test(w)) return w.replace(/ão$/, 'ões');
  if (/m$/.test(w)) return w.replace(/m$/, 'ns');
  if (/vel$/.test(w)) return w.replace(/vel$/, 'veis');
  if (w === 'mal') return 'males';
  if (/^(fácil|difícil|útil|inútil|têxtil|móvel|túnel|nível)$/.test(w)) return w.replace(/[ei]l$/, 'eis');
  if (/[aou]l$/.test(w)) return w.replace(/l$/, 'is').replace(/ois$/, 'óis');
  if (/el$/.test(w)) return w.replace(/el$/, 'éis');
  if (/il$/.test(w)) return w.replace(/l$/, 's');
  if (/[rz]$/.test(w)) return `${w}es`;
  if (/ês$/.test(w)) return w.replace(/ês$/, 'eses');
  if (/^(país|gás|deus)$/.test(w)) return `${w}es`;
  if (/[sx]$/.test(w)) return '';
  return `${w}s`;
}
export const isVerbWord = (w: string) => /([aei]r|p[oô]r)(-se)?$/.test(w) && !/^(particular|familiar|regular|melhor|pior|maior|menor|qualquer|por|cor|flor|dor|calor|favor|amor|ar|mar|lugar|par|bar|lar|mulher|colher|militar|interior|exterior|superior|senhor|professor|singular|popular|similar|escolar|popular|solar)$/.test(w);
const DET = /^(o|a|os|as) /i;

export function makeLexicon(words: Source[], extra: string[][]): Lexicon {
  const map = new Map<string, Read[]>();
  const put = (w: string, r: Read) => {
    if (!w) return;
    const k = w.toLowerCase(), list = map.get(k) ?? [];
    const same = list.find((x) => x.p === r.p && x.l === r.l && x.g === r.g && x.n === r.n && x.t === r.t);
    if (same) { if (!same.ru.split(/[,;] /).includes(r.ru) && r.ru !== same.ru && !same.ru.includes(r.ru)) same.ru += `, ${r.ru}`; return; }
    list.push(r); map.set(k, list);
  };
  const noun = (l: string, g: Gender, ru: string, pl = false) => {
    if (pl) return put(l, { p: 'n', l, ru, g, n: 'p' });
    put(l, { p: 'n', l, ru, g, n: 's' });
    const many = pluralOf(l);
    put(many || l, { p: 'n', l, ru, g, n: 'p' });
  };
  /** Прилагательное: либо пара «caro / cara», либо одна форма на оба рода. */
  const pair = new Map<string, string>();
  const adj = (m: string, f: string | undefined, ru: string) => {
    const l = m;
    if (f) pair.set(m, f);
    if (!f || f === m) { put(m, { p: 'a', l, ru, g: 'mf', n: 's' }); const many = pluralOf(m); put(many || m, { p: 'a', l, ru, g: 'mf', n: 'p' }); return; }
    put(m, { p: 'a', l, ru, g: 'm', n: 's' }); put(pluralOf(m) || m, { p: 'a', l, ru, g: 'm', n: 'p' });
    put(f, { p: 'a', l, ru, g: 'f', n: 's' }); put(pluralOf(f) || f, { p: 'a', l, ru, g: 'f', n: 'p' });
  };
  const verbs = new Map<string, string>();
  const verb = (inf: string, ru: string) => {
    const old = verbs.get(inf);
    if (old) { if (!old.includes(ru)) verbs.set(inf, old); return; }
    verbs.set(inf, ru);
    const t: Record<string, string[]> = { ...conjugate(inf), iconj: ifForms(inf) };
    put(inf, { p: 'inf', l: inf, ru });
    for (const id of [...TENSES.map((x) => x.id), 'iconj'] as VTense[]) for (const f of new Set(t[id])) {
      if (f === inf) continue;
      put(f, { p: 'v', l: inf, ru, t: id, who: t[id].flatMap((x, i) => (x === f ? [i] : [])) });
    }
    put(gerund(inf), { p: 'ger', l: inf, ru });
    for (const m of participles(inf)) {
      const f = /o$/.test(m) ? m.replace(/o$/, 'a') : m;
      put(m, { p: 'pp', l: inf, ru, g: f === m ? 'mf' : 'm', n: 's' }); put(`${m}s`, { p: 'pp', l: inf, ru, g: f === m ? 'mf' : 'm', n: 'p' });
      if (f !== m) { put(f, { p: 'pp', l: inf, ru, g: 'f', n: 's' }); put(`${f}s`, { p: 'pp', l: inf, ru, g: 'f', n: 'p' }); }
    }
  };
  const phrases: Lexicon['phrases'] = [];
  const clean = (s: string) => s.toLowerCase().replace(/[!?.…,]/g, '').trim();

  for (const v of VERBS) verb(v.inf, v.ru);
  // Дополнительный список: служебные слова и всё, чего нет среди слов курса. Он важнее автоматики, поэтому идёт первым.
  for (const [tag, forms, ru] of extra) {
    const list = forms.split(',').map((x) => x.trim());
    if (tag === 'v') verb(list[0], ru);
    else if (tag === 'a') adj(list[0], list[1], ru);
    else if (/^n[mfb]p?$/.test(tag)) noun(list[0], ({ m: 'm', f: 'f', b: 'mf' } as const)[tag[1] as 'm' | 'f' | 'b'], ru, tag.endsWith('p'));
    else if (tag === 'frase') for (const x of list) phrases.push({ pt: x, ru, toks: clean(x).split(/\s+/) });
    else for (const w of list) put(w, { p: tag === 'name' ? 'name' : tag === 'adv' ? 'adv' : 'x', l: list[0], ru });
  }
  for (const w of words) {
    const two = w.pt.length === 2 && w.ru.length === 2 && DET.test(w.pt[0]) && DET.test(w.pt[1]) && w.pt[0][0] !== w.pt[1][0];
    const all = w.ru.join(', ');
    const bare = w.pt.map(clean), one = bare.filter((x) => !/\s/.test(x));
    // «caro / cara», «português / portuguesa»: прилагательное с женской формой.
    const fem = one.length === 2 && one[1] !== one[0] && !isVerbWord(one[0]) && /a$/.test(one[1]) && one[0].slice(0, 1) === one[1].slice(0, 1);
    bare.forEach((x, i) => {
      const ru = two ? w.ru[i] : all, t = x.split(/\s+/);
      if (t.length === 2 && DET.test(`${t[0]} `) && !/^a (sério|pé|favor|tempo|seguir|partir)$/.test(x)) {
        const g: Gender = /^os?$/.test(t[0]) ? 'm' : 'f';
        const both = two && clean(w.pt[0]).slice(2) === clean(w.pt[1]).slice(2);
        if (/^(os|as)$/.test(t[0])) {
          // «os óculos» только во множественном, а у «as batatas» есть и единственное.
          noun(t[1], g, ru, true);
        } else if (!(g === 'f' && i === 1 && map.get(t[1])?.some((r) => r.p === 'n' && r.g === 'f'))) noun(t[1], both ? 'mf' : g, ru);
      } else if (t.length > 1) {
        phrases.push({ pt: w.pt[i], ru: all, toks: DET.test(x) ? t.slice(1) : t });
      } else if (fem) { if (i === 0) adj(one[0], one[1], all); }
      else if (isVerbWord(x)) verb(x.replace(/-se$/, ''), /-se$/.test(x) && !verbs.has(x.replace(/-se$/, '')) ? ru : ru);
      else if (!map.has(x)) {
        if (/mente$/.test(x)) put(x, { p: 'adv', l: x, ru });
        else if (ADJ.test(x)) adj(x, undefined, ru);
        else put(x, { p: 'x', l: x, ru });
      }
    });
  }
  return { get: (w) => map.get(w.toLowerCase()) ?? [], phrases, verb: verbs, pair };
}
/** Прилагательные курса с одной формой на оба рода. Остальные одиночные слова: наречия, союзы, числа. */
const ADJ = /^(grande|livre|contente|triste|doente|difícil|fácil|azul|diferente|melhor|pior|importante|feliz|responsável|urgente|careca|inteligente|egoísta|sensível|amável|jovem|saudável|grave|doce|picante|pobre|fluente|quente|inocente|atual|verde|cor-de-rosa|mole|leve|igual|semelhante|capaz|possível|impossível|provável|confortável|excelente|incrível|agradável|horrível|terrível|interessante|especial|útil|inútil|simples|normal|divinal|forte|comum|real|principal|enorme|disponível|suficiente|seguinte|grátis|fixe|tal|qualquer)$/;
