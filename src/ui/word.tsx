import { useEffect, useMemo, useState } from 'preact/hooks';
import { hasClip, canSay, play, stopAudio } from '../lib/audio';
import { phraseOf, unitById, wordOf } from '../lib/course';
import { look, type Look } from '../lib/gram';
import { ruOf } from '../lib/lesson';
import { lexicon, tokens } from '../lib/sentence';
import { addOwn, findOwn, learnWord, useStore } from '../lib/store';
import { sayVerb, tenseById } from '../lib/verbs';
import { Dialog, Rich, Say, TipBody, toast } from './common';
import { onWord, Pt, type Tap } from './pt';
import { TenseForms } from './verbs';

/** Что стоит учить: выражение целиком или начальная форма, а не «moro». id есть у слов курса и наборов. */
function entry(l: Look): { pt: string; ru: string; id?: string } | null {
  const r = l.read;
  const verb = !!r && /^(v|inf|pp|ger)$/.test(r.p), own = r && (verb || /^(n|a|adv)$/.test(r.p));
  if (l.phrase && !verb) {
    // «gostar de» отдельно не учат: это тот же глагол.
    const inf = l.phrase.pt.match(/^(\S+r)(-se)? \S{1,4}$/)?.[1], w = phraseOf(l.phrase.pt) ?? (inf && wordOf(inf, `${inf}: ${l.phrase.ru}`));
    return w ? { pt: w.pt.join(' / '), ru: ruOf(w), id: w.id } : l.phrase;
  }
  if (!own) return null;
  const w = wordOf(r.l, r.ru);
  if (w) return { pt: w.pt.join(' / '), ru: ruOf(w), id: w.id };
  return { pt: r.p === 'n' ? `${r.g === 'f' ? 'a' : 'o'} ${r.l}` : r.l, ru: r.ru };
}
/** Запись, по которой слышно слово: оно само, глагол с местоимением или существительное с артиклем. */
function clip(l: Look): string {
  const w = l.word.toLowerCase(), r = l.read, v = l.verb;
  const list = [w, l.word, v?.who !== undefined && r?.p === 'v' ? sayVerb(v.inf, v.tense, v.who) : '', r?.p === 'n' && r.l === w ? `${r.g === 'f' ? 'a' : 'o'} ${w}` : ''];
  return list.find((x) => x && hasClip(x)) ?? (canSay(w) ? w : '');
}

/** Карточка слова: перевод, а внизу почему здесь именно такая форма. Одна на всё приложение. */
export function WordSheet() {
  const [{ tap, n }, set] = useState<{ tap: Tap | null; n: number }>({ tap: null, n: 0 });
  const { p } = useStore();
  useEffect(() => {
    // Слово из самой карточки меняет её на месте, а из урока открывает новую, даже если прошлая ещё закрывается.
    onWord((t) => set((s) => ({ tap: t, n: document.querySelector('dialog[open] .word-sheet') ? s.n : s.n + 1 })));
    // Словарь собирается из всего курса: делаем это заранее, чтобы первое касание не ждало.
    const t = setTimeout(() => ('requestIdleCallback' in window ? requestIdleCallback(() => lexicon(), { timeout: 4000 }) : lexicon()), 1200);
    return () => { onWord(null); clearTimeout(t); };
  }, []);
  const l = useMemo(() => tap && look(tap.text, tap.i, tap.ru), [tap]);
  const sound = l ? clip(l) : '';
  useEffect(() => { if (!tap) return; stopAudio(); const s = tap.say ?? sound; if (s && canSay(s)) void play(s); }, [tap]);
  if (!tap || !l) return null;
  const word = entry(l), saved = word && (word.id ? !!p.cards[word.id] : !!findOwn(p, word.pt));
  const name = l.read?.p === 'name', title = name || !l.read ? l.word : l.word.toLowerCase();
  // В историях перевод слова написан руками под место, но у служебных слов и омонимов он общий: там верим разбору.
  const gloss = tap.gloss && /^[а-яё ,-]{2,32}$/i.test(tap.gloss) && (/^(v|pp)$/.test(l.read?.p ?? '') || (l.read?.p === 'n' && l.read.n === 'p')) ? tap.gloss : undefined;
  const here = gloss ?? l.here, unit = l.unit ? unitById.get(l.unit) : undefined;
  const tense = l.verb && tenseById.get(l.verb.tense);
  const whole = tokens(tap.text).length > 1;
  const save = () => {
    if (!word) return;
    if (word.id) { learnWord(word.id); toast(`«${word.pt}» теперь в повторении`); } else if (addOwn(word.pt, word.ru, tap.text.includes('___') ? undefined : tap.text)) toast(`«${word.pt}» теперь в «Моих словах»`);
  };
  const copy = async () => {
    const text = word?.pt ?? title;
    if (!navigator.clipboard?.writeText) { toast('Буфер обмена недоступен'); return; }
    try { await navigator.clipboard.writeText(text); toast(`Скопировано: ${text}`); }
    catch { toast('Не удалось скопировать слово'); }
  };
  return <Dialog key={n} label={`Слово ${title}`} onClose={() => set((s) => (s.n === n ? { tap: null, n } : s))}><div class="word-sheet" key={`${tap.text}${tap.i}`}>
    <div class="row head">{sound && <Say text={sound} label="Послушать слово" />}<div>
      <h2 lang="pt-PT">{title}</h2>
      <p class="ru">{here || l.ru || tap.gloss || (l.name ? '' : 'Так не говорят: это ошибочная форма')}</p>
      {(l.name || l.lemma) && <p class="muted small">{l.name}{l.lemma && <>{l.name && ', '}начальная форма <b lang="pt-PT">{l.lemma}</b>{here && here !== l.ru && `, ${l.ru}`}</>}</p>}</div></div>
    {l.phrase && <p class="note"><b lang="pt-PT">{l.phrase.pt}</b>: {l.phrase.ru}</p>}
    {tap.hint && <p class="small muted">Это подсказка. Ответ всё равно засчитается, просто слово вернётся в повторение раньше.</p>}
    {whole && <div class="row quote">{!tap.text.includes('___') && <Say text={tap.text} />}<div><p lang="pt-PT"><Pt text={tap.text} ru={tap.ru} now={tap.i} /></p>{tap.ru && !tap.hint && <p class="muted small">{tap.ru}</p>}</div></div>}
    {l.why.length > 0 && <details class="why-box"><summary>Почему здесь <b lang="pt-PT">{title}</b></summary><div class="why-in">
      {l.why.map((x) => <p key={x}><Rich text={x} /></p>)}
      {l.verb && tense && <div><h4><span lang="pt-PT">{l.verb.inf}, {tense.pt}</span> <small class="muted">{tense.ru}</small></h4><TenseForms inf={l.verb.inf} tense={l.verb.tense} on={l.read?.p === 'v' || l.verb.who !== undefined ? l.verb.who : undefined} /></div>}
      {unit && <details class="why-box"><summary>Правило: {unit.tip.title}</summary><div class="why-in"><TipBody body={unit.tip.body} /></div></details>}
    </div></details>}
    {l.also.length > 0 && <p class="small muted">В других фразах бывает: {l.also.map((x, i) => <span key={x}>{i > 0 && '; '}<span lang="pt-PT">{x.split(': ')[0]}</span>, {x.split(': ').slice(1).join(': ')}</span>)}.</p>}
    <div class="col">
      <button type="button" class="btn ghost wide" onClick={copy}>Скопировать: {word?.pt ?? title}</button>
      {word && (saved ? <p class="muted small">{word.id ? <>Уже в повторении: <b lang="pt-PT">{word.pt}</b></> : <>Уже в «Моих словах»: <b lang="pt-PT">{word.pt}</b></>}</p>
        : <button type="button" class="btn wide" onClick={save}>{word.id ? 'Повторять' : 'В мои слова'}: {word.pt}</button>)}
      <form method="dialog"><button class="btn primary wide">Понятно</button></form>
    </div></div></Dialog>;
}
