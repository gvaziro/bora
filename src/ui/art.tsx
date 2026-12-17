import type { JSX } from 'preact';
import type { Palette } from '../lib/types';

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

/** Вещи из гардероба. Нарисованы поверх петуха в тех же координатах: гребень около (80, 12), глаз (82, 33), шея (76, 56), крыло (52, 82). */
const WEAR: Record<string, () => JSX.Element> = {
  laco: () => <g transform="rotate(-14 72 16)"><path d="M72 16 58 8c-3 5-3 11 0 16ZM72 16l14-8c3 5 3 11 0 16Z" fill="#f07aa5" /><circle cx="72" cy="16" r="4" fill="#cf4f80" /></g>,
  palha: () => <g transform="rotate(-6 82 18)"><ellipse cx="82" cy="20" rx="27" ry="5.500" fill="#e9c46a" /><path d="M67 20c0-12 5-17 15-17s15 5 15 17Z" fill="#f4d58d" /><path d="M67 19.500c0-2 .2-4 .6-5.500h28.800c.4 1.500.6 3.500.6 5.500Z" fill="#d2452d" /></g>,
  boina: () => <g transform="rotate(-8 80 15)"><path d="M58 18c0-9 10-14 23-14 12 0 21 5 21 11 0 5-9 6-21 6-13 0-23 2-23-3Z" fill="#8e3b5e" /><path d="M80 5c0-3 1-4 3-5" stroke="#8e3b5e" stroke-width="3" stroke-linecap="round" fill="none" /></g>,
  gorro: () => <><circle cx="80" cy="-1" r="6" fill="#dbe9fb" /><path d="M65 20C64 6 71 1 80 1s17 6 17 19Z" fill="#6fa0e2" /><path d="M68 11h25" stroke="#fff" stroke-width="3" stroke-dasharray="4 3" /><rect x="62" y="17" width="38" height="8" rx="4" fill="#dbe9fb" /></>,
  flores: () => <>{[[64, 22, '#f07aa5'], [70, 14, '#ffd166'], [78, 10, '#f07aa5'], [87, 10.500, '#b89bea'], [95, 15, '#ffd166'], [99, 23, '#f07aa5']].map(([x, y, c]) => <g key={String(x)}>{[0, 72, 144, 216, 288].map((a) => <circle key={a} cx={Number(x) + 3.600 * Math.cos((a * Math.PI) / 180)} cy={Number(y) + 3.600 * Math.sin((a * Math.PI) / 180)} r="2.900" fill={String(c)} />)}<circle cx={x} cy={y} r="2.300" fill="#fff6da" /></g>)}</>,
  cartola: () => <g transform="rotate(-5 82 16)"><rect x="69" y="-9" width="26" height="28" rx="2" fill="#2b2440" /><rect x="69" y="11" width="26" height="6" fill="#d2452d" /><rect x="60" y="17" width="44" height="5" rx="2.500" fill="#2b2440" /></g>,
  coroa: () => <><path d="M63 21 61 3l10 8 10-13 10 13 10-8-2 18Z" fill="#f7c948" stroke="#d99a1e" stroke-width="1.500" stroke-linejoin="round" /><circle cx="81" cy="14" r="3" fill="#d2452d" /><circle cx="71" cy="16" r="2" fill="#6fa0e2" /><circle cx="91" cy="16" r="2" fill="#6fa0e2" /></>,
  redondos: () => <g fill="rgb(255 255 255 / .25)" stroke="#7a4a1f" stroke-width="2.600"><circle cx="83" cy="33" r="8.500" /><path d="M74.500 32 64 30" fill="none" /><path d="M91.500 33h4" fill="none" /></g>,
  sol: () => <><path d="M73 27h22c1 8-3 13-10 13-8 0-12-5-12-13Z" fill="#20203a" /><path d="M74 29 63 28" stroke="#20203a" stroke-width="3" stroke-linecap="round" /><path d="M78 30l4 6" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".6" /></>,
  coracoes: () => <><path d="M83 44c-8-6-11-10-9-15 2-4 7-3 9 1 2-4 7-5 9-1 2 5-1 9-9 15Z" fill="#ff5c8a" stroke="#c9305f" stroke-width="1.800" /><path d="M74 30 63 28" stroke="#c9305f" stroke-width="3" stroke-linecap="round" /></>,
  cachecol: () => <><path d="M66 48c8 6 20 7 30 3l1 8c-10 5-25 4-33-3Z" fill="#e4572e" /><path d="M70 58c-2 9-2 16 0 23l9-1c-2-7-2-13 0-20Z" fill="#e4572e" /><path d="M69 69l9-1M70 76l9-1" stroke="#ffd8a8" stroke-width="2.500" /></>,
  gravata: () => <><path d="M68 50c7 4 18 5 27 2" stroke="#5b7bd5" stroke-width="4" fill="none" stroke-linecap="round" /><path d="M80 53h8l-2 6 4 18-6 7-6-7 4-18Z" fill="#5b7bd5" /><path d="M79 66l10 4M78.500 73l10 4" stroke="#fff" stroke-width="1.800" opacity=".8" /></>,
  colar: () => <>{[[66, 51], [70, 55.500], [75.500, 58.500], [81.500, 59.500], [87.500, 58], [92.500, 54.500]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="3.400" fill="#fffaf2" stroke="#d8c3b4" stroke-width="1" />)}</>,
  gelado: () => <g transform="translate(-5 0) rotate(16 106 72)"><path d="M99 74h14l-7 20Z" fill="#e0a458" /><path d="M101 78l8 8M111 78l-8 8" stroke="#b9772e" stroke-width="1.300" /><circle cx="106" cy="69" r="8.500" fill="#ffb3cd" /><circle cx="106" cy="59" r="6.500" fill="#fff2cc" /><circle cx="108" cy="53" r="2.600" fill="#d2452d" /></g>,
  cravos: () => <g transform="translate(-12 -6)"><path d="M108 96 102 70M108 96l0-30M108 96l7-24" stroke="#3f8f5a" stroke-width="2.500" fill="none" stroke-linecap="round" />{[[101, 66], [108, 61], [116, 68]].map(([x, y]) => <g key={x}><circle cx={x} cy={y} r="6" fill="#e03e52" /><path d={`M${x - 4} ${y - 1}l4-3 4 3M${x - 3} ${y + 2}l3-2 3 2`} stroke="#ff8fa0" stroke-width="1.400" fill="none" /></g>)}<path d="M103 84h11l-2 8h-6Z" fill="#fff" opacity=".9" /></g>,
  guitarra: () => <g transform="rotate(-38 70 84)"><rect x="82" y="80.500" width="36" height="6" rx="2" fill="#6b3f1d" /><path d="M116 79a5 5 0 0 1 8 9l-8-1Z" fill="#6b3f1d" /><ellipse cx="68" cy="83.500" rx="19" ry="16" fill="#e0a458" stroke="#a8672a" stroke-width="2" /><circle cx="72" cy="83.500" r="5" fill="#6b3f1d" /><path d="M56 81.500h60M56 83.500h60M56 85.500h60" stroke="#fff6da" stroke-width=".7" /></g>,
};

/** Галу: петушок из Барселуша, символ удачи. wear: надетые вещи. */
export function Galo({ mood = 'ok', size = 120, wear = [] }: { mood?: 'ok' | 'happy' | 'sad'; size?: number; wear?: string[] }) {
  return (
    <svg viewBox="0 -14 124 130" width={size} height={size} class={`galo ${mood}`} aria-hidden="true">
      <g class="galo-tail">
        <path d="M38 78C10 78 4 50 14 30c4 14 12 20 22 24Z" class="g1" />
        <path d="M40 72C20 62 20 36 34 20c0 14 6 24 14 32Z" class="g2" />
        <path d="M46 66C34 52 38 32 50 22c-2 12 2 22 8 30Z" class="g3" />
      </g>
      <path d="M52 102v12m-7 0h13M70 102v12m-6 0h13" class="g-leg" stroke-width="4.5" stroke-linecap="round" fill="none" />
      <path d="M34 74c0-14 12-18 24-24 8-4 10-14 12-22 3-10 24-9 25 6 1 12-3 18-3 30 0 26-12 42-32 42-16 0-26-14-26-32Z" class="galo-body" />
      <path d="M71 19c-5-9 4-14 8-7 1-9 12-8 11 0 7-4 11 5 4 10Z" class="g-red" />
      <path d="M94 34l14 5-14 5Z" fill="#f2b632" />
      <path d="M92 46c5 2 5 12 0 14-4-3-4-10 0-14Z" class="g-red" />
      {mood === 'happy'
        ? <path d="M78 34c2-4 7-4 9 0" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none" />
        : <><circle cx="82" cy="33" r="5" fill="#fff" /><circle cx={mood === 'sad' ? 81 : 83.5} cy={mood === 'sad' ? 35 : 33} r="2.4" fill="#15233f" /></>}
      <path d="M58 92c-9-7-13-12-9-18 3-4 8-2 9 2 1-4 6-6 9-2 4 6 0 11-9 18Z" class="g-red" />
      <g class="g2"><circle cx="74" cy="66" r="2.6" /><circle cx="82" cy="72" r="2.6" /><circle cx="78" cy="82" r="2.6" /><circle cx="42" cy="70" r="2.2" /></g>
      <path d="M66 54c6 4 14 4 20 0M68 60c5 3 11 3 16 0" stroke="#fff" stroke-width="2" stroke-linecap="round" fill="none" opacity=".85" />
      {wear.map((id) => WEAR[id] && <g key={id}>{WEAR[id]()}</g>)}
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
  map: <><path d="M12 21c-4-5-6-8-6-11a6 6 0 0 1 12 0c0 3-2 6-6 11Z" /><circle cx="12" cy="10" r="2" /></>,
  gear: <><circle cx="12" cy="12" r="3.200" /><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2.100 2.100M16.300 16.300l2.100 2.100M18.400 5.600l-2.100 2.100M7.700 16.300l-2.100 2.100" /></>,
  trophy: <><path d="M7 4h10v6a5 5 0 0 1-10 0ZM12 15v4M8 20h8" /><path d="M7 6H4c0 3 1 5 3 5M17 6h3c0 3-1 5-3 5" /></>,
  shirt: <path d="M8 4 3 7l2 4 2-1v10h10V10l2 1 2-4-5-3a4 4 0 0 1-8 0Z" />,
  gift: <><rect x="4" y="9" width="16" height="11" rx="1.500" /><path d="M3 9h18M12 9v11M12 9C9 9 7 8 7 6s3-3 5 3c2-6 5-5 5-3s-2 3-5 3Z" /></>,
};
export const Icon = ({ name, size = 22 }: { name: string; size?: number }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} class="icon" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{PATHS[name]}</svg>
);
export const Grain = ({ size = 22 }: { size?: number }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} class="icon" aria-hidden="true"><path d="M12 2c5 4 7 8 7 12 0 5-3 8-7 8s-7-3-7-8c0-4 2-8 7-12Z" fill="#f6b73c" /><path d="M12 5c-2.500 3-3.500 6-3.500 9 0 2 .8 4 2 5" fill="none" stroke="#fff3cf" stroke-width="1.800" stroke-linecap="round" /></svg>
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
