/** Geometría de los ataques. La usan las reglas para herir y la interfaz para dibujar: así coinciden. */
import type { Pos } from './types';

const TAU = Math.PI * 2;
/** Radio exterior de la media luna del golpe cuerpo a cuerpo, en casillas. */
export const MELEE_REACH = 1.41;
export const SWING_TIME = 0.26;
/** La media luna recorre 2,7 radianes (unos 155 grados) centrados en la dirección del ataque. */
const SWING_SPAN = 2.7;
export const NOVA_REACH = 2.6, NOVA_TIME = 0.55;

export const ease = (t: number) => 1 - (1 - t) ** 3;
/** Extremos visibles de la media luna en el instante t (0..1): `from` es la cola y `to` la punta. */
export function swingArc(angle: number, side: 1 | -1, t: number) {
  const head = ease(Math.min(1, t * 1.7)) * SWING_SPAN, tail = ease(Math.max(0, t * 1.5 - 0.5)) * SWING_SPAN;
  const at = (v: number) => angle + side * (v - SWING_SPAN / 2);
  return { from: at(tail), to: at(head) };
}
export const waveRadius = (t: number) => ease(t) * NOVA_REACH;
/** Radio con el que se dibuja un proyectil propio (3,6 y 5 píxeles de arte; una casilla son 16). */
export const shotRadius = (pierce: boolean) => (pierce ? 5 : 3.6) / 16;

/** Punto de un círculo (cuerpo) tocado por una onda de radio `reach`, o null si no llega. */
export function touchCircle(origin: Pos, reach: number, body: Pos, r: number): Pos | null {
  const dx = body.x - origin.x, dy = body.y - origin.y, d = Math.hypot(dx, dy);
  if (d - r > reach) return null;
  const k = d ? Math.min(1, reach / d) : 0;
  return { x: origin.x + dx * k, y: origin.y + dy * k };
}

/** Punto del sector (vértice, ángulos a-b, radio) más cercano al cuerpo, o null si no lo toca. */
export function touchSector(apex: Pos, a: number, b: number, reach: number, body: Pos, r: number): Pos | null {
  const dx = body.x - apex.x, dy = body.y - apex.y, d = Math.hypot(dx, dy);
  const start = Math.min(a, b), width = Math.abs(b - a);
  if ((((Math.atan2(dy, dx) - start) % TAU) + TAU) % TAU <= width) return touchCircle(apex, reach, body, r);
  // Fuera del ángulo: solo puede tocar por uno de los dos bordes rectos (o por el vértice).
  let best: Pos | null = null, bestGap = r;
  for (const edge of [a, b]) {
    const ux = Math.cos(edge), uy = Math.sin(edge), k = Math.max(0, Math.min(reach, dx * ux + dy * uy));
    const q = { x: apex.x + ux * k, y: apex.y + uy * k }, gap = Math.hypot(body.x - q.x, body.y - q.y);
    if (gap <= bestGap) { best = q; bestGap = gap; }
  }
  return best;
}
