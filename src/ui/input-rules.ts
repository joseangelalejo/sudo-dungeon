/** Reglas de teclado sin DOM, para poder probarlas. */
import type { Pos } from '../engine/types';

export const ARROWS: Record<string, Pos> = { arrowup: { x: 0, y: -1 }, arrowdown: { x: 0, y: 1 }, arrowleft: { x: -1, y: 0 }, arrowright: { x: 1, y: 0 } };

/** Combina las flechas pulsadas en 8 direcciones. `order` va de la primera a la última: en un mismo eje manda la última. */
export function arrowAim(order: string[]): Pos | null {
  let x = 0, y = 0;
  for (const key of order) {
    const a = ARROWS[key];
    if (a?.x) x = a.x;
    if (a?.y) y = a.y;
  }
  return x || y ? { x, y } : null;
}

/** Hueco que usa una tecla (0-7), o null. Con Mayús no se hace nada: los objetos nunca se tiran. */
export function itemSlot(code: string, shift: boolean): number | null {
  const digit = code.match(/^(?:Digit|Numpad)([1-8])$/);
  return digit && !shift ? Number(digit[1]) - 1 : null;
}
