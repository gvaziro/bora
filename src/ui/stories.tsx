import { useEffect, useRef, useState } from 'preact/hooks';
import { wordKey } from '../../shared/hash.js';
import { play, preload, stopAudio } from '../lib/audio';
import { wordOf } from '../lib/course';
import { ruOf } from '../lib/lesson';
import { addOwn, findOwn, learnWord, useStore } from '../lib/store';
import type { Story } from '../lib/types';
import { verbByInf } from '../lib/verbs';
import { Icon } from './art';
import { Dialog, Say, toast } from './common';

/** Из текста берём не «moro», а начальную форму: её и стоит учить. Слово курса или набора учим как есть, без копии в «Моих словах». */
function entry(word: string, ru: string): { pt: string; ru: string; id?: string } {
  const w = wordOf(word, ru);
  if (w) return { pt: w.pt.join(' / '), ru: ruOf(w), id: w.id };
  const inf = ru.match(/^(\S+): /)?.[1], v = inf && verbByInf.get(inf);
  return v ? { pt: v.inf, ru: v.ru } : { pt: word, ru };
}
type Pick = { word: string; ru: string; line: number };

/** Текст истории: слушать подряд, касаться слов, открывать перевод. */
export function StoryText({ story }: { story: Story }) {
  const { p } = useStore();
  const [now, setNow] = useState(-1);
  const [slow, setSlow] = useState(false);
  const [text, setText] = useState(true);
  const [ru, setRu] = useState(false);
  const [pick, setPick] = useState<Pick | null>(null);
  const run = useRef(0), slowRef = useRef(false);
  const list = useRef<HTMLOListElement>(null);
  slowRef.current = slow;
  useEffect(() => { preload(story.lines.slice(0, 6).map((l) => l.pt)); return () => { run.current++; stopAudio(); }; }, []);
  useEffect(() => { if (now >= 0) list.current?.children[now]?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [now]);

  const stop = () => { run.current++; stopAudio(); setNow(-1); };
  const from = async (start: number) => {
    const id = ++run.current;
    for (let i = start; i < story.lines.length; i++) {
      setNow(i);
      preload(story.lines.slice(i + 1, i + 3).map((l) => l.pt));
      const ok = await play(story.lines[i].pt, { slow: slowRef.current });
      if (run.current !== id) return;
      if (!ok) { toast('Нет звука: запись не загрузилась'); break; }
      await new Promise((r) => setTimeout(r, slowRef.current ? 700 : 350));
      if (run.current !== id) return;
    }
    setNow(-1);
  };
  const tap = (raw: string, line: number) => {
    const key = wordKey(raw), meaning = story.dict[key];
    stop();
    if (!meaning) return void play(story.lines[line].pt, { slow });
    setPick({ word: key, ru: meaning, line });
  };
  const word = pick && entry(pick.word, pick.ru);
  const saved = word && (word.id ? !!p.cards[word.id] : !!findOwn(p, word.pt));
  return <>
    <div class="row wrap">
      <button type="button" class="btn small" onClick={() => (now >= 0 ? stop() : void from(0))}><Icon name={now >= 0 ? 'stop' : 'play'} /> {now >= 0 ? 'Стоп' : 'Слушать'}</button>
      <button type="button" class={`btn small ${slow ? '' : 'ghost'}`} aria-pressed={slow} onClick={() => setSlow(!slow)}>Медленнее</button>
      <button type="button" class="btn small ghost" onClick={() => setText(!text)}>{text ? 'Скрыть текст' : 'Показать текст'}</button>
      {text && <button type="button" class={`btn small ${ru ? '' : 'ghost'}`} aria-pressed={ru} onClick={() => setRu(!ru)}>Перевод</button>}
    </div>
    <ol class="reader" ref={list}>{story.lines.map((l, i) => <li key={i} class={now === i ? 'now' : ''}>
      <button type="button" class="from" aria-label={`Слушать с предложения ${i + 1}`} onClick={() => void from(i)}><Icon name="play" size={14} /></button>
      <div><p lang="pt-PT" class={text ? '' : 'blur'} aria-hidden={!text}>{l.pt.split(/(\s+)/).map((w, j) => (/\S/.test(w)
        ? <span key={j} role="button" tabIndex={text ? 0 : -1} class={`w ${story.dict[wordKey(w)] ? '' : 'name'}`} onClick={() => text && tap(w, i)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); tap(w, i); } }}>{w}</span> : ' '))}</p>
        {text && ru && <p class="ru">{l.ru}</p>}</div></li>)}</ol>
    {pick && word && <Dialog label="Перевод слова" onClose={() => setPick(null)}>
      <div><h2 lang="pt-PT">{pick.word}</h2><p>{pick.ru}</p></div>
      <div class="row quote"><Say text={story.lines[pick.line].pt} /><div><p lang="pt-PT">{story.lines[pick.line].pt}</p><p class="muted small">{story.lines[pick.line].ru}</p></div></div>
      <div class="col">
        {saved ? <p class="muted">{word.id ? 'Это слово уже в повторении.' : 'Это слово уже в «Моих словах».'}</p>
          : word.id ? <button type="button" class="btn wide" onClick={() => { learnWord(word.id!); toast(`«${word.pt}» теперь в повторении`); setPick(null); }}>Повторять: {word.pt}</button>
          : <button type="button" class="btn wide" onClick={() => { if (addOwn(word.pt, word.ru, story.lines[pick.line].pt)) toast(`«${word.pt}» теперь в «Моих словах»`); setPick(null); }}>Добавить в мои слова</button>}
        <form method="dialog"><button class="btn primary wide">Читать дальше</button></form>
      </div></Dialog>}
  </>;
}
