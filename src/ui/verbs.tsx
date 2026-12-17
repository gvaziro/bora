import { useState } from 'preact/hooks';
import { canSay, play } from '../lib/audio';
import { plain } from '../lib/lesson';
import { strength } from '../lib/srs';
import { useStore } from '../lib/store';
import type { Tense } from '../lib/types';
import { forms, openTenses, openVerbs, PERSONS, sayVerb, TENSES, tenseById, VERBS, verbByInf, verbCard } from '../lib/verbs';
import { unitById } from '../lib/course';
import { Icon } from './art';
import type { Session } from './player';

/** Пять форм одного времени. on: лицо, о котором шла речь в задании. */
export function TenseForms({ inf, tense, on }: { inf: string; tense: Tense; on?: number }) {
  return <ul class="forms" lang="pt-PT">{forms(inf)[tense].map((f, i) => {
    const say = sayVerb(inf, tense, i);
    const body = <><small>{PERSONS[i]}</small><b>{f}</b></>;
    return <li key={i} class={on === i ? 'on' : ''}>{canSay(say) ? <button type="button" onClick={() => void play(say)} aria-label={`${PERSONS[i]} ${f}, послушать`}>{body}</button> : <span>{body}</span>}</li>;
  })}</ul>;
}

export function VerbTable({ inf, first }: { inf: string; first?: Tense }) {
  const list = first ? [tenseById.get(first)!, ...TENSES.filter((t) => t.id !== first)] : TENSES;
  return <div class="verb-table">{list.map((t) => <section key={t.id}><h4><span lang="pt-PT">{t.pt}</span> <small>{t.ru}</small></h4><TenseForms inf={inf} tense={t.id} /></section>)}</div>;
}

/** Поиск понимает и готовую форму: по fizeste найдётся fazer. */
export function VerbList({ q }: { q: string }) {
  const { p } = useStore();
  const [open, setOpen] = useState('');
  const find = plain(q);
  const list = VERBS.filter((v) => !find || plain(v.inf).startsWith(find) || plain(v.ru).includes(find) || Object.values(forms(v.inf)).flat().some((f) => plain(f) === find));
  if (!list.length) return <p class="muted">Такого глагола в курсе нет.</p>;
  return <div class="tips">{list.map((v) => {
    const s = Math.max(0, ...TENSES.map((t) => strength(p.cards[verbCard(v.inf, t.id)])));
    return <details key={v.inf} open={open === v.inf || list.length === 1} onToggle={(e) => { if ((e.target as HTMLDetailsElement).open) setOpen(v.inf); else if (open === v.inf) setOpen(''); }}>
      <summary><b lang="pt-PT">{v.inf}</b><small>{v.ru}{s > 0 ? ', в тренировке' : ''}</small></summary>
      {(open === v.inf || list.length === 1) && <VerbTable inf={v.inf} />}
    </details>;
  })}</div>;
}

export function VerbTrainer({ start, onExit }: { start: (s: Session) => void; onExit: () => void }) {
  const { p } = useStore();
  const open = openTenses(p), verbs = openVerbs(p);
  const [off, setOff] = useState<Tense[]>([]);
  const on = open.filter((t) => !off.includes(t.id));
  const next = TENSES.find((t) => !open.includes(t));
  return <div class="page"><button type="button" class="back" onClick={onExit}><Icon name="back" /> Практика</button>
    <h1>Глаголы</h1>
    <p class="muted">12 форм вперемешку из пройденных времён. Сначала выбираешь, потом пишешь по памяти. Эти формы потом придут и в общее повторение.</p>
    {open.length > 0 && verbs.length > 0 ? <>
      <div class="tenses">{open.map((t) => {
        const done = verbs.filter((v) => p.cards[verbCard(v.inf, t.id)]).length, sel = on.includes(t);
        return <button type="button" key={t.id} class={`tense ${sel ? 'sel' : ''}`} aria-pressed={sel} onClick={() => setOff(sel ? [...off, t.id] : off.filter((x) => x !== t.id))}>
          <span class="box">{sel && <Icon name="check" size={16} />}</span><span class="t"><b lang="pt-PT">{t.pt}</b><small>{t.ru}</small></span><small>{done} из {verbs.length}</small></button>;
      })}</div>
      {on.length === 1 && open.length > 1 && <p class="muted">Одно время проще, но несколько вперемешку запоминаются лучше.</p>}
      <button type="button" class="btn primary wide" disabled={!on.length} onClick={() => start({ mode: 'verbs', tenses: on.map((t) => t.id) })}>Начать</button>
    </> : <p>Тренажёр откроется после грамматики темы «{unitById.get('u10')!.ru}»: к ней пройдено настоящее время.</p>}
    {next && open.length > 0 && <p class="muted">Следующее время, <span lang="pt-PT">{next.pt}</span>, откроется после темы «{unitById.get(next.unit)!.ru}».</p>}
  </div>;
}
export const verbTitle = (inf: string) => `${inf}: ${verbByInf.get(inf)!.ru}`;
