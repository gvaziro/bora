import type { JSX } from 'preact';

// Плитка азулежу: мотив рисуется в одной четверти и поворачивается четыре раза,
// поэтому соседние плитки складываются в непрерывный узор.
type Pal = [string, string, string, string];
const PALETTES: Pal[] = [
  ['#f8fbff', '#1f4e9c', '#6fa0e2', '#f2b632'],
  ['#fffaf0', '#1c5fa8', '#f2b632', '#d9632f'],
  ['#f6fbf6', '#17695a', '#7dbb9b', '#e9b23a'],
  ['#fbf7ff', '#5a3a87', '#a98bd0', '#f0a93b'],
  ['#fff8f4', '#b3432b', '#1f4e9c', '#f2b632'],
];
const MOTIFS: ((p: Pal) => JSX.Element)[] = [
  (p) => <><circle cx="0" cy="0" r="9" fill={p[2]} /><circle cx="0" cy="0" r="5" fill={p[3]} /><path d="M20 20C9 18 5 11 4 4c7 1 14 5 16 16Z" fill={p[1]} /></>,
  (p) => <><path d="M0 20A20 20 0 0 0 20 0v6A14 14 0 0 1 6 20Z" fill={p[1]} /><circle cx="0" cy="0" r="7" fill={p[2]} /><path d="M20 20l-5-5 5-5Z" fill={p[3]} /></>,
  (p) => <><path d="M0 0h20L0 20Z" fill={p[1]} /><path d="M0 0h10L0 10Z" fill={p[3]} /><circle cx="20" cy="20" r="6" fill={p[2]} /></>,
  (p) => <><path d="M20 20C14 13 14 7 20 0v20Z" fill={p[1]} /><path d="M20 20C13 14 7 14 0 20h20Z" fill={p[1]} /><circle cx="0" cy="0" r="10" fill={p[2]} /><circle cx="0" cy="0" r="4" fill={p[0]} /><circle cx="20" cy="20" r="4" fill={p[3]} /></>,
  (p) => <><path d="M20 4L20 20 4 20Q16 16 20 4Z" fill={p[1]} /><path d="M0 12Q10 10 12 0H7Q6 6 0 7Z" fill={p[2]} /><path d="M11 11l3-3 3 3-3 3Z" fill={p[3]} /></>,
  (p) => <><path d="M0 0L14 6 20 20 6 14Z" fill={p[1]} /><path d="M20 0v8L12 2Z" fill={p[2]} /><path d="M0 20h8L2 12Z" fill={p[2]} /><circle cx="20" cy="20" r="3.5" fill={p[3]} /></>,
  (p) => <><path d="M20 20H8A12 12 0 0 1 20 8Z" fill={p[2]} /><path d="M20 20h-6a6 6 0 0 1 6-6Z" fill={p[3]} /><path d="M0 0h8L0 8Z" fill={p[1]} /><path d="M3 20Q3 3 20 3" fill="none" stroke={p[1]} stroke-width="2" /></>,
  (p) => <><path d="M0 4Q10 4 10 10T20 16v4h-4Q16 10 10 10T4 0H0Z" fill={p[1]} /><circle cx="17" cy="4" r="3" fill={p[3]} /><circle cx="4" cy="17" r="3" fill={p[2]} /></>,
];

export function Tile({ stage, n }: { stage: number; n: number }) {
  const p = PALETTES[stage % PALETTES.length], m = MOTIFS[n % MOTIFS.length];
  return (
    <svg viewBox="0 0 40 40" class="tile-art" aria-hidden="true">
      <rect width="40" height="40" fill={p[0]} />
      {[0, 90, 180, 270].map((a) => <g key={a} transform={`rotate(${a} 20 20)`}>{m(p)}</g>)}
      <rect x=".4" y=".4" width="39.2" height="39.2" fill="none" stroke={p[1]} stroke-opacity=".22" stroke-width=".8" />
    </svg>
  );
}

/** Галу: петушок из Барселуша, символ удачи. */
export function Galo({ mood = 'ok', size = 120 }: { mood?: 'ok' | 'happy' | 'sad'; size?: number }) {
  return (
    <svg viewBox="0 0 120 120" width={size} height={size} class={`galo ${mood}`} aria-hidden="true">
      <g class="galo-tail">
        <path d="M38 78C10 78 4 50 14 30c4 14 12 20 22 24Z" fill="#1f4e9c" />
        <path d="M40 72C20 62 20 36 34 20c0 14 6 24 14 32Z" fill="#f2b632" />
        <path d="M46 66C34 52 38 32 50 22c-2 12 2 22 8 30Z" fill="#1f8a5b" />
      </g>
      <path d="M52 102v12m-7 0h13M70 102v12m-6 0h13" stroke="#f2b632" stroke-width="4.5" stroke-linecap="round" fill="none" />
      <path d="M34 74c0-14 12-18 24-24 8-4 10-14 12-22 3-10 24-9 25 6 1 12-3 18-3 30 0 26-12 42-32 42-16 0-26-14-26-32Z" class="galo-body" />
      <path d="M71 19c-5-9 4-14 8-7 1-9 12-8 11 0 7-4 11 5 4 10Z" fill="#d2452d" />
      <path d="M94 34l14 5-14 5Z" fill="#f2b632" />
      <path d="M92 46c5 2 5 12 0 14-4-3-4-10 0-14Z" fill="#d2452d" />
      {mood === 'happy'
        ? <path d="M78 34c2-4 7-4 9 0" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none" />
        : <><circle cx="82" cy="33" r="5" fill="#fff" /><circle cx={mood === 'sad' ? 81 : 83.5} cy={mood === 'sad' ? 35 : 33} r="2.4" fill="#15233f" /></>}
      <path d="M58 92c-9-7-13-12-9-18 3-4 8-2 9 2 1-4 6-6 9-2 4 6 0 11-9 18Z" fill="#d2452d" />
      <g fill="#f2b632"><circle cx="74" cy="66" r="2.6" /><circle cx="82" cy="72" r="2.6" /><circle cx="78" cy="82" r="2.6" /><circle cx="42" cy="70" r="2.2" /></g>
      <path d="M66 54c6 4 14 4 20 0M68 60c5 3 11 3 16 0" stroke="#fff" stroke-width="2" stroke-linecap="round" fill="none" opacity=".85" />
    </svg>
  );
}

const PATHS: Record<string, JSX.Element> = {
  path: <path d="M4 20c0-5 4-5 8-5s8 0 8-5-4-5-8-5H9M12 2 9 5l3 3" />,
  practice: <><path d="M20 11a8 8 0 1 0-2.3 6" /><path d="M20 5v6h-6" /></>,
  book: <path d="M12 6c-2-1.5-5-2-8-2v14c3 0 6 .5 8 2 2-1.500 5-2 8-2V4c-3 0-6 .5-8 2Zm0 0v14" />,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4.500 3.500-7 8-7s8 2.500 8 7" /></>,
  sound: <><path d="M4 9v6h4l5 4V5L8 9Z" /><path d="M16.500 8.500a5 5 0 0 1 0 7M19 6a8.500 8.500 0 0 1 0 12" /></>,
  slow: <><path d="M3 17h14a4 4 0 0 0 4-4v-1a2 2 0 0 0-4 0v1" /><path d="M5 17a6 6 0 0 1 12 0M7 17v2M14 17v2" /></>,
  mic: <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></>,
  close: <path d="M6 6l12 12M18 6 6 18" />,
  check: <path d="M5 13l4 4L19 7" />,
  lock: <><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
  words1: <><rect x="4" y="5" width="12" height="9" rx="2" /><path d="M8 18h10a2 2 0 0 0 2-2V9" /></>,
  words2: <><rect x="4" y="5" width="12" height="9" rx="2" /><path d="M10 7.500v4M8 9.500h4M8 18h10a2 2 0 0 0 2-2V9" /></>,
  grammar: <path d="M5 5h14M5 10h9M5 15h14M5 20h6" />,
  phrases: <path d="M4 5h16v11H11l-5 4v-4H4Z" />,
  dialogue: <path d="M3 4h12v8H8l-3 3v-3H3ZM17 9h4v8h-2v3l-3-3h-6v-2" />,
  final: <path d="M13 2 5 14h6l-1 8 8-12h-6Z" />,
  star: <path d="m12 3 2.700 5.800 6.300.8-4.600 4.300 1.200 6.200L12 17l-5.600 3.100 1.200-6.200L3 9.600l6.300-.8Z" />,
  back: <path d="M15 5l-7 7 7 7" />,
  play: <path d="M7 4l13 8-13 8Z" />,
  stop: <rect x="6" y="6" width="12" height="12" rx="2" />,
  down: <path d="M12 4v11m-5-5 5 5 5-5M5 20h14" />,
};
export const Icon = ({ name, size = 22 }: { name: string; size?: number }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} class="icon" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{PATHS[name]}</svg>
);
export const Heart = ({ full = true }: { full?: boolean }) => (
  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M12 21C5 15.500 2.500 12 2.500 8.200 2.500 5.300 4.700 3.500 7 3.500c2 0 3.800 1 5 3 1.200-2 3-3 5-3 2.300 0 4.500 1.800 4.500 4.700C21.500 12 19 15.500 12 21Z" fill={full ? '#d2452d' : 'none'} stroke="#d2452d" stroke-width="1.800" /></svg>
);
export const Flame = ({ on }: { on: boolean }) => (
  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-4 2-7 2 1 3 2 3 4 1-2 2-5 1-9Z" fill={on ? '#f08a24' : 'var(--line)'} /><path d="M12 20a3 3 0 0 1-3-3c0-2 2-3 3-5 1 2 3 3 3 5a3 3 0 0 1-3 3Z" fill={on ? '#f2c94c' : 'var(--soft)'} /></svg>
);
export function Ring({ value, size = 22, width = 3.500 }: { value: number; size?: number; width?: number }) {
  const r = (size - width) / 2, c = 2 * Math.PI * r, v = Math.max(0, Math.min(1, value));
  return (
    <svg width={size} height={size} class="ring" aria-hidden="true">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--line)" stroke-width={width} />
      {v > 0 && <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--green)" stroke-width={width} stroke-linecap="round" stroke-dasharray={`${c * v} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />}
    </svg>
  );
}
