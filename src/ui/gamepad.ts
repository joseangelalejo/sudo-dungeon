/**
 * Mando. Se lee una vez por fotograma y se traduce a lo que ya existe: teclas y estado de entrada.
 * - Jugando: palanca izquierda mueve, derecha apunta y ataca, RT/RB atacan hacia donde miras, B esquiva,
 *   X/Y habilidades, A interactúa, LB mapa, Select equipo, Start pausa, cruceta usa objetos 1-4 (con LT, 5-8).
 * - En menús y paneles: cruceta o palanca mueven el foco, A pulsa, B o Start cierran.
 */
import * as controls from './controls';
import { BTN, navDir, nextBox, padSlot, padStick, pressed, type Box, type Dir } from './pad-rules';

const FOCUSABLE = 'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';
let prev: boolean[] = [], attackHeld = false, shown = false;
let held: Dir | null = null, heldSince = 0, lastRepeat = 0;

const visibleOverlay = () => [...document.querySelectorAll<HTMLElement>('.overlay:not([hidden])')].pop() ?? null;
const rect = (el: Element): Box => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; };
function focusables(root: ParentNode): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(el => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden');
}
/** Muestra el foco al usar el mando y lo oculta al volver al ratón o al teclado. */
function show(on: boolean) { if (on !== shown) { shown = on; document.body.classList.toggle('pad', on); } }
window.addEventListener('pointerdown', () => show(false));
window.addEventListener('keydown', () => show(false));

/** Un deslizador enfocado (el volumen) cambia con izquierda y derecha en lugar de mover el foco. */
function slide(dir: Dir): boolean {
  const el = document.activeElement;
  if (!(el instanceof HTMLInputElement) || el.type !== 'range' || (dir !== 'left' && dir !== 'right')) return false;
  const step = Number(el.step) || 1, span = (Number(el.max) || 100) - (Number(el.min) || 0);
  el.value = String(Math.max(Number(el.min) || 0, Math.min(Number(el.max) || 100, Number(el.value) + (dir === 'right' ? 1 : -1) * Math.max(step, span / 20))));
  el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
  return true;
}
function move(dir: Dir, root: ParentNode) {
  if (slide(dir)) return;
  const items = focusables(root);
  if (!items.length) return;
  const current = items.find(el => el === document.activeElement) ?? null;
  if (!current) { (items.find(el => el.classList.contains('primary')) ?? items[0]).focus(); return; }
  const i = nextBox(rect(current), items.map(rect), dir);
  if (i >= 0) items[i].focus();
}
/** Repite el movimiento de foco mientras se mantiene la palanca: una pausa larga y luego a buen ritmo. */
function stickNav(dir: Dir | null, now: number, root: ParentNode) {
  if (!dir) { held = null; return; }
  if (dir !== held) { held = dir; heldSince = lastRepeat = now; move(dir, root); return; }
  if (now - heldSince > 380 && now - lastRepeat > 140) { lastRepeat = now; move(dir, root); }
}

function menu(fresh: number[], axes: readonly number[], now: number, root: ParentNode) {
  controls.setPad(null, null); if (attackHeld) { controls.hold(' ', false); attackHeld = false; }
  const dpad: [number, Dir][] = [[BTN.up, 'up'], [BTN.down, 'down'], [BTN.left, 'left'], [BTN.right, 'right']];
  for (const [b, d] of dpad) if (fresh.includes(b)) move(d, root);
  stickNav(navDir(axes[0] ?? 0, axes[1] ?? 0), now, root);
  if (fresh.includes(BTN.a)) {
    const el = document.activeElement as HTMLElement | null;
    if (el && el !== document.body && root.contains(el)) el.click(); else move('down', root);
  }
  if (fresh.includes(BTN.b) || fresh.includes(BTN.start)) controls.tap('escape');
}

function play(fresh: number[], cur: boolean[], axes: readonly number[], inGame: boolean) {
  controls.setPad(padStick(axes[0] ?? 0, axes[1] ?? 0), inGame ? padStick(axes[2] ?? 0, axes[3] ?? 0) : null);
  if (fresh.includes(BTN.a)) {
    // Una viñeta de la historia espera su «Vale»: A la cierra antes de interactuar.
    const line = document.querySelector<HTMLElement>('.vignette button');
    if (line) line.click(); else controls.tap('enter');
  }
  if (fresh.includes(BTN.start)) controls.tap('escape');
  if (!inGame) return;
  const attack = !!(cur[BTN.rb] || cur[BTN.rt]);
  if (attack !== attackHeld) { controls.hold(' ', attack); attackHeld = attack; }
  if (fresh.includes(BTN.b)) controls.dodge();
  if (fresh.includes(BTN.x)) controls.tap('q');
  if (fresh.includes(BTN.y)) controls.tap('e');
  if (fresh.includes(BTN.lb)) controls.tap('tab');
  if (fresh.includes(BTN.select)) controls.tap('i');
  for (const b of fresh) { const n = padSlot(b, !!cur[BTN.lt]); if (n !== null) controls.tap(String(n + 1), `Digit${n + 1}`); }
}

/** Se llama en cada fotograma del bucle principal. */
export function pollGamepad(now: number) {
  const pad = [...(navigator.getGamepads?.() ?? [])].find(p => p?.connected);
  if (!pad) {
    if (prev.length) { prev = []; controls.setPad(null, null); if (attackHeld) { controls.hold(' ', false); attackHeld = false; } show(false); }
    return;
  }
  const cur = pad.buttons.map(b => b.pressed || b.value > 0.5), fresh = pressed(prev, cur);
  prev = cur;
  const stick = Math.hypot(pad.axes[0] ?? 0, pad.axes[1] ?? 0) > 0.5 || Math.hypot(pad.axes[2] ?? 0, pad.axes[3] ?? 0) > 0.5;
  if (fresh.length || stick) show(true);
  const overlay = visibleOverlay(), board = document.querySelector('.board'), inGame = !!board && !board.classList.contains('baseboard');
  if (overlay) menu(fresh, pad.axes, now, overlay);
  else if (!board) menu(fresh, pad.axes, now, document.body);
  else play(fresh, cur, pad.axes, inGame);
}
