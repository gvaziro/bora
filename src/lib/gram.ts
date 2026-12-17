// Что значит слово в этой фразе и почему оно стоит именно в такой форме.
// Если уверенности нет, говорим меньше: неверное объяснение хуже короткого.
import { conjugate, oddTense } from '../../shared/verbs.js';
import { pluralOf, type Gender, type Read, type VTense } from './lexico';
import { ART, CLIT, COPULA, DEM, fits, lexicon, MERGED, POSS, PREP, PULL, QUANT, reflexive, RU_PAST, Sentence, set, SKIP, SUBJ } from './sentence';
import type { Tense } from './types';

export type Look = {
  word: string; ru: string; name: string; lemma?: string; why: string[]; unit?: string;
  verb?: { inf: string; tense: Tense; who?: number };
  phrase?: { pt: string; ru: string };
  /** Как это слово сказано в переводе фразы: «возвращаюсь», а не «возвращаться». */
  here?: string;
  also: string[];
  read?: Read;
  /** Сказан только общий смысл: если слово входит в выражение, вернее сослаться на него. */
  loose?: boolean;
};

const MODAL = set('querer poder dever saber conseguir costumar ir preferir evitar tentar esperar adorar detestar odiar decidir precisar vir deixar fazer mandar ver ouvir prometer pretender');
const PAST = set('ontem anteontem passado passada'), HABIT = set('antigamente sempre enquanto');
const WHO = ['eu', 'tu', 'ele, ela', 'nós', 'eles, elas'], WHO_RU = ['я', 'ты', 'он, она', 'мы', 'они'];
const TENSE_RU: Record<VTense, string> = { pres: 'настоящее время', perf: 'прошедшее законченное', imp: 'прошедшее незаконченное', fut: 'будущее', cond: 'условное, «бы»', ip: 'личный инфинитив', conj: 'конъюнктив', fconj: 'будущее после se и quando', iconj: 'форма для «если бы»' };
const G: Record<Gender, string> = { m: 'мужской род', f: 'женский род', mf: 'общий род' }, Gr: Record<Gender, string> = { m: 'мужского рода', f: 'женского рода', mf: 'общего рода' };
const NUM = (n: 's' | 'p') => (n === 's' ? 'единственное число' : 'множественное число');
/** Какие слова требуют предлога: «gostar de». */
const GOV: Record<string, Set<string>> = {
  de: set('gostar precisar lembrar esquecer falar tratar acabar deixar ter desistir queixar cuidar despedir parar mudar perto longe antes depois dentro fora cheio além apesar medo saudades falta cima debaixo atrás lado frente vez acordo responsável farto capaz orgulhoso mais menos diferente cansado'),
  em: set('pensar acreditar confiar reparar participar entrar pegar'),
  com: set('casar sonhar preocupar concordar contar zangar combinar parecer cuidado falar'),
  a: set('ajudar começar aprender ensinar continuar voltar assistir responder perguntar ligar telefonar pedir dizer dar mostrar emprestar habituar obrigar graças devido oferecer enviar mandar entregar explicar direito alérgico sabor cheiro candidatar convencer demorar igual cheirar recomendar cantar'),
  por: set('passar esperar lutar obrigado obrigada agradecer trocar responsável'),
  para: set('olhar ligar'),
};
const TOWHOM = set('responder perguntar ligar telefonar pedir dizer dar mostrar emprestar oferecer enviar mandar entregar explicar ensinar recomendar cantar');

const b = (x: string) => `**${x}**`;
const cap = (x: string) => x[0].toUpperCase() + x.slice(1);
const low = (s: string) => (/^(O|A|Os|As|Um|Uma|Este|Esta|Esse|Essa|Aquele|Aquela|Meu|Minha|Teu|Tua|Seu|Sua)(?= |$)/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);
const ruWord = (s: string, list: string) => new RegExp(`(^|[^а-яё])(${list})(?![а-яё])`, 'i').test(s);
const irregular = (inf: string, t: VTense) => oddTense(inf, t === 'iconj' ? 'fconj' : t);
/** Окончание правильного глагола: moro, morar → o. */
function ending(inf: string, form: string): string | null {
  const base = inf.slice(0, -2);
  return form.startsWith(base) && form.length > base.length ? form.slice(base.length) : null;
}
const imperative = (inf: string) => (inf === 'ser' ? 'sê' : conjugate(inf).pres[2]);
const isV = (r?: Read) => !!r && /^(v|inf|pp|ger)$/.test(r.p);
/** Следующее слово, если не считать наречий и частиц. */
const ahead = (s: Sentence, i: number) => { let j = s.next(i); while (j >= 0 && (s.t[j].tail || SKIP.has(s.w(j)))) j = s.next(j); return j; };

/** Русский перевод велит что-то сделать: «приходи», «не забудь», «подождите». Окончание само по себе ненадёжно, поэтому список. */
const ORDER = /(^|[.!?,—:«] *)([а-яё]+ ){0,2}(рассказывай|приведи|забей|поделись|заклей|вытри|повесь|тормози|пристегни|позволь|скопируй|смени|убавь|повеселись|веселись|поторопись|подними|наполни|вызови|сообщи|загадай|улыбнись|улыбайся|составь|привези|разуй|осторожно|пойдём|пошли|пасуй|дай|иди|приходи|приезжай|возьми|бери|принеси|скажи|говори|сделай|делай|посмотри|смотри|взгляни|слушай|послушай|открой|закрой|оставь|оставайся|положи|клади|поставь|ставь|позвони|звони|подожди|жди|помоги|поешь|ешь|пей|выпей|купи|покупай|спроси|спрашивай|ответь|отвечай|напиши|пиши|будь|садись|сядь|встань|вставай|проснись|просыпайся|включи|выключи|передай|покажи|попробуй|пробуй|отдохни|отдыхай|забудь|забывай|вспомни|помни|думай|подумай|успокойся|почини|убери|убирай|вымой|помой|поверни|давай|держи|держись|спи|читай|прочитай|пойди|сходи|зайди|заходи|веди|беги|расскажи|отправь|пришли|надень|надевай|сними|погаси|режь|порежь|нарежь|поспеши|торопись|расслабься|верь|поверь|представь|представь себе|назови|зови|позови|повтори|продолжай|остановись|вытащи|вынь|собери|накрой|разогрей|смешай|помешай|добавь|налей|нажми|потуши|перестань|прекрати|постой|стой|стучи|тяни|толкай|береги|сохрани|скачай|проверь|запиши|запомни|учи|выучи|найди|ищи|плати|заплати|одолжи|пусти|отпусти|пригласи|обними|поцелуй|поздравь|переведи|перейди|поставь|полей|поливай|экономь|трогай|кричи|плачь|бойся|злись|ругайся|переживай|волнуйся|обижайся|приготовь|готовь|почисть|чисти|высуши|прости|извини|побереги|пользуйся|используй|поднимись|поднимайся|спустись|спускайся|выходи|выйди|входи|войди|уходи|ложись|одевайся|оденься|умойся|причешись|копи|трать|рискуй|решай|реши|выбирай|выбери|поменяй|верни|вернись|возвращайся|займись|объясни|признай|признайся|сравни|угадай|догадайся|нарисуй|рисуй|сфотографируй|спой|пой|танцуй|играй|прыгай|прячь|прячься|спрячь|завяжи|застегни|открывай|закрывай|кинь|брось|бросай|лови|поймай|урони|роняй|доверься|следуй|следи|используй|веди себя|постарайся|старайся|обрати внимание|причёсывай)(?![а-яё])/i;
const RU_YOU = /(^|[^а-яё])(вы|вас|вам|вами|ваш[а-я]*|извините|простите|[а-яё]{2,}(йте|ите|ьте)(сь)?)(?![а-яё])/i;

/** Предлог или выражение прямо перед инфинитивом. */
function prepBefore(s: Sentence, i: number): string | null {
  let k = s.prev(i);
  while (k >= 0 && (s.t[k].tail || (/^(não|me|te|se|lhe|lhes|nos|o|a|os|as|eu|tu|ele|ela|nós|eles|elas|vocês|já|só|sempre|nunca|bem|também|mais)$/.test(s.w(k)) && !(s.w(k) === 'a' && s.prepA(k))))) k = s.prev(k);
  const w = s.w(k);
  if (k < 0) return null;
  if (w === 'de') { const q = s.w(s.prev(k)); return /^(antes|depois|vez|além|apesar|perto|medo|vontade|tempo|falta|capaz|farto|hora)$/.test(q) ? `${q === 'vez' ? 'em vez' : q} de` : 'de'; }
  if (w === 'ao' || PREP.has(w)) return w;
  return /^(bom|melhor|preciso|importante|fácil|difícil|possível|impossível|proibido|obrigatório|pior|ótimo|perigoso|necessário)$/.test(w) ? `é ${w}` : null;
}

// ——— глагол в личной форме ———
function verbWhy(s: Sentence, i: number, r: Read, out: Look) {
  const t = r.t!, w = s.w(i), n = s.next(i), why = out.why, inf = r.l, left = s.before(i), rus = s.rus;
  const j = ahead(s, i), jw = s.w(j);
  const nextInf = j >= 0 && s.has(j, 'inf') && s.p(j) === 'inf' ? jw : '';
  const aInf = jw === 'a' && s.prepA(j) && s.has(j + 1, 'inf') ? s.w(j + 1) : '';
  const pre = s.subject(i), sub = pre && r.who!.includes(pre.who) ? pre : pre ? null : s.later(i, r);
  const unitOf: Partial<Record<VTense, string>> = { pres: /ar$/.test(inf) ? 'u09' : 'u10', perf: irregular(inf, 'perf') ? 'u18' : 'u17', imp: 'u25', fut: 'u31', cond: 'u34', ip: 'u35', conj: 'u38', fconj: 'u39', iconj: 'u39' };
  out.unit = (t === 'pres' && ({ ser: 'u02', estar: 'u07', ter: 'u05', ir: 'u13' } as Record<string, string>)[inf]) || unitOf[t];
  const impersonal = /^(haver|chover|nevar)$/.test(inf);

  // Буква или основа ведут себя не по правилу.
  const odd = () => {
    if (irregular(inf, t)) { if (!/^(fconj|iconj)$/.test(t)) why.push(`Глагол **${inf}** в этой форме неправильный, её нужно запомнить.`); }
    else if (/^(perf|conj)$/.test(t) && /[cgç]ar$/.test(inf) && /(qu|gu|c)(ei|e|es|emos|em)$/.test(w)) { const c = inf.at(-3)!; why.push(`Перед e пишется **${({ c: 'qu', g: 'gu', 'ç': 'c' } as Record<string, string>)[c]}** вместо ${c}: звук остаётся прежним, меняется только буква.`); if (t === 'perf') out.unit = 'u17'; }
    else if (/^(pres|conj)$/.test(t) && /[cg][ei]r$/.test(inf) && /[çj](o|a|as|amos|am)$/.test(w)) why.push(`Перед o и a пишется **${inf.at(-3) === 'c' ? 'ç' : 'j'}** вместо ${inf.at(-3)}: звук остаётся прежним.`);
  };

  // «Está bem», «Vai chover», «Não faz mal», «diz o avô»: глагол первым, но это не просьба.
  const calm = (v: string, l: string, next: string) => /^(ser|estar|haver|melhorar|piorar|valer|faltar|custar|parecer)$/.test(v) || (v === 'ter' && !/^(cuidado|calma|paciência|juízo)$/.test(next)) || (v === 'ir' && /^(chover|nevar|correr|ser|ficar|haver)$/.test(next)) || (v === 'ficar' && next === 'para') || /(^| )não( |$)/.test(l) || /»,?\s*$/.test(s.text.slice(0, s.t[i].at)) && /^(dizer|perguntar|responder)$/.test(v);
  // Просьба: глагол первым, без подлежащего.
  const first = !left || /^((não|por favor|então|olhe|olha|e|mas|nunca|só|agora|primeiro|depois|bem|ó|pá) ?)+$/.test(left);
  const wish = t === 'conj' ? s.wish(i) : null;
  if (w === 'vamos' && !pre && !wish && /(^|[^а-яё])(давай(те)?|пойд[её]м|пошли|поехали|поедем)(?![а-яё])/i.test(rus) && !/\?/.test(s.rest(i))) {
    out.name = 'глагол, призыв'; out.unit = 'u15'; why.push('**Vamos** в начале значит «пойдём» или «давай». Это форма nós глагола ir.'); return;
  }
  if ((first || t === 'conj') && !pre && !impersonal && !/\?/.test(s.rest(i)) && (t === 'conj' ? !wish && !/(^| )(que|talvez|embora|caso|oxalá)( |$)/.test(left) : t === 'pres' && r.who!.includes(2) && !r.who!.includes(0) && ORDER.test(rus) && !calm(inf, left, jw))) {
    if (t === 'pres') {
      out.name = 'глагол, просьба на «ты»'; out.unit = 'u27';
      why.push(`Просьба или совет на «ты». Форма такая же, как с ele в настоящем времени: ${b(w)}.`, `Незнакомому человеку на «вы» говорят ${b(conjugate(inf).conj[2])}.`);
      return;
    }
    if (r.who!.includes(1)) { out.name = 'глагол, запрет на «ты»'; out.unit = 'u27'; why.push(`Запрет на «ты»: после **não** глагол меняет форму и получает **-s**. Без não было бы ${b(imperative(inf))}.`); }
    else if (r.who!.includes(3)) { out.name = 'глагол, призыв'; why.push('Призыв «давайте…»: форма для nós с «перевёрнутой» гласной.'); }
    else {
      out.name = 'глагол, просьба на «вы»'; out.unit = 'u20';
      why.push(r.who!.includes(4) ? 'Просьба к нескольким людям: в конце **-m**.' : 'Вежливая просьба на «вы».');
      if (!irregular(inf, 'conj')) why.push(`Гласная «переворачивается»: у глаголов на -${/ar$/.test(inf) ? 'ar вместо a ставится **e**' : `${inf.slice(-2)} ставится **a**`}.`);
      if (!/(^| )(não|nunca)( |$)/.test(left) && r.who!.includes(2)) why.push(`Другу на «ты» говорят ${b(imperative(inf))}.`);
    }
    return odd();
  }

  // Há: форма одна на все случаи.
  if (inf === 'haver' && w === 'há') {
    out.name = 'глагол haver, форма не меняется';
    const time = s.t.slice(i + 1, i + 5).some((x) => /^(anos?|meses|mês|dias?|semanas?|horas?|minutos?|tempo|pouco|séculos?)$/.test(x.w)) && n >= 0 && (/^(pouco|muito|quanto|quantos|quantas|já|uns|umas|mais|um|uma|cerca)$/.test(s.w(n)) || s.has(n, 'x') || /^\d/.test(s.w(n)));
    if (time) {
      const main = s.best.find((x, k) => k !== i && x?.p === 'v' && s.w(k) !== 'há'), past = main ? /^(perf|imp)$/.test(main.t!) : ruWord(rus, 'назад|недавно|только что|давно');
      out.ru = past ? 'тому назад' : 'уже (столько времени)'; out.unit = 'u22';
      why.push(past ? 'Há + время при прошедшем значит «тому назад».' : 'Há + время при настоящем значит «уже столько времени».');
    } else { out.unit = 'u12'; why.push('**Há** значит «есть, имеется». Форма одна и для одного, и для многих.'); }
    return;
  }

  // Кто действует.
  const list = [...new Set(r.who!)], one = list.length === 1;
  if (impersonal) why.push('Подлежащего тут нет, поэтому глагол стоит в форме **ele**.');
  else if (inf === 'doer') { out.unit = 'u19'; if (sub) why.push(`Глагол согласуется с тем, что болит: ${b(low(sub.w))}. Кому больно, показывает me, te, lhe.`); }
  else if (inf === 'ser' && (one ? list[0] === 2 || list[0] === 4 : true) && /(час(а|ов)?|полдень|полночь|половин[аы]|четверть)(?![а-яё])/i.test(rus) && !pre && !/\b(hoje|amanhã)\b/.test(s.text)) {
    out.unit = 'u08';
    why.push(list.includes(4) && !list.includes(2) ? 'Часов несколько, поэтому множественное число: **são** duas horas. И только é uma hora.' : 'Час один, поэтому единственное число: **é** uma hora. Дальше множественное: são duas horas.');
    if (t === 'imp') why.push('О времени в прошлом говорят в этой форме, era и eram.');
    return;
  } else if (sub?.w === 'quem') why.push('После **quem** глагол стоит в форме ele.');
  else if (sub?.pron) why.push(sub.w === 'você' || sub.w === 'vocês' ? `С ${b(sub.w)} глагол стоит в форме ${sub.w === 'você' ? 'ele' : 'eles'}.` : /^(eu|tu|ele|ela|nós|eles|elas)$/.test(sub.w) ? `Форма для ${b(sub.w)}, «${{ eu: 'я', tu: 'ты', ele: 'он', ela: 'она', 'nós': 'мы', eles: 'они', elas: 'они' }[sub.w]}».` : `После ${b(sub.w)} глагол стоит в форме ele.`);
  else if (sub) why.push(/^(o senhor|a senhora)$/i.test(sub.w) ? `${cap(b(low(sub.w)))} это вежливое «вы», глагол при нём стоит в форме ele.` : `Действует ${b(low(sub.w))}, поэтому форма для ${sub.who === 4 ? 'eles, «они»' : 'ele, «он, она»'}.`);
  else {
    const e = irregular(inf, t) || (t === 'imp' && /^(ser|ter|vir|pôr)$/.test(inf)) ? null : ending(inf, w);
    const self = list.includes(0) && (one || (ruWord(rus, 'я|мне|меня|мой|моя|мои|моё|мою|моей|моих') && !ruWord(rus, 'он|она|оно')));
    if (self || (one && (list[0] === 1 || list[0] === 3))) {
      const k = self ? 0 : list[0];
      why.push(one && e ? `Окончание ${b(`-${e}`)} уже значит «${WHO_RU[k]}», поэтому ${WHO[k]} обычно не говорят.` : `Это форма для ${b(WHO[k])}, «${WHO_RU[k]}». Само ${WHO[k]} обычно не говорят.`);
    } else if (list.includes(4) && !list.includes(2)) why.push(RU_YOU.test(rus) && !ruWord(rus, 'они|их') ? 'Форма для **eles** и **vocês**: так обращаются к нескольким людям.' : 'Форма для **eles, elas**, «они».');
    else if (list.includes(2)) {
      if (RU_YOU.test(rus) && !ruWord(rus, 'он|она|оно|это|его|её') && !/^(ser|haver|custar|chegar|bastar)$/.test(inf)) { out.unit = 'u04'; why.push('Вежливое «вы»: глагол стоит в форме ele, а само «вы» обычно не говорят.'); }
      else if (inf === 'ser') why.push('Форма для «он, она, это». Слово «это» по-португальски обычно опускают.');
      else if (inf === 'estar' && !aInf && /^(sol|calor|frio|vento|nublado|escuro)$/.test(jw)) { out.unit = 'u14'; why.push('О погоде говорят без подлежащего: **está** + слово.'); return; }
      else if (inf === 'estar' && /^(chover|nevar)$/.test(aInf)) why.push('О погоде говорят без подлежащего.');
      else why.push(`Форма для **ele, ela**.${s.t.length > 1 ? ' О ком речь, понятно из разговора.' : ''}`);
    }
  }

  // Почему это время.
  const mark = (x: Set<string>) => s.t.map((k) => k.w).find((k) => x.has(k));
  if (t === 'pres') {
    if (inf === 'ir' && nextInf) { out.unit = 'u15'; why.push(`**ir** + инфинитив говорит о планах и ближайшем будущем: ${b(`${w} ${nextInf}`)}.`); }
    else if (inf === 'estar' && aInf) { out.unit = 'u14'; why.push('**estar a** + инфинитив: действие идёт прямо сейчас.'); }
    else if (inf === 'ter' && /^(de|que)$/.test(jw) && s.has(j + 1, 'inf')) { out.unit = 'u15'; why.push(`**ter ${jw}** + инфинитив значит «быть должным, надо».`); }
    else if (inf === 'ter' && j >= 0 && s.p(j) === 'pp') why.push('**ter** + причастие: в последнее время это повторялось или длилось.');
    else if (inf === 'ter' && /^(fome|sede|sono|frio|calor|medo|razão|pressa|saudades|sorte|vergonha)$/.test(jw)) { out.unit = 'u14'; why.push(`Это по-португальски «имеют»: **ter ${jw}**.`); }
    else if (inf === 'ter' && /(^| )(anos)( |$)/.test(s.t.slice(i).map((x) => x.w).join(' '))) why.push('Возраст по-португальски «имеют»: **ter** trinta anos.');
    else if (inf === 'ser') { out.unit = 'u16'; why.push('**Ser** говорит о том, кто это, что это и какое оно вообще. О том, что сейчас, говорит estar.'); }
    else if (inf === 'estar') { out.unit = 'u16'; why.push('**Estar** говорит о том, где кто-то или каково ему сейчас. О постоянном говорит ser.'); }
    else if (inf === 'ficar' && /(^| )onde( é que)?$/.test(left)) { out.unit = 'u07'; why.push('Где стоит здание или место, спрашивают через **ficar**.'); }
    else why.push(mark(set('amanhã')) ? 'Настоящее время годится и для ближайшего будущего: на него указывает **amanhã**.' : 'Настоящее время: так происходит сейчас или обычно.');
  } else if (t === 'perf') {
    const m = mark(PAST);
    why.push(`Прошедшее законченное: это случилось и завершилось${m ? `, на что указывает **${m}**` : ''}.`);
  } else if (t === 'imp') {
    const m = mark(HABIT);
    if (/^(queria|queríamos|podia|podias|podiam|gostava|gostavas|gostávamos)$/.test(w) && (/хотел[аи]? бы|хотелось бы|бы хотел|мог(ла|ли)? бы|можно|можешь|можете/i.test(rus) || (/^quer/.test(w) && !RU_PAST.test(rus)))) { out.unit = /^quer/.test(w) ? 'u03' : 'u34'; why.push(`Так говорят вежливо: ${b(w)} звучит мягче, чем ${conjugate(inf).pres[list[0]]}.`); }
    else if (inf === 'estar' && aInf) { out.unit = 'u26'; why.push('**estava a** + инфинитив: действие шло в тот момент.'); }
    else if (inf === 'ter' && j >= 0 && s.p(j) === 'pp') why.push('**tinha** + причастие: это случилось ещё раньше, до другого события.');
    else if (inf === 'ir' && nextInf) why.push('**ia** + инфинитив: «собирался, вот-вот».');
    else if (/(^|[^а-яё])бы(?![а-яё])/i.test(rus)) { out.unit = 'u34'; why.push('В разговоре эта форма заменяет «бы»: то же, что ' + b(conjugate(inf).cond[list[0]]) + '.'); }
    else why.push(`Прошедшее незаконченное: так было обычно, или это фон рассказа${m ? `. На это указывает **${m}**` : ''}. Об одном законченном событии сказали бы ${b(conjugate(inf).perf[sub?.who ?? out.verb?.who ?? list[0]])}.`);
  } else if (t === 'fut') why.push(inf === 'ser' && s.w(n) === 'que' ? '**Será que…?** значит «интересно, …?».' : 'Простое будущее: окончание прибавляют к инфинитиву. В речи чаще говорят vou + инфинитив.');
  else if (t === 'cond') why.push('Значит «бы»: к инфинитиву прибавляют **-ia**. Так говорят вежливо или о том, чего нет на самом деле.');
  else if (t === 'conj') {
    why.push(wish ? `После ${b(wish.by.toLowerCase())} нужен конъюнктив: это ${wish.why}.` : 'Конъюнктив: речь не о факте, а о желании, просьбе или сомнении.');
    if (!irregular(inf, 'conj')) why.push(`Как получается: берём форму eu, ${conjugate(inf).pres[0]}, убираем -o и ставим «перевёрнутую» гласную.`);
  } else if (t === 'fconj') {
    const m = left.match(/.*(?:^| )(assim que|logo que|sempre que)(?= |$)/) ?? left.match(/.*(?:^| )(se|quando|enquanto|quem|onde|como|que)(?= |$)/);
    why.push(`После ${b(m?.[1] ?? 'se')} о будущем ставят особую форму. Её берут от формы eles прошедшего времени: ${conjugate(inf).perf[4]}, ${b(w)}.`);
  } else if (t === 'iconj') {
    why.push(/(^| )como se( |$)/.test(left) ? 'После **como se**, «как будто», стоит форма на **-sse**.' : /(^| )se( |$)/.test(left) ? 'После **se** о том, чего на самом деле нет, ставят форму на **-sse**: «если бы».' : 'Форма на **-sse**: желание, просьба или условие, но в прошлом или не на самом деле.');
    why.push(`Её берут от формы eles прошедшего времени: ${conjugate(inf).perf[4]}, ${b(w)}.`);
  } else if (t === 'ip') { const by = prepBefore(s, i); why.push(`Личный инфинитив: ${by ? `после **${by}** стоит начальная форма, а ` : ''}окончание показывает, кто действует: **${WHO[list[0]]}**, «${WHO_RU[list[0]]}».`); }
  odd();
}

// ——— начальная форма ———
function infWhy(s: Sentence, i: number, r: Read, out: Look) {
  const w = s.w(i), left = s.before(i), why = out.why, rus = s.rus;
  out.name = 'глагол, начальная форма';
  let k = s.prev(i);
  while (k >= 0 && (s.t[k].tail || (/^(não|me|te|se|lhe|lhes|nos|já|só|sempre|bem|também|mais|lá|muito|o|os|as|a|mesmo|logo|eu|tu|ele|ela|nós|primeiro)$/.test(s.w(k)) && !(s.w(k) === 'a' && s.prepA(k))))) k = s.prev(k);
  const p = s.best[k], pw = s.w(k);
  // После se и quando та же запись значит будущее: se falar, quando chegar.
  const m = left.match(/.*(?:^| )(se|quando|assim que|logo que|enquanto|sempre que)(?= |$)(.*)$/);
  if (m && !isV(p) && !(k >= 0 && PREP.has(pw)) && !s.t.slice(0, i).some((x, q) => !x.brk && s.p(q) === 'v' && q > i - m[2].split(' ').length) && !(m[1] === 'se' && s.w(i - 1) === 'se' && k >= 0)) {
    out.name = 'глагол, будущее после se и quando'; out.unit = 'u39'; out.verb = { inf: r.l, tense: 'fconj', who: 2 };
    why.push(`После ${b(m[1])} о будущем стоит особая форма. У правильных глаголов для eu и ele она совпадает с начальной: ${b(w)}.`);
    return;
  }
  if (k < 0) { why.push(s.t.length > 1 && s.t.slice(i + 1).some((_, q) => s.p(i + 1 + q) === 'v') ? 'Глагол в начальной форме сам может быть подлежащим: «делать что-то полезно».' : 'Начальная форма: так глагол записан в словаре.'); return; }
  if (p && (p.p === 'v' || p.p === 'inf') && MODAL.has(p.l)) {
    if (pw === 'vai' && s.prev(k) < 0 && ORDER.test(rus)) why.push('**Vai** + начальная форма: «иди и сделай».');
    else if (p.l === 'ir' && p.t === 'pres') { why.push(`После ${b(pw)} глагол стоит в начальной форме. Вместе это ближайшее будущее.`); out.unit = 'u15'; }
    else { why.push(`После ${b(pw)} второй глагол стоит в начальной форме, без предлога.`); if (/^(querer|poder)$/.test(p.l)) out.unit = 'u15'; }
    return;
  }
  const by = prepBefore(s, i);
  let v = s.prev(k);
  while (v >= 0 && (s.t[v].tail || (SKIP.has(s.w(v)) && !isV(s.best[v])))) v = s.prev(v);
  const V = s.best[v], l = V?.l ?? '';
  if (by === 'a') {
    if (l === 'estar') { why.push(`**estar a** + начальная форма: действие ${V!.t === 'imp' ? 'шло в тот момент' : 'идёт прямо сейчас'}.`); out.unit = 'u14'; }
    else if (isV(V) && GOV.a.has(l)) { why.push(`**${l} a** + начальная форма.`); if (l === 'começar') out.unit = 'u09'; if (l === 'continuar') out.unit = 'u37'; }
    else why.push('После предлога **a** глагол стоит в начальной форме.');
  } else if ((by === 'de' || pw === 'que') && l === 'ter') { why.push(`**ter ${pw}** + начальная форма: «быть должным, надо».`); out.unit = 'u15'; }
  else if (by === 'de' && isV(V) && GOV.de.has(l)) { why.push(`**${l} de** + начальная форма${l === 'acabar' ? ': «только что сделать»' : l === 'deixar' || l === 'parar' ? ': «перестать»' : ''}.`); if (l === 'gostar') out.unit = 'u10'; if (l === 'deixar') out.unit = 'u37'; }
  else if (by === 'para') why.push('**para** + начальная форма: «чтобы что-то сделать».');
  else if (by === 'ao') why.push('**ao** + начальная форма: «когда, в тот момент как».');
  else if (by) why.push(`После ${b(by)} глагол стоит в начальной форме.`);
  else if (pw === 'e' || pw === 'ou') why.push('Продолжает перечисление, поэтому стоит в той же начальной форме.');
  else why.push('Здесь глагол стоит в начальной форме.');
}

// ——— согласование ———
/** С каким словом согласуется прилагательное или причастие. me: говорящий или собеседник. */
function agree(s: Sentence, i: number, r: Read): { w: string; g: Gender; n: 's' | 'p'; me?: number } | null {
  const noun = (k: number) => { const x = k >= 0 && s.p(k) !== 'v' ? s.reads[k].find((q) => q.p === 'n' && fits(r, q)) : undefined; return x ? { w: s.w(k), g: x.g!, n: x.n! } : null; };
  // Рядом справа: «bom dia». Рядом слева: «casa bonita», «carro muito caro».
  const n = s.next(i), right = n >= 0 && s.p(n) === 'n' ? noun(n) : null;
  if (right) return right;
  let k = s.prev(i);
  while (k >= 0 && (/^(muito|mais|menos|tão|bem|demasiado|bastante|um|pouco|e|ou|quase|completamente|já|não|também|ainda|sempre|realmente|mal|super)$/.test(s.w(k)) || (/^(a|pp)$/.test(s.p(k) ?? '') && /^(e|ou)$/.test(s.w(s.next(k)))))) k = s.prev(k);
  if (k < 0) return null;
  if (s.p(k) === 'n') {
    const near = noun(k);
    if (near) return near;
    // «sumo de laranja fresco»: прилагательное может относиться к первому слову.
    const d = s.prev(k), q = s.prev(d);
    return d >= 0 && PREP.has(MERGED[s.w(d)]?.[0] ?? s.w(d)) && q >= 0 && s.p(q) === 'n' ? noun(q) : null;
  }
  // Через глагол-связку: «a sopa está fria», «estou cansada».
  while (k >= 0 && (s.t[k].tail || s.p(k) === 'inf')) k = s.prev(k);
  const v = s.best[k];
  if (!v || v.p !== 'v' || !(COPULA.has(v.l) || /^(sentir|tornar)$/.test(v.l))) return null;
  const sub = s.subject(k) ?? s.later(k, v);
  if (sub) {
    if (!v.who!.includes(sub.who)) return null;
    if (/^(eu|tu|nós)$/.test(sub.w)) return { w: sub.w, g: r.g!, n: r.n!, me: SUBJ[sub.w] };
    if (/^(ele|ela|eles|elas)$/.test(sub.w)) { const g: Gender = /^ela/.test(sub.w) ? 'f' : 'm'; return fits(r, { g, n: r.n }) ? { w: sub.w, g, n: r.n! } : null; }
    return noun(sub.i) ?? (s.p(sub.i) === 'name' ? { w: s.t[sub.i].raw, g: r.g!, n: r.n! } : null);
  }
  const who = v.who!;
  return who.length === 1 && who[0] !== 2 && who[0] !== 4 ? { w: WHO[who[0]], g: r.g!, n: r.n!, me: who[0] } : null;
}
function adjWhy(s: Sentence, i: number, r: Read, out: Look) {
  if (/^obrigad[oa]$/.test(s.w(i))) { out.unit = 'u01'; out.why.push('Мужчина говорит **obrigado**, женщина **obrigada**. Кому говорят, неважно.'); return; }
  const a = agree(s, i, r), w = s.w(i), why = out.why, main = r.p === 'pp' ? (r.g === 'f' ? w.replace(/as?$/, 'o') : w.replace(/s$/, '')) : r.l;
  out.unit = r.n === 'p' ? 'u11' : 'u03';
  if (r.g === 'mf') {
    why.push(r.n === 'p' ? `Множественное число${a && a.me === undefined ? `, потому что ${b(a.w)} тоже во множественном` : ''}: ${main}, ${b(w)}.` : `У слова ${b(main)} одна форма для мужского и женского рода.`);
  } else if (a?.me !== undefined) {
    why.push(r.n === 'p' ? `О нескольких людях: ${b(w)}.${r.g === 'm' ? ' Об одних женщинах было бы окончание **-as**.' : ' Так говорят об одних женщинах.'}`
      : a.me === 1 ? `Так говорят ${r.g === 'f' ? `женщине. Мужчине говорят ${b(main)}` : `мужчине. Женщине говорят ${b(main.replace(/o$/, 'a'))}`}.`
        : `Так о себе говорит ${r.g === 'f' ? `женщина. Мужчина скажет ${b(main)}` : `мужчина. Женщина скажет ${b(main.replace(/o$/, 'a'))}`}.`.replace(/(скажет \*\*)(\S+?)(\*\*)/, (_, x, y, z) => `${x}${r.g === 'm' ? femOf(r, y) : y}${z}`));
  } else if (a) why.push(`${cap(G[a.g === 'mf' ? r.g! : a.g])}, ${NUM(r.n!)}: согласуется со словом ${b(a.w)}.${r.g === 'f' && r.n === 's' ? ` С мужским словом было бы ${b(main)}.` : ''}`);
  else why.push(`${cap(G[r.g!])}, ${NUM(r.n!)}.${r.g === 'f' ? ` Мужской род: ${b(main)}.` : ''}`);
}
/** Женская форма из словаря: у português это portuguesa, а не «portuguêsa». */
const femOf = (r: Read, guess: string) => { const pair = lexicon().pair.get(r.l); return pair ?? guess; };

// ——— существительное ———
/** Люди, у которых слово одно на оба рода. */
const PEOPLE = /^(dentista|artista|turista|taxista|motorista|jornalista|eletricista|guitarrista|especialista|florista|pianista|economista|rececionista|colega|cliente|estudante|atleta|jovem|paciente|doente|gerente|intérprete|assistente|agente|polícia)$/;
function nounWhy(s: Sentence, i: number, r: Read, out: Look) {
  const l = r.l, w = s.w(i), art = r.g === 'f' ? 'a' : 'o';
  out.name = `существительное, ${r.g === 'mf' ? 'мужской или женский род' : G[r.g!]}${r.n === 'p' ? ', множественное число' : ''}`;
  if (r.n === 'p') {
    out.unit = 'u11';
    const rule = w === l ? '' : /ão$/.test(l) ? (/ões$/.test(w) ? 'У слов на -ão множественное чаще всего на **-ões**' : 'Это слово на -ão не идёт по общему правилу, форму нужно запомнить') : /m$/.test(l) ? 'Вместо -m ставим **-ns**' : /l$/.test(l) ? `Окончание -${l.slice(-2)} меняется на **-${w.slice(-(/il$/.test(l) ? 2 : 3))}**` : /[rzs]$/.test(l) ? 'После -r, -z и -s добавляем **-es**' : 'После гласной добавляем **-s**';
    out.why.push(rule && pluralOf(l) === w ? `${rule}: ${art} ${l}, ${art}s ${b(w)}.` : `Во множественном числе: ${art}s ${b(w)}.`);
    return;
  }
  out.unit = 'u03';
  if (r.g === 'mf' || PEOPLE.test(l)) { out.name = 'существительное, мужской или женский род'; out.why.push(`О мужчине **o ${l}**, о женщине **a ${l}**: слово не меняется, меняется артикль.`); return; }
  const end = l.match(/(ção|são|dade|gem)$/)?.[1];
  const rule = end && r.g === 'f' ? `Слова на -${end} женского рода` : /a$/.test(l) ? (r.g === 'f' ? 'Слова на -a обычно женские' : 'Кончается на -a, но слово мужское, его нужно запомнить') : /[^ã]o$/.test(l) ? (r.g === 'm' ? 'Слова на -o обычно мужские' : 'Кончается на -o, но слово женское, его нужно запомнить') : 'По окончанию род не угадать, учи слово с артиклем';
  out.why.push(`${rule}: ${b(`${art} ${l}`)}.`);
}

/** «слово casa женского рода»: к чему относится артикль, «мой» или «этот». */
function byHead(s: Sentence, i: number): string | null {
  const h = s.head(i);
  if (!h) return null;
  const like = MERGED[s.w(i)]?.[1] ?? s.w(i), own = ART[like] ?? POSS[like]?.slice(1) ?? DEM[like]?.slice(1);
  // Ошиблись словом: лучше промолчать, чем соврать про род.
  if (own && ((h.g !== 'mf' && h.g !== own[0]) || h.n !== own[1])) return null;
  return `слово **${h.w}** ${[h.g === 'mf' ? '' : Gr[h.g], h.n === 'p' ? 'во множественном числе' : ''].filter(Boolean).join(', ') || 'стоит в единственном числе'}`;
}

const TIME = /^(manhã|tarde|noite|horas?|dias?|semanas?|mês|meses|anos?|verão|inverno|primavera|outono|(segunda|terça|quarta|quinta|sexta)(-feira)?|sábado|domingo|janeiro|fevereiro|março|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro|natal|páscoa|fim|minutos?|século|momento|altura|meia-noite|meio-dia|véspera|feriado)$/;
const HOUR = /^(\d+|uma|duas|três|quatro|cinco|seis|sete|oito|nove|dez|onze|doze)$/;
/** Зачем здесь предлог: слово слева, которое его требует, или общий смысл. */
function prepWhy(s: Sentence, i: number, prep: string, out: Look) {
  const why = out.why, n = i + 1 < s.t.length && !s.t[i + 1].brk ? i + 1 : -1, nw = s.w(n), pw = s.w(s.prev(i)), h = s.head(i), time = TIME.test(h?.w ?? nw);
  const inf = n >= 0 && (s.p(n) === 'inf' || (CLIT.has(nw) && s.p(n + 1) === 'inf'));
  const PAIR: Record<string, string> = { saudades: 'ter saudades', falta: 'sentir falta', medo: 'ter medo', lado: 'ao lado', vez: 'em vez', cima: 'em cima', frente: 'em frente' };
  if (prep === 'a' && HOUR.test(nw) && /^(às|à)$/.test(s.w(i))) { out.unit = 'u08'; why.push('Во сколько: **às** + число, подразумевается as horas. Час один, поэтому à uma.'); return; }
  if (prep === 'de' && s.w(i) === 'das' && HOUR.test(nw)) { out.unit = 'u08'; why.push('С какого часа: **das** + число. До какого: às.'); return; }
  if (prep === 'de' && s.w(i) === 'da' && /^(manhã|tarde|noite|madrugada)$/.test(nw) && HOUR.test(pw)) { out.unit = 'u08'; why.push(`После часов: ${b(`da ${nw}`)} уточняет время суток.`); return; }
  if (prep === 'a' && nw === 'pé') { out.unit = 'u13'; why.push('Пешком: **a pé**. На транспорте через de: de carro, de metro.'); return; }
  if (prep === 'de' && /^(manhã|tarde|noite|dia|madrugada)$/.test(nw) && s.w(i) === 'de') { why.push(`О времени суток: ${b(`de ${nw}`)}.`); return; }
  if (prep === 'de' && /^(carro|autocarro|comboio|metro|avião|bicicleta|barco|táxi|elétrico|mota)$/.test(nw) && s.w(i) === 'de') { out.unit = 'u13'; why.push('На чём едем, говорят через **de**, без артикля.'); return; }
  for (let k = s.prev(i), hop = 0; k >= 0 && hop < 7; k = s.prev(k), hop++) {
    const w = s.w(k), r = s.best[k], verb = isV(r), key = verb ? r!.l : r?.l ?? w;
    if (prep === 'a' && key === 'estar' && inf) { out.unit = 'u14'; out.ru = 'часть estar a: действие прямо сейчас'; why.push('**estar a** + инфинитив: действие идёт прямо сейчас.'); return; }
    if (!time && GOV[prep]?.has(key) && !(hop && !verb) && !(key === 'ter' && !inf) && !(/^(mais|menos)$/.test(key) && !/^(\d+|um|uma|dois|duas|três|dez|vinte|cem|mil|metade)$/.test(nw)) && !(prep === 'com' && key === 'falar' && false)) {
      if (prep === 'a' && TOWHOM.has(key) && !inf) { why.push(`Предлог **a** показывает, кому: **${key} a** + человек.`); return; }
      if (/^(lembrar|esquecer|preocupar|casar|zangar|queixar|habituar|despedir|candidatar|parecer)$/.test(key) && verb) { why.push(`Так требует глагол: **${key}${key === 'parecer' ? '' : '-se'} ${prep}**.`); return; }
      why.push(verb ? `Так требует глагол: **${key} ${prep}**.${key === 'gostar' ? ' По-русски предлога нет, а здесь он нужен всегда.' : ''}` : `Это устойчивая пара: **${PAIR[w] ?? w} ${prep}**.`);
      if (key === 'gostar') out.unit = 'u10';
      if (key === 'começar') out.unit = 'u09';
      return;
    }
    if (verb && /^(v|inf)$/.test(r!.p)) {
      if (/^(ir|vir|voltar|chegar|regressar|sair|viajar|partir|subir|descer|entrar)$/.test(key) && !inf && !time && !(prep === 'de' && s.p(s.prev(i)) === 'n')) {
        if (prep === 'a') { out.unit = 'u13'; why.push(key === 'ir' || key === 'vir' ? `**${key} a**: куда, ненадолго. Надолго или домой говорят para.` : `**${key} a**: куда.`); return; }
        if (prep === 'para') { out.unit = 'u13'; why.push(`**${key} para**: куда, надолго или как конечная цель.`); return; }
        if (prep === 'de' && s.p(s.prev(i)) !== 'n') { why.push(`**${key} de**: откуда.`); return; }
        if (prep === 'por') { why.push(`**${key} por**: через какое место.`); return; }
      }
      break;
    }
  }
  out.loose = true; // дальше только общий смысл предлога
  const L = s.best[s.prev(i)];
  if (prep === 'de') {
    if (inf) why.push('После **de** глагол стоит в начальной форме.');
    else if (L?.p === 'n' || L?.p === 'name') why.push('**de** связывает два слова: чей, какой, из чего.');
    else if (/^(que|quem|onde)$/.test(nw)) why.push('Предлог стоит впереди вопросительного слова: de quem, de onde, de que.');
    else why.push('Здесь **de** вводит уточнение: о чём, от чего, какой.');
  } else if (prep === 'em') why.push(time ? '**em** отвечает на вопрос «когда».' : '**em** отвечает на вопрос «где» или «во что».');
  else if (prep === 'a') {
    if (time) { out.unit = 'u08'; why.push('**a** отвечает на вопрос «когда».'); }
    else if (inf) why.push('Предлог **a** связывает глагол с начальной формой другого глагола.');
    else if (/^(que|quem)$/.test(nw)) why.push('Предлог стоит впереди вопросительного слова: a quem, a que horas.');
    else why.push('Здесь **a** предлог, а не артикль: он показывает, куда, кому или как.');
  } else if (prep === 'para') {
    if (inf || s.best[n]?.t === 'ip') { out.ru = 'чтобы'; why.push('**para** + инфинитив: «чтобы».'); }
    else if (nw === 'que') { out.ru = 'часть para que: чтобы'; out.unit = 'u38'; why.push('**para que**: «чтобы», дальше нужен конъюнктив.'); }
    else why.push(/^(mim|ti|si|ele|ela|nós|vocês|eles|elas|quem)$/.test(nw) ? '**para** показывает, для кого.' : '**para** отвечает на вопросы «для чего», «для кого» и «куда».');
  } else if (prep === 'por') why.push(/^(dia|semana|mês|ano|hora|pessoa|noite|cento)$/.test(nw) ? `Сколько раз или за сколько: ${b(`por ${nw}`)}.` : '**por** говорит о причине, цене, пути или замене: «из-за, за, через».');
}

// ——— me, te, se, o, lhe ———
function pronWhy(s: Sentence, i: number, out: Look) {
  const w = s.w(i), tail = s.t[i].tail, why = out.why;
  let vi = i;
  if (tail) while (s.t[vi].tail) vi--; else do vi = s.next(vi); while (vi >= 0 && (CLIT.has(s.w(vi)) || /^(já|não|também|só|ainda|sempre|nunca)$/.test(s.w(vi))));
  const v = s.best[vi], l = v?.l ?? '', bare = w !== 'nos' && /^[ln][oa]s?$/.test(w) ? w.slice(1) : w;
  const self: Record<string, number> = { me: 0, te: 1, se: 2, nos: 3 };
  const same = v?.p === 'v' && w in self && (v.who!.includes(self[w]) || (w === 'se' && v.who!.includes(4)));
  const free = v?.p === 'inf' || v?.p === 'ger';
  // «Vê-se o rio», «encontra-se facilmente»: здесь se значит «можно», а не «себя».
  const things = w === 'se' && /^(ver|encontrar|ouvir|dizer|fazer|vender|falar)$/.test(l) && !/(ся|сь)(?![а-яё])/i.test(s.rus);
  const order = w === 'te' && v?.p === 'v' && v.t === 'pres' && v.who!.includes(2) && ORDER.test(s.rus);
  if (w === 'se' && (things || !(reflexive.has(l) && (same || free)))) {
    out.name = 'частица se'; out.ru = 'безличное: так делают';
    why.push(`**se** + глагол: так делают вообще, а кто именно, не говорят. ${/^(dizer|escrever|ler|pronunciar)$/.test(l) ? 'Como se diz? дословно «как говорится?».' : 'По-русски «делается» или «можно».'}`);
  } else if (w in self && ((reflexive.has(l) && (same || order || (free && w === 'se'))) || (same && w !== 'se' && v!.who!.length === 1))) {
    out.name = 'возвратная частица'; out.ru = w === 'nos' || (w === 'se' && s.ruHas('друг')) ? '-ся, себя; друг друга' : '-ся, себя'; out.unit = 'u29';
    why.push(l === 'chamar' ? `Дословно «зову себя»: **chamar-se**. Частица меняется по лицам: eu me, tu te, ele se, nós nos.` : `Это «-ся» глагола **${l}-se**. Частица меняется по лицам: eu me, tu te, ele se, nós nos.`);
  } else if (/^(o|a|os|as)$/.test(bare)) {
    out.name = 'местоимение вместо названного слова'; out.unit = 'u24';
    out.ru = { o: 'его; это', a: 'её', os: 'их', as: 'их' }[bare]!;
    why.push(`Заменяет слово ${/a/.test(bare) ? 'женского' : 'мужского'} рода${/s$/.test(bare) ? ' во множественном числе' : ''}, чтобы его не повторять. Отвечает на вопрос «кого, что».`);
    if (/^l/.test(w)) why.push(`После -r, -s и -z последняя буква глагола выпадает, а ${bare} превращается в ${b(w)}${v?.p === 'inf' ? `: ${v.l} + ${bare}` : ''}.`);
    else if (/^n/.test(w)) why.push(`После носового звука, -m или -ão, ${bare} превращается в ${b(w)}.`);
  } else {
    out.name = 'местоимение'; out.unit = 'u24';
    out.ru = ({ me: 'меня, мне', te: 'тебя, тебе', nos: 'нас, нам', vos: 'вас, вам', lhe: 'ему, ей, вам', lhes: 'им, вам' } as Record<string, string>)[w] ?? out.ru;
    why.push(/^lhes?$/.test(w) ? 'Отвечает на вопрос «кому»: **lhe** одному, **lhes** нескольким. Вежливое «вам» тоже lhe.' : `${cap(b(w))} отвечает и на «кого», и на «кому».`);
  }
  // Место частицы.
  if (tail) { why.push('Обычное место частицы после глагола, через дефис.'); return; }
  for (let k = s.prev(i), hop = 0; k >= 0 && hop < 6; hop++, k = s.prev(k)) {
    const x = s.w(k);
    if (PULL.has(x)) { why.push(`Стоит перед глаголом, потому что раньше есть слово ${b(x)}: оно тянет частицу к себе. Без него было бы после глагола, через дефис.`); return; }
    if (PREP.has(x) && s.p(vi) === 'inf') { why.push(`После предлога ${b(x)} частица стоит перед глаголом.`); return; }
  }
}

const NAMES: Record<string, string> = { e: 'союз', ou: 'союз', mas: 'союз', porque: 'союз', quando: 'союз или вопрос', como: 'союз или вопрос', onde: 'вопросительное слово', quem: 'вопросительное слово', qual: 'вопросительное слово', quais: 'вопросительное слово', quanto: 'вопросительное слово', 'não': 'отрицание', embora: 'союз', enquanto: 'союз', nunca: 'отрицание', nada: 'отрицание', 'ninguém': 'отрицание' };

/** Разбор слова номер i. ru: перевод всей фразы, он помогает выбрать значение. */
export function look(text: string, i: number, ru = ''): Look {
  const s = new Sentence(text, ru), r = s.best[i], out: Look = { word: s.t[i].raw, ru: r?.ru ?? '', name: '', why: [], also: [], read: r };
  describe(s, i, r, out);
  out.phrase = phraseAt(s, i);
  if (out.loose && out.phrase) { if (out.why.length > (out.name === 'предлог' ? 0 : 1)) out.why.pop(); out.why.push(`Входит в выражение ${b(out.phrase.pt)}, его лучше запомнить целиком.`); }
  if (r && s.w(i) !== '___') {
    for (const x of s.reads[i]) if (x.l !== r.l && x.p !== 'name' && x.ru !== r.ru && out.also.length < 2 && !out.also.some((y) => y.startsWith(`${x.l}:`))) out.also.push(`${x.l}: ${x.ru}`);
    if (r.l !== s.w(i) && /^(v|inf|pp|ger|n|a)$/.test(r.p)) out.lemma = r.l;
    if (r.p === 'v' && s.t.length > 1) out.here = inRussian(r, s.subject(i)?.who ?? r.who![0], ru, i / s.t.length);
  }
  return out;
}

/** Окончания русского глагола по лицам: я, ты, он, мы, они. */
const RU_END = [/[ую]$/, /шь$/, /[её]т$|ит$|те$/, /[её]м$|им$/, /[уюая]т$|те$/], RU_ASK = /([аяеиуюо]й|и|ь|йте|ите|ьте)$/, RU_ADJ = /(ый|ий|[внк]ой)$/;
/** Ищет в русском переводе глагол с тем же корнем и подходящим окончанием. Не нашёл наверняка, значит молчит. */
function inRussian(r: Read, who: number, ru: string, place: number): string | undefined {
  const words: string[] = ru.toLowerCase().match(/[а-яё]+/g) ?? [], past = /^(perf|imp|cond|iconj)$/.test(r.t!);
  for (const inf of r.ru.replace(/\([^)]*\)/g, '').split(/[,;]/).map((x) => x.trim())) {
    if (!/^[а-яё]+(ть|ться|ти|чь)$/.test(inf)) continue;
    const root = inf.replace(/(ть|ться|ти|чь)$/, '');
    const hits = words.map((w, at) => ({ w, off: Math.abs(at / words.length - place) })).filter(({ w }) => {
      let n = 0;
      while (n < w.length && n < root.length && w[n] === root[n]) n++;
      const bare = w.replace(/с[яь]$/, '');
      return n >= 4 && n >= root.length - 2 && bare.length <= root.length + 4 && (/ся$/.test(inf) === /с[яь]$/.test(w)) && !RU_ADJ.test(w)
        && (past ? (who > 2 || words.includes('вы') ? /ли$/ : /(л|ла|ло)$/).test(bare) : RU_END[who].test(bare) || (r.t === 'conj' && (RU_ASK.test(bare) || /(л|ла|ли)$/.test(bare))) || (r.t === 'pres' && RU_ASK.test(bare) && !/ти$/.test(bare) && who === 2));
    });
    if (hits.length) return hits.sort((a, b) => a.off - b.off)[0].w;
  }
}

function describe(s: Sentence, i: number, r: Read | undefined, out: Look) {
  const k = s.t[i], w = k.w, why = out.why, n = s.next(i), p = s.prev(i), nw = s.w(n), pw = s.w(p), text = s.text;
  if (w === '___') return;
  if (/^\d+$/.test(w)) { out.name = 'число'; return; }
  if (/^desculp(a|e|em)$/.test(w) && !(p >= 0 && (s.det(p) || /^(pedir|dar)$/.test(s.best[p]?.l ?? '')))) {
    out.name = 'просьба'; out.unit = 'u04';
    out.ru = w === 'desculpa' ? 'извини' : 'извините';
    why.push(w === 'desculpa' ? 'Так извиняются перед тем, с кем на «ты». На «вы» говорят **desculpe**.' : w === 'desculpe' ? 'Так извиняются перед тем, с кем на «вы». На «ты» говорят **desculpa**.' : 'Так извиняются перед несколькими людьми. Перед одним: **desculpe** на «вы», **desculpa** на «ты».');
    return;
  }

  // ——— частицы при глаголе ———
  if (k.tail || /^(me|te|lhe|lhes|vos)$/.test(w) || (w === 'nos' && n >= 0 && !s.head(i) && (s.has(n, 'v') || s.has(n, 'inf'))) || (/^(o|a|os|as)$/.test(w) && s.object(i))) return pronWhy(s, i, out);
  if (w === 'se') {
    const ask = /^(saber|ver|perguntar|confirmar|verificar|dizer)$/.test(s.best[p]?.l ?? '') && !s.has(n, 'inf');
    if (!(p < 0 || ask || /^(e|mas|ou|só|mesmo)$/.test(pw) || (pw === 'como' && s.t.some((_, q) => q > i && s.best[q]?.t === 'iconj')))) return pronWhy(s, i, out);
    const v = s.best.find((x, q) => q > i && (x?.p === 'v' || x?.p === 'inf')), t = v?.p === 'inf' ? 'fconj' : v?.t;
    out.name = 'союз'; out.unit = 'u39';
    out.ru = pw === 'como' ? 'часть como se: как будто' : ask ? 'ли' : 'если';
    why.push(ask ? 'В косвенном вопросе **se** значит «ли».' : pw === 'como' ? '**como se**, «как будто», требует формы на -sse.' : t === 'fconj' ? 'О возможном будущем после **se** ставят особую форму: se tiver, se for.' : t === 'iconj' ? 'О том, чего нет на самом деле, после **se** ставят форму на -sse: «если бы».' : 'О том, что бывает обычно, после **se** говорят в настоящем времени.');
    return;
  }

  // ——— артикли ———
  if (w in ART && !(w === 'a' && s.prepA(i))) {
    const def = /^(o|a|os|as)$/.test(w), [g, num] = ART[w], h = byHead(s, i), name = n >= 0 && s.p(n) === 'name';
    if (w === 'o' && nw === 'que') { out.name = 'часть o que'; out.ru = 'o que: что'; why.push(/\?/.test(text) ? 'В вопросе «что?» говорят **o que**.' : '**o que** значит «то, что».'); return; }
    if (w === 'um' && nw === 'pouco') { out.name = 'часть um pouco'; out.ru = 'um pouco: немного'; why.push('**um pouco** не меняется. Перед существительным добавляют de: um pouco de sal.'); return; }
    if (!def && num === 's' && !h && !name) { out.name = 'числительное'; out.ru = g === 'm' ? 'один' : 'одна'; out.unit = 'u06'; why.push('Единица меняется по роду: **um** и **uma**.'); return; }
    out.name = `${def ? 'определённый' : 'неопределённый'} артикль`;
    out.ru = def ? 'артикль, отдельно не переводится' : num === 's' ? 'артикль: один, какой-то' : 'несколько, какие-то';
    if (name) { out.unit = 'u02'; why.push(/^имя/.test(s.best[n]!.ru) ? 'Перед именами людей в Португалии ставят артикль: o к мужчине, a к женщине.' : `С этим названием говорят артикль: ${b(`${w} ${s.t[n].raw}`)}.`); return; }
    why.push(h ? `${cap(b(w))}, потому что ${h}.` : `${cap(G[g])}, ${NUM(num)}.`);
    if (def && nw in POSS) { out.unit = 'u05'; why.push('Перед «мой», «твой», «наш» в Португалии ставят артикль.'); }
    else { out.unit = 'u03'; why.push(def ? 'Определённый артикль: понятно, о чём речь.' : num === 's' ? 'Неопределённый артикль: какой-то один, о нём говорят впервые.' : 'Во множественном числе значит «несколько».'); }
    return;
  }

  // ——— предлог, слитый со следующим словом ———
  if (w in MERGED) {
    const [pre, rest] = MERGED[w];
    out.name = `${pre} + ${rest}`;
    if (w === 'daqui') { out.ru = nw === 'a' ? 'daqui a: через (сколько времени)' : 'отсюда'; why.push('**daqui** = de + aqui.'); return; }
    if (/^d[ea]l[ea]s?$/.test(w)) {
      why.push(`${cap(b(w))} = de + ${rest}.`);
      if (p >= 0 && /^(n|a|pp)$/.test(s.p(p) ?? '') && !GOV.de.has(pw)) { out.ru = ({ dele: 'его', dela: 'её', deles: 'их', delas: 'их' } as Record<string, string>)[w]; out.unit = 'u05'; why.push('Ставится после предмета и согласуется с хозяином, а не с предметом.'); } else prepWhy(s, i, 'de', out);
      return;
    }
    if (w === 'do' && nw === 'que') { out.ru = 'часть do que'; out.unit = 'u23'; why.push(/\?/.test(s.rest(i)) && p < 0 ? '**do que** = de + o que: предлог de требует глагол.' : 'В сравнении: mais… **do que**, «больше… чем».'); return; }
    const h = byHead(s, i), name = n >= 0 && s.p(n) === 'name';
    why.push(`${cap(b(w))} = ${pre} + ${rest}.${h ? ` Здесь ${b(rest)}, потому что ${h}.` : name ? (/^имя/.test(s.best[n]!.ru) ? ' Перед именами людей ставят артикль.' : ` С этим названием говорят артикль: ${rest} ${s.t[n].raw}.`) : ''}`);
    prepWhy(s, i, pre, out);
    out.unit ??= rest === 'um' || rest === 'uma' ? 'u09' : rest in DEM || /^(isto|isso|aquilo)$/.test(rest) ? 'u23' : 'u07';
    return;
  }

  // ——— предлоги ———
  if (PREP.has(w) && r?.p === 'x') {
    out.name = 'предлог';
    if (w === 'a') out.ru = 'в, к, на';
    prepWhy(s, i, w, out);
    if (w === 'com' && !why.length) { out.unit = 'u15'; why.push('«Со мной, с тобой, с нами» пишутся слитно: comigo, contigo, connosco.'); }
    return;
  }

  // ——— местоимения ———
  if (/^(mim|ti|si)$/.test(w)) { out.name = 'местоимение после предлога'; why.push(`После предлога${PREP.has(pw) ? ` ${b(pw)}` : ''} ${({ mim: 'eu превращается в **mim**', ti: 'tu превращается в **ti**', si: 'о себе или вежливо о собеседнике говорят **si**' } as Record<string, string>)[w]}.`); return; }
  if (/^(comigo|contigo|connosco|convosco)$/.test(w)) { out.name = 'местоимение'; out.unit = 'u15'; why.push(`**com** + ${({ comigo: 'eu', contigo: 'tu', connosco: 'nós', convosco: 'vocês' } as Record<string, string>)[w]} сливаются в одно слово.`); return; }
  if (/^(eu|tu|ele|ela|você|nós|eles|elas|vocês)$/.test(w)) {
    out.name = 'местоимение'; out.unit = /^você/.test(w) ? 'u04' : 'u02';
    why.push(PREP.has(pw) && !(pw === 'a' && false) ? `После предлога ${b(pw)} ${b(w)} не меняется. Меняются только eu и tu: mim, ti.`
      : w === 'você' ? 'Вежливое обращение, глагол при нём в форме ele. В Португалии это слово чаще просто опускают.' : w === 'vocês' ? '«Вы» о нескольких людях. Глагол при нём в форме eles.'
        : /^(eu|tu|nós)$/.test(w) ? 'Его обычно опускают: лицо видно по глаголу. Говорят, когда важно, кто именно.' : 'Показывает, кто действует. Если и так понятно, его опускают.');
    return;
  }
  if (w in POSS) {
    const [who, g, num] = POSS[w], h = byHead(s, i);
    out.name = 'притяжательное слово'; out.unit = who ? 'u05' : 'u21';
    why.push(h ? `Согласуется с вещью, а не с хозяином: ${b(w)}, потому что ${h}.` : `${cap(G[g])}, ${NUM(num)}: согласуется с вещью, а не с хозяином.`);
    if (!who) why.push(`${cap(b(w))} чаще значит «ваш». О нём и о ней обычно говорят dele, dela.`);
    return;
  }
  if (w in DEM || /^(isto|isso|aquilo)$/.test(w)) {
    const far = w in DEM ? DEM[w][0] : { isto: 0, isso: 1, aquilo: 2 }[w]!, h = w in DEM ? byHead(s, i) : null;
    out.name = 'указательное слово'; out.unit = 'u23';
    why.push(['То, что рядом со мной.', 'То, что рядом с тобой или о чём уже сказали.', 'То, что далеко от нас обоих.'][far]);
    why.push(w in DEM ? (h ? `${cap(b(w))}, потому что ${h}.` : `${cap(G[DEM[w][1]])}, ${NUM(DEM[w][2])}.`) : 'Форма не меняется: так говорят о вещи, которую не называют.');
    return;
  }
  if (w === 'que') return queWhy(s, i, out);

  // ——— сколько ———
  if (/^(muito|pouco|tanto|bastante|demasiado)$/.test(w)) {
    const nr = s.best[n], noun = nr?.p === 'n';
    out.name = noun ? 'количественное слово' : 'наречие';
    if (w === 'muito') out.ru = noun ? 'много' : /^(a|adv|pp|x)$/.test(nr?.p ?? '') ? 'очень' : 'очень, много';
    why.push(noun ? `Перед существительным согласуется с ним: здесь со словом ${b(nw)}.` : `При глаголе, прилагательном и наречии ${b(w)} не меняется.${w === 'bastante' ? '' : ` Меняется только перед существительным: ${w === 'muito' ? 'muita fome, muitos dias' : w === 'pouco' ? 'pouca gente, poucos dias' : `${w.replace(/o$/, 'a')}, ${w}s`}.`}`);
    return;
  }
  if (/^(dois|duas)$/.test(w)) { const h = s.head(i); out.name = 'числительное'; out.unit = 'u06'; why.push(`1 и 2 меняются по роду: um, uma, dois, duas.${h && h.g !== 'mf' ? ` Слово **${h.w}** ${Gr[h.g]}, поэтому ${b(w)}.` : ''}`); return; }
  if (r?.p !== 'v' && QUANT.has(w) && /(o|a|os|as|m|ns|ma|mas)$/.test(w) && !/^(quatro|cinco|oito|mesmo|cada|meio|meia)$/.test(w)) {
    const h = s.head(i), female = /(a|as)$/.test(w), many = /s$/.test(w);
    out.name = 'определяющее слово';
    if (h && (h.g === 'mf' || (h.g === 'f') === female) && (h.n === 'p') === many) { out.unit = 'u03'; why.push(`Согласуется со словом ${b(h.w)}: ${Gr[h.g === 'mf' ? (female ? 'f' : 'm') : h.g]}, ${NUM(h.n)}.`); }
    if (/^tod[oa]s$/.test(w) && /^(os|as)$/.test(nw)) why.push('После **todos** и **todas** нужен артикль: todos os dias.');
    if (/^(algum|nenhum)/.test(w) && w.startsWith('nenhum')) why.push('Перед глаголом при этом обычно есть ещё и **não**.');
    return;
  }

  if (!r) { out.name = /^\p{Lu}/u.test(k.raw) ? 'имя или название' : ''; return; }
  switch (r.p) {
    case 'v': {
      out.name = `глагол, ${TENSE_RU[r.t!]}`;
      const sub = s.subject(i) ?? s.later(i, r), self = ruWord(s.rus, 'я|мне|меня') && !ruWord(s.rus, 'он|она');
      const who = r.who!.length === 1 ? r.who![0] : sub && r.who!.includes(sub.who) ? sub.who : r.who!.includes(0) && self ? 0 : r.who!.includes(2) ? 2 : r.who![0];
      if (r.t !== 'iconj') out.verb = { inf: r.l, tense: r.t as Tense, ...(w === 'há' ? {} : { who }) };
      return verbWhy(s, i, r, out);
    }
    case 'inf': out.verb = { inf: r.l, tense: 'pres' }; return infWhy(s, i, r, out);
    case 'ger': out.name = 'глагол, форма на -ndo'; out.unit = 'u14'; out.verb = { inf: r.l, tense: 'pres' }; why.push('Значит «делая». О том, что происходит прямо сейчас, в Португалии говорят иначе: estar a + инфинитив.'); return;
    case 'pp': {
      out.name = 'причастие'; out.verb = { inf: r.l, tense: 'perf' };
      let q = p; while (q >= 0 && SKIP.has(s.w(q))) q = s.prev(q);
      const aux = isV(s.best[q]) ? s.best[q]!.l : '';
      if (aux === 'ter' || aux === 'haver') why.push(`После **ter** причастие не меняется: всегда ${b(w)}.`);
      else { why.push(aux === 'ser' ? '**ser** + причастие: действие, которое с предметом совершили.' : aux === 'estar' || aux === 'ficar' ? `**${aux}** + причастие: результат, каким что-то стало.` : 'Причастие отвечает на вопрос «какой, что с ним сделали».'); adjWhy(s, i, r, out); }
      out.unit = 'u30';
      const main = r.g === 'f' ? w.replace(/as?$/, 'o') : w.replace(/s$/, '');
      why.push(/([aií]do)$/.test(main) ? `Как получается: ${r.l}, ${b(main)}.` : `Причастие неправильное, его нужно запомнить: ${r.l}, ${b(main)}.`);
      return;
    }
    case 'a': out.name = 'прилагательное'; return adjWhy(s, i, r, out);
    case 'n': return nounWhy(s, i, r, out);
    case 'adv':
      out.name = 'наречие';
      if (/mente$/.test(w)) why.push('Прилагательное в женском роде + **-mente**. Не меняется.');
      else if (/^(mais|menos)$/.test(w) && s.t.slice(i + 1).some((x) => x.w === 'que')) { out.unit = 'u23'; why.push(`Сравнение: ${b(w)}… do que, «${w === 'mais' ? 'больше' : 'меньше'}… чем».`); }
      else if (w === 'mais' && /^(o|a|os|as)$/.test(pw)) { out.unit = 'u23'; out.ru = 'самый'; why.push('Артикль + **mais** + прилагательное: «самый».'); }
      return;
    case 'name': out.name = /^имя/.test(r.ru) ? 'имя' : 'название'; return;
    default:
      out.name = NAMES[w] ?? '';
      if (w === 'não') { out.unit = 'u02'; why.push('Отрицание стоит прямо перед глаголом. Между ними могут встать только me, te, se и другие частицы.'); }
      else if (/^(nunca|ninguém|nada)$/.test(w) && s.t.length > 2 && !/^(de|por)$/.test(pw)) { out.unit = 'u09'; why.push(s.before(i).split(' ').includes('não') ? `После глагола ${b(w)} требует ещё и **não** перед глаголом.` : s.t.slice(i + 1).some((_, q) => s.p(i + 1 + q) === 'v') ? `Перед глаголом ${b(w)} само даёт отрицание, não не нужно.` : `Перед глаголом ${b(w)} обходится без não, после глагола не обходится.`); }
  }
}

function queWhy(s: Sentence, i: number, out: Look) {
  const n = s.next(i), p = s.prev(i), pw = s.w(p), L = s.best[p], why = out.why, asks = /\?/.test(s.rest(i));
  out.name = 'союз или вопросительное слово';
  const after = s.best.findIndex((x, q) => q > i && x?.p === 'v'), wish = after > 0 && /^i?conj$/.test(s.best[after]!.t!) ? s.wish(after) : null;
  const comma = p < 0 && i > 0 && /,\s*$/.test(s.text.slice(0, s.t[i].at));
  if (comma && !asks && !wish) {
    if (/!/.test(s.rest(i)) || !/^(n|name)$/.test(s.p(i - 1) ?? '')) { out.ru = 'что; ведь'; why.push('Связывает две части фразы, иногда со значением «ведь, потому что».'); }
    else { out.ru = 'который'; out.unit = 'u37'; why.push('**que** значит «который» и не меняется ни по роду, ни по числу.'); }
  }
  else if (pw === 'é' && (asks || /(^| )(quem|onde|como|quando|porque|que|quanto|qual)( \S+)? é$/.test(s.before(i)))) { out.ru = 'часть é que'; why.push('**é que** усиливает вопрос и не переводится: Onde é que moras? значит то же, что Onde moras?'); }
  else if (pw === 'do' && asks && s.prev(p) < 0) { out.ru = 'do que: чего, что'; why.push('**do que** = de + o que. Предлог de требует глагол, а в вопросе он выходит вперёд.'); }
  else if (/^(no|ao|pelo|na|do)$/.test(pw) && !/(^| )(mais|menos|melhor|pior|maior|menor|antes|outro|outra)( |$)/.test(s.before(i))) { out.ru = 'то, что'; why.push(`**${pw} que** = ${MERGED[pw][0]} + o que, «то, что».`); }
  else if (pw === 'do' || /(^| )(mais|menos|melhor|pior|maior|menor)( \S+){0,2}$/.test(s.before(i))) { out.ru = 'чем'; out.unit = 'u23'; why.push('В сравнении: mais… **do que**, «больше… чем».'); }
  else if (pw === 'o') { out.ru = 'o que: что'; why.push(asks ? 'В вопросе «что?» говорят **o que**.' : '**o que** значит «то, что».'); }
  else if (L?.l === 'ter' && n >= 0 && s.p(n) === 'inf') { out.ru = 'часть ter que'; out.unit = 'u15'; why.push('**ter que** + инфинитив: «быть должным», то же, что ter de.'); }
  else if (wish && (p < 0 || wish.by.toLowerCase().endsWith('que'))) { out.ru = p < 0 ? 'пусть' : 'чтобы, что'; out.unit = 'u38'; why.push(p < 0 ? '**Que** + конъюнктив: пожелание, «пусть».' : `**${wish.by.toLowerCase()}** требует после себя конъюнктива.`); }
  else if (p < 0 && !asks) { out.ru = 'какой! как!'; why.push('**Que** + слово в восклицании: «какой…!», «как…!».'); }
  else if (p < 0 || (/^(a|de|em|por|para|com)$/.test(pw) && asks)) { out.ru = 'что, какой'; why.push('В вопросе перед существительным **que** значит «какой».'); }
  else if (/^(assim|logo|antes|depois|até|desde|para|sem|já|mesmo|ainda)$/.test(pw) || (pw === 'sempre' && s.prev(p) < 0)) { out.ru = `часть выражения ${pw} que`; why.push(`Вместе с предыдущим словом: ${b(`${pw} que`)}.`); }
  else if (L?.p === 'n' || L?.p === 'name' || /^(aquele|aquela|aquilo|aqueles|aquelas|tudo|quem|alguém|de|em|com|a)$/.test(pw)) { out.ru = 'который'; out.unit = 'u37'; why.push('**que** значит «который» и не меняется ни по роду, ни по числу.'); }
  else { out.ru = 'что'; out.unit = 'u28'; why.push('Связывает две части фразы: «думаю, что…». Запятая не нужна, и пропускать **que** нельзя.'); }
}

/** Выражение, частью которого стало слово: «de repente», «dar uma volta». */
function phraseAt(s: Sentence, i: number): Look['phrase'] {
  const same = (k: number, p: string) => {
    const w = s.w(k);
    return w === p || (w in MERGED && MERGED[w][0] === p) || (/([aei]|p[oô])r$/.test(p) && s.reads[k].some((r) => r.l === p && isV(r)));
  };
  let best: { pt: string; ru: string; toks: string[] } | undefined;
  for (const f of lexicon().phrases) {
    if (f.toks.length < 2 || (best && f.toks.length <= best.toks.length)) continue;
    for (let at = Math.max(0, i - f.toks.length + 1); at <= i && at + f.toks.length <= s.t.length; at++) {
      if (f.toks.every((p, d) => same(at + d, p) && (!d || !s.t[at + d].brk))) { best = f; break; }
    }
  }
  return best && { pt: best.pt, ru: best.ru };
}
