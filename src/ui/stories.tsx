import { useEffect, useRef, useState } from 'preact/hooks';
import { wordKey } from '../../shared/hash.js';
import { play, preload, stopAudio } from '../lib/audio';
import type { Story } from '../lib/types';
import { Icon } from './art';
import { toast } from './common';
import { Pt } from './pt';

/** Текст истории: слушать подряд, касаться слов, открывать перевод. */
export function StoryText({ story }: { story: Story }) {
  const [now, setNow] = useState(-1);
  const [slow, setSlow] = useState(false);
  const [text, setText] = useState(true);
  const [ru, setRu] = useState(false);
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
  return <>
    <div class="row wrap">
      <button type="button" class="btn small" onClick={() => (now >= 0 ? stop() : void from(0))}><Icon name={now >= 0 ? 'stop' : 'play'} /> {now >= 0 ? 'Стоп' : 'Слушать'}</button>
      <button type="button" class={`btn small ${slow ? '' : 'ghost'}`} aria-pressed={slow} onClick={() => setSlow(!slow)}>Медленнее</button>
      <button type="button" class="btn small ghost" aria-pressed={text} onClick={() => setText(!text)}>{text ? 'Скрыть текст' : 'Показать текст'}</button>
      {text && <button type="button" class={`btn small ${ru ? '' : 'ghost'}`} aria-pressed={ru} onClick={() => setRu(!ru)}>Перевод</button>}
      {now >= 0 && <span class="muted small">Предложение {now + 1} из {story.lines.length}</span>}
    </div>
    <ol class="reader" ref={list}>{story.lines.map((l, i) => <li key={i} class={now === i ? 'now' : ''}>
      <button type="button" class="from" aria-label={`Слушать с предложения ${i + 1}`} onClick={() => void from(i)}><Icon name="play" size={14} /></button>
      <div><p lang="pt-PT" class={text ? '' : 'blur'} aria-hidden={!text}>{text ? <Pt text={l.pt} ru={l.ru} gloss={(w) => story.dict[wordKey(w)]} onTap={stop} /> : l.pt}</p>
        {text && ru && <p class="ru">{l.ru}</p>}</div></li>)}</ol>
  </>;
}
