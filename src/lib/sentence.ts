// Разбор фразы: что за слово стоит на каждом месте и с чем оно связано.
// Объяснения человеческим языком строит gram.ts.
import { course, packs, units } from './course';
import { makeLexicon, type Gender, type Read, type VTense } from './lexico';

/** w: слово строчными. at, end: место в тексте. tail: приклеено дефисом к глаголу. brk: перед словом знак препинания. */
export type Tok = { w: string; raw: string; at: number; end: number; tail: boolean; brk: boolean };
type Num = 's' | 'p';

const CLITIC = /^(.+)-(me|te|se|nos|vos|lhes?|os?|as?|l[oa]s?|n[oa]s?)$/i;
export function tokens(text: string): Tok[] {
  const out: Tok[] = [];
  let last = 0;
  const push = (raw: string, at: number, tail: boolean) => {
    const gap = text.slice(last, at);
    out.push({ w: raw.toLowerCase(), raw, at, end: at + raw.length, tail, brk: !out.length || /[.,;:!?…—()]/.test(gap) });
    last = at + raw.length;
  };
  for (const m of text.matchAll(/___|[\p{L}\d]+(?:-[\p{L}\d]+)*/gu)) {
    const c = m[0].match(CLITIC);
    if (c) { push(c[1], m.index, false); push(c[2], m.index + c[1].length + 1, true); } else push(m[0], m.index, false);
  }
  return out;
}

let lex: ReturnType<typeof makeLexicon> | null = null;
/** Глаголы, у которых частица «-se» возвратная, а не безличная. */
export const reflexive = new Set('chamar sentar levantar deitar vestir lavar sentir divertir lembrar esquecer importar dar encontrar ver dirigir mudar virar cortar magoar constipar reformar apaixonar fundir acalmar rir partir estragar apagar avariar passar rasgar'.split(' '));
export function lexicon() {
  if (lex) return lex;
  const words = [...units.flatMap((u) => u.words), ...packs.flatMap((k) => k.words)];
  for (const w of words) for (const p of w.pt) if (/r-se$/.test(p) && !p.includes(' ')) reflexive.add(p.slice(0, -3));
  const things = [...course.wardrobe.sets, ...course.wardrobe.items].map((x) => ({ pt: [x.pt], ru: [x.ru] }));
  return (lex = makeLexicon([...words, ...things], course.extra));
}

// ——— наборы служебных слов ———
export const set = (s: string) => new Set(s.split(' '));
export const ART: Record<string, [Gender, Num]> = { o: ['m', 's'], a: ['f', 's'], os: ['m', 'p'], as: ['f', 'p'], um: ['m', 's'], uma: ['f', 's'], uns: ['m', 'p'], umas: ['f', 'p'] };
/** Слияния: предлог и второе слово. */
export const MERGED: Record<string, [string, string]> = { daqui: ['de', 'aqui'], 'pró': ['para', 'o'] };
for (const [pre, rest, forms] of [
  ['de', 'o a os as', 'do da dos das'], ['em', 'o a os as', 'no na nos nas'], ['a', 'o a os as', 'ao à aos às'], ['por', 'o a os as', 'pelo pela pelos pelas'],
  ['em', 'um uma uns umas', 'num numa nuns numas'], ['de', 'um uma', 'dum duma'], ['de', 'ele ela eles elas', 'dele dela deles delas'],
  ['em', 'este esta estes estas isto', 'neste nesta nestes nestas nisto'], ['em', 'esse essa esses essas isso', 'nesse nessa nesses nessas nisso'], ['em', 'aquele aquela aqueles aquelas aquilo', 'naquele naquela naqueles naquelas naquilo'],
  ['de', 'este esta estes estas isto', 'deste desta destes destas disto'], ['de', 'esse essa esses essas isso', 'desse dessa desses dessas disso'], ['de', 'aquele aquela aqueles aquelas aquilo', 'daquele daquela daqueles daquelas daquilo'],
]) forms.split(' ').forEach((f, i) => { MERGED[f] = [pre, rest.split(' ')[i]]; });
export const PREP = set('a de em por para com sem até desde entre sobre contra durante');
const four = (i: number): [Gender, Num] => [i % 2 ? 'f' : 'm', i > 1 ? 'p' : 's'];
export const POSS: Record<string, [string, Gender, Num]> = {};
for (const [who, f] of [['eu', 'meu minha meus minhas'], ['tu', 'teu tua teus tuas'], ['', 'seu sua seus suas'], ['nós', 'nosso nossa nossos nossas'], ['vocês', 'vosso vossa vossos vossas']]) f.split(' ').forEach((w, i) => { POSS[w] = [who, ...four(i)]; });
export const DEM: Record<string, [number, Gender, Num]> = {};
['este esta estes estas', 'esse essa esses essas', 'aquele aquela aqueles aquelas'].forEach((f, k) => f.split(' ').forEach((w, i) => { DEM[w] = [k, ...four(i)]; }));
export const QUANT = set('muito muita muitos muitas pouco pouca poucos poucas tanto tanta tantos tantas algum alguma alguns algumas nenhum nenhuma todo toda todos todas outro outra outros outras vários várias ambos ambas cada qualquer quanto quanta quantos quantas qual quais mesmo mesma próprio própria último última próximo próxima primeiro primeira dois duas três quatro cinco seis sete oito nove dez demasiado demasiada bastante meio meia mais menos certo certa');
export const SUBJ: Record<string, number> = { eu: 0, tu: 1, ele: 2, ela: 2, 'você': 2, 'nós': 3, eles: 4, elas: 4, 'vocês': 4, isto: 2, isso: 2, aquilo: 2, 'ninguém': 2, 'alguém': 2, tudo: 2, nada: 2 };
export const CLIT = set('me te se lhe lhes nos vos o a os as');
/** Слова, которые тянут местоимение вперёд, к себе. */
export const PULL = set('não nunca nem ninguém nada que quem onde como quando porque se já também ainda só sempre tudo todos enquanto embora talvez alguém quanto qual caso oxalá quase bem');
export const SKIP = set('não já também ainda só sempre nunca nem quase mesmo hoje agora ontem amanhã cá lá aqui ali logo depois bem muito mal afinal realmente normalmente raramente mais nada me te se lhe lhes nos vos');
export const COPULA = set('ser estar ficar parecer andar continuar');
/** Города и страны, перед которыми артикля не бывает. */
const BARE_PLACE = set('lisboa portugal coimbra braga sintra faro aveiro évora setúbal cascais barcelos guimarães óbidos sagres viana cacilhas belém alfama angola moscovo riga frankfurt');
const WISH: Record<string, string> = { querer: 'желание', esperar: 'надежда', preferir: 'желание', pedir: 'просьба', desejar: 'желание', duvidar: 'сомнение', sugerir: 'совет', aconselhar: 'совет', recomendar: 'совет', exigir: 'требование', proibir: 'запрет', permitir: 'разрешение', deixar: 'разрешение', lamentar: 'чувство', importar: 'просьба', evitar: 'желание', gostar: 'желание' };
const LEADS: [RegExp, string][] = [
  [/(^| )(para que)$/, 'цель, которой ещё нет'],
  [/(^| )(antes que|até que|sem que|a não ser que|mesmo que|ainda que|caso|embora|desde que)$/, 'условие или уступка'],
  [/(^| )(talvez)$/, 'сомнение'], [/(^| )(oxalá)$/, 'пожелание'],
  [/(^| )((?:é|era|será|seja) (?:\S+ )?(?:preciso|importante|bom|melhor|possível|provável|necessário|impossível|pena|natural|normal|justo|urgente|raro) que)$/, 'оценка, а не факт'],
  [/(^| )(pena que|medo que|vontade que|medo de que|quem me dera que|por mais que|quer)$/, 'отношение к событию, а не сам факт'],
];

const stem = (s: string) => s.toLowerCase().replace(/ё/g, 'е').match(/[а-я]+/g) ?? [];
/** Похожи ли русские слова началом: «говорить» и «говорю». */
const akin = (a: string, b: string) => { let n = 0; while (n < a.length && n < b.length && a[n] === b[n]) n++; return n >= 3 && n >= Math.min(a.length, b.length) - 3 && n >= Math.max(a.length, b.length) - 5; };
const RU_EAT = /(^|[^а-яё])(ем|съем|поем)(?![а-яё])/i;
export const RU_PAST = /(?:л|ла|ло|ли|лся|лась|лось|лись)(?![а-яё])/i;

export type Subject = { who: number; w: string; pron: boolean; i: number };
export type Head = { i: number; w: string; g: Gender; n: Num };

export class Sentence {
  t: Tok[];
  reads: Read[][];
  best: (Read | undefined)[];
  text: string;
  rus: string;
  private ru: string[];
  constructor(text: string, rus = '') {
    const L = lexicon();
    this.text = text; this.rus = rus;
    this.t = tokens(text);
    this.ru = stem(rus);
    this.reads = this.t.map((k, i) => {
      if (k.tail) return [];
      const next = this.t[i + 1], full = k.w.replace(/á$/, 'a').replace(/ê$/, 'e').replace(/ô$/, k.w.length < 3 ? 'ô' : 'o');
      // «vê-lo», «comprá-lo», «sentamo-nos»: перед lo и nos глагол теряет последнюю букву.
      if (next?.tail && /^l[oa]s?$/.test(next.w)) return [`${full}r`, `${k.w}r`, `${k.w}s`, `${full}z`].flatMap((x) => L.get(x)).filter((x) => x.p === 'inf' || x.p === 'v');
      if (next?.tail && next.w === 'nos' && /mo$/.test(k.w)) return L.get(`${k.w}s`);
      return L.get(k.w);
    });
    this.best = this.t.map(() => undefined);
    // Два прохода: соседи уточняют друг друга.
    for (let pass = 0; pass < 2; pass++) this.t.forEach((_, i) => { this.best[i] = this.choose(i); });
  }
  prev(i: number) { return i > 0 && !this.t[i].brk ? i - 1 : -1; }
  next(i: number) { return i >= 0 && i + 1 < this.t.length && !this.t[i + 1].brk ? i + 1 : -1; }
  w(i: number) { return this.t[i]?.w ?? ''; }
  p(i: number) { return this.best[i]?.p; }
  has(i: number, p: string) { return !!this.reads[i]?.some((r) => r.p === p); }
  ruHas(...s: string[]) { return s.some((x) => this.ru.some((r) => r.startsWith(x))); }
  /** Слова той же части фразы слева, строкой. */
  before(i: number) {
    const out: string[] = [];
    for (let k = this.prev(i); k >= 0; k = this.prev(k)) out.unshift(this.w(k));
    return out.join(' ');
  }
  /** Часть предложения от этого слова до точки. */
  rest(i: number) { let e = i; while (e + 1 < this.t.length && !/[.!?…]/.test(this.text.slice(this.t[e].end, this.t[e + 1].at))) e++; return this.text.slice(this.t[i].at, this.t[e + 1]?.at); }
  slice(a: number, b: number) { return this.text.slice(this.t[a].at, this.t[b].end); }

  det(i: number): boolean {
    const w = this.w(i);
    if (i < 0 || this.t[i].tail) return false;
    if (w in ART) return !(w === 'a' && this.prepA(i)) && !this.object(i);
    return w in POSS || w in DEM || QUANT.has(w) || (w in MERGED && !/^(d[ea]l[ea]s?|daqui|nisto|nisso|naquilo|disto|disso|daquilo)$/.test(w));
  }
  /** o, a, os, as перед глаголом: «его, её», а не артикль. */
  object(i: number): boolean {
    const w = this.w(i);
    if (this.t[i].tail) return true;
    if (!/^(o|a|os|as)$/.test(w)) return false;
    const n = this.next(i), b = this.prev(i), bw = this.w(b);
    if (n < 0 || b < 0 || !(PULL.has(bw) || PREP.has(bw) || bw in SUBJ) || this.w(n) in POSS || this.w(n) === 'que') return false;
    if (this.has(n, 'n') || this.has(n, 'a')) return false;
    return (this.has(n, 'v') && !PREP.has(bw)) || (this.has(n, 'inf') && PREP.has(bw));
  }
  /** «a» бывает предлогом: estar a ler, vou a Lisboa, a pé. */
  prepA(i: number): boolean {
    const n = i + 1 < this.t.length ? i + 1 : -1, w = this.w(n);
    if (n < 0 || this.t[i].tail) return false;
    if (this.has(n, 'inf') && !this.has(n, 'n')) return true;
    if (BARE_PLACE.has(w) || w in SUBJ || /^(mim|ti|si|um|uma|uns|umas|quem|cada|todos|todas|toda|todo|meio|pé|partir|tempo|nível|caminho|sério|propósito|horas|que|norte|sul|favor|alguém)$/.test(w)) return true;
    if (CLIT.has(w) && this.has(n + 1, 'inf')) return true;
    if (w in DEM || w === 'outra' || w === 'mesma') return false;
    const h = this.head(i);
    if (h) return h.g === 'm' || h.n === 'p';
    const r = this.reads[n].filter((x) => x.g);
    return r.length > 0 && r.every((x) => x.g === 'm' || x.n === 'p');
  }

  private choose(i: number): Read | undefined {
    const all = this.reads[i], k = this.t[i];
    if (all.length < 2) return all[0];
    const b = this.prev(i), n = this.next(i), pw = this.w(b), nw = this.w(n), pr = this.best[b], cap = /^\p{Lu}/u.test(k.raw);
    const start = b < 0, glued = this.t[i + 1]?.tail, det = b >= 0 && this.det(b);
    const score = (r: Read) => {
      let s = { n: 1, a: 1.1, v: 1, inf: 1, pp: 0.8, ger: 1, adv: 1.6, x: 1.8, name: 0 }[r.p];
      if (r.p === 'name') return !cap ? -9 : !(i === 0 || /[.!?…—]\s*$/.test(this.text.slice(0, k.at))) || this.t[i + 1]?.brk ? 9 : -2;
      if (this.ru.length && stem(r.ru).some((x) => x.length > 2 && this.ru.some((y) => akin(x, y)))) s += 1.6;
      if (glued) s += /^(v|inf)$/.test(r.p) ? 6 : -4;
      if (det) s += r.p === 'n' ? 3 : r.p === 'a' ? (n >= 0 && this.has(n, 'n') ? 3 : 0.8) : r.p === 'pp' ? 0.3 : r.p === 'v' ? -4 : r.p === 'inf' ? -1 : 0;
      else if (PREP.has(pw)) s += r.p === 'n' ? 2 : r.p === 'inf' ? 2.5 : r.p === 'v' ? -3 : 0;
      else if (pw in SUBJ || CLIT.has(pw) || /^(não|já|nunca)$/.test(pw)) s += r.p === 'v' ? 3 : r.p === 'n' ? -1 : 0;
      else if (pr?.p === 'v' && COPULA.has(pr.l)) s += r.p === 'a' || r.p === 'pp' ? 2 : r.p === 'v' ? -2 : 0;
      else if (pr?.p === 'v' && pr.l === 'ter') s += r.p === 'n' ? 1.5 : r.p === 'pp' ? 1 : 0;
      else if (pr?.p === 'v') s += r.p === 'v' ? -1.5 : r.p === 'n' ? 0.7 : 0;
      else if (pr?.p === 'n' || pr?.p === 'name') s += r.p === 'v' ? (r.who!.some((x) => x === 2 || x === 4) ? 1 : -1) : r.p === 'a' || r.p === 'pp' ? (!pr.g || fits(r, pr) ? 1.2 : -2) : r.p === 'n' ? -0.6 : 0;
      else if (/^(que|quando|se|onde|como|porque|quem|enquanto|embora|talvez)$/.test(pw)) s += r.p === 'v' ? 1.5 : 0;
      else if (start && r.p === 'v') s += n >= 0 && this.has(n, 'v') && !this.has(n, 'n') ? -1 : this.t.length === 1 ? -0.8 : 0.9;
      if (r.p === 'a' && n >= 0 && !det && this.reads[n].some((x) => x.p === 'n' && fits(r, x))) s += 0.8;
      if (r.p === 'a' && start && nw in ART) s -= 2;
      if (r.p === 'v') s += this.tenseScore(i, r) / 10;
      return s;
    };
    const only = this.special(i), pool = only ? all.filter(only) : all;
    return [...(pool.length ? pool : all)].sort((x, y) => score(y) - score(x))[0];
  }
  /** Слова с двумя жизнями, где решает ближайшее окружение. */
  private special(i: number): ((r: Read) => boolean) | null {
    const w = this.w(i), b = this.prev(i), n = this.next(i), pw = this.w(b), nw = this.w(n);
    if (w === 'para') return (r) => (r.p === 'v') === (b >= 0 && /^(n|name)$/.test(this.p(b) ?? '') && (n < 0 || /^(aqui|ali|em|no|na|sempre|nunca|à|ao)$/.test(nw)) && this.ruHas('оста'));
    if (w === 'nada') return (r) => (r.p === 'v') === this.ruHas('плава');
    if (w === 'entre') return (r) => (r.p === 'v') === this.ruHas('войд', 'вход', 'заход', 'зайд');
    if (w === 'sobre') return (r) => (r.p === 'v') === this.ruHas('оста');
    if (/^casas?$/.test(w)) return (r) => (r.p === 'v') === this.ruHas('жен', 'замуж');
    if (w === 'como') return (r) => (r.p === 'v') === (!/\?/.test(this.text) && (RU_EAT.test(this.rus) || (n >= 0 && this.t[n].brk && this.reads[n].some((x) => x.t === 'pres' && x.who!.includes(0)))));
    if (/^(fui|foste|foi|fomos|foram|foss|for$|fores|formos|forem|fôss)/.test(w)) {
      let k = n;
      while (k >= 0 && /^(ontem|hoje|lá|também|só|já|eu|sozinh[oa]|muitas|três|vezes)$/.test(this.w(k))) { if (this.w(k) === 'lá') return (r) => r.l === 'ir'; k = this.next(k); }
      const a = this.w(k);
      const go = /^(ao|à|aos|às|para|até|embora|buscar|ter|com|pró)$/.test(a) || (a === 'a' && this.prepA(k)) || (k >= 0 && this.has(k, 'inf') && !this.has(k, 'n')) || /^(onde|aonde)$/.test(pw)
        || (a === 'de' && /^(carro|autocarro|comboio|metro|avião|bicicleta|férias|barco|táxi|elétrico|mota)$/.test(this.w(k + 1)));
      return (r) => r.p !== 'v' || (r.l === 'ir') === go;
    }
    if (/^(segund|quart)[oa]$/.test(w)) return (r) => (r.p === 'a') === (n >= 0 && /^(andar|rua|saída|vez|dia|lugar|piso)$/.test(nw));
    if (w === 'mal') return (r) => (r.p === 'n') === (b >= 0 && this.det(b));
    if (/^segur[oa]s?$/.test(w) && !(b >= 0 && ((this.det(b) && !/^(mais|menos|muito|tão)$/.test(pw)) || PREP.has(pw) || this.reads[b].some((r) => r.l === 'ter')))) return (r) => r.p !== 'n';
    if (w === 'cheiro' && (pw === 'que' || (b >= 0 && this.det(b)))) return (r) => r.p === 'n';
    if (w === 'junto' && /^(a|ao|à|aos|às|de|do|da)$/.test(nw)) return (r) => r.p !== 'v';
    if (w === 'vamos') return (r) => (r.t === 'conj') === !!this.wish(i);
    if (w === 'vimos' && !this.ruHas('прих', 'приез')) return (r) => r.l === 'ver';
    if (/^(viram|vires|vir)$/.test(w) && this.ruHas('прид', 'прих', 'прие')) return (r) => r.l === 'vir';
    return null;
  }
  /** Насколько время глагола подходит фразе. */
  private tenseScore(i: number, r: Read): number {
    const past = RU_PAST.test(this.rus), who = this.subject(i), bad = who && !r.who!.includes(who.who) ? -8 : 0, left = this.before(i);
    const by: Record<VTense, () => number> = {
      pres: () => 5 - (past ? 2 : 0), perf: () => 4 + (past ? 2 : 0), imp: () => 4, fut: () => 4, cond: () => 4, iconj: () => 4,
      conj: () => 3 + (this.wish(i) ? 5 : 0) + (this.prev(i) < 0 || this.w(i - 1) === 'não' ? 1 : 0),
      fconj: () => (/(^| )(se|quando|assim que|logo que|enquanto|quem|onde|como|sempre que|que|quanto)( \S+){0,3}$/.test(left) ? 7 : 0),
      ip: () => (/(^| )(para|de|sem|por|até|ao|a|melhor|bom|preciso|importante|em)( \S+)?$/.test(left) ? 6 : 0),
    };
    return bad + by[r.t!]();
  }
  /** Ближайшее существительное справа от определителя: «as minhas duas grandes janelas». */
  head(i: number): Head | null {
    const own = this.w(i), like = MERGED[own]?.[1] ?? own;
    const art: [Gender, Num] | undefined = ART[like] ?? (POSS[like]?.slice(1) as [Gender, Num] | undefined) ?? (DEM[like]?.slice(1) as [Gender, Num] | undefined);
    for (let k = this.next(i), step = 0; k >= 0 && step < 5; k = this.next(k), step++) {
      const w = this.w(k), list = this.reads[k], n2 = this.next(k);
      if (this.t[k].tail) return null;
      const noun = list.filter((r) => r.p === 'n'), quality = list.some((r) => r.p === 'a' || r.p === 'pp');
      // Прилагательное перед существительным: «bom dia», «primeira vez».
      const front = w in POSS || QUANT.has(w) || w in DEM || /^(tão|bem|\d+|mil|vinte|trinta|quarenta|cinquenta|cem)$/.test(w) || (quality && n2 >= 0 && this.has(n2, 'n') && !noun.length) || /^(grandes?|bom|boa|bons|boas|nov[oa]s?|velh[oa]s?|melhor|pior)$/.test(w);
      if (front && n2 >= 0 && !PREP.has(this.w(n2)) && this.p(n2) !== 'v') continue;
      if (!noun.length) return null;
      const r = noun.find((x) => art && (x.g === art[0] || x.g === 'mf') && x.n === art[1]) ?? noun.find((x) => this.best[k] === x) ?? noun[0];
      return { i: k, w, g: r.g!, n: r.n! };
    }
    return null;
  }
  /** Кто действует, если он назван перед глаголом. */
  subject(i: number): Subject | null {
    let k = this.prev(i);
    while (k >= 0 && SKIP.has(this.w(k)) && !(this.w(k) === 'nada' && this.prev(k) < 0)) k = this.prev(k);
    if (k < 0) return null;
    const w = this.w(k), q = this.prev(k);
    if (w in SUBJ) {
      if (this.w(q) === 'e' && this.prev(q) >= 0) return { who: w === 'eu' ? 3 : 4, w: this.slice(this.prev(q), k), pron: false, i: k };
      return q >= 0 && PREP.has(this.w(q)) ? null : { who: SUBJ[w], w, pron: true, i: k };
    }
    if (w === 'quem') return { who: 2, w, pron: false, i: k };
    // Идём влево через прилагательные и «de + слово» к главному существительному.
    for (let h = k, depth = 0; h >= 0 && depth < 5; depth++) {
      while (h >= 0 && !this.has(h, 'n') && !this.has(h, 'name') && (this.has(h, 'a') || this.has(h, 'pp') || /^d[ea]l[ea]s?$/.test(this.w(h)))) h = this.prev(h);
      if (h < 0 || !(this.has(h, 'n') || this.has(h, 'name')) || this.p(h) === 'v') return null;
      let from = h;
      // «o senhor Artur», «a avó Alice»: имя вместе с тем, кем человек приходится.
      if (this.p(h) === 'name' && this.has(this.prev(h), 'n') && this.p(this.prev(h)) !== 'v') from = this.prev(h);
      let d = this.prev(from);
      while (d >= 0 && (this.w(d) in POSS || QUANT.has(this.w(d)) || this.p(d) === 'a')) d = this.prev(d);
      const dw = this.w(d), by = dw in MERGED ? MERGED[dw][0] : PREP.has(dw) && !(dw === 'a' && !this.prepA(d)) ? dw : '';
      if (by === 'de') { h = this.prev(d); continue; }
      if (by || (d >= 0 && this.p(d) === 'v')) return null;
      const r = this.reads[h].find((x) => x.p === 'n' && (!(dw in ART) || x.n === ART[dw][1])) ?? this.reads[h][0];
      const and = this.w(d) === 'e' ? d : this.prev(d), one = this.prev(and), two = d >= 0 && this.w(and) === 'e' && one >= 0;
      const start = d >= 0 && (dw in ART || dw in DEM) ? d : d < 0 ? this.first(from) : d + 1;
      if (two && (this.w(one) in SUBJ || this.has(one, 'n') || this.has(one, 'name'))) { const b = this.w(one) in SUBJ ? one : this.det(this.prev(one)) ? this.prev(one) : one; return { who: this.w(one) === 'eu' ? 3 : 4, w: this.slice(b, h), pron: false, i: h }; }
      return { who: r.n === 'p' ? 4 : 2, w: this.slice(start, h), pron: false, i: h };
    }
    return null;
  }
  /** Начало части фразы, в которой стоит слово. */
  private first(i: number) { while (this.prev(i) >= 0) i = this.prev(i); return i; }
  /** «Onde fica a farmácia?»: тот, кто действует, назван после глагола. */
  later(i: number, r: Read): Subject | null {
    if (!r.who?.some((x) => x === 2 || x === 4)) return null;
    let k = this.next(i);
    while (k >= 0 && (this.t[k].tail || /^(já|lá|aqui|muito|sempre|também|ontem|hoje)$/.test(this.w(k)))) k = this.next(k);
    if (k < 0) return null;
    const w = this.w(k);
    if (/^(eu|tu|ele|ela|você|nós|eles|elas|vocês)$/.test(w) && r.who.includes(SUBJ[w])) return { who: SUBJ[w], w, pron: true, i: k };
    if (!/^(ser|estar|ficar|custar|doer|chegar|faltar|acontecer|começar|acabar|abrir|fechar|parecer|existir|vir|sair|cair|partir|nascer|morrer|chamar|significar|passar|apetecer|bastar|sobrar|valer|demorar|avariar|aparecer|desaparecer|surgir)$/.test(r.l) && !(/^(dizer|perguntar|responder|gritar|sussurrar|explicar|pedir|escrever|concordar|admitir|pensar|repetir|prometer|ler|suspirar|decidir|avisar|confessar|propor|chorar|rir|murmurar|anunciar|cantar|contar|confirmar|insistir|acrescentar|comentar|exclamar)$/.test(r.l) && /[»”,]\s*$/.test(this.text.slice(0, this.t[i].at)))) return null;
    if (!(w in ART || w in POSS || w in DEM) || (w === 'a' && this.prepA(k))) return this.p(k) === 'n' && /^(chegar|faltar|doer|acontecer|existir|vir|sair|cair|nascer)$/.test(r.l) ? { who: this.best[k]!.n === 'p' ? 4 : 2, w, pron: false, i: k } : null;
    const h = this.head(k), n = this.next(k), name = !h && n >= 0 && this.p(n) === 'name' ? n : -1;
    if (!h && name < 0) return null;
    const who = h?.n === 'p' ? 4 : 2;
    // «É um café»: это не подлежащее, а то, чем что-то является.
    if (!r.who.includes(who) || (r.l === 'ser' && /^(um|uma|uns|umas)$/.test(w))) return null;
    return { who, w: this.slice(k, h?.i ?? name), pron: false, i: h?.i ?? name };
  }
  /** Почему здесь конъюнктив: слова, которые его требуют. */
  wish(i: number): { by: string; why: string } | null {
    const left = this.before(i).split(' ').filter(Boolean);
    for (let cut = left.length; cut > 0; cut--) {
      const s = left.slice(0, cut).join(' ');
      for (const [re, why] of LEADS) { const m = s.match(re); if (m) return { by: m[2], why }; }
      if (left[cut - 1] !== 'que') continue;
      const j = i - (left.length - cut) - 1; // место слова que
      let k = this.prev(j);
      while (k >= 0 && (this.t[k].tail || SKIP.has(this.w(k)))) k = this.prev(k);
      if (k < 0) return cut === 1 ? { by: 'que', why: 'пожелание' } : null;
      for (const r of this.reads[k]) if ((r.p === 'v' || r.p === 'inf') && r.l in WISH) return { by: this.slice(k, j), why: WISH[r.l] };
      if (this.w(this.prev(k)) === 'não' && this.reads[k].some((r) => /^(achar|pensar|acreditar|parecer)$/.test(r.l))) return { by: this.slice(this.prev(k), j), why: 'сомнение' };
    }
    return null;
  }
}
/** Подходят ли слова друг другу по роду и числу. */
export const fits = (r: { g?: Gender; n?: Num }, h: { g?: Gender; n?: Num }) => (r.g === 'mf' || h.g === 'mf' || r.g === h.g) && r.n === h.n;
