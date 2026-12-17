import type { ComponentChildren } from 'preact';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { fx } from '../lib/audio';
import { course } from '../lib/course';
import { buy, deal, DEALS, grains, ITEMS, km, makeDeal, outfit, owned, QUEST_GIFT, quests, STAKE, stopsAt, trip, wear, type Item } from '../lib/game';
import { dayKey, getProgress, streak, useStore } from '../lib/store';
import type { Slot, Stop } from '../lib/types';
import { Flame, Galo, Grain, Icon } from './art';
import { days, Dialog, plural, Say, toast } from './common';
import { Scene } from './scenes';

export const grainsN = (n: number) => `${n} ${plural(n, 'зерно', 'зерна', 'зёрен')}`;

/** Петух в том, что на нём сейчас надето. */
export function Rooster({ mood, size }: { mood?: 'ok' | 'happy' | 'sad'; size?: number }) {
  const { p } = useStore();
  return <Galo mood={mood} size={size} wear={outfit(p)} />;
}

export const Bar = ({ value, label }: { value: number; label?: string }) => <div class="bar" role="img" aria-label={label}><i style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%` }} /></div>;

// ——— задания дня ———
export function QuestRow({ q }: { q: ReturnType<typeof quests>[number] }) {
  return <div class={`quest ${q.done ? 'done' : ''}`}><span class="quest-icon"><Icon name={q.done ? 'check' : q.icon} size={20} /></span>
    <span class="quest-text"><b>{q.title}</b><Bar value={q.have / q.goal} label={`${q.have} из ${q.goal}`} /></span>
    <span class="quest-end">{q.done ? <span class="gain">+{QUEST_GIFT}<Grain size={16} /></span> : `${q.have}/${q.goal}`}</span></div>;
}
// ——— дорога домой ———
export function TripStrip({ onOpen }: { onOpen: () => void }) {
  const { p } = useStore();
  const t = trip(km(p));
  return <button type="button" class="trip-strip" onClick={onOpen}>
    <span class="thumb"><Scene name={(t.next ?? t.at).scene} /></span>
    <span class="quest-text"><b>{t.next ? `${t.next.ru}: ещё ${t.left} км` : 'Вся Португалия пройдена!'}</b><Bar value={t.part} label={`Пройдено ${Math.round(t.part * 100)}%`} /></span>
    <Icon name="back" size={18} /></button>;
}

export function Postcard({ stop }: { stop: Stop }) {
  return <article class="postcard"><Scene name={stop.scene} />
    <div class="postcard-in"><div class="row between"><h3><span lang="pt-PT">{stop.name}</span> <small class="muted">{stop.ru}</small></h3><Say text={stop.name} /></div>
      <div class="row quote"><Say text={stop.pt} /><span><span lang="pt-PT">{stop.pt}</span><br /><small class="muted">{stop.tr}</small></span></div>
      <p class="small">{stop.fact}</p></div></article>;
}

export function TripPage({ onExit }: { onExit: () => void }) {
  const { p } = useStore();
  const [open, setOpen] = useState<Stop | null>(null);
  const n = km(p), t = trip(n), got = stopsAt(n).length;
  return <div class="page"><button type="button" class="back" onClick={onExit}><Icon name="back" /> Назад</button>
    <h1>Дорога домой</h1>
    <p class="muted">Петух возвращается в Барселуш, а ты ведёшь его туда занятиями. Каждый урок прибавляет километры, в каждом новом месте ждёт открытка и 10 зёрен.</p>
    <section class="block"><div class="row between wide"><b>Пройдено {n} км</b><span class="muted">{got} из {course.trip.length}</span></div><Bar value={t.part} />
      {t.next && <p class="small muted">Следующая остановка: {t.next.ru}, ещё {t.left} км.</p>}</section>
    <div class="album">{course.trip.map((s) => {
      const here = s.km <= n;
      return <button type="button" key={s.id} class={here ? '' : 'far'} onClick={() => (here ? setOpen(s) : toast(`${s.ru}: ещё ${s.km - n} км`))}>
        <Scene name={s.scene} /><b lang="pt-PT">{s.name}</b><small>{here ? s.ru : `ещё ${s.km - n} км`}</small></button>;
    })}</div>
    {open && <Dialog label={open.ru} onClose={() => setOpen(null)}><Postcard stop={open} /><form method="dialog"><button class="btn primary wide">Закрыть</button></form></Dialog>}
  </div>;
}

// ——— гардероб ———
const SLOTS: [Slot, string][] = [['head', 'На голову'], ['eyes', 'Очки'], ['neck', 'На шею'], ['wing', 'В крыло']];
export function Wardrobe({ onExit }: { onExit: () => void }) {
  const { p } = useStore();
  const [tryOn, setTryOn] = useState<Item | null>(null);
  const have = grains(p), on = outfit(p);
  const shown = tryOn ? [...on.filter((id) => ITEMS.find((x) => x.id === id)!.slot !== tryOn.slot), tryOn.id] : on;
  const tap = (x: Item) => { if (owned(p, x.id)) { setTryOn(null); wear(x); } else setTryOn(tryOn === x ? null : x); };
  const take = () => { if (tryOn && buy(tryOn)) { if (p.settings.sounds) fx.coin(); toast(`Теперь это твоё: ${tryOn.pt}`); setTryOn(null); } };
  return <div class="page wardrobe"><button type="button" class="back" onClick={onExit}><Icon name="back" /> Назад</button>
    <div class="row between"><h1>Гардероб</h1><span class="purse"><Grain /> {have}</span></div>
    <div class="mirror"><Galo size={190} mood={tryOn ? 'happy' : 'ok'} wear={shown} />
      {tryOn && <div class="col wide"><p class="center-text"><b lang="pt-PT">{tryOn.pt}</b><br /><span class="muted">{tryOn.ru}</span></p>
        <button type="button" class="btn primary wide" disabled={have < tryOn.cost} onClick={take}>{have < tryOn.cost ? `Не хватает: ${grainsN(tryOn.cost - have)}` : <>Купить за {tryOn.cost} <Grain size={18} /></>}</button></div>}</div>
    {SLOTS.map(([slot, title]) => <section key={slot} class="pack-group"><h2>{title}</h2><div class="shelf">{ITEMS.filter((x) => x.slot === slot).map((x) => {
      const mine = owned(p, x.id), worn = on.includes(x.id);
      return <button type="button" key={x.id} class={`${worn ? 'worn' : ''} ${tryOn === x ? 'trying' : ''}`} aria-pressed={worn} onClick={() => tap(x)}>
        <Galo size={84} wear={[x.id]} /><b lang="pt-PT">{x.pt}</b><small>{x.ru}</small><span class="price">{worn ? 'Надето' : mine ? 'Надеть' : <>{x.cost} <Grain size={15} /></>}</span></button>;
    })}</div></section>)}
    <p class="muted small">Зёрна дают за уроки, задания дня, награды и новые остановки в пути.</p>
  </div>;
}

// ——— серия ———
export function Week({ pop }: { pop?: boolean }) {
  const { p } = useStore();
  const s = streak(p), now = new Date(); now.setHours(12, 0, 0, 0);
  const start = new Date(now); start.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  return <ol class="week">{['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map((name, i) => {
    const d = new Date(start); d.setDate(start.getDate() + i);
    const k = dayKey(+d), today = k === dayKey(), done = Object.values(p.days[k] ?? {}).some((x) => (x.lessons || 0) + (x.reviews || 0) > 0);
    return <li key={name} class={`${done ? 'on' : s.frozen.has(k) ? 'ice' : ''} ${today ? 'now' : ''} ${pop && today ? 'pop' : ''}`}><i>{done && <Icon name="check" size={16} />}</i><small>{name}</small></li>;
  })}</ol>;
}
export function StreakDialog({ onClose }: { onClose: () => void }) {
  const { p } = useStore();
  const s = streak(p), b = deal(p), have = grains(p);
  return <Dialog label="Серия" onClose={onClose}>
    <div class="row"><Flame on={s.today} /><h2>{s.rescue ? `Серию ${days(s.rescue.run)} можно вернуть` : s.run > 0 ? `Серия: ${days(s.run)}` : 'Серия начнётся с первого урока'}</h2></div>
    <Week />
    {s.rescue && <p class="note">{s.rescue.left === 2 ? 'Два урока' : 'Ещё один урок'} сегодня, и она продолжится.</p>}
    <p class="small muted">Хватит одного урока или повторения в день. Если день пропущен, выручит заморозка: в запасе {s.hold}. Новая даётся за каждые 7 дней занятий.</p>
    {b ? <div class="deal"><b>Уговор: {days(b.n)} без пропуска</b><Bar value={b.done / b.n} label={`${b.done} из ${b.n}`} /><small class="muted">Пройдено {b.done} из {b.n}. В конце вернётся {grainsN(b.back)}.</small></div>
      : <><h3>Уговор с петухом</h3><p class="small muted">Поставь {grainsN(STAKE)} на то, что не пропустишь ни дня. Получится, вернётся больше.</p>
        <div class="deals">{DEALS.map((d) => <button type="button" key={d.n} disabled={have < STAKE} onClick={() => { if (makeDeal(d.n)) { fx.coin(); toast('Уговор заключён'); } }}><b>{days(d.n)}</b><small>+{d.back} <Grain size={14} /></small></button>)}</div>
        {have < STAKE && <p class="small muted">Пока в запасе {grainsN(have)}.</p>}</>}
    <form method="dialog"><button class="btn primary wide">Понятно</button></form>
  </Dialog>;
}

// ——— праздник ———
export function Confetti({ n = 36 }: { n?: number }) {
  const bits = useMemo(() => Array.from({ length: n }, (_, i) => ({ left: Math.random() * 100, delay: Math.random() * 0.5, time: 1.8 + Math.random() * 1.4, turn: Math.random() * 720 - 360, drift: Math.random() * 120 - 60, c: i % 4 })), []);
  return <div class="confetti" aria-hidden="true">{bits.map((b, i) => <i key={i} class={`c${b.c}`} style={{ left: `${b.left}%`, animationDelay: `${b.delay}s`, animationDuration: `${b.time}s`, '--turn': `${b.turn}deg`, '--drift': `${b.drift}px` } as any} />)}</div>;
}
/** Число, которое набегает от нуля. */
export function Count({ to, from = 0, children }: { to: number; from?: number; children?: ComponentChildren }) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [v, setV] = useState(still ? to : from);
  useEffect(() => {
    if (still || to === from) return setV(to);
    const t0 = performance.now(); let id = 0;
    const step = (t: number) => { const k = Math.min(1, (t - t0) / 700); setV(Math.round(from + (to - from) * (1 - (1 - k) ** 3))); if (k < 1) id = requestAnimationFrame(step); };
    id = requestAnimationFrame(step);
    const end = setTimeout(() => setV(to), 900); // в фоновой вкладке кадров нет
    return () => { cancelAnimationFrame(id); clearTimeout(end); };
  }, [to]);
  return <>{v}{children}</>;
}
export const newStops = (before: number) => stopsAt(km(getProgress())).filter((s) => s.km > before);
