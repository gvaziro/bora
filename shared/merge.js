// Состояние ученика и его слияние. Код общий для браузера и сервера:
// два устройства могут заниматься без сети, а потом сойтись без потерь.

/** @returns {import('../src/lib/types').Progress} */
export function emptyState() {
  return {
    v: 1,
    epoch: 0,
    cards: {},
    lessons: {},
    days: {},
    skipped: {},
    ach: {},
    own: {},
    hearts: { n: 5, t: 0 },
    ledger: {},
    quest: { day: '', ids: [] },
    settings: { t: 0, goalMin: 15, hearts: true, speak: true, altVoice: true, sounds: true, theme: 'auto', onboarded: false, color: 'rosa', wear: {}, quick: false, haptic: true },
  };
}

const stable = (x) => Array.isArray(x)
  ? `[${x.map(stable).join(',')}]`
  : x && typeof x === 'object'
    ? `{${Object.keys(x).sort().map((k) => `${JSON.stringify(k)}:${stable(x[k])}`).join(',')}}`
    : JSON.stringify(x);

const later = (a, b, key) => {
  if (!a) return b;
  if (!b) return a;
  const delta = (b[key] || 0) - (a[key] || 0);
  return delta > 0 || (delta === 0 && stable(b) > stable(a)) ? b : a;
};

function mergeMap(a = {}, b = {}, pick) {
  const out = { ...a };
  for (const k of Object.keys(b)) out[k] = k in out ? pick(out[k], b[k]) : b[k];
  return out;
}

const maxFields = (a, b) => {
  const out = { ...a };
  for (const k of Object.keys(b)) out[k] = Math.max(out[k] || 0, b[k] || 0);
  return out;
};

/** Слияние коммутативно и идемпотентно: порядок и повторы не важны. */
export function mergeState(a, b) {
  if (!a) return b;
  if (!b) return a;
  if (a.epoch !== b.epoch) return a.epoch > b.epoch ? a : b; // сброс прогресса побеждает
  return {
    v: 1,
    epoch: a.epoch,
    cards: mergeMap(a.cards, b.cards, (x, y) => later(x, y, 'lr')),
    lessons: mergeMap(a.lessons, b.lessons, (x, y) => ({
      n: Math.max(x.n, y.n),
      best: Math.max(x.best, y.best),
      t: Math.min(x.t, y.t),
    })),
    // Каждый день хранится отдельно по устройствам, поэтому минуты и очки не задваиваются.
    days: mergeMap(a.days, b.days, (x, y) => mergeMap(x, y, maxFields)),
    skipped: mergeMap(a.skipped, b.skipped, Math.min),
    ach: mergeMap(a.ach, b.ach, Math.min),
    // Удалённое слово остаётся пометкой, иначе оно вернулось бы с другого устройства.
    own: mergeMap(a.own, b.own, (x, y) => later(x, y, 't')),
    hearts: later(a.hearts, b.hearts, 't'),
    ledger: mergeMap(a.ledger, b.ledger, Math.max),
    // Задания дня: берём более поздний день, а при споре устройств любой, но всегда один и тот же список.
    quest: [a.quest, b.quest].filter(Boolean).sort((x, y) => (JSON.stringify([x.day, x.ids]) < JSON.stringify([y.day, y.ids]) ? 1 : -1))[0] ?? { day: '', ids: [] },
    settings: later(a.settings, b.settings, 't'),
  };
}

const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x);

/** Проверка формы данных перед сохранением на сервере. */
export function validState(s) {
  if (!isObj(s) || s.v !== 1 || !Number.isInteger(s.epoch) || s.epoch < 0) return false;
  if (!['cards', 'lessons', 'days', 'skipped', 'ach', 'hearts', 'settings'].every((k) => isObj(s[k]))) return false;
  const num = (x) => typeof x === 'number' && Number.isFinite(x);
  const text = (x, max) => typeof x === 'string' && x.length <= max;
  return Object.values(s.cards).every((c) => isObj(c) && num(c.lr) && num(c.due) && num(c.s) && num(c.d))
    && Object.values(s.lessons).every((l) => isObj(l) && num(l.n) && num(l.best) && num(l.t))
    && Object.entries(s.days).every(([d, v]) => /^\d{4}-\d\d-\d\d$/.test(d) && isObj(v) && Object.values(v).every((x) => isObj(x) && Object.values(x).every(num)))
    && num(s.hearts.n) && num(s.hearts.t)
    // Этих полей нет в состояниях, сохранённых до появления зёрен и заданий.
    && (s.ledger === undefined || (isObj(s.ledger) && Object.entries(s.ledger).every(([k, v]) => k.length <= 60 && num(v))))
    && (s.quest === undefined || (isObj(s.quest) && text(s.quest.day, 10) && Array.isArray(s.quest.ids) && s.quest.ids.length <= 5 && s.quest.ids.every((x) => text(x, 20))))
    // Поля own нет в состояниях, сохранённых до появления «Моих слов».
    && (s.own === undefined || (isObj(s.own) && Object.values(s.own).every((o) => isObj(o) && num(o.t) && text(o.pt, 120) && text(o.ru, 200) && (o.ctx === undefined || text(o.ctx, 400)))));
}
