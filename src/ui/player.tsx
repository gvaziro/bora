import { Fragment } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { fx, preload, stopAudio } from '../lib/audio';
import { lessonCards, lessonId, makeLesson, makePack, makeReview, makeRole, makeSpeaking, makeStageTest, makeStory, makeTalk, partId, partWords, shuffle, speedItems, storyId } from '../lib/lesson';
import { makeVerbs } from '../lib/verbs';
import { explain, marks } from '../lib/explain';
import { known, rate } from '../lib/srs';
import { course, stageOf, unitById, unitIndex, units, wordById } from '../lib/course';
import { normalize } from '../lib/text';
import { addDay, changeHearts, getProgress, hearts, nextLesson, nextPart, storyRead, streak, takeFresh, unitDone, update, useStore } from '../lib/store';
import { canRecognize, canRecord } from '../lib/speech';
import type { Card, Exercise, LessonKind, Pack, Stage, Story, Talk, Tense, Unit } from '../lib/types';
import { Galo, Heart, Icon, Tile } from './art';
import { days, Dialog, plural, Say, TipBody, wordsN } from './common';
import * as X from './exercises';
import { Role } from './role';
import { TalkView } from './talk';
import { TenseForms, VerbTable } from './verbs';

export type Session =
  | { mode: 'lesson'; unit: Unit; kind: LessonKind }
  | { mode: 'review'; ids: string[] }
  | { mode: 'speaking' }
  | { mode: 'speed' }
  | { mode: 'verbs'; tenses: Tense[] }
  | { mode: 'story'; story: Story }
  | { mode: 'role'; unit: Unit; who: string }
  | { mode: 'pack'; pack: Pack; part: number }
  | { mode: 'talk'; talk: Talk }
  | { mode: 'test'; stage: Stage };

const TEST_ERRORS = 4;

function make(s: Session): Exercise[] {
  const p = getProgress();
  let list: Exercise[] = [];
  if (s.mode === 'lesson') list = makeLesson(s.unit, s.kind);
  if (s.mode === 'review') list = makeReview(s.ids, p);
  if (s.mode === 'test') list = makeStageTest(s.stage);
  if (s.mode === 'pack') list = makePack(s.pack, s.part);
  if (s.mode === 'talk') return makeTalk(s.talk);
  if (s.mode === 'verbs') return makeVerbs(p, s.tenses);
  if (s.mode === 'story') return makeStory(s.story);
  if (s.mode === 'role') return makeRole(s.unit, s.who);
  if (s.mode === 'speaking') return makeSpeaking(p);
  if (s.mode === 'speed') {
    const pool = Object.keys(p.cards).flatMap((id) => wordById.get(id) ?? []);
    return [{ key: 'speed', t: 'speed', items: speedItems(pool.length >= 8 ? pool : units[0].words.map((word) => ({ word, place: units[0] }))) }];
  }
  return p.settings.speak && (canRecognize() || canRecord()) ? list : list.filter((e) => e.t !== 'speak');
}

/** Какие записи понадобятся заданию: грузим их заранее, чтобы звук не опаздывал. */
function soundsOf(e: Exercise): string[] {
  switch (e.t) {
    case 'choice': case 'build': case 'gap': return [e.say];
    case 'intro': return [e.word.pt[0], ...(e.word.ex ? [e.word.ex.pt] : [])];
    case 'speak': return [e.pt];
    case 'type': case 'dictation': return [e.answers[0]];
    default: return [];
  }
}

type End = { xp: number; right: number; total: number; ms: number; fresh: number; passed?: boolean; healed?: boolean };

export function SessionView({ session, onExit, onNext }: { session: Session; onExit: () => void; onNext: (s: Session) => void }) {
  const { p } = useStore();
  const [queue, setQueue] = useState<Exercise[]>(() => make(session));
  const [at, setAt] = useState(0);
  const [fb, setFb] = useState<X.Result | null>(null);
  const [ask, setAsk] = useState(false);
  const [rescue, setRescue] = useState(false);
  const [end, setEnd] = useState<End | null>(null);
  const [rule, setRule] = useState<string | null>(null);
  const scroll = useRef<HTMLDivElement>(null);
  const stat = useRef({ right: 0, total: 0, misses: {} as Record<string, number>, seen: new Set<string>(), known: new Set<string>(), ms: 0, mark: Date.now(), spoken: 0, speed: 0 });
  const ex = queue[at];
  const test = session.mode === 'test';
  const useHearts = session.mode === 'lesson' && p.settings.hearts;
  const errors = stat.current.total - stat.current.right;

  useEffect(() => {
    preload(queue.slice(at, at + 4).flatMap(soundsOf));
    scroll.current?.scrollTo(0, 0);
  }, [at]);

  const finishTest = (stage: Stage) => {
    const s = stat.current, pr = getProgress(), now = Date.now();
    const passed = s.total - s.right <= TEST_ERRORS;
    if (passed) {
      const last = unitIndex.get(stage.units.at(-1)!.id)!;
      const skipped = { ...pr.skipped }, cards = { ...pr.cards };
      let i = 0;
      for (const u of units.slice(0, last + 1)) if (!unitDone(pr, u)) {
        skipped[u.id] = now;
        for (const id of [...u.words.map((w) => w.id), `g:${u.id}`]) cards[id] ??= known(i++, now);
      }
      update({ skipped, cards });
    }
    const xp = passed ? 50 : 5;
    addDay({ ms: s.ms, xp });
    setEnd({ xp, right: s.right, total: s.total, ms: s.ms, fresh: 0, passed });
  };

  const finish = () => {
    stopAudio();
    if (getProgress().settings.sounds) fx.done();
    if (session.mode === 'test') return finishTest(session.stage);
    const s = stat.current, now = Date.now(), pr = getProgress();
    const acc = s.total ? s.right / s.total : 1;
    const perfect = s.total > 4 && s.right === s.total;
    const isPart = session.mode === 'pack', isLesson = session.mode === 'lesson' || isPart, isReview = session.mode === 'review';

    const intro = session.mode === 'lesson' ? lessonCards(session.unit, session.kind) : isPart ? partWords(session.pack, session.part).map((w) => w.id) : [];
    const cards: Record<string, Card> = { ...pr.cards };
    let fresh = 0, checks = 0;
    for (const id of new Set([...intro, ...s.seen])) {
      const c = cards[id], miss = s.misses[id] ?? 0;
      if (!c && !intro.includes(id) && session.mode !== 'verbs') continue;
      // «Уже знаю»: в урок слово не попало, но через несколько дней проверим.
      if (s.known.has(id)) { if (!c) cards[id] = known(checks++, now); continue; }
      if (!c) fresh++;
      // Верный ответ раньше срока расписание не меняет: иначе зубрёжка раздувает интервалы.
      if (c && !miss && c.due > now) continue;
      cards[id] = rate(c, miss, now);
    }
    const xp = isLesson ? 10 + (acc >= 0.9 ? 5 : 0) + (perfect ? 5 : 0)
      : isReview ? Math.max(5, session.ids.length)
        : session.mode === 'speed' ? Math.ceil(s.speed / 2)
          : session.mode === 'verbs' ? Math.max(3, s.right)
            : session.mode === 'story' ? 10 + s.right * 2
              : session.mode === 'talk' ? 15
                : session.mode === 'role' ? 5 + s.spoken : s.spoken;
    // История, роль и глаголы тоже занятие: день засчитывается в серию.
    const other = session.mode === 'story' ? { lessons: 1 } : session.mode === 'verbs' || session.mode === 'role' || session.mode === 'talk' ? { reviews: s.total || 3 } : {};

    const id = session.mode === 'lesson' ? lessonId(session.unit, session.kind) : session.mode === 'pack' ? partId(session.pack, session.part)
      : session.mode === 'story' ? storyId(session.story) : session.mode === 'talk' ? session.talk.id : null;
    if (id) {
      const old = pr.lessons[id];
      update({ cards, lessons: { ...pr.lessons, [id]: { n: (old?.n ?? 0) + 1, best: Math.max(old?.best ?? 0, Math.round(acc * 100)), t: old?.t ?? now } } });
    } else update({ cards });
    const healed = isReview && hearts().n < 5;
    if (healed) changeHearts(2);
    addDay({ ms: s.ms, xp, speak: s.spoken, ...(isLesson ? { lessons: 1, perfect: perfect ? 1 : 0 } : {}), ...(isReview ? { reviews: session.ids.length } : {}), ...other });
    setEnd({ xp, right: s.right, total: s.total, ms: s.ms, fresh, healed });
  };

  const next = () => {
    stopAudio();
    setFb(null);
    stat.current.mark = Date.now();
    if (at + 1 >= queue.length || (test && errors > TEST_ERRORS)) finish();
    else setAt(at + 1);
  };

  const onMiss = () => {
    // Ошибка возвращается позже: вспомнить через несколько минут полезнее, чем сразу.
    const n = Number(ex.key.split('~')[1] ?? 0) + 1;
    let q = queue;
    if (n <= 2) {
      const copy = { ...ex, key: `${ex.key.split('~')[0]}~${n}`, again: true } as Exercise;
      if ('options' in copy) copy.options = shuffle(copy.options);
      q = [...queue, copy];
    }
    if (useHearts && !ex.again && hearts().n > 0) {
      changeHearts(-1);
      if (hearts().n === 0) {
        const rest = q.slice(at + 1);
        q = [...q.slice(0, at + 1), ...rest.filter((e) => e.again), ...rest.filter((e) => !e.again)];
        setRescue(true);
      }
    }
    setQueue(q);
  };

  const submit = (r: X.Result) => {
    if (fb) return;
    const s = stat.current;
    // Если отложить телефон, простой не засчитается как занятие.
    const cap = ex.t === 'read' || ex.t === 'talk' ? 900000 : ex.t === 'role' ? 300000 : ex.t === 'story' || ex.t === 'tip' ? 180000 : ex.t === 'speed' ? 65000 : 45000;
    s.ms += Math.min(cap, Date.now() - s.mark);
    if (r.score !== undefined) s.speed = r.score;
    if (ex.t === 'speak' && !r.silent) s.spoken++;
    s.spoken += r.spoken ?? 0;
    if (r.known && ex.t === 'intro') {
      s.known.add(ex.word.id);
      setQueue(queue.filter((e, i) => i <= at || e.card !== ex.word.id));
    }
    if (r.silent) return next();
    if (ex.t !== 'speak') {
      if (!ex.again) { s.total++; if (r.ok) s.right++; }
      if (ex.card) { s.seen.add(ex.card); if (!r.ok) s.misses[ex.card] = (s.misses[ex.card] ?? 0) + 1; }
      if (!r.ok && !test) onMiss();
    }
    if (getProgress().settings.sounds) (r.ok ? fx.right : fx.wrong)();
    if (!r.ok && navigator.userActivation?.hasBeenActive) navigator.vibrate?.(60);
    setFb(r);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (document.querySelector('dialog[open]')) return;
      const typing = (e.target as HTMLElement).matches?.('input,textarea');
      if (e.key === 'Enter') {
        const b = document.querySelector<HTMLButtonElement>('.sheet .btn') ?? document.querySelector<HTMLButtonElement>('.foot [data-enter]');
        if (b && !b.disabled) { e.preventDefault(); b.click(); }
      } else if (/^[1-4]$/.test(e.key) && !typing) document.querySelector<HTMLButtonElement>(`.session .option[data-key="${e.key}"]`)?.click();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  });
  useEffect(() => stopAudio, []);

  if (end) return <EndView session={session} end={end} onExit={onExit} onNext={onNext} />;
  if (!ex) return <div class="session"><div class="scroll"><div class="body center"><Galo /><p>Здесь пока нечего тренировать. Сначала пройди пару уроков.</p></div></div><div class="foot"><button type="button" class="btn primary wide" onClick={onExit}>Назад</button></div></div>;

  const skipSpeak = () => {
    const rest = queue.slice(at + 1).filter((e) => e.t !== 'speak');
    stopAudio();
    stat.current.mark = Date.now();
    if (!rest.length) return session.mode === 'speaking' && !stat.current.spoken ? onExit() : finish();
    setQueue([...queue.slice(0, at + 1), ...rest]);
    setAt(at + 1);
  };
  const h = hearts(p);
  const view = () => {
    const c = { locked: !!fb, submit };
    switch (ex.t) {
      case 'intro': return <X.Intro ex={ex} {...c} />;
      case 'tip': return <X.Tip ex={ex} {...c} />;
      case 'choice': return <X.Choice ex={ex} {...c} />;
      case 'match': return <X.Match ex={ex} {...c} />;
      case 'type': return <X.TypeIt ex={ex} {...c} />;
      case 'dictation': return <X.Dictation ex={ex} {...c} />;
      case 'build': return <X.Build ex={ex} {...c} />;
      case 'gap': return <X.Gap ex={ex} {...c} />;
      case 'speak': return <X.Speak ex={ex} {...c} skipAll={skipSpeak} />;
      case 'story': return <X.Story ex={ex} {...c} />;
      case 'read': return <X.Read ex={ex} {...c} />;
      case 'role': return <Role ex={ex} {...c} />;
      case 'talk': return <TalkView ex={ex} {...c} />;
      case 'quiz': return <X.Quiz ex={ex} {...c} />;
      case 'reply': return <X.Reply ex={ex} {...c} />;
      case 'speed': return <X.Speed ex={ex} {...c} />;
    }
  };

  // Разбор ошибки: что именно не совпало, почему и где об этом прочитать.
  const found = fb && !fb.ok && fb.given && fb.answer && normalize(fb.given) ? explain(fb.given, fb.answer) : null;
  const diff = fb && !fb.ok && fb.given && fb.answer ? marks(fb.given, fb.answer) : null;
  const verb = ex.t === 'gap' ? ex.verb : undefined;
  const why = fb?.why ?? found?.text;
  // В грамматическом задании правило своё, иначе показываем только уже пройденную тему.
  const met = (u?: string) => (u && (p.skipped[u] || p.lessons[`${u}:grammar`] || (session.mode === 'lesson' && session.unit.id === u)) ? u : undefined);
  const ruleUnit = test ? undefined : ex.card?.startsWith('g:') ? ex.card.slice(2) : met(found?.unit);

  return <div class="session">
    <header class="session-top">
      <button type="button" class="icon-btn" aria-label="Выйти из урока" onClick={() => setAsk(true)}><Icon name="close" /></button>
      <div class="bar" role="progressbar" aria-label="Прогресс урока" aria-valuenow={at} aria-valuemin={0} aria-valuemax={queue.length}><i style={{ width: `${(at / queue.length) * 100}%` }} /></div>
      {useHearts && <span class="hearts" aria-label={`Сердечек: ${h.n}`}><Heart full={h.n > 0} />{h.n}</span>}
      {test && <span class="hearts">ошибок {errors} из {TEST_ERRORS}</span>}
    </header>
    <div class="scroll" ref={scroll}>{ex.again && <p class="again">Ещё раз то, где была ошибка</p>}<Fragment key={ex.key}>{view()}</Fragment></div>
    {fb && <div class={`sheet ${fb.ok ? 'ok' : 'bad'}`} role="status"><div class="sheet-in">
      <div class="sheet-text"><b>{fb.title ?? (fb.ok ? fb.note ?? 'Верно!' : 'Правильно так:')}</b>
        {fb.answer && (!fb.ok || fb.note || fb.ru || fb.title) && <p class="ans">{fb.say && <Say text={fb.say} />}<span>{diff ? diff.map((m, i) => <Fragment key={i}>{i > 0 && !m.glue && ' '}{m.ok ? m.w : <mark>{m.w}</mark>}</Fragment>) : fb.answer}</span></p>}
        {fb.ru && !(verb && !fb.ok) && <p class="small">{fb.ru}</p>}
        {why && <p class="why">{why}</p>}
        {!fb.ok && verb && <TenseForms inf={verb.inf} tense={verb.tense} on={verb.person} />}
        {!fb.ok && (verb || ruleUnit) && <button type="button" class="rule-link" onClick={() => setRule(verb ? verb.inf : ruleUnit!)}>{verb ? 'Все времена этого глагола' : 'Открыть правило'}</button>}</div>
      <button type="button" class={`btn wide ${fb.ok ? 'go' : 'stop'}`} onClick={next}>Дальше</button></div></div>}
    {rule && <Dialog label="Правило" onClose={() => setRule(null)}>
      {unitById.has(rule) ? <><h2>{unitById.get(rule)!.tip.title}</h2><TipBody body={unitById.get(rule)!.tip.body} /></> : <><h2 lang="pt-PT">{rule}</h2><VerbTable inf={rule} first={verb?.tense} /></>}
      <form method="dialog"><button class="btn primary wide">Понятно</button></form></Dialog>}
    {rescue && <Dialog label="Сердечки закончились" onClose={() => { changeHearts(3); setRescue(false); }}>
      <Galo mood="sad" size={96} /><h2>Сердечки закончились</h2><p>Урок не пропал. Сейчас разберём то, где были ошибки, и за это вернутся 3 сердечка.</p>
      <form method="dialog"><button class="btn primary wide">Разобрать ошибки</button></form></Dialog>}
    {ask && <Dialog label="Выход из урока" onClose={() => setAsk(false)}><h2>Выйти?</h2><p>Этот урок придётся начать сначала. Остальной прогресс сохранён.</p>
      <div class="col"><form method="dialog"><button class="btn primary wide">Остаться</button></form><button type="button" class="btn ghost wide" onClick={onExit}>Выйти</button></div></Dialog>}
  </div>;
}

function EndView({ session, end, onExit, onNext }: { session: Session; end: End; onExit: () => void; onNext: (s: Session) => void }) {
  const { p } = useStore();
  const fresh = useMemo(takeFresh, []);
  const s = streak(p);
  const failed = end.passed === false;
  const nx = nextLesson(p);
  const acc = end.total ? Math.round((end.right / end.total) * 100) : 100;
  const unit = session.mode === 'lesson' ? session.unit : null;
  const whole = unit && session.mode === 'lesson' && session.kind === 'final' && unitDone(p, unit);
  const title = whole ? `Тема «${unit.ru}» собрана` : end.passed ? 'Этап засчитан!' : failed ? 'Пока рано'
    : session.mode === 'story' ? (session.story.packs ? 'Рассказ прочитан' : 'Глава прочитана') : session.mode === 'talk' ? 'Три круга позади'
    : session.mode === 'pack' ? (nextPart(p, session.pack) === undefined ? `Набор «${session.pack.ru}» пройден` : `Часть ${session.part + 1} пройдена`) : session.mode === 'role' ? 'Роль сыграна'
    : session.mode === 'review' ? 'Повторение готово' : session.mode !== 'lesson' ? 'Готово' : acc === 100 ? 'Без ошибок!' : 'Урок пройден';
  const part = session.mode === 'pack' ? nextPart(p, session.pack) : undefined;
  const tale = session.mode === 'pack' && part === undefined ? course.stories.find((x) => x.packs?.includes(session.pack.id) && !storyRead(p, x)) : undefined;
  const onward = !failed && nx && session.mode !== 'test' && session.mode !== 'pack';
  return <div class="session end"><div class="scroll"><div class="body center">
    {whole ? <div class="panel end-panel">{[0, 1, 2, 3, 4, 5].map((i) => <div key={i} class="tile done" style={{ animationDelay: `${i * 90}ms` }}><Tile stage={course.stages.indexOf(stageOf(unit))} n={unitIndex.get(unit.id)!} /></div>)}</div> : <Galo mood={failed ? 'sad' : 'happy'} size={140} />}
    <h1>{title}</h1>
    {failed && <p>Ошибок больше {TEST_ERRORS}. Начни этап по порядку: знакомые уроки пройдёшь быстро.</p>}
    {end.passed && <p>Все темы этапа открыты. Его слова появятся в повторении в ближайшие две недели, чтобы проверить, что ты их помнишь.</p>}
    <dl class="stats">
      <div><dt>Очки</dt><dd>+{end.xp}</dd></div>
      {end.total > 0 && <div><dt>Точность</dt><dd>{acc}%</dd></div>}
      <div><dt>Время</dt><dd>{Math.max(1, Math.round(end.ms / 60000))} мин</dd></div>
    </dl>
    {end.fresh > 0 && <p>{session.mode === 'verbs' ? `${end.fresh} ${plural(end.fresh, 'новая карточка', 'новые карточки', 'новых карточек')} с глаголами теперь в повторении.` : session.mode === 'lesson' && session.kind === 'grammar' ? 'Правило теперь будет в повторении.' : `${wordsN(end.fresh)} теперь в повторении.`}</p>}
    {end.healed && <p class="row"><Heart /> Вернулось 2 сердечка</p>}
    {s.run > 0 && session.mode !== 'test' && <p>Серия: {days(s.run)}</p>}
    {fresh.map((a) => <div class="award" key={a.id}><span>{a.icon}</span><div><b lang="pt-PT">{a.title}</b><small>{a.about}</small></div></div>)}
  </div></div>
    <div class="foot col">
      {onward && <button type="button" class="btn primary wide" data-enter onClick={() => onNext({ mode: 'lesson', ...nx })}>Следующий урок</button>}
      {session.mode === 'pack' && part !== undefined && <button type="button" class="btn primary wide" data-enter onClick={() => onNext({ ...session, part })}>Следующая часть</button>}
      {tale && <button type="button" class="btn primary wide" data-enter onClick={() => onNext({ mode: 'story', story: tale })}>Прочитать рассказ с этими словами</button>}
      <button type="button" class={`btn wide ${onward || part !== undefined || tale ? 'ghost' : 'primary'}`} onClick={onExit}>{session.mode === 'lesson' || session.mode === 'test' ? 'На главную' : 'Закончить'}</button>
    </div></div>;
}
