import { getProgress } from './store';

/**
 * Короткий отклик под пальцем. На Android это обычная вибрация.
 * В Safari её нет, зато с iOS 17.4 система сама щёлкает при переключении <input switch>:
 * касаемся невидимого переключателя. В новых версиях iOS Apple этот путь могла закрыть, тогда просто останется звук.
 */
export function buzz(pattern: number | number[] = 9) {
  if (!getProgress().settings.haptic || !navigator.userActivation?.hasBeenActive) return;
  if (typeof navigator.vibrate === 'function') { navigator.vibrate(pattern); return; }
  if (!canClick()) return;
  // Один щелчок на каждый толчок узора: 50, 50, 110 значит «щёлк, пауза, щёлк».
  const list = Array.isArray(pattern) ? pattern : [pattern];
  let at = 0;
  list.forEach((ms, i) => { if (i % 2 === 0) { if (at) setTimeout(click, at); else click(); } at += ms; });
}
const canClick = () => 'switch' in HTMLInputElement.prototype;
export const hasHaptic = () => (typeof navigator.vibrate === 'function' && matchMedia('(pointer: coarse)').matches) || canClick();

function click() {
  const label = document.createElement('label'), input = document.createElement('input');
  label.ariaHidden = 'true';
  label.style.display = 'none';
  input.type = 'checkbox';
  input.setAttribute('switch', '');
  label.append(input);
  document.head.append(label);
  label.click();
  label.remove();
}
