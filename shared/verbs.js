// Спряжение глаголов европейского португальского. Код общий для приложения и сборки озвучки.
// Лица: eu, tu, ele/ela/você, nós, eles/elas/vocês. «Vós» в живой речи не используется.

export const PERSONS = ['eu', 'tu', 'ele', 'nós', 'eles'];

/** unit: после какой темы время открывается в тренажёре. lead: начало фразы, по которому время понятно без термина. */
export const TENSES = [
  { id: 'pres', pt: 'Presente', ru: 'настоящее', unit: 'u10', lead: '' },
  { id: 'perf', pt: 'Pretérito perfeito', ru: 'прошедшее, один раз', unit: 'u18', lead: 'Ontem ' },
  { id: 'imp', pt: 'Pretérito imperfeito', ru: 'прошедшее, обычно', unit: 'u25', lead: 'Antigamente ' },
  { id: 'fut', pt: 'Futuro', ru: 'будущее', unit: 'u31', lead: 'Um dia ' },
  { id: 'cond', pt: 'Condicional', ru: '«бы»', unit: 'u34', lead: 'Nesse caso ' },
  { id: 'ip', pt: 'Infinitivo pessoal', ru: 'личный инфинитив', unit: 'u35', lead: 'É bom ' },
  { id: 'conj', pt: 'Presente do conjuntivo', ru: 'конъюнктив', unit: 'u38', lead: 'É preciso que ' },
  { id: 'fconj', pt: 'Futuro do conjuntivo', ru: 'будущее после «se» и «quando»', unit: 'u39', lead: 'Se ' },
];

const w = (s) => s.split(' ');
const AIR = (c) => ({
  pres: w(`${c}aio ${c}ais ${c}ai ${c}aímos ${c}aem`), perf: w(`${c}aí ${c}aíste ${c}aiu ${c}aímos ${c}aíram`),
  imp: w(`${c}aía ${c}aías ${c}aía ${c}aíamos ${c}aíam`), conj: w(`${c}aia ${c}aias ${c}aia ${c}aiamos ${c}aiam`),
  ip: w(`${c}air ${c}aíres ${c}air ${c}airmos ${c}aírem`), fconj: w(`${c}air ${c}aíres ${c}air ${c}airmos ${c}aírem`),
});

// Только то, что не выводится по правилам. eu: основа первого лица, от неё же строится конъюнктив.
const IRREGULAR = {
  ser: { pres: w('sou és é somos são'), perf: w('fui foste foi fomos foram'), imp: w('era eras era éramos eram'), conj: w('seja sejas seja sejamos sejam') },
  estar: { pres: w('estou estás está estamos estão'), perf: w('estive estiveste esteve estivemos estiveram'), conj: w('esteja estejas esteja estejamos estejam') },
  ter: { pres: w('tenho tens tem temos têm'), perf: w('tive tiveste teve tivemos tiveram'), imp: w('tinha tinhas tinha tínhamos tinham') },
  ir: { pres: w('vou vais vai vamos vão'), perf: w('fui foste foi fomos foram'), conj: w('vá vás vá vamos vão') },
  vir: { pres: w('venho vens vem vimos vêm'), perf: w('vim vieste veio viemos vieram'), imp: w('vinha vinhas vinha vínhamos vinham') },
  dar: { pres: w('dou dás dá damos dão'), perf: w('dei deste deu demos deram'), conj: w('dê dês dê dêmos deem') },
  fazer: { pres: w('faço fazes faz fazemos fazem'), perf: w('fiz fizeste fez fizemos fizeram'), fut: 'far' },
  dizer: { pres: w('digo dizes diz dizemos dizem'), perf: w('disse disseste disse dissemos disseram'), fut: 'dir' },
  trazer: { pres: w('trago trazes traz trazemos trazem'), perf: w('trouxe trouxeste trouxe trouxemos trouxeram'), fut: 'trar' },
  poder: { eu: 'poss', perf: w('pude pudeste pôde pudemos puderam') },
  querer: { pres: w('quero queres quer queremos querem'), perf: w('quis quiseste quis quisemos quiseram'), conj: w('queira queiras queira queiramos queiram') },
  saber: { pres: w('sei sabes sabe sabemos sabem'), perf: w('soube soubeste soube soubemos souberam'), conj: w('saiba saibas saiba saibamos saibam') },
  ver: { pres: w('vejo vês vê vemos veem'), perf: w('vi viste viu vimos viram') },
  ler: { pres: w('leio lês lê lemos leem') },
  'pôr': { pres: w('ponho pões põe pomos põem'), perf: w('pus puseste pôs pusemos puseram'), imp: w('punha punhas punha púnhamos punham'), ip: w('pôr pores pôr pormos porem'), fut: 'por' },
  sair: AIR('s'),
  cair: AIR('c'),
  perder: { eu: 'perc' },
  pedir: { eu: 'peç' },
  ouvir: { eu: 'ouç' },
  dormir: { eu: 'durm' },
  sentir: { eu: 'sint' },
  vestir: { eu: 'vist' },
  preferir: { eu: 'prefir' },
  conseguir: { eu: 'consig' },
  subir: { pres: w('subo sobes sobe subimos sobem') },
  haver: { pres: w('hei hás há havemos hão'), perf: w('houve houveste houve houvemos houveram'), conj: w('haja hajas haja hajamos hajam') },
  valer: { eu: 'valh' },
  medir: { eu: 'meç' },
  impedir: { eu: 'impeç' },
  despedir: { eu: 'despeç' },
  servir: { eu: 'sirv' },
  seguir: { eu: 'sig' },
  repetir: { eu: 'repit' },
  mentir: { eu: 'mint' },
  sugerir: { eu: 'sugir' },
  refletir: { eu: 'reflit' },
  divertir: { eu: 'divirt' },
  gerir: { eu: 'gir' },
  despir: { eu: 'disp' },
  distinguir: { eu: 'disting' },
  cobrir: { eu: 'cubr' },
  descobrir: { eu: 'descubr' },
  engolir: { eu: 'engul' },
  tossir: { eu: 'tuss' },
  fugir: { pres: w('fujo foges foge fugimos fogem') },
  construir: { pres: w('construo constróis constrói construímos constroem') },
  destruir: { pres: w('destruo destróis destrói destruímos destroem') },
  proibir: { pres: w('proíbo proíbes proíbe proibimos proíbem'), conj: w('proíba proíbas proíba proibamos proíbam') },
  odiar: { pres: w('odeio odeias odeia odiamos odeiam'), conj: w('odeie odeies odeie odiemos odeiem') },
  doer: { pres: w('doo dóis dói doemos doem'), perf: w('doí doeste doeu doemos doeram'), imp: w('doía doías doía doíamos doíam') },
  manter: { pres: w('mantenho manténs mantém mantemos mantêm'), perf: w('mantive mantiveste manteve mantivemos mantiveram'), imp: w('mantinha mantinhas mantinha mantínhamos mantinham') },
};
/** Целые семьи глаголов с общей особенностью: passear, rir, traduzir, substituir, propor. */
function family(inf) {
  const s = inf.slice(0, -2);
  if (/ear$/.test(inf)) return { pres: [`${s}io`, `${s}ias`, `${s}ia`, `${s}amos`, `${s}iam`], conj: [`${s}ie`, `${s}ies`, `${s}ie`, `${s}emos`, `${s}iem`] };
  if (/uzir$/.test(inf)) return { pres: [`${s}o`, `${s}es`, s, `${s}imos`, `${s}em`] };
  if (/rir$/.test(inf) && /^(rir|sorrir)$/.test(inf)) return { pres: [`${s}io`, `${s}is`, `${s}i`, `${s}imos`, `${s}iem`], conj: [`${s}ia`, `${s}ias`, `${s}ia`, `${s}iamos`, `${s}iam`] };
  if (/[^gq]uir$/.test(inf)) return {
    pres: [`${s}o`, `${s}is`, `${s}i`, `${s}ímos`, `${s}em`], perf: [`${s}í`, `${s}íste`, `${s}iu`, `${s}ímos`, `${s}íram`], imp: [`${s}ía`, `${s}ías`, `${s}ía`, `${s}íamos`, `${s}íam`],
    ip: [inf, `${s}íres`, inf, `${inf}mos`, `${s}írem`], fconj: [inf, `${s}íres`, inf, `${inf}mos`, `${s}írem`],
  };
  if (/.por$/.test(inf) && inf !== 'pôr') {
    const p = inf.slice(0, -3);
    return { pres: ['onho', 'ões', 'õe', 'omos', 'õem'].map((e) => `${p}p${e}`), perf: ['us', 'useste', 'ôs', 'usemos', 'useram'].map((e) => `${p}p${e}`), imp: ['unha', 'unhas', 'unha', 'únhamos', 'unham'].map((e) => `${p}p${e}`) };
  }
  return {};
}
/** Формы этого времени нельзя вывести из инфинитива по правилу. */
export const oddTense = (inf, tense) => { const x = { ...family(inf), ...IRREGULAR[inf] }; return !!(x[tense] || (x.eu && tense === 'pres') || ((x.eu || x.pres) && tense === 'conj') || (tense === 'fconj' && x.perf) || (x.fut && /^(fut|cond)$/.test(tense))); };

const END = {
  ar: { pres: w('o as a amos am'), perf: w('ei aste ou ámos aram'), imp: w('ava avas ava ávamos avam'), conj: w('e es e emos em') },
  er: { pres: w('o es e emos em'), perf: w('i este eu emos eram'), imp: w('ia ias ia íamos iam'), conj: w('a as a amos am') },
  ir: { pres: w('o es e imos em'), perf: w('i iste iu imos iram'), imp: w('ia ias ia íamos iam'), conj: w('a as a amos am') },
};
const FUT = w('ei ás á emos ão'), COND = w('ia ias ia íamos iam'), PERS = ['', 'es', '', 'mos', 'em'];

/** Буква меняется, чтобы звук остался прежним: fico, fiquei; começo, comecei; conheço. */
function join(stem, end) {
  if (/^[eéê]/.test(end)) return stem.replace(/c$/, 'qu').replace(/g$/, 'gu').replace(/ç$/, 'c') + end;
  return stem + end;
}

export function conjugate(inf) {
  const x = { ...family(inf), ...IRREGULAR[inf] };
  const kind = /p[oô]r$/.test(inf) ? 'er' : inf.slice(-2), stem = inf.slice(0, -2), E = END[kind];
  const ar = kind === 'ar';
  // У глаголов на -er и -ir исходная «c» звучит как [s], поэтому перед o и a пишется ç.
  const soft = (s) => (ar ? s : s.replace(/c$/, 'ç').replace(/g$/, 'j'));
  const eu = x.eu ?? (x.pres ? x.pres[0].replace(/o$/, '') : soft(stem));
  const out = {};
  out.pres = x.pres ?? E.pres.map((e, i) => (i ? (ar ? join(stem, e) : stem + e) : eu + e));
  out.perf = x.perf ?? E.perf.map((e) => (ar ? join(stem, e) : stem + e));
  out.imp = x.imp ?? E.imp.map((e) => stem + e);
  out.conj = x.conj ?? E.conj.map((e) => (ar ? join(eu, e) : eu + e));
  const f = x.fut ?? inf;
  out.fut = FUT.map((e) => f + e);
  out.cond = COND.map((e) => f + e);
  out.ip = x.ip ?? PERS.map((e) => inf + e);
  // Будущее конъюнктива берётся из формы «eles» прошедшего: fizeram, fizer.
  const base = out.perf[4].slice(0, -2);
  out.fconj = x.fconj ?? PERS.map((e) => base + e);
  return out;
}

/**
 * Глаголы тренажёра: инфинитив, перевод, тема курса.
 * o: гласная под ударением в формах eu, tu, ele, eles настоящего времени и конъюнктива. Письмо её не показывает,
 * а синтезатор путает. Две записи через запятую: первая для eu и конъюнктива, вторая для остальных лиц.
 */
export const VERBS = [
  ['ser', 'быть', 'u02'], ['ter', 'иметь', 'u05'], ['estar', 'быть, находиться', 'u07'], ['ficar', 'оставаться, находиться, становиться', 'u07'],
  ['falar', 'говорить', 'u09'], ['trabalhar', 'работать', 'u09'], ['estudar', 'учиться', 'u09'], ['morar', 'жить, проживать', 'u09', 'ɔ'],
  ['começar', 'начинать', 'u09', 'ɛ'], ['acabar', 'заканчивать', 'u09'], ['chegar', 'приходить, приезжать', 'u09', 'e'],
  ['cantar', 'петь', 'u09'], ['almoçar', 'обедать', 'u09', 'ɔ'], ['perceber', 'понимать', 'u10', 'e,ɛ'],
  ['comer', 'есть', 'u10', 'o,ɔ'], ['beber', 'пить', 'u10', 'e,ɛ'], ['gostar', 'нравиться, любить', 'u10', 'ɔ'],
  ['comprar', 'покупать', 'u11'], ['pagar', 'платить', 'u11'], ['precisar', 'нуждаться', 'u12'], ['viver', 'жить', 'u12'],
  ['ir', 'идти, ехать', 'u13'], ['sair', 'выходить', 'u13'], ['subir', 'подниматься', 'u13', 'u,ɔ'], ['voltar', 'возвращаться', 'u13', 'ɔ'],
  ['fazer', 'делать', 'u14'], ['ver', 'видеть, смотреть', 'u14'], ['ler', 'читать', 'u14'], ['olhar', 'смотреть', 'u14', 'ɔ'], ['dormir', 'спать', 'u14', 'u,ɔ'],
  ['querer', 'хотеть', 'u15', 'ɛ'], ['poder', 'мочь', 'u15', 'ɔ'], ['viajar', 'путешествовать', 'u15'],
  ['encontrar', 'встречать, находить', 'u17'], ['esperar', 'ждать, надеяться', 'u17', 'ɛ'], ['perder', 'терять, опаздывать на', 'u17', 'e,ɛ'], ['receber', 'получать', 'u17', 'e,ɛ'],
  ['abrir', 'открывать', 'u17'], ['fechar', 'закрывать', 'u17', 'e'], ['dizer', 'говорить, сказать', 'u18'], ['trazer', 'приносить', 'u18'], ['vir', 'приходить', 'u18'], ['dar', 'давать', 'u18'], ['saber', 'знать, уметь', 'u18'],
  ['tomar', 'принимать, пить', 'u20', 'ɔ'], ['deixar', 'оставлять', 'u20'], ['pedir', 'просить, заказывать', 'u20', 'ɛ'], ['escrever', 'писать', 'u21', 'e,ɛ'], ['pôr', 'класть, ставить', 'u22'],
  ['mudar', 'менять, меняться', 'u22'], ['vestir', 'надевать', 'u23', 'i,ɛ'], ['preferir', 'предпочитать', 'u23', 'i,ɛ'],
  ['mostrar', 'показывать', 'u24', 'ɔ'], ['perguntar', 'спрашивать', 'u24'], ['responder', 'отвечать', 'u24'], ['ligar', 'звонить, включать', 'u24'], ['conhecer', 'знать, знакомиться', 'u24', 'e,ɛ'],
  ['jogar', 'играть', 'u25', 'ɔ'], ['ouvir', 'слышать, слушать', 'u26'], ['cair', 'падать', 'u26'], ['acordar', 'просыпаться', 'u26', 'ɔ'],
  ['levar', 'брать с собой, нести', 'u27', 'ɛ'], ['esquecer', 'забывать', 'u27', 'e,ɛ'], ['achar', 'считать, думать', 'u28'], ['pensar', 'думать', 'u28'],
  ['sentir', 'чувствовать', 'u29'], ['conseguir', 'мочь, удаваться', 'u34', 'i,ɛ'], ['aprender', 'учиться, выучить', 'u34'], ['ganhar', 'зарабатывать, выигрывать', 'u39'],
].map(([inf, ru, unit, o]) => ({ inf, ru, unit, ...(o ? { o } : {}) }));

/** Какие времена озвучены. Остальные читает голос устройства, если он есть. */
export const VOICED = ['pres', 'perf', 'imp', 'conj'];
export const sayForm = (tense, person, form) => `${tense === 'conj' ? 'que ' : ''}${PERSONS[person]} ${form}`;

/** Подсказка озвучке: какая гласная под ударением в форме (или null, если синтезатору можно верить). */
export function stressed(verb, tense, person, form) {
  const rhizo = person !== 3;
  if (verb.inf === 'querer' && tense === 'conj') return null; // queira: там дифтонг
  if ((tense === 'pres' || tense === 'conj') && rhizo && verb.o) {
    const [first, rest = first] = verb.o.split(',');
    return tense === 'conj' || person === 0 ? first : rest;
  }
  if (tense === 'perf') {
    const x = IRREGULAR[verb.inf]?.perf;
    if (/este$/.test(form)) return x ? 'ɛ' : 'e';
    if (/emos$/.test(form)) return x ? 'ɛ' : 'e';
    if (/eram$/.test(form)) return x ? 'ɛ' : 'e';
    if (/^(teve|esteve|fez|deu)$/.test(form)) return 'e';
    if (/^(foste|fomos|foram|pôde|pôs)$/.test(form)) return 'o';
  }
  if ((tense === 'pres' || tense === 'conj') && /emos$/.test(form)) return 'e';
  if (tense === 'imp' && /^er/.test(form)) return 'ɛ';
  return null;
}

// ——— неличные формы ———
const PART = { fazer: 'feito', dizer: 'dito', ver: 'visto', escrever: 'escrito', descrever: 'descrito', abrir: 'aberto', cobrir: 'coberto', descobrir: 'descoberto', 'pôr': 'posto', propor: 'proposto', supor: 'suposto', vir: 'vindo', satisfazer: 'satisfeito', ganhar: 'ganho', pagar: 'pago', gastar: 'gasto' };
/** Вторые, краткие причастия: entregue рядом с entregado. */
const SHORT = { entregar: 'entregue', aceitar: 'aceite', prender: 'preso', morrer: 'morto', matar: 'morto', salvar: 'salvo', imprimir: 'impresso', acender: 'aceso', limpar: 'limpo', secar: 'seco', fritar: 'frito', encher: 'cheio' };
export function participles(inf) {
  const s = inf.slice(0, -2), reg = /ar$/.test(inf) ? `${s}ado` : /[aeu]ir$/.test(inf) && !/[gq]uir$/.test(inf) ? `${s}ído` : /[ao]er$/.test(inf) ? `${s}ído` : `${s}ido`;
  return [...new Set([PART[inf] ?? reg, ...(SHORT[inf] ? [SHORT[inf]] : [])])];
}
export const gerund = (inf) => inf.replace(/r$/, 'ndo').replace('ôn', 'on');
/** Прошедшее конъюнктива, «если бы»: fosse, tivesse. Строится от формы eles: tiveram, tivesse. */
export function ifForms(inf) {
  const b = conjugate(inf).perf[4].slice(0, -3), v = b.at(-1);
  const acc = { a: 'á', i: 'í', 'í': 'í', e: inf === 'ser' || inf === 'ir' ? 'ô' : /er$/.test(inf) && !IRREGULAR[inf]?.perf ? 'ê' : 'é', o: 'ô' }[v] ?? v;
  return [`${b}sse`, `${b}sses`, `${b}sse`, `${b.slice(0, -1)}${acc}ssemos`, `${b}ssem`];
}
