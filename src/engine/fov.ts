import { WALL } from './map';
import type { GameState, Pos } from './types';
export const RADIUS = 7;
export function lineOfSight(s: GameState, a: Pos, b: Pos): boolean {
  let { x, y } = a;
  const dx = Math.abs(b.x - x), dy = -Math.abs(b.y - y), sx = x < b.x ? 1 : -1, sy = y < b.y ? 1 : -1;
  let err = dx + dy;
  while (x !== b.x || y !== b.y) {
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x += sx; }
    if (e2 <= dx) { err += dx; y += sy; }
    if ((x !== b.x || y !== b.y) && s.tiles[y * s.w + x] === WALL) return false;
  }
  return true;
}
export const canSee = (s: GameState, p: Pos) =>
  (p.x - s.player.x) ** 2 + (p.y - s.player.y) ** 2 <= RADIUS * RADIUS && lineOfSight(s, s.player, p);
export function reveal(s: GameState) {
  const { x: px, y: py } = s.player;
  for (let y = Math.max(0, py - RADIUS); y <= Math.min(s.h - 1, py + RADIUS); y++)
    for (let x = Math.max(0, px - RADIUS); x <= Math.min(s.w - 1, px + RADIUS); x++)
      if (canSee(s, { x, y })) s.seen[y * s.w + x] = 1;
}
