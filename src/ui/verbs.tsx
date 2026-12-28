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
  const [pick, setPick] = useState<Tense[]>(open.length ? open.map((t) => t.id) : [TENSES[0].id]);
  const on = TENSES.filter((t) => pick.includes(t.id));
  return <div class="page"><button type="button" class="back" onClick={onExit}><Icon name="back" /> Назад</button>
    <h1>Глаголы</h1>
    <p class="muted">12 форм вперемешку из выбранных времён. Сначала выбираешь, потом пишешь по памяти. Эти формы потом придут и в общее повторение.</p>
      <div class="tenses">{TENSES.map((t) => {
        const done = verbs.filter((v) => p.cards[verbCard(v.inf, t.id)]).length, sel = on.includes(t);
        return <button type="button" key={t.id} class={`tense ${sel ? 'sel' : ''}`} aria-pressed={sel} onClick={() => setPick(sel ? pick.filter((x) => x !== t.id) : [...pick, t.id])}>
          <span class="box">{sel && <Icon name="check" size={16} />}</span><span class="t"><b lang="pt-PT">{t.pt}</b><small>{t.ru}{open.includes(t) ? '' : `. Объясняется в теме «${unitById.get(t.unit)!.ru}»`}</small></span><small>{done} из {verbs.length}</small></button>;
      })}</div>
      {!on.length && <p class="muted" role="status">Выбери хотя бы одно время, чтобы начать тренировку.</p>}
      {on.length === 1 && <p class="muted">Одно время проще, но несколько вперемешку запоминаются лучше.</p>}
      <button type="button" class="btn primary wide" disabled={!on.length} onClick={() => start({ mode: 'verbs', tenses: on.map((t) => t.id) })}>Начать</button>
  </div>;
}
export const verbTitle = (inf: string) => `${inf}: ${verbByInf.get(inf)!.ru}`;
