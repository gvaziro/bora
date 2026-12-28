import type { JSX } from 'preact';
import { useId } from 'preact/hooks';
import { itemById, type Kind } from '../lib/game';
import type { Palette } from '../lib/types';
import { BEHIND, SKINS, UNDER, WEAR } from './wear';

// Плитка азулежу: мотив рисуется в одной четверти и поворачивается четыре раза,
// поэтому соседние плитки складываются в непрерывный узор.
type Pal = [string, string, string, string];
// Своя пятёрка красок на каждый цвет приложения, по одной на этап.
const PALETTES: Record<Palette, Pal[]> = {
  azul: [
    ['#f8fbff', '#1f4e9c', '#6fa0e2', '#f2b632'], ['#fffaf0', '#1c5fa8', '#f2b632', '#d9632f'], ['#f6fbf6', '#17695a', '#7dbb9b', '#e9b23a'],
    ['#fbf7ff', '#5a3a87', '#a98bd0', '#f0a93b'], ['#fff8f4', '#b3432b', '#1f4e9c', '#f2b632'],
  ],
  rosa: [
    ['#fffafc', '#d4648f', '#f8bfd2', '#ffd58c'], ['#fffbf7', '#c25785', '#ffcdb0', '#f597b5'], ['#fbfdf9', '#a8628f', '#bfe0cd', '#f7b1c6'],
    ['#fdfaff', '#9a6bb3', '#e2c9ee', '#f7a6bf'], ['#fff9f9', '#b84d72', '#f7aebc', '#ffcf86'],
  ],
  lavanda: [
    ['#fcfaff', '#7d62c4', '#cdbdf0', '#ffd58c'], ['#fdfbff', '#5f6fc7', '#bcc8f5', '#f3b1d0'], ['#fafdfb', '#5c8f8a', '#bde0d6', '#cbb6ef'],
    ['#fffaff', '#a15fae', '#e6c2ec', '#9fb2ee'], ['#fffafa', '#8a5aa8', '#f4bccb', '#ffd08a'],
  ],
  menta: [
    ['#f9fefb', '#2f8f6d', '#a9dfc6', '#ffd68a'], ['#fafefc', '#2d7f8c', '#a6dbe0', '#f8b89a'], ['#fbfef6', '#5f8f3c', '#cde5a6', '#f6c453'],
    ['#fafdff', '#3f74a3', '#b3d5ee', '#8fd5b5'], ['#fffcf7', '#1f7a5a', '#f6c9a6', '#e98e6e'],
  ],
  pessego: [
    ['#fffbf7', '#d9743f', '#ffcfad', '#f2b632'], ['#fffafa', '#c95b5b', '#f9bdb4', '#ffd68a'], ['#fdfdf6', '#8a8a3c', '#dedf9f', '#f49a63'],
    ['#fffaf9', '#a8577a', '#f3bfd0', '#ffb981'], ['#fffaf4', '#b3502a', '#9fcfc4', '#f6b23c'],
  ],
};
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
  const set = PALETTES[(document.documentElement.dataset.color as Palette) || 'rosa'], p = set[stage % set.length], m = MOTIFS[n % MOTIFS.length];
  return (
    <svg viewBox="0 0 40 40" class="tile-art" aria-hidden="true">
      <rect width="40" height="40" fill={p[0]} />
      {[0, 90, 180, 270].map((a) => <g key={a} transform={`rotate(${a} 20 20)`}>{m(p)}</g>)}
      <rect x=".4" y=".4" width="39.2" height="39.2" fill="none" stroke={p[1]} stroke-opacity=".22" stroke-width=".8" />
    </svg>
  );
}

const BODY = 'M34 74c0-14 12-18 24-24 8-4 10-14 12-22 3-10 24-9 25 6 1 12-3 18-3 30 0 26-12 42-32 42-16 0-26-14-26-32Z';
const LAYERS = ['back', 'feet', 'neck', 'eyes', 'head', 'wing', 'pet'];
const layer = (id: string) => LAYERS.indexOf(itemById.get(id)?.slot ?? '');

/** Галу: петушок из Барселуша, символ удачи. wear: надетые вещи. */
export type Mood = 'ok' | 'happy' | 'sad' | 'cry' | 'angry' | 'mad';
/** face: только голова, крупно. */
export function Galo({ mood = 'ok', size = 120, wear = [], face }: { mood?: Mood; size?: number; wear?: string[]; face?: boolean }) {
  const clip = useId(), skin = SKINS[wear.find((id) => id in SKINS) ?? ''];
  const on = wear.filter((id) => !(id in SKINS)).sort((a, b) => layer(a) - layer(b));
  const draw = (set: Record<string, () => JSX.Element>) => on.map((id) => set[id] && <g key={id}>{set[id]()}</g>);
  const look = skin && { '--galo': skin.c[0], '--g1': skin.c[1], '--g2': skin.c[2], '--g3': skin.c[3], '--leg': skin.leg ?? skin.c[2] };
  return (
    <svg viewBox={face ? '48 -8 66 66' : '0 -14 124 130'} width={size} height={size} class={`galo ${mood}`} style={look as any} aria-hidden="true">
      {draw(UNDER)}
      <g class="galo-tail">
        <path d="M38 78C10 78 4 50 14 30c4 14 12 20 22 24Z" class="g1" />
        <path d="M40 72C20 62 20 36 34 20c0 14 6 24 14 32Z" class="g2" />
        <path d="M46 66C34 52 38 32 50 22c-2 12 2 22 8 30Z" class="g3" />
      </g>
      {draw(BEHIND)}
      <path d="M52 102v12m-7 0h13M70 102v12m-6 0h13" class="g-leg" stroke-width="4.5" stroke-linecap="round" fill="none" />
      <path d={BODY} class="galo-body" />
      {skin?.art && <><clipPath id={clip}><path d={BODY} /></clipPath><g clip-path={`url(#${clip})`}>{skin.art()}</g></>}
      <path d="M71 19c-5-9 4-14 8-7 1-9 12-8 11 0 7-4 11 5 4 10Z" class="g-red" />
      {mood === 'mad' && <path d={BODY} class="galo-body" style={{ fill: '#e2513a', opacity: 0.55 }} />}
      {mood === 'mad' || mood === 'cry' ? <><path d="M93 37h9l-2 8-7 1Z" fill="#8d1f14" /><path d="M93 31l16 4-16 5Z" fill="#f2b632" /><path d="M93 44l12 3-12 3Z" fill="#e09f1f" /></>
        : <path d={mood === 'sad' ? 'M94 35l13 7-13 3Z' : 'M94 34l14 5-14 5Z'} fill="#f2b632" />}
      <path d="M92 46c5 2 5 12 0 14-4-3-4-10 0-14Z" class="g-red" />
      {mood === 'happy' && !skin
        ? <path d="M78 34c2-4 7-4 9 0" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none" />
        : mood === 'happy' ? <><circle cx="82" cy="33" r="6.500" fill="#fff" /><path d="M78.500 34.500c1.500-3.500 6-3.500 7.500 0" stroke="#15233f" stroke-width="2.600" stroke-linecap="round" fill="none" /></>
        : <><circle cx="82" cy="33" r={mood === 'mad' ? 6 : 5} fill="#fff" /><circle cx={mood === 'sad' || mood === 'cry' ? 81 : 83.5} cy={mood === 'sad' || mood === 'cry' ? 35 : 33} r={mood === 'mad' ? 1.8 : 2.4} fill="#15233f" /></>}
      <path d="M58 92c-9-7-13-12-9-18 3-4 8-2 9 2 1-4 6-6 9-2 4 6 0 11-9 18Z" class="g-red" />
      {(!skin || skin.dots) && <><g class="g2"><circle cx="74" cy="66" r="2.6" /><circle cx="82" cy="72" r="2.6" /><circle cx="78" cy="82" r="2.6" /><circle cx="42" cy="70" r="2.2" /></g>
        <path d="M66 54c6 4 14 4 20 0M68 60c5 3 11 3 16 0" stroke="#fff" stroke-width="2" stroke-linecap="round" fill="none" opacity=".85" /></>}
      {draw(WEAR)}
      {/* Брови и слёзы рисуются последними: их видно и поверх очков. */}
      {(mood === 'sad' || mood === 'cry') && <path d="M74 28.500l12-4" stroke="#15233f" stroke-width="2.800" stroke-linecap="round" />}
      {(mood === 'angry' || mood === 'mad') && <path d={mood === 'mad' ? 'M72 23l17 8' : 'M74 25l14 5'} stroke="#15233f" stroke-width={mood === 'mad' ? 4 : 3.2} stroke-linecap="round" />}
      {mood === 'cry' && <g class="tears" fill="#6fb7f2"><path d="M79 39c3 4 3 7 0 7s-3-3 0-7Z" /><path d="M85 43c3 4 3 7 0 7s-3-3 0-7Z" /></g>}
      {mood === 'mad' && <g class="steam" fill="none" stroke="#b9b3c4" stroke-width="2.600" stroke-linecap="round"><path d="M62 20c-4-2-2-6-6-8" /><path d="M60 28c-5 0-4-4-9-4" /></g>}
    </svg>
  );
}

const WOOD: Record<Kind, [side: string, front: string, trim: string, lock: string]> = { madeira: ['#8a5426', '#b9773c', '#f2c05a', '#8a5426'], azul: ['#1f4e9c', '#f3f7ff', '#1f4e9c', '#f2b632'], ouro: ['#c98710', '#f7c948', '#fff3c2', '#d2452d'] };
/** Сундук. Крышка лежит отдельной группой: её поднимает анимация. */
export function Chest({ kind, size = 64, open }: { kind: Kind; size?: number; open?: boolean }) {
  const [side, front, trim, lock] = WOOD[kind];
  const tiles = (y: number) => kind === 'azul' && [12, 24, 36, 48].map((x) => <path key={x} d={`M${x} ${y - 5}l5 5-5 5-5-5Z`} fill={x % 24 ? '#6fa0e2' : '#f2b632'} />);
  return <svg viewBox="0 0 60 56" width={size} height={size * 0.93} class={`box-art ${open ? 'open' : ''}`} aria-hidden="true">
    {open && <ellipse cx="30" cy="26" rx="24" ry="9" fill="#fff6c9" />}
    <rect x="4" y="25" width="52" height="27" rx="4" fill={side} /><rect x="7" y="27" width="46" height="22" rx="2" fill={front} />{tiles(38)}
    {kind === 'ouro' && [[21, 41], [39, 41]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="4" fill="#d2452d" stroke="#fff3c2" stroke-width="1.500" />)}
    {kind === 'madeira' && <path d="M8 38h44" stroke="#8a5426" stroke-width="1.500" />}
    <path d="M13 25v27M47 25v27" stroke={trim} stroke-width="3" opacity={kind === 'azul' ? 0 : 1} />
    <g class="lid"><path d="M4 27V18C4 9 10 5 18 5h24c8 0 14 4 14 13v9Z" fill={side} /><path d="M7 24v-5c0-7 5-11 12-11h22c7 0 12 4 12 11v5Z" fill={front} />{tiles(16)}
      <path d="M13 8v18M47 8v18" stroke={trim} stroke-width="3" opacity={kind === 'azul' ? 0 : 1} /><rect x="4" y="23" width="52" height="4" fill={trim} />
      <rect x="25" y="20" width="10" height="13" rx="3" fill={lock} stroke={trim} stroke-width="1.500" /><circle cx="30" cy="26" r="2" fill={kind === 'madeira' ? trim : '#2b2440'} /></g>
  </svg>;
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
  copy: <><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3" /></>,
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
  map: <><path d="M12 21c-4-5-6-8-6-11a6 6 0 0 1 12 0c0 3-2 6-6 11Z" /><circle cx="12" cy="10" r="2" /></>,
  gear: <><circle cx="12" cy="12" r="3.200" /><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2.100 2.100M16.300 16.300l2.100 2.100M18.400 5.600l-2.100 2.100M7.700 16.300l-2.100 2.100" /></>,
  trophy: <><path d="M7 4h10v6a5 5 0 0 1-10 0ZM12 15v4M8 20h8" /><path d="M7 6H4c0 3 1 5 3 5M17 6h3c0 3-1 5-3 5" /></>,
  shirt: <path d="M8 4 3 7l2 4 2-1v10h10V10l2 1 2-4-5-3a4 4 0 0 1-8 0Z" />,
  shuffle: <path d="M3 7h4l10 10h4M3 17h4l3-3M14 10l3-3h4M18 4l3 3-3 3M18 14l3 3-3 3" />,
  snow: <path d="M12 3v18M4.200 7.500l15.600 9M19.800 7.500l-15.600 9M9 4.500l3 2.500 3-2.500M9 19.500l3-2.500 3 2.500" />,
  puzzle: <path d="M4 8h5a2.500 2.500 0 1 1 5 0h5v5a2.500 2.500 0 1 0 0 5v3H4Z" />,
  gift: <><rect x="4" y="9" width="16" height="11" rx="1.500" /><path d="M3 9h18M12 9v11M12 9C9 9 7 8 7 6s3-3 5 3c2-6 5-5 5-3s-2 3-5 3Z" /></>,
};
export const Icon = ({ name, size = 22 }: { name: string; size?: number }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} class="icon" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{PATHS[name]}</svg>
);
export const Grain = ({ size = 22 }: { size?: number }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} class="icon" aria-hidden="true"><path d="M12 2c5 4 7 8 7 12 0 5-3 8-7 8s-7-3-7-8c0-4 2-8 7-12Z" fill="#f6b73c" /><path d="M12 5c-2.500 3-3.500 6-3.500 9 0 2 .8 4 2 5" fill="none" stroke="#fff3cf" stroke-width="1.800" stroke-linecap="round" /></svg>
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
