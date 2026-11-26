/** La base: una sala fija que se recorre andando. Solo geometría y movimiento; sin DOM. */
import type { Pos } from './types';

export const BASE_W = 15, BASE_H = 11;
export const WALK_SPEED = 5.2, WALK_R = 0.3;
/** Hasta dónde hay que acercarse a un puesto para usarlo. */
export const STATION_REACH = 1.15;
export const ARRIVED = 0.08;

export type StationId = 'desk' | 'upgrades' | 'server' | 'lockers' | 'stash';
export interface Rect { x: number; y: number; w: number; h: number }
/** `body` es lo que ocupa (y se puede tocar para ir); `spot`, donde te colocas para usarlo. */
export interface Station { id: StationId; body: Rect; spot: Pos }

export const STATIONS: Station[] = [
  { id: 'desk', body: { x: 1.2, y: 1.4, w: 3, h: 2 }, spot: { x: 2.7, y: 4 } },
  { id: 'upgrades', body: { x: 5.6, y: 1.2, w: 2.8, h: 2 }, spot: { x: 7, y: 3.8 } },
  { id: 'server', body: { x: 10.2, y: 0.2, w: 3, h: 2.6 }, spot: { x: 11.7, y: 3.4 } },
  { id: 'lockers', body: { x: 1, y: 5.6, w: 1.4, h: 3.2 }, spot: { x: 3.1, y: 7.2 } },
  { id: 'stash', body: { x: 12.6, y: 5.2, w: 1.4, h: 3.8 }, spot: { x: 11.9, y: 7.1 } },
];
/** Donde apareces. */
export const BASE_START: Pos = { x: 7.5, y: 6.8 };
/** Suelo libre. Los puestos están pegados a las paredes, así que se puede ir en línea recta entre ellos. */
const FLOOR: Rect = { x: 1, y: 3, w: 13, h: 7 };

const overlaps = (x: number, y: number, r: Rect) => x + WALK_R > r.x && x - WALK_R < r.x + r.w && y + WALK_R > r.y && y - WALK_R < r.y + r.h;
export const walkable = (x: number, y: number) =>
  x - WALK_R >= FLOOR.x && x + WALK_R <= FLOOR.x + FLOOR.w && y - WALK_R >= FLOOR.y && y + WALK_R <= FLOOR.y + FLOOR.h
  && !STATIONS.some(s => overlaps(x, y, s.body));

/** Anda hacia (mx, my) durante dt, deslizándose por lo que estorbe. Devuelve si se ha movido. */
export function walk(at: Pos, mx: number, my: number, dt: number): boolean {
  const l = Math.hypot(mx, my);
  if (!l) return false;
  const step = (WALK_SPEED * dt * Math.min(1, l)) / l, from = { ...at };
  if (walkable(at.x + mx * step, at.y)) at.x += mx * step;
  if (walkable(at.x, at.y + my * step)) at.y += my * step;
  return at.x !== from.x || at.y !== from.y;
}

/** Esquinas de los muebles, un poco separadas: por ahí se rodean. */
const CORNERS: Pos[] = STATIONS.flatMap(({ body: r }) => {
  const m = WALK_R + 0.03;
  return [r.x - m, r.x + r.w + m].flatMap(x => [r.y - m, r.y + r.h + m].map(y => ({ x, y })));
}).filter(p => walkable(p.x, p.y));
const clear = (a: Pos, b: Pos) => {
  const steps = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 0.05);
  for (let i = 1; i <= steps; i++) if (!walkable(a.x + ((b.x - a.x) * i) / steps, a.y + ((b.y - a.y) * i) / steps)) return false;
  return true;
};
/** Hacia dónde andar ahora para acabar en `to`: en línea recta si se puede y, si no, por el camino más corto. */
export function steer(at: Pos, to: Pos): Pos {
  if (clear(at, to)) return to;
  // El camino más corto por las esquinas, calculado desde el destino.
  const nodes = [to, ...CORNERS], cost = nodes.map((_, i) => (i ? Infinity : 0)), done = nodes.map(() => false);
  const far = (a: Pos, b: Pos) => Math.hypot(a.x - b.x, a.y - b.y);
  for (;;) {
    let best = -1;
    for (let i = 0; i < nodes.length; i++) if (!done[i] && cost[i] < Infinity && (best < 0 || cost[i] < cost[best])) best = i;
    if (best < 0) break;
    done[best] = true;
    for (let i = 0; i < nodes.length; i++) {
      const through = cost[best] + far(nodes[best], nodes[i]);
      if (!done[i] && through < cost[i] && clear(nodes[best], nodes[i])) cost[i] = through;
    }
  }
  let next = to, total = Infinity;
  for (let i = 0; i < nodes.length; i++) {
    const length = cost[i] + far(at, nodes[i]);
    // La esquina en la que ya estás no cuenta como siguiente paso.
    if (length < total && far(at, nodes[i]) > 0.005 && clear(at, nodes[i])) { total = length; next = nodes[i]; }
  }
  return next;
}

/** Un paso hacia el sitio que has tocado. Devuelve false cuando ya has llegado o no puedes avanzar. */
export function walkTo(at: Pos, to: Pos, dt: number): boolean {
  const left = Math.hypot(to.x - at.x, to.y - at.y);
  if (left < ARRIVED) return false;
  const next = steer(at, to), dx = next.x - at.x, dy = next.y - at.y, far = Math.hypot(dx, dy) || 1;
  // Afloja al llegar y no se pasa de las esquinas.
  const k = Math.min(1, left / 0.35, far / (WALK_SPEED * dt)) / far;
  return walk(at, dx * k, dy * k, dt);
}

/** El puesto que tienes a mano, el más cercano. */
export function nearStation(at: Pos): Station | null {
  let best: Station | null = null, far = STATION_REACH;
  for (const s of STATIONS) { const d = Math.hypot(s.spot.x - at.x, s.spot.y - at.y); if (d <= far) { best = s; far = d; } }
  return best;
}
export const stationAt = (x: number, y: number) =>
  STATIONS.find(s => x >= s.body.x && x <= s.body.x + s.body.w && y >= s.body.y && y <= s.body.y + s.body.h) ?? null;

/** El punto andable más cercano a donde has tocado. */
export function clampToFloor(x: number, y: number): Pos {
  const p = { x: Math.max(FLOOR.x + WALK_R, Math.min(FLOOR.x + FLOOR.w - WALK_R, x)), y: Math.max(FLOOR.y + WALK_R, Math.min(FLOOR.y + FLOOR.h - WALK_R, y)) };
  if (walkable(p.x, p.y)) return p;
  const s = STATIONS.find(o => overlaps(p.x, p.y, o.body));
  return s ? { ...s.spot } : p;
}
