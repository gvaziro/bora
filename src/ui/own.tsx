import { useState } from 'preact/hooks';
import { strength } from '../lib/srs';
import { addOwn, findOwn, OWN_LIMIT, ownWords, removeOwn, useStore } from '../lib/store';
import { Icon } from './art';
import { copyText, Say, Strength, toast, wordsN } from './common';
import type { Session } from './player';

export function OwnWords({ start, onExit }: { start: (s: Session) => void; onExit: () => void }) {
  const { p } = useStore();
  const [pt, setPt] = useState(''), [ru, setRu] = useState('');
  const list = ownWords(p), twin = pt.trim() ? findOwn(p, pt) : undefined;
  const add = (e: Event) => {
    e.preventDefault();
    if (!addOwn(pt, ru)) return toast('Такое слово уже есть');
    toast(`«${pt.trim()}» добавлено в повторение`);
    setPt(''); setRu('');
    (e.target as HTMLFormElement).querySelector('input')?.focus();
  };
  // Сначала самые непрочные: их и правда стоит повторить.
  const train = [...list].sort((a, b) => (p.cards[a.id]?.s ?? 0) - (p.cards[b.id]?.s ?? 0)).slice(0, 12).map((o) => o.id);
  return <div class="page"><button type="button" class="back" onClick={onExit}><Icon name="back" /> Назад</button>
    <h1>Мои слова</h1>
    <p class="muted">Вывеска, письмо от хозяина квартиры, слово из разговора. Запиши, и оно придёт в повторение вместе со словами курса.</p>
    <form class="form block own-form" onSubmit={add}>
      <label>По-португальски<input required maxLength={OWN_LIMIT.pt} lang="pt-PT" autocapitalize="off" autocomplete="off" spellcheck={false} placeholder="a chave" value={pt} onInput={(e) => setPt((e.target as HTMLInputElement).value)} /></label>
      <label>Перевод<input required maxLength={OWN_LIMIT.ru} autocapitalize="off" autocomplete="off" placeholder="ключ" value={ru} onInput={(e) => setRu((e.target as HTMLInputElement).value)} /></label>
      {twin && <p class="muted small">Уже есть: {twin.ru}</p>}
      <button class="btn primary" disabled={!pt.trim() || !ru.trim() || !!twin}>Добавить</button>
    </form>
    {list.length > 0 ? <>
      <div class="row between"><h2>{wordsN(list.length)}</h2><button type="button" class="btn small" onClick={() => start({ mode: 'review', ids: train })}>Повторить</button></div>
      <ul class="words">{list.map((o) => <li key={o.id}><Say text={o.pt} /><span class="w"><b lang="pt-PT">{o.pt}</b><span>{o.ru}</span>{o.ctx && <span lang="pt-PT" class="ctx">{o.ctx}</span>}</span><Strength n={strength(p.cards[o.id])} />
        <button type="button" class="icon-btn" aria-label={`Скопировать слово ${o.pt}`} onClick={() => void copyText(o.pt)}><Icon name="copy" size={18} /></button>
        <button type="button" class="icon-btn" aria-label={`Удалить слово ${o.pt}`} onClick={() => { removeOwn(o.id); toast(`«${o.pt}» удалено`); }}><Icon name="close" size={18} /></button></li>)}</ul>
    </> : <p class="muted">Пока пусто. Слова можно добавлять и прямо из историй: коснись незнакомого слова в тексте.</p>}
  </div>;
}
