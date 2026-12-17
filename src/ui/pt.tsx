import { useMemo } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import { buzz } from '../lib/haptic';
import { tokens } from '../lib/sentence';

/** Слово, которого коснулись. i: номер в разборе фразы. hint: это подсказка до ответа. say: что озвучить вместо самого слова. */
export type Tap = { text: string; i: number; ru?: string; gloss?: string; hint?: boolean; say?: string };
let show: ((t: Tap) => void) | null = null;
export const onWord = (f: typeof show) => { show = f; };
export const openWord = (t: Tap) => { buzz(8); show?.(t); };
/** Номер слова, которое стоит на этом месте строки. */
export const wordAt = (text: string, at: number) => Math.max(0, tokens(text).findLastIndex((t) => t.at <= at));

type Props = {
  text: string; ru?: string;
  /** Выделенный кусок: откуда и сколько букв. */
  bold?: [number, number];
  /** Класс слова по месту в строке: верно, неверно. */
  cls?: (at: number) => string;
  /** Что стоит на месте «___». */
  slot?: ComponentChildren;
  /** Перевод, который для этого места написан руками. */
  gloss?: (w: string) => string | undefined;
  /** Слово как раз и спрашивают: касание считается подсказкой. */
  peek?: () => void;
  say?: string; now?: number; onTap?: () => void;
};
/** Португальский текст, в котором можно коснуться любого слова. */
export function Pt({ text, ru, bold, cls, slot, gloss, peek, say, now, onTap }: Props) {
  const list = useMemo(() => tokens(text), [text]);
  const out: ComponentChildren[] = [];
  let last = 0;
  list.forEach((t, i) => {
    out.push(text.slice(last, t.at));
    last = t.end;
    if (t.raw === '___') return void out.push(slot ?? '…');
    // Отдельное окончание вроде «-ar» не слово.
    if (!t.tail && text[t.at - 1] === '-') return void out.push(t.raw);
    const open = (e: Event) => {
      e.preventDefault(); e.stopPropagation();
      onTap?.(); peek?.();
      const next = list[i + 1]?.tail ? `${t.raw}-${list[i + 1].raw}` : '';
      openWord({ text, i, ru, gloss: t.tail ? undefined : (next && gloss?.(next)) || gloss?.(t.raw), hint: !!peek, say });
    };
    const on = bold && t.at >= bold[0] && t.at < bold[0] + bold[1];
    out.push(<span key={i} role="button" tabIndex={0} class={`pw ${cls?.(t.at) ?? ''} ${now === i ? 'cur' : ''}`} onClick={open}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') open(e); }}>{on ? <b>{t.raw}</b> : t.raw}</span>);
  });
  out.push(text.slice(last));
  return <>{out}</>;
}

/** Собирает строку из размеченных кусков: сам текст и класс для каждого места в нём. */
export function painted(parts: { w: string; c: string; glue?: boolean }[]): { text: string; cls: (at: number) => string } {
  let text = '';
  const ends: [number, string][] = [];
  for (const p of parts) { text += `${text && !p.glue ? ' ' : ''}${p.w}`; ends.push([text.length, p.c]); }
  return { text, cls: (at) => ends.find(([end]) => at < end)?.[1] ?? '' };
}
