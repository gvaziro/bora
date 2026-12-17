import type { ComponentChildren } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { deviceVoice, fx, play, preload, stopAudio } from '../lib/audio';
import { check, heard, normalize, sameWords } from '../lib/text';
import { buzz } from '../lib/haptic';
import { canRecognize, canRecord, listen, record } from '../lib/speech';
import { ruOf, shuffle } from '../lib/lesson';
import { wordById } from '../lib/course';
import { getProgress } from '../lib/store';
import type { Exercise, Line, Word } from '../lib/types';
import { tenseById } from '../lib/verbs';
import { Icon } from './art';
import { Say, TipBody } from './common';
import { openWord, painted, Pt, wordAt } from './pt';
import { StoryText } from './stories';
import { verbTitle } from './verbs';

export type Result = { ok: boolean; title?: string; answer?: string; ru?: string; say?: string; note?: string; silent?: boolean; score?: number; given?: string; why?: string; spoken?: number; known?: boolean; /** answer по-португальски, а это его перевод: слова ответа можно нажимать */ tr?: string };
export type ExProps<T extends Exercise['t']> = { ex: Extract<Exercise, { t: T }>; locked: boolean; submit: (r: Result) => void; /** слово подсмотрели до ответа */ peek?: () => void };

const NOTES = {
  accent: 'Верно, но посмотри на знаки над буквами:',
  typo: 'Верно, только с опечаткой:',
  article: 'Верно. Учи слово вместе с артиклем:',
};
const Check = ({ onClick, disabled, text = 'Проверить' }: { onClick: () => void; disabled?: boolean; text?: string }) => (
  <div class="foot"><button type="button" class="btn primary wide" disabled={disabled} onClick={onClick} data-enter>{text}</button></div>
);
/** Отклик на касание: толчок под пальцем и мягкая нота. n: каким по счёту встало слово. */
const touch = (n = 0, off = false) => {
  buzz(off ? 6 : 10);
  if (getProgress().settings.sounds) { if (off) fx.untap(n); else fx.tap(n); }
};
/** Второй голос помогает привыкнуть к разным людям, а не к одному диктору. */
const alt = () => getProgress().settings.altVoice && Math.random() < 0.35;

/** Пример с выделенным словом. */
export const Example = ({ word }: { word: Word }) => {
  const { pt, ru, at } = word.ex!;
  return <Pt text={pt} ru={ru} bold={at} />;
};

export function Intro({ ex, submit }: ExProps<'intro'>) {
  const w = ex.word;
  useEffect(() => { void play(w.pt[0]); }, []);
  return <>
    <div class="body center">
      <p class="task">Новое слово</p>
      <div class="word-card">
        <Say text={w.pt[0]} big />
        <p class="pt-big" lang="pt-PT"><Pt text={w.pt[0]} ru={ruOf(w)} /></p>
        {w.pt.length > 1 && <p class="muted" lang="pt-PT">{w.pt.slice(1).join(', ')}</p>}
        <p class="ru-big">{w.ru.join(', ')}</p>
        {w.note && <p class="note">{w.note}</p>}
        <Say text={w.pt[0]} slow />
      </div>
      {w.ex && <div class="row quote"><Say text={w.ex.pt} label="Послушать пример" /><div><p lang="pt-PT"><Example word={w} /></p><p class="muted small">{w.ex.ru}</p></div></div>}
      <p class="muted">Повтори вслух два раза{Object.keys(getProgress().lessons).length < 4 && '. А если коснуться любого португальского слова, откроется перевод и правило'}</p>
    </div>
    <div class="foot col"><button type="button" class="btn primary wide" data-enter onClick={() => submit({ ok: true, silent: true })}>Дальше</button>
      {ex.skippable && <button type="button" class="btn ghost wide" onClick={() => submit({ ok: true, silent: true, known: true })}>Уже знаю</button>}</div>
  </>;
}

export function Tip({ ex, submit }: ExProps<'tip'>) {
  return <>
    <div class="body"><p class="task">Правило</p><h2>{ex.unit.tip.title}</h2><TipBody body={ex.unit.tip.body} /></div>
    <Check text="Понятно, тренируемся" onClick={() => submit({ ok: true, silent: true })} />
  </>;
}

type OptionsProps = { options: string[]; picked: string | null; answer: string; locked: boolean; onPick: (o: string) => void; lang?: string; ru?: string };
/** До ответа варианты выбирают, а после ответа португальские слова в них можно нажимать. ru: перевод верного. */
export function Options({ options, picked, answer, locked, onPick, lang, ru }: OptionsProps) {
  return <div class="options" role="group">{options.map((o, i) => {
    const cls = `option ${picked === o ? 'picked' : ''} ${locked && o === answer ? 'right' : ''} ${locked && picked === o && o !== answer ? 'wrong' : ''}`;
    return locked && lang ? <div key={o} lang={lang} class={cls}><span class="num">{i + 1}</span><span><Pt text={o} ru={o === answer ? ru : undefined} /></span></div>
      : <button type="button" key={o} lang={lang} data-key={i + 1} disabled={locked} class={cls} onClick={() => onPick(o)}><span class="num">{i + 1}</span><span>{o}</span></button>;
  })}</div>;
}

/** Что значит выбранный неверный вариант: тогда ошибка учит сразу двум словам. */
function meaning(o: string): string | undefined {
  for (const { word } of wordById.values()) {
    if (word.pt[0] === o) return `{${o}} значит «${ruOf(word)}».`;
    if (ruOf(word) === o) return `«${o}» по-португальски {${word.pt[0]}}.`;
  }
}
export function Choice({ ex, locked, submit, peek }: ExProps<'choice'>) {
  const [pick, setPick] = useState<string | null>(null);
  const voice = useMemo(alt, []);
  useEffect(() => { if (ex.dir !== 'ru-pt') void play(ex.say, { alt: voice }); }, []);
  const go = (o: string) => {
    setPick(o);
    if (ex.dir === 'ru-pt') void play(o);
    const toPt = ex.dir === 'ru-pt', ok = o === ex.answer;
    submit({ ok, answer: toPt ? ex.answer : ex.say, tr: toPt ? ex.prompt : ex.answer, ru: toPt || ok ? undefined : ex.answer, say: ex.say, why: o === ex.answer ? undefined : meaning(o) });
  };
  return <div class="body">
    <p class="task">{ex.dir === 'audio-ru' ? 'Что ты слышишь?' : ex.dir === 'ru-pt' ? 'Как это по-португальски?' : 'Что это значит?'}</p>
    <div class="prompt">
      {ex.dir === 'audio-ru' ? <div class="row"><Say text={ex.say} big alt={voice} /><Say text={ex.say} slow /></div>
        : ex.dir === 'pt-ru' ? <><Say text={ex.say} /><p class="pt-big" lang="pt-PT"><Pt text={ex.prompt} ru={locked ? ex.answer : undefined} peek={locked ? undefined : peek} /></p></>
          : <p class="ru-big">{ex.prompt}</p>}
    </div>
    <Options options={ex.options} picked={pick} answer={ex.answer} locked={locked} onPick={go} ru={ex.prompt} lang={ex.dir === 'ru-pt' ? 'pt-PT' : undefined} />
  </div>;
}

export function Match({ ex, submit }: ExProps<'match'>) {
  const left = useMemo(() => shuffle(ex.pairs.map((p) => p.pt)), []);
  const right = useMemo(() => shuffle(ex.pairs.map((p) => p.ru)), []);
  const [a, setA] = useState<string | null>(null);
  const [b, setB] = useState<string | null>(null);
  const [done, setDone] = useState<string[]>([]);
  const [bad, setBad] = useState(false);
  const ruFor = (pt: string) => ex.pairs.find((p) => p.pt === pt)!.ru;
  const pair = (pt: string | null, ru: string | null) => {
    setA(pt); setB(ru);
    if (!pt || !ru) return;
    if (ruFor(pt) === ru) {
      const d = [...done, pt];
      if (getProgress().settings.sounds) fx.right();
      setDone(d); setA(null); setB(null);
      if (d.length === ex.pairs.length) setTimeout(() => submit({ ok: true, silent: true }), 450);
    } else {
      setBad(true);
      buzz(45);
      if (getProgress().settings.sounds) fx.untap(0);
      setTimeout(() => { setBad(false); setA(null); setB(null); }, 500);
    }
  };
  const cls = (sel: boolean, gone: boolean) => `option ${sel ? (bad ? 'wrong' : 'picked') : ''} ${gone ? 'gone' : ''}`;
  return <div class="body">
    <p class="task">Найди пары</p>
    <div class="match">
      <div>{left.map((t) => { const gone = done.includes(t); return <button type="button" key={t} lang="pt-PT" disabled={gone || bad} class={cls(a === t, gone)} onClick={() => { buzz(); void play(t); pair(t, b); }}>{t}</button>; })}</div>
      <div>{right.map((t) => { const gone = done.some((d) => ruFor(d) === t); return <button type="button" key={t} disabled={gone || bad} class={cls(b === t, gone)} onClick={() => { if (a) buzz(); else touch(1); pair(a, t); }}>{t}</button>; })}</div>
    </div>
  </div>;
}

const LETTERS = ['ã', 'á', 'à', 'â', 'ç', 'é', 'ê', 'í', 'ó', 'ô', 'õ', 'ú'];
type InputProps = { value: string; set: (v: string) => void; locked: boolean; onEnter: () => void; label: string; short?: boolean };
function PtInput({ value, set, locked, onEnter, label, short }: InputProps) {
  const ref = useRef<any>(null);
  // На телефоне клавиатура сама не выскакивает, чтобы не закрывать задание.
  useEffect(() => { if (matchMedia('(hover: hover)').matches) ref.current?.focus(); }, []);
  const put = (ch: string) => {
    const el = ref.current as HTMLInputElement;
    const s = el.selectionStart ?? value.length, e = el.selectionEnd ?? s;
    set(value.slice(0, s) + ch + value.slice(e));
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(s + 1, s + 1); });
  };
  const common = {
    ref, value, disabled: locked, lang: 'pt-PT', 'aria-label': label, placeholder: 'Пиши по-португальски',
    autocapitalize: 'off' as const, autocomplete: 'off' as const, autocorrect: 'off', spellcheck: false, enterkeyhint: 'done' as const,
    onInput: (e: Event) => set((e.target as HTMLInputElement).value),
    onKeyDown: (e: KeyboardEvent) => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); onEnter(); } },
  };
  return <div class="pt-input">
    {short ? <input type="text" {...common} /> : <textarea rows={2} {...common} />}
    <div class="letters">{LETTERS.map((l) => <button type="button" key={l} disabled={locked} tabIndex={-1} onPointerDown={(e) => e.preventDefault()} onClick={() => { touch(2); put(l); }} aria-label={`Буква ${l}`}>{l}</button>)}</div>
  </div>;
}
const GiveUp = ({ text, onGiveUp, onCheck, disabled }: { text: string; onGiveUp: () => void; onCheck: () => void; disabled: boolean }) => (
  <div class="foot two"><button type="button" class="btn ghost" onClick={onGiveUp}>{text}</button><button type="button" class="btn primary" disabled={disabled} onClick={onCheck}>Проверить</button></div>
);

export function TypeIt({ ex, locked, submit }: ExProps<'type'>) {
  const [v, setV] = useState('');
  const go = () => {
    if (locked || !normalize(v)) return;
    const r = check(v, ex.answers, ex.strict);
    void play(r.best);
    submit({ ok: r.ok, answer: r.best, tr: ex.prompt, note: r.note && NOTES[r.note], say: r.best, given: v });
  };
  return <>
    <div class="body"><p class="task">Напиши по-португальски</p><div class="prompt"><p class="ru-big">{ex.prompt}</p></div>
      <PtInput value={v} set={setV} locked={locked} onEnter={go} label="Перевод" short={ex.answers[0].length < 28} /></div>
    {!locked && <GiveUp text="Не знаю" disabled={!normalize(v)} onCheck={go} onGiveUp={() => { void play(ex.answers[0]); submit({ ok: false, title: 'Запомни:', answer: ex.answers[0], tr: ex.prompt, say: ex.answers[0] }); }} />}
  </>;
}

export function Dictation({ ex, locked, submit }: ExProps<'dictation'>) {
  const [v, setV] = useState('');
  const text = ex.answers[0];
  useEffect(() => { void play(text); }, []);
  const go = () => {
    if (locked || !normalize(v)) return;
    const r = check(v, ex.answers);
    submit({ ok: r.ok, answer: r.best, ru: ex.ru, tr: ex.ru, note: r.note && NOTES[r.note], say: r.best, given: v });
  };
  return <>
    <div class="body"><p class="task">Напиши, что слышишь</p>
      <div class="prompt"><div class="row"><Say text={text} big /><Say text={text} slow /></div></div>
      <PtInput value={v} set={setV} locked={locked} onEnter={go} label="Диктант" /></div>
    {!locked && <GiveUp text="Не разобрать" disabled={!normalize(v)} onCheck={go} onGiveUp={() => submit({ ok: false, title: 'Вот что было сказано:', answer: text, ru: ex.ru, tr: ex.ru, say: text })} />}
  </>;
}

export function Build({ ex, locked, submit, peek }: ExProps<'build'>) {
  const [used, setUsed] = useState<number[]>([]);
  const toRu = ex.dir === 'pt-ru';
  useEffect(() => { if (ex.dir !== 'ru-pt') void play(ex.say); }, []);
  const text = used.map((i) => ex.tiles[i]).join(' ');
  const go = () => {
    const r = toRu ? { ok: ex.answers.some((a) => sameWords(a, text)), best: ex.answers[0] } : check(text, ex.answers);
    if (!toRu) void play(r.best);
    submit({ ok: r.ok, answer: r.best, ru: ex.dir === 'audio-pt' ? ex.prompt : undefined, tr: toRu ? undefined : ex.prompt, say: ex.say, given: toRu ? undefined : text });
  };
  const lang = toRu ? undefined : 'pt-PT';
  return <>
    <div class="body"><p class="task">{ex.dir === 'audio-pt' ? 'Собери то, что слышишь' : toRu ? 'Собери перевод' : 'Собери фразу по-португальски'}</p>
      <div class="prompt">{ex.dir === 'audio-pt' ? <div class="row"><Say text={ex.say} big /><Say text={ex.say} slow /></div>
        : toRu ? <><Say text={ex.say} /><p class="pt-mid" lang="pt-PT"><Pt text={ex.prompt} ru={locked ? ex.answers[0] : undefined} peek={locked ? undefined : peek} /></p></>
          : <p class="ru-big">{ex.prompt}</p>}</div>
      <div class="answer-line" lang={lang} aria-label="Твой ответ">{used.map((i, n) => <button type="button" key={i} class="chip in" disabled={locked && toRu} onClick={() => { if (locked) return openWord({ text, i: wordAt(text, used.slice(0, n).reduce((a, x) => a + ex.tiles[x].length + 1, 0)), ru: ex.prompt }); touch(used.indexOf(i), true); setUsed(used.filter((x) => x !== i)); }}>{ex.tiles[i]}</button>)}</div>
      <div class="bank" lang={lang}>{ex.tiles.map((t, i) => <button type="button" key={i} class={`chip ${used.includes(i) ? 'spent' : ''}`} disabled={locked || used.includes(i)} onClick={() => { touch(used.length); setUsed([...used, i]); }}>{t}</button>)}</div>
    </div>
    {!locked && <Check disabled={!used.length} onClick={go} />}
  </>;
}

export function Gap({ ex, locked, submit }: ExProps<'gap'>) {
  const [v, setV] = useState('');
  // В начале предложения слово пишется с большой буквы.
  const fill = (x: string) => (ex.text.startsWith('___') ? x.slice(0, 1).toUpperCase() + x.slice(1) : x);
  const full = ex.text.replace('___', fill(ex.answer));
  const ru = ex.ru || (ex.verb && verbTitle(ex.verb.inf));
  const tense = ex.verb && tenseById.get(ex.verb.tense)!;
  const done = (val: string) => {
    if (locked || !normalize(val)) return;
    setV(val);
    const r = check(val, [ex.answer], true);
    void play(ex.say);
    submit({ ok: r.ok, answer: full, ru, tr: ru, note: r.note && NOTES[r.note], say: ex.say, given: ex.text.replace('___', fill(val.trim())), why: r.ok ? undefined : ex.mean?.[val] });
  };
  const shown = v && (!ex.typed || locked) ? v : ' ';
  return <>
    <div class="body"><p class="task">{ex.typed ? 'Впиши пропущенное' : ex.label}</p>
      <div class="prompt col"><p class="pt-mid" lang="pt-PT"><Pt text={ex.text} ru={ex.verb ? undefined : ru} slot={<span class={`slot ${v ? 'full' : ''}`}>{shown}</span>} /></p>
        {ex.verb ? <><p><b lang="pt-PT">{ex.verb.inf}</b> <span class="muted">{ru!.split(': ')[1]}</span></p><p class="hint"><span lang="pt-PT">{tense!.pt}</span>, {tense!.ru}</p></>
          : <><p class="muted">{ru}</p>{ex.hint && <p class="hint">{ex.hint}</p>}</>}</div>
      {ex.typed ? <PtInput value={v} set={setV} locked={locked} onEnter={() => done(v)} label="Пропущенное слово" short />
        : <Options options={ex.options} picked={v || null} answer={ex.answer} locked={locked} onPick={done} lang="pt-PT" />}
    </div>
    {ex.typed && !locked && <GiveUp text="Не знаю" disabled={!normalize(v)} onCheck={() => done(v)} onGiveUp={() => { void play(ex.say); submit({ ok: false, title: 'Запомни:', answer: full, ru, tr: ru, say: ex.say }); }} />}
  </>;
}

/** Фраза, а после записи голоса она же, но с отметками: что расслышалось, а что нет. */
export function Heard({ pt, ru, words }: { pt: string; ru: string; words: { w: string; hit: boolean }[] | null }) {
  const x = words && painted(words.map((w) => ({ w: w.w, c: w.hit ? 'hit' : 'miss' })));
  return <Pt text={x?.text ?? pt} ru={ru} cls={x?.cls} />;
}

export function Speak({ ex, submit, skipAll }: ExProps<'speak'> & { skipAll: () => void }) {
  const [mode, setMode] = useState<'idle' | 'rec' | 'review'>('idle');
  const [live, setLive] = useState('');
  const [words, setWords] = useState<{ w: string; hit: boolean }[] | null>(null);
  const [msg, setMsg] = useState('');
  const [tries, setTries] = useState(0);
  const [mine, setMine] = useState('');
  const [asr, setAsr] = useState(canRecognize());
  const stop = useRef<(() => void) | null>(null);
  useEffect(() => { void play(ex.pt); return () => stop.current?.(); }, []);
  useEffect(() => () => { if (mine) URL.revokeObjectURL(mine); }, [mine]);

  const startAsr = async () => {
    stopAudio(); setMsg(''); setLive(''); setWords(null); setMode('rec');
    const l = listen(setLive);
    stop.current = l.stop;
    const r = await l.result;
    stop.current = null; setMode('idle'); setLive('');
    if (!r.ok) {
      if (r.why === 'unavailable') { setAsr(false); setMsg('Распознавание речи здесь недоступно. Запиши себя и сравни на слух.'); }
      else setMsg(r.why === 'denied' ? 'Нет доступа к микрофону. Разреши его в настройках браузера.' : 'Ничего не слышно. Попробуй ещё раз, поближе к микрофону.');
      return;
    }
    const best = r.texts.map((t) => heard(t, ex.pt)).sort((x, y) => y.score - x.score)[0];
    setWords(best.words); setTries(tries + 1);
    if (best.score >= 0.7) submit({ ok: true, title: best.score === 1 ? 'Отлично сказано!' : 'Хорошо, тебя поймут!', answer: ex.pt, ru: ex.ru, tr: ex.ru, say: ex.pt });
    else setMsg('Понятно не всё. Послушай ещё раз и повтори слова, выделенные красным.');
  };
  const startRec = async () => {
    stopAudio(); setMsg('');
    try {
      const r = await record();
      setMode('rec');
      const end = async () => { stop.current = null; setMine(await r.stop()); setMode('review'); };
      stop.current = () => void end();
      setTimeout(() => stop.current?.(), 8000);
    } catch { setMsg('Нет доступа к микрофону. Разреши его в настройках браузера.'); }
  };
  const compare = async () => { await play(ex.pt); await new Audio(mine).play().catch(() => {}); };
  const tap = () => {
    if (mode === 'rec') stop.current?.();
    else if (asr) void startAsr();
    else if (canRecord()) void startRec();
    else submit({ ok: true, silent: true });
  };
  return <>
    <div class="body center"><p class="task">Скажи вслух</p>
      <div class="prompt col"><div class="row"><Say text={ex.pt} /><Say text={ex.pt} slow /></div>
        <p class="pt-mid" lang="pt-PT"><Heard pt={ex.pt} ru={ex.ru} words={words} /></p><p class="muted">{ex.ru}</p></div>
      {mode === 'review' ? <div class="col">
        <button type="button" class="btn" onClick={() => void compare()}><Icon name="play" /> Образец, потом я</button>
        <div class="row"><button type="button" class="btn ghost" onClick={() => setMode('idle')}>Ещё раз</button><button type="button" class="btn primary" onClick={() => submit({ ok: true, title: 'Записано', answer: ex.pt, ru: ex.ru, tr: ex.ru })}>Похоже</button></div>
      </div> : <button type="button" class={`mic ${mode === 'rec' ? 'on' : ''}`} onClick={tap} aria-label={mode === 'rec' ? 'Остановить' : 'Говорить'}><Icon name={mode === 'rec' ? 'stop' : 'mic'} size={38} /></button>}
      <p class="muted live" aria-live="polite">{mode === 'rec' ? live || 'Слушаю…' : msg || (mode === 'idle' ? 'Нажми и говори' : 'Сравни себя с образцом')}</p>
    </div>
    <div class="foot two"><button type="button" class="btn ghost" onClick={skipAll}>Сейчас не могу говорить</button>{tries > 0 && <button type="button" class="btn" onClick={() => submit({ ok: true, silent: true })}>Дальше</button>}</div>
  </>;
}

type LinesProps = { a?: string; lines: Line[]; showText: boolean; showRu?: boolean; now?: number; onTap: (i: number) => void };
export function DialogueLines({ a, lines, showText, showRu, now, onTap }: LinesProps) {
  const first = a ?? lines[0]?.who;
  return <ol class="lines">{lines.map((l, i) => <li key={i} class={`${l.who === first ? 'a' : 'b'} ${now === i ? 'now' : ''}`}>
    <div class="line" onClick={() => onTap(i)}>
      <button type="button" class="who" aria-label={`${l.who}, послушать реплику ${i + 1}`}><Icon name="sound" size={15} /> {l.who}</button><span lang="pt-PT" class={showText ? '' : 'blur'} aria-hidden={!showText}>{showText ? <Pt text={l.pt} ru={l.ru} /> : l.pt}</span>{showRu && <span class="ru">{l.ru}</span>}
    </div></li>)}</ol>;
}

export function DialoguePlayer({ lines }: { lines: Line[] }) {
  const [now, setNow] = useState(-1);
  const [text, setText] = useState(false);
  const [ru, setRu] = useState(false);
  const run = useRef(0);
  const second = getProgress().settings.altVoice && !!deviceVoice();
  const voice = (i: number) => second && lines[i].who !== lines[0].who;
  useEffect(() => () => { run.current++; stopAudio(); }, []);
  const all = async () => {
    const id = ++run.current;
    if (now >= 0) { stopAudio(); setNow(-1); return; }
    for (let i = 0; i < lines.length; i++) {
      setNow(i);
      await play(lines[i].pt, { alt: voice(i) });
      if (run.current === id) await new Promise((r) => setTimeout(r, 250));
      if (run.current !== id) return;
    }
    setNow(-1);
  };
  const one = async (i: number) => {
    const id = ++run.current;
    setNow(i);
    await play(lines[i].pt, { alt: voice(i) });
    if (run.current === id) setNow(-1);
  };
  return <>
    <div class="row wrap">
      <button type="button" class="btn" onClick={() => void all()}><Icon name={now >= 0 ? 'stop' : 'play'} /> {now >= 0 ? 'Стоп' : 'Слушать'}</button>
      <button type="button" class="btn ghost" onClick={() => setText(!text)}>{text ? 'Скрыть текст' : 'Показать текст'}</button>
      {text && <button type="button" class="btn ghost" onClick={() => setRu(!ru)}>{ru ? 'Без перевода' : 'Перевод'}</button>}
    </div>
    <DialogueLines lines={lines} showText={text} showRu={text && ru} now={now} onTap={(i) => void one(i)} />
  </>;
}

export function Story({ ex, submit }: ExProps<'story'>) {
  useEffect(() => preload(ex.unit.dialogue.lines.map((l) => l.pt)), []);
  return <>
    <div class="body"><p class="task">Диалог</p><h2>{ex.unit.dialogue.title}</h2><p class="muted">Сначала послушай без текста, потом открой его и проверь себя.</p><DialoguePlayer lines={ex.unit.dialogue.lines} /></div>
    <Check text="К вопросам" onClick={() => submit({ ok: true, silent: true })} />
  </>;
}

function Peek({ title, children }: { title: string; children: ComponentChildren }) {
  const [open, setOpen] = useState(false);
  return <details class="peek" onToggle={(e) => setOpen((e.currentTarget as HTMLDetailsElement).open)}><summary>{title}</summary>{open && children}</details>;
}

export function Read({ ex, submit }: ExProps<'read'>) {
  return <>
    <div class="body"><div><p class="task">{ex.story.ru}</p><h2 lang="pt-PT">{ex.story.title}</h2></div>
      <p class="muted">Коснись слова, чтобы увидеть перевод. Не всё понятно с первого раза, и это нормально: послушай ещё раз.</p>
      <StoryText story={ex.story} /></div>
    <Check text="К вопросам" onClick={() => submit({ ok: true, silent: true })} />
  </>;
}

export function Quiz({ ex, locked, submit }: ExProps<'quiz'>) {
  const [pick, setPick] = useState<string | null>(null);
  return <div class="body"><p class="task">{ex.story ? 'Вопрос по истории' : 'Вопрос по диалогу'}</p><div class="prompt"><p class="ru-big">{ex.q}</p></div>
    <Options options={ex.options} picked={pick} answer={ex.answer} locked={locked} onPick={(o) => { setPick(o); submit({ ok: o === ex.answer, answer: ex.answer }); }} />
    {ex.story ? <Peek title="Вернуться к тексту"><StoryText story={ex.story} /></Peek> : ex.unit && <Peek title="Послушать диалог ещё раз"><DialoguePlayer lines={ex.unit.dialogue.lines} /></Peek>}</div>;
}

export function Reply({ ex, locked, submit }: ExProps<'reply'>) {
  const [pick, setPick] = useState<string | null>(null);
  useEffect(() => { const l = ex.before.at(-1); if (l) void play(l.pt); }, []);
  const go = (o: string) => { setPick(o); void play(ex.line.pt); submit({ ok: o === ex.line.pt, answer: ex.line.pt, ru: ex.line.ru, tr: ex.line.ru, say: ex.line.pt }); };
  return <div class="body"><p class="task">Какой ответ подходит?</p>
    <DialogueLines lines={ex.before} showText onTap={(i) => void play(ex.before[i].pt)} />
    <Options options={ex.options} picked={pick} answer={ex.line.pt} ru={ex.line.ru} locked={locked} lang="pt-PT" onPick={go} /></div>;
}

const SPEED_LEN = 60;
export function Speed({ ex, submit }: ExProps<'speed'>) {
  const [left, setLeft] = useState(SPEED_LEN);
  const [on, setOn] = useState(false);
  const [i, setI] = useState(0);
  const [score, setScore] = useState(0);
  const [flash, setFlash] = useState<{ o: string; ok: boolean } | null>(null);
  const it = ex.items[i];
  const opts = useMemo(() => (it ? shuffle([it.ru, ...it.wrong]) : []), [i]);
  const over = on && (left <= 0 || !it);
  useEffect(() => {
    if (!on) return;
    const end = Date.now() + SPEED_LEN * 1000;
    const t = setInterval(() => setLeft(Math.max(0, Math.ceil((end - Date.now()) / 1000))), 200);
    return () => clearInterval(t);
  }, [on]);
  const pick = (o: string) => {
    if (flash || over) return;
    const ok = o === it.ru;
    setFlash({ o, ok });
    buzz(ok ? 10 : 45);
    if (ok) { setScore(score + 1); if (getProgress().settings.sounds) fx.right(); }
    setTimeout(() => { setFlash(null); setI(i + 1); }, ok ? 160 : 800);
  };
  if (!on) return <><div class="body center"><p class="task">На скорость</p><h2>60 секунд</h2><p>Слова ты уже знаешь. Теперь нужно узнавать их сразу, без перевода в голове. Ошибки ничего не стоят.</p></div><Check text="Поехали" onClick={() => setOn(true)} /></>;
  if (over) return <><div class="body center"><p class="task">{left > 0 ? 'Все слова пройдены' : 'Время вышло'}</p><h2 class="huge">{score}</h2><p>{left > 0 ? `из ${ex.items.length} верно, и ещё осталось время` : 'верных ответов за минуту'}</p></div><Check text="Дальше" onClick={() => submit({ ok: true, silent: true, score })} /></>;
  return <div class="body">
    <div class="speed-top"><span class="timer">{left}</span><div class="bar"><i style={{ width: `${(left / SPEED_LEN) * 100}%` }} /></div><b>{score}</b></div>
    <div class="prompt"><p class="pt-big" lang="pt-PT">{it.pt}</p></div>
    <div class="options">{opts.map((o, n) => <button type="button" key={o} data-key={n + 1} class={`option ${flash && o === it.ru ? 'right' : ''} ${flash?.o === o && !flash.ok ? 'wrong' : ''}`} onClick={() => pick(o)}><span class="num">{n + 1}</span><span>{o}</span></button>)}</div>
  </div>;
}
