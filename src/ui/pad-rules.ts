/** Reglas del mando sin DOM, para poder probarlas. Botones según el reparto estándar de los navegadores. */
import type { Pos } from '../engine/types';
import { stickMove } from './input-rules';

/** Qué botón del mando hace lo mismo que cada tecla; se enseña en lugar de la tecla mientras se usa el mando. */
export const PAD_GLYPH: Record<string, string> = { Shift: 'B', Q: 'X', E: 'Y', I: 'Select', Tab: 'LB', Enter: 'A', Espacio: 'RT', P: 'Start', Esc: 'Start' };
export const BTN = { a: 0, b: 1, x: 2, y: 3, lb: 4, rb: 5, lt: 6, rt: 7, select: 8, start: 9, up: 12, down: 13, left: 14, right: 15 } as const;
export type Dir = 'up' | 'down' | 'left' | 'right';
export interface Box { x: number; y: number; w: number; h: number }

/** Botones que acaban de pulsarse respecto al fotograma anterior. */
export function pressed(prev: readonly boolean[], cur: readonly boolean[]): number[] {
  const out: number[] = [];
  cur.forEach((down, i) => { if (down && !prev[i]) out.push(i); });
  return out;
}

/** Palanca → dirección de movimiento (con zona muerta) o nada. */
export const padStick = (x: number, y: number): Pos | null => stickMove(x, y);

/** Palanca → una de cuatro direcciones para moverse por los menús; hace falta empujar con ganas. */
export const NAV_THRESHOLD = 0.6;
export function navDir(x: number, y: number): Dir | null {
  if (Math.hypot(x, y) < NAV_THRESHOLD) return null;
  return Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : (y > 0 ? 'down' : 'up');
}

/**
 * El siguiente elemento al moverse en una dirección: el más cercano hacia ese lado, penalizando lo que se
 * desvía. Sin punto de partida (`from` nulo) es el primero. -1 si no hay nada en esa dirección.
 */
export function nextBox(from: Box | null, boxes: readonly Box[], dir: Dir): number {
  if (!boxes.length) return -1;
  if (!from) return 0;
  const cx = from.x + from.w / 2, cy = from.y + from.h / 2;
  let best = -1, bestScore = Infinity;
  boxes.forEach((b, i) => {
    const dx = b.x + b.w / 2 - cx, dy = b.y + b.h / 2 - cy;
    const forward = dir === 'right' ? dx : dir === 'left' ? -dx : dir === 'down' ? dy : -dy;
    const side = dir === 'left' || dir === 'right' ? Math.abs(dy) : Math.abs(dx);
    if (forward < 1) return;
    const score = forward + side * 2;
    if (score < bestScore) { bestScore = score; best = i; }
  });
  return best;
}

/** Hueco de objeto de cada botón de la cruceta: arriba, derecha, abajo, izquierda; con el gatillo izquierdo, 5 a 8. */
export function padSlot(button: number, shift: boolean): number | null {
  const order: number[] = [BTN.up, BTN.right, BTN.down, BTN.left], i = order.indexOf(button);
  return i < 0 ? null : i + (shift ? 4 : 0);
}
