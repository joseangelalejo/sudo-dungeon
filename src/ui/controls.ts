import type { Game } from '../engine/game';
import type { Input, Pos } from '../engine/types';
import { ARROWS, arrowAim } from './input-rules';
import { TILE, VIEW_H, VIEW_W, type View } from './render';

const held = new Set<string>();
/** Flechas pulsadas, en orden: dos de distinto eje dan una diagonal. */
let arrows: string[] = [];
let mouse: Pos | null = null, mouseDown = false, mouseTap = false;
/** Pulsaciones muy cortas: se conservan hasta el siguiente tick. */
const tapped = new Set<string>();
const GAME_KEYS = new Set([...Object.keys(ARROWS), ' ']);

export function reset() { held.clear(); tapped.clear(); arrows = []; mouseDown = false; mouseTap = false; }
function press(k: string) {
  held.add(k); tapped.add(k);
  if (ARROWS[k]) arrows = [...arrows.filter(a => a !== k), k];
}
function release(k: string) { held.delete(k); arrows = arrows.filter(a => a !== k); }
/** Se usa la posición física de la tecla para WASD, así no depende de la distribución. */
const keyName = (ev: KeyboardEvent) => ({ KeyW: 'w', KeyA: 'a', KeyS: 's', KeyD: 'd' } as Record<string, string>)[ev.code] ?? ev.key.toLowerCase();

export function onKey(handler: (key: string, ev: KeyboardEvent) => void) {
  window.addEventListener('keydown', ev => {
    if (ev.target instanceof HTMLInputElement || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    const k = keyName(ev);
    if (GAME_KEYS.has(k) && document.querySelector('.board')) ev.preventDefault();
    if (ev.repeat) return;
    press(k);
    handler(k, ev);
  });
  window.addEventListener('keyup', ev => release(keyName(ev)));
  window.addEventListener('pointerup', () => { mouseDown = false; });
}
export function bindMouse(canvas: HTMLCanvasElement) {
  const at = (ev: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    mouse = { x: ((ev.clientX - r.left) / r.width) * VIEW_W, y: ((ev.clientY - r.top) / r.height) * VIEW_H };
  };
  canvas.addEventListener('pointermove', at);
  canvas.addEventListener('pointerdown', ev => { if (ev.button === 0) { at(ev); mouseDown = mouseTap = true; window.focus(); } });
  canvas.width = VIEW_W * TILE;
}
export function holdButton(button: HTMLButtonElement, key: string) {
  button.addEventListener('pointerdown', ev => { ev.preventDefault(); button.setPointerCapture(ev.pointerId); press(key); });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) button.addEventListener(type, () => release(key));
  return button;
}
export function aim(game: Game, view: View): Pos | null {
  return arrowAim(arrows) ?? (mouseDown ? toMouse(game, view) : null);
}
const toMouse = (game: Game, view: View): Pos | null =>
  mouse ? { x: view.camX + mouse.x - game.s.player.x, y: view.camY + mouse.y - game.s.player.y } : null;
export function read(game: Game, view: View): Input {
  const down = (k: string) => (held.has(k) || tapped.has(k) ? 1 : 0);
  // Un toque de flecha o un clic muy corto también cuentan.
  const taps = arrowAim([...tapped].filter(k => ARROWS[k]));
  const input: Input = {
    mx: down('d') - down('a'), my: down('s') - down('w'),
    aim: aim(game, view) ?? taps ?? (mouseTap ? toMouse(game, view) : null), attack: !!down(' '),
  };
  tapped.clear(); mouseTap = false;
  return input;
}
