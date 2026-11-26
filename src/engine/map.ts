import { int } from './rng';
import type { Pos } from './types';
export const WALL = 0, FLOOR = 1;
export interface Room { x: number; y: number; w: number; h: number }
export const center = (r: Room): Pos => ({ x: r.x + (r.w >> 1), y: r.y + (r.h >> 1) });

/** Salas sin solapes unidas en cadena por pasillos en L: siempre es conexo. */
/** Si hay sala final, lo mínimo que se aleja de ella la primera, para no empezar delante. */
const FAR = 17;
const touch = (a: Room, b: Room) => a.x <= b.x + b.w && a.x + a.w >= b.x && a.y <= b.y + b.h && a.y + a.h >= b.y;

/** `final` reserva en un lado del mapa una última sala de al menos ese tamaño. */
export function generate(s: { rng: number }, w: number, h: number, maxRooms = 9, final?: { w: number; h: number }) {
  const tiles = new Array<number>(w * h).fill(WALL);
  const rooms: Room[] = [];
  const carve = (x: number, y: number) => { tiles[y * w + x] = FLOOR; };
  const add = (r: Room) => {
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) carve(x, y);
    if (rooms.length) {
      const a = center(rooms[rooms.length - 1]), b = center(r);
      for (let x = Math.min(a.x, b.x); x <= Math.max(a.x, b.x); x++) carve(x, a.y);
      for (let y = Math.min(a.y, b.y); y <= Math.max(a.y, b.y); y++) carve(b.x, y);
    }
    rooms.push(r);
  };
  let last: Room | null = null;
  if (final) {
    const rw = int(s, final.w, final.w + 2), rh = int(s, final.h, final.h + 1);
    last = { x: int(s, 0, 1) ? w - rw - 2 : 1, y: int(s, 1, h - rh - 2), w: rw, h: rh };
  }
  const limit = maxRooms - (last ? 1 : 0);
  for (let i = 0; i < 400 && (i < 200 || !rooms.length) && rooms.length < limit; i++) {
    const rw = int(s, 4, 8), rh = int(s, 4, 6);
    const r = { x: int(s, 1, w - rw - 2), y: int(s, 1, h - rh - 2), w: rw, h: rh };
    if (rooms.some(o => touch(r, o)) || (last && touch(r, last))) continue;
    if (last && !rooms.length && Math.hypot(center(r).x - center(last).x, center(r).y - center(last).y) < FAR) continue;
    add(r);
  }
  if (last) add(last);
  return { tiles, rooms };
}
