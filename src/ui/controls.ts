/** Conecta teclado, ratón y táctil con el estado de entrada (input-buffer.ts). */
import type { Game } from '../engine/game';
import type { Input, Pos } from '../engine/types';
import { InputBuffer } from './input-buffer';
import { ARROWS, isDodgeKey } from './input-rules';
import { viewSize, type View } from './view';

const buffer = new InputBuffer();
let mouse: Pos | null = null;
const GAME_KEYS = new Set([...Object.keys(ARROWS), ' ']);
let keyHandler: ((key: string, ev: KeyboardEvent) => void) | null = null;

export const reset = () => buffer.reset();
export const consume = () => buffer.consume();
export const dodge = () => buffer.pressDodge();
/** Solo el movimiento (teclas o joystick), para andar fuera de una partida. */
export function move(): Pos {
  const input = buffer.read(() => null);
  buffer.consume();
  return { x: input.mx, y: input.my };
}
/** Se usa la posición física de la tecla para WASD, así no depende de la distribución. */
const keyName = (ev: KeyboardEvent) => ({ KeyW: 'w', KeyA: 'a', KeyS: 's', KeyD: 'd' } as Record<string, string>)[ev.code] ?? ev.key.toLowerCase();

export function onKey(handler: (key: string, ev: KeyboardEvent) => void) {
  keyHandler = handler;
  window.addEventListener('keydown', ev => {
    if (ev.target instanceof HTMLInputElement || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    const k = keyName(ev);
    if (GAME_KEYS.has(k) && document.querySelector('.board')) ev.preventDefault();
    if (ev.repeat) return;
    if (isDodgeKey(k)) buffer.pressDodge();
    else buffer.press(k);
    handler(k, ev);
  });
  window.addEventListener('keyup', ev => buffer.release(keyName(ev)));
  for (const type of ['pointerup', 'pointercancel'] as const) window.addEventListener(type, ev => buffer.pointerUp(ev.pointerId));
}
/** Mando: pulsación corta de una tecla, igual que si se hubiera tecleado (con su `code`, para los huecos de objeto). */
export function tap(key: string, code = '') {
  const ev = new KeyboardEvent('keydown', { key, code });
  if (isDodgeKey(key)) buffer.pressDodge(); else buffer.press(key);
  keyHandler?.(key, ev);
  if (!isDodgeKey(key)) buffer.release(key);
}
/** Mando: tecla mantenida mientras se aprieta el gatillo. */
export const hold = (key: string, down: boolean) => (down ? buffer.press(key) : buffer.release(key));
export const setPad = (move: Pos | null, aim: Pos | null) => buffer.setPad(move, aim);
export function bindMouse(canvas: HTMLCanvasElement) {
  const at = (ev: PointerEvent) => {
    const r = canvas.getBoundingClientRect(), view = viewSize();
    mouse = { x: ((ev.clientX - r.left) / r.width) * view.w, y: ((ev.clientY - r.top) / r.height) * view.h };
  };
  let owner: number | null = null;
  canvas.addEventListener('pointermove', ev => { if (ev.pointerType === 'mouse' || ev.pointerId === owner) at(ev); });
  canvas.addEventListener('pointerdown', ev => {
    // Clic derecho: esquiva. El izquierdo (o un dedo) ataca hacia ese punto.
    if (ev.button === 2) { buffer.pressDodge(); return; }
    if (ev.button !== 0) return;
    owner = ev.pointerId; at(ev); buffer.boardDown(ev.pointerId); window.focus();
  });
  canvas.addEventListener('contextmenu', ev => ev.preventDefault());
}
/** Botón que cuenta como una tecla mantenida mientras se toca. */
export function holdButton<T extends HTMLElement>(button: T, key: string) {
  button.addEventListener('pointerdown', ev => { ev.preventDefault(); button.setPointerCapture(ev.pointerId); button.classList.add('down'); buffer.press(key); });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) button.addEventListener(type, () => { button.classList.remove('down'); buffer.release(key); });
  button.addEventListener('contextmenu', ev => ev.preventDefault());
  return button;
}
/** Botón de acción instantánea: responde al tocar, sin esperar a levantar el dedo. */
export function tapButton<T extends HTMLElement>(button: T, action: () => void) {
  button.addEventListener('pointerdown', ev => { ev.preventDefault(); action(); });
  button.addEventListener('contextmenu', ev => ev.preventDefault());
  // El teclado y los lectores de pantalla activan con un clic sin puntero.
  button.addEventListener('click', ev => { if ((ev as MouseEvent).detail === 0) action(); });
  return button;
}
/**
 * Joystick flotante: el centro es donde apoyas el pulgar dentro de la zona, así no hay que buscarlo.
 * Si el dedo se aleja más que el radio, el centro lo sigue para que cambiar de sentido sea inmediato.
 */
export function joystick(zone: HTMLElement, base: HTMLElement, knob: HTMLElement) {
  const RADIUS = 48;
  let id: number | null = null, centre: Pos = { x: 0, y: 0 };
  const draw = (dx: number, dy: number) => { knob.style.transform = `translate(${dx}px, ${dy}px)`; };
  const move = (ev: PointerEvent) => {
    let dx = ev.clientX - centre.x, dy = ev.clientY - centre.y;
    const l = Math.hypot(dx, dy);
    if (l > RADIUS) {
      centre.x += dx * (1 - RADIUS / l); centre.y += dy * (1 - RADIUS / l);
      dx *= RADIUS / l; dy *= RADIUS / l;
      place();
    }
    draw(dx, dy); buffer.setStick(dx / RADIUS, dy / RADIUS);
  };
  const place = () => {
    const r = zone.getBoundingClientRect();
    base.style.left = `${centre.x - r.left}px`; base.style.top = `${centre.y - r.top}px`;
  };
  const stop = (ev: PointerEvent) => {
    if (ev.pointerId !== id) return;
    id = null; zone.classList.remove('active'); base.style.left = ''; base.style.top = ''; draw(0, 0); buffer.setStick(null);
  };
  zone.addEventListener('pointerdown', ev => {
    ev.preventDefault();
    if (id !== null) return;
    id = ev.pointerId; zone.setPointerCapture(id); zone.classList.add('active');
    centre = { x: ev.clientX, y: ev.clientY }; place(); move(ev);
  });
  zone.addEventListener('pointermove', ev => { if (ev.pointerId === id) move(ev); });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) zone.addEventListener(type, stop);
  zone.addEventListener('contextmenu', ev => ev.preventDefault());
}
const toMouse = (game: Game, view: View): Pos | null =>
  mouse ? { x: view.camX + mouse.x - game.s.player.x, y: view.camY + mouse.y - game.s.player.y } : null;
export const aim = (game: Game, view: View) => buffer.aim(() => toMouse(game, view));
export const read = (game: Game, view: View): Input => buffer.read(() => toMouse(game, view));
