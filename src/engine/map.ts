import { int } from './rng';
import type { Pos } from './types';
export const WALL = 0, FLOOR = 1;
export interface Room { x: number; y: number; w: number; h: number }
export const center = (r: Room): Pos => ({ x: r.x + (r.w >> 1), y: r.y + (r.h >> 1) });

/** Salas sin solapes unidas en cadena por pasillos en L: siempre es conexo. */
export function generate(s: { rng: number }, w: number, h: number, maxRooms = 9) {
  const tiles = new Array<number>(w * h).fill(WALL);
  const rooms: Room[] = [];
  const carve = (x: number, y: number) => { tiles[y * w + x] = FLOOR; };
  for (let i = 0; i < 200 && rooms.length < maxRooms; i++) {
    const rw = int(s, 4, 8), rh = int(s, 4, 6);
    const r = { x: int(s, 1, w - rw - 2), y: int(s, 1, h - rh - 2), w: rw, h: rh };
    if (rooms.some(o => r.x <= o.x + o.w && r.x + r.w >= o.x && r.y <= o.y + o.h && r.y + r.h >= o.y)) continue;
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) carve(x, y);
    if (rooms.length) {
      const a = center(rooms[rooms.length - 1]), b = center(r);
      for (let x = Math.min(a.x, b.x); x <= Math.max(a.x, b.x); x++) carve(x, a.y);
      for (let y = Math.min(a.y, b.y); y <= Math.max(a.y, b.y); y++) carve(b.x, y);
    }
    rooms.push(r);
  }
  return { tiles, rooms };
}
