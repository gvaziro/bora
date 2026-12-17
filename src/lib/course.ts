import data from '../generated/course.json';
import type { SoundSet, Stage, Story, Unit, Word } from './types';

export const course = data as unknown as { stages: Stage[]; proper: string[]; properRu: string[]; sounds: SoundSet[]; stories: Story[] };
export const units: Unit[] = course.stages.flatMap((s) => s.units);
export const unitIndex = new Map(units.map((u, i) => [u.id, i]));
export const unitById = new Map(units.map((u) => [u.id, u]));
export const wordById = new Map<string, { word: Word; unit: Unit }>();
for (const u of units) for (const w of u.words) wordById.set(w.id, { word: w, unit: u });
export const stageOf = (u: Unit) => course.stages.find((s) => s.units.includes(u))!;
