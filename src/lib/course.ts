import data from '../generated/course.json';
import type { Item, Outfit, Pack, SoundSet, Stage, Stop, Story, Talk, Unit, Word } from './types';

export const course = data as unknown as { stages: Stage[]; packs: Pack[]; talks: Talk[]; trip: Stop[]; wardrobe: { sets: Outfit[]; items: Item[]; says: { pt: string; ru: string }[]; moods: { mood: number; pt: string; ru: string }[] }; extra: string[][]; proper: string[]; properRu: string[]; sounds: SoundSet[]; stories: Story[] };
export const units: Unit[] = course.stages.flatMap((s) => s.units);
export const packs: Pack[] = course.packs;
export const unitIndex = new Map(units.map((u, i) => [u.id, i]));
export const unitById = new Map(units.map((u) => [u.id, u]));
export const packById = new Map(packs.map((k) => [k.id, k]));

/** Откуда слово: из темы курса или из набора. */
export type Place = Unit | Pack;
export const isPack = (x: Place): x is Pack => 'group' in x;
export const wordById = new Map<string, { word: Word; place: Place }>();
for (const place of [...units, ...packs]) for (const w of place.words) wordById.set(w.id, { word: w, place });

/** Слово курса по форме из текста: «ladrões» ведёт к «o ladrão». ru: перевод этой формы, по нему отсекаем омонимы. */
const heads = new Map<string, Word[]>();
for (const { word } of wordById.values()) for (const p of word.pt) {
  const t = p.toLowerCase().replace(/[!?.…]/g, '').split(/\s+/), head = t.at(-1)!.replace(/-se$/, '');
  if (t.length === 1 || (t.length === 2 && /^(o|a|os|as)$/.test(t[0]))) heads.set(head, [...(heads.get(head) ?? []), word]);
}
const whole = new Map<string, Word>();
for (const { word } of wordById.values()) for (const p of word.pt) { const k = p.toLowerCase().replace(/[!?.…]/g, ''); if (/\s/.test(k) && !whole.has(k)) whole.set(k, word); }
/** Выражение, которое учат целиком: «dar uma volta». */
export const phraseOf = (pt: string) => whole.get(pt.toLowerCase().replace(/[!?.…]/g, ''));
export function wordOf(form: string, ru: string): Word | undefined {
  const f = form.toLowerCase(), inf = ru.match(/(?:^|Отдельно: )(\S+?)(?:-se)?: /)?.[1];
  const tries = [inf, f, f.replace(/s$/, ''), f.replace(/es$/, ''), f.replace(/ões$/, 'ão'), f.replace(/ns$/, 'm'), f.replace(/a$/, 'o'), f.replace(/as$/, 'o'), f.replace(/is$/, 'l')];
  for (const t of tries) for (const w of (t && heads.get(t)) || []) if (w.ru.some((r) => ru.toLowerCase().includes(r.toLowerCase()))) return w;
}
export const stageOf = (u: Unit) => course.stages.find((s) => s.units.includes(u))!;
