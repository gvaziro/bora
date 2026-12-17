// Переводит фразы курса в фонемы для голоса F07. Вызывается из build-audio.py:
//   node scripts/voice-text.cjs <папка docs из github.com/joseruimemory/tiny-voca-ptpt> < audio-list.json > phones.json
// Произношение считает pronuncia.js из того проекта (Apache 2.0), здесь только поправки для слов курса.
const fs = require('node:fs'), path = require('node:path');
const D = path.resolve(process.argv[2]);
let P = require(path.join(D, 'pronuncia.js')); if (!P.fichas) P = globalThis.PronunciaPT;
let S = require(path.join(D, 'subida.js')); if (!S.simNao) S = globalThis.SubidaPT;
const read = (f) => fs.readFileSync(f, 'utf8').replace(/\r/g, ''), asset = (n) => read(path.join(D, 'assets', n));
const items = JSON.parse(fs.readFileSync(0, 'utf8'));

// Глагол или существительное: eu jogo (ɔ), но o jogo (o). Сами по себе эти слова читаем закрыто, после eu и в начале фразы открыто.
const PAIRS = new Set(['começo', 'choro', 'jogo', 'almoço']);
const forms = items.filter((x) => x.v === 'ɛ' || x.v === 'ɔ').map((x) => x.text.split(' ').at(-1)).filter((w) => !PAIRS.has(w));
P.definirAbertas([asset('abertas.txt'), read(path.join(__dirname, 'abertas.txt')), ...forms].join('\n'));
P.definirTabelas({ pronunciadas: asset('pronunciadas.txt'), brpt: asset('br-pt.tsv'), trema: asset('trema.tsv'), ao90: asset('ao90.tsv'), acentos: asset('ao90-acentos.tsv') });

// Слова, которые проще записать так, как они звучат.
const SAY = {
  MB: 'eme bê', RTP: 'erre tê pê', SNS: 'esse ene esse', IRS: 'i erre esse', T0: 'tê zero', T1: 'tê um', T2: 'tê dois', A2: 'á dois', XVI: 'dezasseis', Way: 'uei', Play: 'plei',
  'raio-X': 'raio xis', 't-shirt': 'ti-chârte', 'e-mail': 'imeile', online: 'onláine', site: 'saite', mousse: 'musse', Elvis: 'Élvis', Frankfurt: 'Fráncfurte', pizza: 'pitza', couvert: 'cuvér',
  'Exmo.': 'Excelentíssimo', 'exmo.': 'excelentíssimo', 'Exma.': 'Excelentíssima', 'Exmos.': 'Excelentíssimos', porque: 'púrque', Porque: 'Púrque', Pedro: 'Pêdro', perca: 'pêrca', noites: 'nôites', humor: 'humôr',
};
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const SAY_RE = new RegExp(`(?<![\\p{L}\\d-])(${Object.keys(SAY).sort((a, b) => b.length - a.length).map(esc).join('|')})(?![\\p{L}\\d-])`, 'gu');
const VERB_RE = /(^|\beu |(?:Sim|sim), |mente )(come[çc]o|choro|jogo|almoço)(?= |[.!?]?$)/giu;
const open = (w) => w.replace(/e(?=ço)/, 'é').replace(/o(?=(ço|ro|go)$)/, 'ó');
// Безударные гласные, которые голос иначе произносит слишком закрыто: проверено по формантам готовых записей.
const SOUND = [[/^ul(?=ˈa$)/, 'ɔl'], [/^ut(?=ˈɛl$)/, 'ɔt'], [/^vus(?=ˈe)/, 'vɔs'], [/^sɐw(?=dˈa)/, 'saw']];

function prepare(text) {
  let t = text.replace(/[«»“”"]/g, '').replace(/…(?=[?!])/g, '').replace(/…(?= \p{Ll})/gu, ',').replace(/…/g, '.').replace(/ — /g, ' ').trim();
  t = t.replace(SAY_RE, (w) => SAY[w]);
  t = t.replace(VERB_RE, (m, before, w) => (before || /\s/.test(t) ? before + open(w) : m));
  return /[.!?]$/.test(t) ? t : `${t}.`;
}
function phones(text) {
  const f = P.fichas(text); if (!f) return null;
  const id = new Map(P.SIMBOLOS.map((s, i) => [s, i])), sound = new Set([...P.CONSOANTES, ...P.VOGAIS]);
  const sy = [...f.simbolos];
  for (let a = 0; a < sy.length; a++) {
    if (!sound.has(sy[a])) continue;
    let b = a; while (sound.has(sy[b])) b++;
    const word = sy.slice(a, b).map((s, i) => (f.acento[a + i] ? 'ˈ' : '') + s).join('');
    for (const [re, to] of SOUND) if (re.test(word)) [...to].forEach((c, i) => { sy[a + i] = c; });
    a = b;
  }
  return { ids: sy.map((s) => id.get(s)), stress: f.acento, unknown: f.desconhecidos, ph: sy.map((s, i) => (f.acento[i] ? 'ˈ' : '') + s).join('').replaceAll('<sp>', ' ').replace(/<.os>/g, '') };
}
const out = items.map((x) => ({
  key: x.key, text: x.text,
  // Каждое предложение голос читает отдельно, поэтому интонация вопроса не переползает на соседнее.
  parts: prepare(x.text).split(/(?<=[.!?])\s+/).filter((s) => /\p{L}/u.test(s)).map((s) => ({ ...phones(s), rise: !!S.simNao(s.replace(/púrque/gi, 'Porque')) })),
}));
for (const x of out) { if (!x.parts.length || x.parts.some((q) => !q.ids || q.ids.includes(undefined) || q.unknown.length)) throw new Error(`Не разобрать: ${x.text}`); }
process.stdout.write(JSON.stringify(out));
