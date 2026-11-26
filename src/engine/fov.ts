import { WALL } from './map';
import { isShut } from './routes';
import type { GameState, Pos } from './types';
export const RADIUS = 7;
export const tileOf = (p: Pos): Pos => ({ x: Math.floor(p.x), y: Math.floor(p.y) });
/** Línea de visión entre las casillas que contienen a y b. */
export function lineOfSight(s: GameState, a: Pos, b: Pos): boolean {
  const from = tileOf(a), to = tileOf(b);
  let { x, y } = from;
  const dx = Math.abs(to.x - x), dy = -Math.abs(to.y - y), sx = x < to.x ? 1 : -1, sy = y < to.y ? 1 : -1;
  let err = dx + dy;
  while (x !== to.x || y !== to.y) {
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x += sx; }
    if (e2 <= dx) { err += dx; y += sy; }
    if ((x !== to.x || y !== to.y) && (s.tiles[y * s.w + x] === WALL || isShut(s, y * s.w + x))) return false;
  }
  return true;
}
export function canSee(s: GameState, p: Pos) {
  const a = tileOf(s.player), b = tileOf(p);
  return (b.x - a.x) ** 2 + (b.y - a.y) ** 2 <= RADIUS * RADIUS && lineOfSight(s, a, b);
}
export function reveal(s: GameState) {
  const { x: px, y: py } = tileOf(s.player);
  for (let y = Math.max(0, py - RADIUS); y <= Math.min(s.h - 1, py + RADIUS); y++)
    for (let x = Math.max(0, px - RADIUS); x <= Math.min(s.w - 1, px + RADIUS); x++)
      if (canSee(s, { x, y })) s.seen[y * s.w + x] = 1;
}
