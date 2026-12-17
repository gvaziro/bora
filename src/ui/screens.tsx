import { Fragment } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { audioReady, deviceVoice, downloadAudio, play, fx } from '../lib/audio';
import { course, packs, stageOf, unitIndex, units, wordById } from '../lib/course';
import { KINDS, lessonId, plain, ruOf, shuffle } from '../lib/lesson';
import { Packs, PackWord } from './packs';
import { Talks } from './talk';
import { dueCards, strength, weakCards } from '../lib/srs';
import {
  ACHIEVEMENTS, ApiError, changeHearts, dayKey, dayStats, dueCount, exportFile, hasServer, hearts, importFile, isDone, learnedCount, metCount,
  nextLesson, nextPart, ownWords, packDone, packsNow, resetProgress, setSettings, signIn, signOut, storyOpen, storyRead, streak, syncNow, totals, unitDone, useStore,
} from '../lib/store';
import { canRecognize, isIOS, standalone } from '../lib/speech';
import type { LessonKind, Pack, Progress, SoundSet, Stage, Story, Unit } from '../lib/types';
import { Flame, Galo, Heart, Icon, Ring, Tile } from './art';
import { days, Dialog, plural, Say, Strength, TipBody, toast, wordsN } from './common';
import { DialoguePlayer } from './exercises';
import { OwnWords } from './own';
import { VerbList, VerbTrainer } from './verbs';
import type { Session } from './player';

type Start = (s: Session) => void;
const REVIEW_SIZE = 20;
const reviewSession = (p: Progress): Session => ({ mode: 'review', ids: dueCards(p).slice(0, REVIEW_SIZE) });

// ——— Путь ———
export function Home({ start, go, openPack }: { start: Start; go: (tab: string) => void; openPack: (k: Pack) => void }) {
  const { p } = useStore();
  const nx = nextLesson(p);
  const [open, setOpen] = useState<string | null>(null);
  const [pick, setPick] = useState<{ unit: Unit; kind: LessonKind } | null>(null);
  const [test, setTest] = useState<Stage | null>(null);
  const [empty, setEmpty] = useState(false);
  const due = dueCount(p), today = dayStats(p, dayKey()), h = hearts(p);
  const set = nx ? undefined : packsNow(p, 1)[0], part = set && nextPart(p, set);
  const goalMet = today.ms >= p.settings.goalMin * 60000;

  const lesson = (unit: Unit, kind: LessonKind) => {
    if (p.settings.hearts && h.n === 0) return setEmpty(true);
    start({ mode: 'lesson', unit, kind });
  };
  useEffect(() => { if (nx) document.getElementById(nx.unit.id)?.scrollIntoView({ block: 'center' }); }, []);

  return <div class="page home">
    <TopBar p={p} go={go} />
    <section class="today" aria-label="План на сегодня">
      <div class="today-text">
        <h1>{goalMet ? 'Цель на сегодня есть!' : due >= 5 ? 'Сначала повторим' : nx ? 'Следующий урок' : 'Курс пройден!'}</h1>
        <ol class="plan">
          <li class={due === 0 && today.reviews > 0 ? 'done' : ''}>{due > 0 ? `Повторить ${due} ${plural(due, 'карточку', 'карточки', 'карточек')}` : today.reviews > 0 ? 'Повторение на сегодня сделано' : 'Повторять пока нечего'}</li>
          {today.lessons > 0 && <li class="done">{`Пройдено сегодня: ${today.lessons} ${plural(today.lessons, 'урок', 'урока', 'уроков')}`}</li>}
          <li>{nx ? <>{today.lessons > 0 ? 'Дальше:' : 'Урок:'} <span lang="pt-PT">{nx.unit.title}</span>, {KINDS.find((k) => k.kind === nx.kind)!.title.toLowerCase()}</> : set ? <>Набор слов: {set.ru.toLowerCase()}</> : 'Новых уроков нет'}</li>
        </ol>
        <div class="row wrap">
          {due >= 5 ? <><button type="button" class="btn sun" onClick={() => start(reviewSession(p))}>Повторить</button>{nx && <button type="button" class="btn onblue" onClick={() => lesson(nx.unit, nx.kind)}>Сразу к уроку</button>}</>
            : nx ? <button type="button" class="btn sun" onClick={() => lesson(nx.unit, nx.kind)}>Начать урок</button>
              : set && part !== undefined ? <button type="button" class="btn sun" onClick={() => start({ mode: 'pack', pack: set, part })}>Учить набор</button>
                : <button type="button" class="btn sun" onClick={() => go('practice')}>К практике</button>}
        </div>
      </div>
      <Galo size={116} mood={today.lessons + today.reviews > 0 ? 'happy' : 'ok'} />
    </section>

    {course.stages.map((s, si) => {
      const reached = s.units.some((u) => isOpen(p, u));
      const done = s.units.every((u) => unitDone(p, u));
      return <section class="stage" key={s.id} aria-label={s.title}>
        <header class="stage-head"><div><p class="level">Этап {si + 1}, {s.level}</p><h2>{s.title}</h2><p class="muted">{s.goal}</p></div>
          {!done && <button type="button" class="btn ghost small" onClick={() => setTest(s)}>Уже знаю</button>}</header>
        {s.units.map((u) => {
          const opened = isOpen(p, u), finished = unitDone(p, u), current = nx?.unit === u;
          const wide = current || open === u.id;
          const tale = course.stories.find((x) => !x.packs && x.after === u.id);
          const extra = finished ? packs.filter((k) => k.after === u.id) : [];
          return <Fragment key={u.id}><article id={u.id} class={`unit ${wide ? 'wide' : ''} ${opened ? '' : 'locked'} ${current ? 'current' : ''}`}>
            <button type="button" class="unit-head" aria-expanded={wide} onClick={() => setOpen(open === u.id ? null : u.id)}>
              <span class="unit-icon" aria-hidden="true">{u.icon}</span>
              <span class="unit-name"><b lang="pt-PT">{u.title}</b><span>{wide ? u.goal : u.ru}</span></span>
              {finished && <span class="badge" aria-label="Пройдено"><Icon name="check" size={16} /></span>}
              {!opened && <Icon name="lock" size={18} />}
            </button>
            <div class="panel">{KINDS.map((k) => {
              const ok = isDone(p, u, k.kind), here = current && nx!.kind === k.kind, can = ok || here;
              return <button type="button" key={k.kind} class={`tile ${ok ? 'done' : ''} ${here ? 'here' : ''}`} aria-label={`${k.title}${ok ? ', пройдено' : can ? '' : ', пока закрыто'}`}
                onClick={() => (can ? setPick({ unit: u, kind: k.kind }) : toast(reached && opened ? 'Сначала пройди предыдущий урок' : 'Эта тема откроется позже'))}>
                {ok ? <Tile stage={si} n={unitIndex.get(u.id)!} /> : <span class="tile-in"><Icon name={k.kind} />{wide && <small>{k.title}</small>}</span>}
              </button>;
            })}</div>
          </article>
          {extra.length > 0 && <div class="pack-chips" role="group" aria-label={`Наборы слов к теме «${u.ru}»`}>{extra.map((k) => <button type="button" key={k.id} class={packDone(p, k) === 3 ? 'done' : ''} onClick={() => openPack(k)}><span aria-hidden="true">{packDone(p, k) === 3 ? '✓' : k.icon}</span> {k.ru}</button>)}</div>}
          {tale && <StoryRow story={tale} p={p} start={start} card />}</Fragment>;
        })}
      </section>;
    })}

    {pick && <Dialog label="Урок" onClose={() => setPick(null)}><p class="task" lang="pt-PT">{pick.unit.title}</p><h2>{KINDS.find((k) => k.kind === pick.kind)!.title}</h2>
      <p>{KINDS.find((k) => k.kind === pick.kind)!.about}.{p.lessons[lessonId(pick.unit, pick.kind)] ? ` Лучший результат: ${p.lessons[lessonId(pick.unit, pick.kind)].best}%.` : ''}</p>
      <button type="button" class="btn primary wide" onClick={() => lesson(pick.unit, pick.kind)}>{isDone(p, pick.unit, pick.kind) ? 'Пройти ещё раз' : 'Начать'}</button></Dialog>}
    {test && <Dialog label="Проверка" onClose={() => setTest(null)}><h2>Проверка: {test.title.toLowerCase()}</h2>
      <p>{test.units.length * 3} заданий по всему этапу, можно ошибиться 4 раза. Если получится, откроется следующий этап{course.stages.indexOf(test) > 0 ? ', а всё, что до него, будет засчитано' : ''}.</p>
      <button type="button" class="btn primary wide" onClick={() => start({ mode: 'test', stage: test })}>Проверить себя</button></Dialog>}
    {empty && <Dialog label="Нет сердечек" onClose={() => setEmpty(false)}><Galo mood="sad" size={96} /><h2>Сердечек нет</h2>
      <p>Повторение вернёт 2 сердечка, а слова станут прочнее. Или подожди {Math.ceil(h.next / 60000)} мин.</p>
      {Object.keys(p.cards).length > 0 ? <button type="button" class="btn primary wide" onClick={() => start(due ? reviewSession(p) : { mode: 'review', ids: weakCards(p, 12) })}>Повторить</button>
        : <button type="button" class="btn primary wide" onClick={() => { changeHearts(2); setEmpty(false); }}>Взять 2 сердечка</button>}</Dialog>}
  </div>;
}
/** Глава истории: в «Пути» она стоит после своей темы, в «Практике» собрана в список. */
function StoryRow({ story, p, start, card }: { story: Story; p: Progress; start: Start; card?: boolean }) {
  const open = storyOpen(p, story), read = storyRead(p, story), n = course.stories.indexOf(story) + 1, what = story.packs ? 'Рассказ' : 'Глава';
  const after = units.find((u) => u.id === story.after)!;
  return <button type="button" class={`story-row ${card ? 'card' : ''} ${open ? '' : 'locked'}`} onClick={() => (open ? start({ mode: 'story', story }) : toast(`${what} откроется после темы «${after.ru}»`))}>
    <span class="unit-icon" aria-hidden="true">{story.icon}</span>
    <span class="unit-name"><b lang="pt-PT">{story.title}</b><span>{story.packs ? story.ru : `История, глава ${n}. ${story.ru}`}</span></span>
    {read ? <span class="badge" aria-label="Прочитано"><Icon name="check" size={16} /></span> : open ? <Icon name="book" size={20} /> : <Icon name="lock" size={18} />}
  </button>;
}

const isOpen = (p: Progress, u: Unit) => { const i = unitIndex.get(u.id)!; return i === 0 || unitDone(p, u) || unitDone(p, units[i - 1]); };

function TopBar({ p, go }: { p: Progress; go: (tab: string) => void }) {
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 30000); return () => clearInterval(t); }, []);
  const s = streak(p), h = hearts(p), t = dayStats(p, dayKey()), min = Math.floor(t.ms / 60000);
  return <div class="topbar">
    <button type="button" onClick={() => go('me')} aria-label={`Серия: ${days(s.run)}`}><Flame on={s.today} /><b>{s.run}</b></button>
    <button type="button" onClick={() => go('me')} aria-label={`Сегодня ${min} минут из ${p.settings.goalMin}`}><Ring value={t.ms / 60000 / p.settings.goalMin} /><b>{min}/{p.settings.goalMin} мин</b></button>
    {p.settings.hearts && <button type="button" onClick={() => toast(h.n < 5 ? `Следующее сердечко через ${Math.ceil(h.next / 60000)} мин. Повторение вернёт 2 сразу.` : 'Все сердечки на месте')} aria-label={`Сердечек: ${h.n}`}><Heart full={h.n > 0} /><b>{h.n}</b></button>}
  </div>;
}

// ——— Практика ———
export function Practice({ start, pack, setPack }: { start: Start; pack: Pack | null; setPack: (k: Pack | null) => void }) {
  const { p } = useStore();
  const [sounds, setSounds] = useState<SoundSet | null>(null);
  const [talk, setTalk] = useState<Unit | null>(null);
  const [view, setView] = useState<'verbs' | 'own' | 'packs' | 'talks' | null>(pack ? 'packs' : null);
  useEffect(() => scrollTo(0, 0), [view, talk, sounds]);
  const due = dueCount(p), met = metCount(p), own = ownWords(p).length;
  const heard = units.filter((u) => isDone(p, u, 'dialogue'));
  const none = met === 0;
  if (sounds) return <SoundGame set={sounds} onExit={() => setSounds(null)} />;
  if (view === 'verbs') return <VerbTrainer start={start} onExit={() => setView(null)} />;
  if (view === 'packs') return <Packs start={start} pack={pack} setPack={setPack} onExit={() => setView(null)} />;
  if (view === 'talks') return <Talks start={start} onExit={() => setView(null)} />;
  if (view === 'own') return <OwnWords start={start} onExit={() => setView(null)} />;
  if (talk) return <div class="page"><button type="button" class="back" onClick={() => setTalk(null)}><Icon name="back" /> Практика</button><h1>{talk.dialogue.title}</h1>
    <section class="block"><h3>Сыграть роль</h3><p>Три круга с тем же диалогом, и с каждым подсказок меньше. За кого говоришь?</p>
      <div class="row wrap">{[...new Set(talk.dialogue.lines.map((l) => l.who))].map((who) => <button type="button" class="btn small" key={who} onClick={() => start({ mode: 'role', unit: talk, who })}>{who}</button>)}</div></section>
    <DialoguePlayer lines={talk.dialogue.lines} /></div>;
  const cards: { title: string; text: string; icon: string; off?: boolean; run: () => void }[] = [
    { title: 'Повторение', text: due ? `Ждут ${due} ${plural(due, 'карточка', 'карточки', 'карточек')}` : 'Всё повторено. Новые карточки появятся позже', icon: 'practice', off: !due, run: () => start(reviewSession(p)) },
    { title: 'Слабые слова', text: '12 карточек, которые держатся хуже всего', icon: 'star', off: none, run: () => start({ mode: 'review', ids: weakCards(p, 12) }) },
    { title: 'Слова по темам', text: `Встречались ${met} из ${wordById.size}`, icon: 'words1', run: () => setView('packs') },
    { title: 'Глаголы', text: 'Спряжения в разных временах вперемешку', icon: 'grammar', run: () => setView('verbs') },
    { title: 'Мои слова', text: own ? `${wordsN(own)} из твоей жизни` : 'Запиши то, что встретилось на улице', icon: 'words2', run: () => setView('own') },
    { title: 'Речь', text: canRecognize() ? '10 фраз вслух, приложение слушает' : '10 фраз вслух, сравниваешь себя с образцом', icon: 'mic', run: () => start({ mode: 'speaking' }) },
    { title: 'Рассказ на время', text: 'Одна тема, три круга, каждый короче', icon: 'dialogue', run: () => setView('talks') },
    { title: 'На скорость', text: 'Сколько слов узнаешь за минуту', icon: 'final', off: none, run: () => start({ mode: 'speed' }) },
  ];
  return <div class="page"><h1>Практика</h1>
    <div class="cards">{cards.map((c) => <button type="button" key={c.title} class="card-btn" disabled={c.off} onClick={c.run}><Icon name={c.icon} size={26} /><b>{c.title}</b><span>{c.text}</span></button>)}</div>
    <h2>История про петуха</h2><p class="muted">Нина приехала в Лиссабон, а в её доме живёт петух. Десять коротких глав, каждая чуть сложнее.</p>
    <div class="list">{course.stories.filter((s) => !s.packs).map((s) => <StoryRow key={s.id} story={s} p={p} start={start} />)}</div>
    <h2>Короткие рассказы</h2><p class="muted">Слова из наборов встречаются здесь снова, уже в живом тексте.</p>
    <div class="list">{course.stories.filter((s) => s.packs).map((s) => <StoryRow key={s.id} story={s} p={p} start={start} />)}</div>
    <h2>Диалоги</h2>
    {heard.length ? <><p class="muted">Переслушай или сыграй одну из ролей.</p><div class="list">{heard.map((u) => <button type="button" key={u.id} onClick={() => setTalk(u)}><b>{u.dialogue.title}</b><span lang="pt-PT">{u.title}</span></button>)}</div></>
      : <p class="muted">Здесь появятся пройденные диалоги. В них можно сыграть одну из ролей.</p>}
    <h2>Звуки</h2><p class="muted">Слушай и выбирай, какое слово прозвучало. Это тренирует ухо на звуки, которых нет в русском.</p>
    <div class="list">{course.sounds.map((g) => <button type="button" key={g.id} onClick={() => setSounds(g)}><b>{g.title}</b><span lang="pt-PT">{g.pairs.slice(0, 2).map((x) => `${x[0]}, ${x[2]}`).join('; ')}</span></button>)}</div>
  </div>;
}

const ROUNDS = 10;
function SoundGame({ set, onExit }: { set: SoundSet; onExit: () => void }) {
  const rounds = useMemo(() => Array.from({ length: ROUNDS }, (_, i) => { const p = set.pairs[i % set.pairs.length]; return { p, right: Math.random() < 0.5 ? 0 : 2 }; }), [set]);
  const order = useMemo(() => shuffle(rounds), [rounds]);
  const [i, setI] = useState(0);
  const [pick, setPick] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const r = order[i];
  useEffect(() => { if (r) void play(r.p[r.right]); }, [i]);
  const choose = (n: number) => {
    if (pick !== null) return;
    setPick(n);
    const ok = n === r.right;
    if (ok) setScore(score + 1);
    (ok ? fx.right : fx.wrong)();
    if (!ok) setTimeout(() => void play(r.p[r.right]), 400);
  };
  if (!r) return <div class="page center"><Galo mood={score >= 8 ? 'happy' : 'ok'} /><h1>{score} из {ROUNDS}</h1><p>{score >= 8 ? 'Ухо уже различает эти звуки.' : 'Нормально для начала. Вернись к этой паре завтра.'}</p><button type="button" class="btn primary" onClick={onExit}>К практике</button></div>;
  return <div class="page"><button type="button" class="back" onClick={onExit}><Icon name="back" /> Практика</button>
    <h1>{set.title}</h1><p class="muted">{set.hint}</p>
    <div class="bar"><i style={{ width: `${(i / ROUNDS) * 100}%` }} /></div>
    <div class="prompt"><div class="row"><Say text={r.p[r.right]} big /><Say text={r.p[r.right]} slow /></div></div>
    <div class="options two">{[0, 2].map((n) => <button type="button" key={n} class={`option ${pick !== null && n === r.right ? 'right' : ''} ${pick === n && n !== r.right ? 'wrong' : ''}`} onClick={() => (pick === null ? choose(n) : void play(r.p[n]))}><span><b lang="pt-PT">{r.p[n]}</b><br /><small>{r.p[n + 1]}</small></span></button>)}</div>
    {pick !== null && <><p class="muted">Нажми на слова и сравни их на слух.</p><button type="button" class="btn primary wide" onClick={() => { setPick(null); setI(i + 1); }}>Дальше</button></>}
  </div>;
}

// ——— Справочник ———
export function Reference() {
  const { p } = useStore();
  const [tab, setTab] = useState<'words' | 'grammar' | 'verbs' | 'method'>('grammar');
  const [q, setQ] = useState('');
  const find = plain(q);
  const hit = (...t: string[]) => !find || t.some((x) => plain(x).includes(find));
  return <div class="page"><h1>Справочник</h1>
    <div class="seg" role="tablist">{([['grammar', 'Правила'], ['verbs', 'Глаголы'], ['words', 'Слова'], ['method', 'Методика']] as const).map(([id, t]) => <button type="button" key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>{t}</button>)}</div>
    {tab !== 'method' && <input type="search" class="search" placeholder={tab === 'words' ? 'Искать по-русски или по-португальски' : tab === 'verbs' ? 'Глагол, перевод или любая форма' : 'Искать правило'} aria-label="Поиск" value={q} onInput={(e) => setQ((e.target as HTMLInputElement).value)} />}
    {tab === 'grammar' && <div class="tips">{units.filter((u) => hit(u.tip.title, u.title, u.ru, ...u.tip.body)).map((u) => <details key={u.id}><summary><b>{u.tip.title}</b><small>{stageOf(u).level}, {u.ru}</small></summary><TipBody body={u.tip.body} /></details>)}</div>}
    {tab === 'words' && units.map((u) => {
      const w = u.words.filter((x) => hit(...x.pt, ...x.ru));
      return w.length > 0 && <section key={u.id}><h3><span lang="pt-PT">{u.title}</span> <small class="muted">{u.ru}</small></h3>
        <ul class="words">{w.map((x) => { const s = strength(p.cards[x.id]); return <li key={x.id}><Say text={x.pt[0]} /><span class="w"><b lang="pt-PT">{x.pt.join(' / ')}</b><span>{ruOf(x)}{x.note ? ` (${x.note})` : ''}</span></span><Strength n={s} /></li>; })}</ul></section>;
    })}
    {tab === 'words' && packs.map((k) => {
      if (!find) return <PackDetails key={k.id} pack={k} />;
      const w = k.words.filter((x) => hit(...x.pt, ...x.ru));
      return w.length > 0 && <section key={k.id}><h3><span lang="pt-PT">{k.title}</span> <small class="muted">{k.ru}</small></h3><ul class="words">{w.map((x) => <PackWord key={x.id} word={x} />)}</ul></section>;
    })}
    {tab === 'verbs' && <VerbList q={q} />}
    {tab === 'method' && <Method />}
  </div>;
}

/** Наборы длинные, поэтому их слова рисуем, только когда набор открыли. */
function PackDetails({ pack }: { pack: Pack }) {
  const [open, setOpen] = useState(false);
  return <details class="pack-details" onToggle={(e) => setOpen((e.target as HTMLDetailsElement).open)}><summary><b>{pack.icon} {pack.ru}</b><small lang="pt-PT">{pack.title}</small></summary>{open && <ul class="words">{pack.words.map((w) => <PackWord key={w.id} word={w} />)}</ul>}</details>;
}

const A = ({ href, children }: { href: string; children: string }) => <a href={href} target="_blank" rel="noreferrer">{children}</a>;
function Method() {
  return <div class="tip method">
    <p>Курс собран по исследованиям о том, как учат языки. Вот что из них взято.</p>
    <h3>Повторение через растущие промежутки</h3>
    <p>Слова возвращаются, когда ты вот-вот их забудешь. Метаанализ 48 экспериментов нашёл, что занятия с промежутками помогают учить второй язык. Когда показать слово, решает алгоритм FSRS: он рассчитывает на 90% верных ответов. <A href="https://eld.bl.uk/catalog/100152978253_0x000001">Kim, Webb, 2022</A>, <A href="https://docs.ankiweb.net/faqs/what-spaced-repetition-algorithm">об FSRS</A></p>
    <h3>Вспоминать, а не узнавать</h3>
    <p>Выбрать из четырёх вариантов легко, но говорить это не учит. Поэтому чем прочнее слово, тем чаще его нужно написать с нуля, без подсказок. <A href="https://www.degruyterbrill.com/document/doi/10.1515/iral-2015-0022/html?lang=en">Исследование форматов вспоминания</A></p>
    <h3>Грамматика вперемешку</h3>
    <p>В упражнениях попадаются правила из прошлых тем. Так труднее, зато спряжения запоминаются лучше, чем блоками по одной теме. Выигрыш зависит от задания и расписания. <A href="https://sc-pan.github.io/pdf/PRKL_2024.pdf">Pan и коллеги, 2024</A></p>
    <p>Тренажёр глаголов тоже смешивает времена. В опытах это помогало через неделю, если заниматься в несколько подходов, а за один присест выигрыша не было. <A href="https://sc-pan.github.io/pdf/PTLOR_2019W.pdf">Pan и коллеги, 2019</A></p>
    <h3>Объяснять ошибку</h3>
    <p>После ошибки видно, какое слово не совпало и почему. В двухмесячном исследовании такое объяснение чаще давало больше, чем пометка «верно или неверно», но на сложную устную речь это не перешло. Если приложение не уверено в причине, оно промолчит. <A href="https://lirias.kuleuven.be/retrieve/566455">Диссертация F. Cornillie</A></p>
    <h3>Истории</h3>
    <p>Из чтения и слушания слова запоминаются сами, но понемногу: в среднем 13–17% незнакомых. Поэтому слово из истории можно отправить в повторение. <A href="https://www.cambridge.org/core/product/E38E3468FD2090B1FA3051051DE8E70C">Webb, Uchihara, Yanagisawa, 2023</A></p>
    <h3>Две тысячи слов</h3>
    <p>В темах и наборах вместе {wordById.size} слов. В английском 2000–3000 семей слов покрывают около 95% обычной речи, а для 98% нужно уже 6000–7000. Для португальского такой оценки мы не нашли. Слова отбирали по темам из жизни и сверяли с частотным списком португальских субтитров. <A href="https://www.cambridge.org/core/product/1D217A56A2E0056E67802A6A8360FDDE/core-reader">Schmitt и коллеги, 2017</A></p>
    <h3>Одно и то же три раза</h3>
    <p>Роль в диалоге и рассказ на время повторяются трижды. Повторять один и тот же рассказ всё быстрее полезно для беглости, а точность растёт, если ошибки ещё и разбирают. Исследование небольшое, 36 человек. <A href="https://discovery.ucl.ac.uk/10128571/1/LTR2021.pdf">Tran, Saito, 2021</A></p>
    <h3>Четыре части занятия</h3>
    <p>Пол Нейшн советует делить время поровну: понимать, говорить и писать, разбирать язык, тренировать беглость. Отсюда шесть уроков темы: два на слова, потом грамматика, фразы, диалог и беглость. <A href="https://core.ac.uk/download/357330216.pdf">The Four Strands</A></p>
    <h3>Порядок грамматики</h3>
    <p>Он следует справочнику Института Камоэнса для европейского португальского: настоящее время и «estar a» на A1, прошедшие времена и местоимения на A2, конъюнктив на B1. <A href="https://www.instituto-camoes.pt/activity/centro-virtual/referencial-camoes-ple">Referencial Camões PLE</A></p>
    <h3>Честно о границах</h3>
    <p>Приложения хорошо дают слова и грамматику, а живую речь хуже. Курс доводит до уверенного A2 с основами B1. Чтобы заговорить свободно, с первых недель говори с людьми и слушай португальское радио. Звук здесь синтезированный, не запись носителя.</p>
    <p>Сердечки в курсе мягкие. Исследователи отмечают, что наказание за ошибки может мешать учиться, поэтому урок из-за них не теряется. Их можно отключить в профиле. <A href="https://arxiv.org/pdf/2203.16175">Исследование о геймификации</A></p>
  </div>;
}

// ——— Профиль ———
export function Me() {
  const { p, account, sync } = useStore();
  const s = streak(p), t = totals(p);
  const [auth, setAuth] = useState(false);
  const [reset, setReset] = useState(false);
  const [server, setServer] = useState<boolean | null>(null);
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => { void hasServer().then(setServer); }, []);
  const set = p.settings;
  const status = { ok: 'Прогресс сохранён на сервере', busy: 'Сохраняю…', offline: 'Нет связи. Сохраню, когда появится', login: 'Нужно войти заново', off: '' }[sync];
  return <div class="page"><h1>{account ? account.name : 'Профиль'}</h1>
    <section class="block">
      {account ? <><p>{status}</p><div class="row wrap"><button type="button" class="btn small" onClick={() => void syncNow()}>Сохранить сейчас</button>{sync === 'login' && <button type="button" class="btn small" onClick={() => setAuth(true)}>Войти</button>}<button type="button" class="btn ghost small" onClick={() => void signOut()}>Выйти</button></div></>
        : server === false ? <p>Прогресс хранится только на этом устройстве. Войти в профиль можно, когда приложение открыто со своего сервера.</p>
          : <><p>Войди в профиль, чтобы заниматься и на телефоне, и на компьютере. У каждого в семье свой.</p><button type="button" class="btn primary" onClick={() => setAuth(true)}>Войти или создать профиль</button></>}
    </section>

    <dl class="stats four">
      <div><dt>Серия</dt><dd>{days(s.run)}</dd></div>
      <div><dt>Знаю прочно</dt><dd>{wordsN(learnedCount(p))}</dd></div>
      <div><dt>Встречались</dt><dd>{wordsN(metCount(p))}</dd></div>
      <div><dt>Время</dt><dd>{t.ms < 3600000 ? `${Math.round(t.ms / 60000)} мин` : `${(t.ms / 3600000).toFixed(1).replace('.', ',')} ч`}</dd></div>
    </dl>
    <h2>Последние 12 недель</h2>
    <Calendar p={p} />
    <p class="muted">Заморозок в запасе: {s.hold}. Одна спасает серию, если пропустить день. Новая даётся за каждые 7 дней занятий.</p>

    <h2>Достижения</h2>
    <ul class="awards">{ACHIEVEMENTS.map((a) => <li key={a.id} class={p.ach[a.id] ? 'got' : ''}><span aria-hidden="true">{a.icon}</span><div><b lang="pt-PT">{a.title}</b><small>{a.about}</small></div></li>)}</ul>

    <h2>Настройки</h2>
    <section class="block settings">
      <label>Цель на день<select value={set.goalMin} onChange={(e) => setSettings({ goalMin: Number((e.target as HTMLSelectElement).value) })}>{[5, 10, 15, 20, 30, 45].map((m) => <option key={m} value={m}>{m} минут</option>)}</select></label>
      <label>Тема<select value={set.theme} onChange={(e) => setSettings({ theme: (e.target as HTMLSelectElement).value as 'auto' })}><option value="auto">Как в системе</option><option value="light">Светлая</option><option value="dark">Тёмная</option></select></label>
      <Toggle on={set.hearts} set={(hearts) => setSettings({ hearts })} title="Сердечки" />
      <Toggle on={set.speak} set={(speak) => setSettings({ speak })} title="Задания вслух" about={canRecognize() ? 'Речь распознаёт браузер, запись может уходить его разработчику' : 'Запись остаётся на устройстве'} />
      <Toggle on={set.altVoice} set={(altVoice) => setSettings({ altVoice })} title="Второй голос" about={deviceVoice() ? `Голос устройства: ${deviceVoice()!.name}` : 'На этом устройстве нет голоса для европейского португальского'} />
      <Toggle on={set.sounds} set={(sounds) => setSettings({ sounds })} title="Звуковые сигналы" />
    </section>
    <Offline />
    {!standalone() && <section class="block"><h3>На экран телефона</h3><p>{isIOS ? 'В Safari нажми «Поделиться», затем «На экран „Домой“».' : 'Открой меню браузера и выбери «Установить приложение».'}</p><InstallButton /></section>}
    <section class="block"><h3>Копия прогресса</h3><div class="row wrap"><button type="button" class="btn small" onClick={exportFile}>Скачать файл</button><button type="button" class="btn small" onClick={() => file.current?.click()}>Загрузить файл</button><button type="button" class="btn ghost small danger" onClick={() => setReset(true)}>Начать сначала</button></div>
      <input ref={file} type="file" accept="application/json" hidden onChange={async (e) => { const i = e.target as HTMLInputElement, f = i.files?.[0]; i.value = ''; if (f) await importFile(f).then(() => toast('Прогресс загружен'), (x: Error) => toast(x.message)); }} /></section>

    {auth && <Auth onClose={() => setAuth(false)} />}
    {reset && <Dialog label="Сброс" onClose={() => setReset(false)}><h2>Стереть прогресс?</h2><p>Уроки, слова и серия обнулятся{account ? ' на всех твоих устройствах' : ''}. Вернуть их можно только из скачанного файла.</p>
      <div class="col"><form method="dialog"><button class="btn primary wide">Оставить</button></form><button type="button" class="btn ghost wide danger" onClick={() => { resetProgress(); setReset(false); toast('Начинаем с чистого листа'); }}>Стереть</button></div></Dialog>}
  </div>;
}

const Toggle = ({ on, set, title, about }: { on: boolean; set: (v: boolean) => void; title: string; about?: string }) => (
  <label class="toggle"><span>{title}{about && <small>{about}</small>}</span><input type="checkbox" role="switch" checked={on} onChange={(e) => set((e.target as HTMLInputElement).checked)} /></label>
);

function Calendar({ p }: { p: Progress }) {
  const s = streak(p), goal = p.settings.goalMin * 60000;
  const end = new Date(); end.setHours(12, 0, 0, 0);
  const shift = (end.getDay() + 6) % 7; // неделя начинается с понедельника
  const cells = Array.from({ length: 11 * 7 + shift + 1 }, (_, i) => { const d = new Date(end); d.setDate(d.getDate() - (11 * 7 + shift - i)); const k = dayKey(+d), m = dayStats(p, k).ms; return { k, m, l: s.frozen.has(k) ? 'ice' : m <= 0 ? '' : m < goal / 2 ? 'l1' : m < goal ? 'l2' : 'l3' }; });
  return <div class="cal" role="img" aria-label="Занятия за 12 недель">{cells.map((c) => <i key={c.k} class={c.l} title={`${c.k.split('-').reverse().join('.')}: ${c.l === 'ice' ? 'заморозка' : `${Math.round(c.m / 60000)} мин`}`} />)}</div>;
}

function Offline() {
  const [st, setSt] = useState<{ have: number; all: number } | null>(null);
  const [busy, setBusy] = useState<AbortController | null>(null);
  useEffect(() => { void audioReady().then(setSt); }, []);
  if (!st || !('caches' in window)) return null;
  const run = async () => {
    const c = new AbortController();
    setBusy(c);
    try { await downloadAudio((have, all) => setSt({ have, all }), c.signal); } catch { if (!c.signal.aborted) toast('Не всё скачалось. Проверь связь и нажми ещё раз.'); }
    setBusy(null);
  };
  const full = st.have >= st.all;
  return <section class="block"><h3>Занятия без интернета</h3>
    <p>{full ? 'Весь звук уже на устройстве.' : 'Уроки работают и без сети, а звук лучше скачать заранее: около 68 МБ. Сначала скачается курс, потом наборы слов. Остановить можно в любой момент.'}</p>
    {!full && <><div class="bar"><i style={{ width: `${(st.have / st.all) * 100}%` }} /></div><button type="button" class="btn small" onClick={() => (busy ? busy.abort() : void run())}>{busy ? `Остановить (${Math.round((st.have / st.all) * 100)}%)` : <><Icon name="down" size={18} /> Скачать звук</>}</button></>}
  </section>;
}

let installEvent: any = null;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvent = e; dispatchEvent(new Event('can-install')); });
function InstallButton() {
  const [can, setCan] = useState(!!installEvent);
  useEffect(() => { const f = () => setCan(true); addEventListener('can-install', f); return () => removeEventListener('can-install', f); }, []);
  return can ? <button type="button" class="btn primary" onClick={async () => { await installEvent.prompt(); installEvent = null; setCan(false); }}>Установить</button> : null;
}

function Auth({ onClose }: { onClose: () => void }) {
  const { p, account } = useStore();
  const [mode, setMode] = useState<'login' | 'register'>(account ? 'login' : 'register');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const has = !account && Object.keys(p.lessons).length + Object.keys(p.skipped).length > 0;
  const submit = async (e: Event) => {
    e.preventDefault();
    const f = new FormData(e.target as HTMLFormElement), v = (k: string) => String(f.get(k) ?? '').trim();
    setBusy(true); setErr('');
    try { await signIn(mode, { name: v('name'), password: String(f.get('password') ?? ''), invite: v('invite') }, has && f.get('carry') === 'on'); onClose(); } catch (x) { setErr(x instanceof ApiError ? x.message : 'Не получилось войти'); }
    setBusy(false);
  };
  return <Dialog label="Профиль" onClose={onClose}>
    <div class="seg"><button type="button" aria-selected={mode === 'register'} onClick={() => setMode('register')}>Новый</button><button type="button" aria-selected={mode === 'login'} onClick={() => setMode('login')}>Уже есть</button></div>
    <form class="form" onSubmit={submit} key={mode}>
      <label>Имя<input name="name" required minLength={2} maxLength={30} autocomplete="username" defaultValue={account?.name} /></label>
      <label>Пароль<input name="password" type="password" required minLength={mode === 'register' ? 8 : 1} autocomplete={mode === 'register' ? 'new-password' : 'current-password'} />{mode === 'register' && <small>Не меньше 8 символов</small>}</label>
      {mode === 'register' && <label>Код приглашения<input name="invite" required autocomplete="off" /><small>Его знает тот, кто запустил сервер</small></label>}
      {has && <label class="toggle"><span>Перенести прогресс с этого устройства</span><input name="carry" type="checkbox" defaultChecked={mode === 'register'} /></label>}
      {err && <p class="err" role="alert">{err}</p>}
      <button class="btn primary wide" disabled={busy}>{busy ? 'Секунду…' : mode === 'register' ? 'Создать профиль' : 'Войти'}</button>
    </form></Dialog>;
}

// ——— Первый запуск ———
export function Welcome({ start }: { start: Start }) {
  const [step, setStep] = useState(0);
  const [min, setMin] = useState(15);
  const [auth, setAuth] = useState(false);
  const done = () => setSettings({ goalMin: min, onboarded: true });
  return <div class="session welcome"><div class="scroll"><div class="body center"><Galo size={150} mood="happy" />
    {step === 0 ? <><h1 lang="pt-PT">Bora falar português!</h1><p>Европейский португальский с нуля: для жизни, друзей и работы в Португалии.</p></>
      : <><h1>Сколько минут в день?</h1><p>Лучше понемногу, но каждый день. Поменять можно в любой момент.</p><div class="options mins">{[10, 15, 20, 30].map((m) => <button type="button" key={m} class={`option ${min === m ? 'picked' : ''}`} aria-pressed={min === m} onClick={() => setMin(m)}>{m} минут</button>)}</div></>}
  </div></div>
    <div class="foot col">{step === 0 ? <><button type="button" class="btn primary wide" onClick={() => setStep(1)}>Начать</button><button type="button" class="btn ghost wide" onClick={() => setAuth(true)}>У меня есть профиль</button></>
      : <><button type="button" class="btn primary wide" onClick={() => { done(); start({ mode: 'lesson', unit: units[0], kind: 'words1' }); }}>Учу с нуля</button><button type="button" class="btn ghost wide" onClick={() => { done(); start({ mode: 'test', stage: course.stages[0] }); }}>Кое-что знаю, проверь меня</button></>}</div>
    {auth && <Auth onClose={() => setAuth(false)} />}
  </div>;
}
