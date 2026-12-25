/** La embestida que rebota (Robot aspirador). El aviso dibuja el camino con este mismo paso. */
import type { Game } from './game';
import { DT } from './game';
import type { Pos } from './types';

/** Un paso de la embestida: si una pared corta un eje, ese eje se da la vuelta (una sola vez). */
export function bounceStep(g: Game, at: Pos, dir: Pos, v: number, r: number, bounced: boolean) {
  if (bounced) return { dir, bounced };
  const bx = !g.fits(at.x + dir.x * v, at.y, r), by = !g.fits(at.x, at.y + dir.y * v, r);
  return bx || by ? { dir: { x: bx ? -dir.x : dir.x, y: by ? -dir.y : dir.y }, bounced: true } : { dir, bounced };
}

/** Los puntos del recorrido que le queda: salida, rebote (si lo hay) y final. */
export function bouncePath(g: Game, from: Pos, dir: Pos, speed: number, time: number, r: number, bounced = false): Pos[] {
  const at = { x: from.x, y: from.y }, out: Pos[] = [{ ...at }], v = speed * DT;
  let way = { dir, bounced };
  for (let i = 0; i < Math.ceil(time / DT - 1e-6); i++) {
    const next = bounceStep(g, at, way.dir, v, r, way.bounced);
    if (next.bounced && !way.bounced) out.push({ ...at });
    way = next;
    g.slide(at, way.dir.x * v, way.dir.y * v, r);
  }
  out.push({ ...at });
  return out;
}
