/** El sótano: hormigón, cables por el suelo y armarios de servidores con volumen. */
import { WALL } from '../../engine/map';
import type { GameState } from '../../engine/types';
import { ART, disc, line, makeCanvas, noise } from '../../ui/pixel';
import { actLights, actMood, actScenery } from './scenery-act';

const cache = new WeakMap<number[], HTMLCanvasElement>();
const FLOORS = ['#5b4a3d', '#57463a', '#5f4d3f', '#544438'];

export function scenery(s: GameState): HTMLCanvasElement {
  let c = cache.get(s.tiles);
  if (c) return c;
  if (s.act !== undefined) { c = actScenery(s); cache.set(s.tiles, c); return c; }
  c = makeCanvas(s.w * ART, s.h * ART);
  const g = c.getContext('2d')!;
  const wall = (x: number, y: number) => x < 0 || y < 0 || x >= s.w || y >= s.h || s.tiles[y * s.w + x] === WALL;
  const rect = (x: number, y: number, w: number, h: number, color: string) => { g.fillStyle = color; g.fillRect(x, y, w, h); };
  const seed = s.floor * 97 + (s.seed & 1023);

  // Suelo de hormigón: manchas, grietas y grano
  for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
    if (wall(x, y)) continue;
    const px = x * ART, py = y * ART;
    rect(px, py, ART, ART, FLOORS[Math.floor(noise(x >> 1, y >> 1, seed) * FLOORS.length)]);
    for (let i = 0; i < 14; i++) rect(px + Math.floor(noise(x, y, seed + i) * ART), py + Math.floor(noise(y, x, seed + i) * ART), 1, 1, i % 3 ? '#4a3b31' : '#6d5949');
    const r = noise(x, y, seed + 40);
    if (r < 0.07) {
      let cx = px + 3 + noise(x, y, 1) * 10, cy = py + 2;
      for (let i = 0; i < 4; i++) { const nx = cx + (noise(x, i, 2) - 0.5) * 8, ny = cy + 3; line(g, cx, cy, nx, ny, '#3b2e27'); cx = nx; cy = ny; }
    } else if (r < 0.11) disc(g, px + 8, py + 9, 4 + noise(x, y, 3) * 3, 'rgba(35,24,18,.28)', 0.6);
    else if (r < 0.125) { disc(g, px + 8, py + 8, 4, '#33281f'); for (let i = -2; i <= 2; i += 2) rect(px + 5, py + 8 + i, 7, 1, '#7a6552'); }
  }
  // Cables sueltos: curvas que cruzan varias casillas de suelo
  const colors = ['#2b1f1a', '#2f6d76', '#a8452f', '#2b1f1a', '#b8902c'];
  for (let y = 1; y < s.h - 1; y++) for (let x = 1; x < s.w - 1; x++) {
    if (wall(x, y) || !wall(x, y - 1) || noise(x, y, seed + 7) > 0.2) continue;
    const len = 2 + Math.floor(noise(x, y, seed + 8) * 3), down = 1 + Math.floor(noise(x, y, seed + 9) * 3);
    let ok = true;
    for (let i = 0; i <= len; i++) for (let j = 0; j <= down; j++) if (wall(x + i, y + j)) ok = false;
    if (!ok) continue;
    const ax = x * ART + 4, ay = y * ART, bx = (x + len) * ART + 8, by = (y + down) * ART + 6;
    const color = colors[Math.floor(noise(x, y, seed + 10) * colors.length)];
    let ox = ax, oy = ay;
    for (let i = 1; i <= 24; i++) {
      const t = i / 24, u = 1 - t;
      const nx = u * u * u * ax + 3 * u * u * t * ax + 3 * u * t * t * (bx - 20) + t * t * t * bx;
      const ny = u * u * u * ay + 3 * u * u * t * (by + 8) + 3 * u * t * t * (by + 4) + t * t * t * by;
      line(g, ox, oy + 1, nx, ny + 1, 'rgba(20,12,8,.45)', 2); line(g, ox, oy, nx, ny, color, 2);
      ox = nx; oy = ny;
    }
    rect(bx - 2, by - 2, 4, 4, '#1c1310'); rect(bx - 1, by - 1, 2, 1, '#c9b58f');
  }
  // Muros: techo oscuro y, donde dan a una sala, el frente de un armario
  for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
    if (!wall(x, y)) {
      // Sombra que proyectan los muros
      if (wall(x, y - 1)) { rect(x * ART, y * ART, ART, 3, 'rgba(18,10,8,.45)'); rect(x * ART, y * ART + 3, ART, 2, 'rgba(18,10,8,.2)'); }
      if (wall(x - 1, y)) rect(x * ART, y * ART, 3, ART, 'rgba(18,10,8,.3)');
      continue;
    }
    const px = x * ART, py = y * ART;
    rect(px, py, ART, ART, '#241a18');
    for (let i = 0; i < 4; i++) rect(px + Math.floor(noise(x, y, i + 60) * 15), py + Math.floor(noise(y, x, i + 60) * 15), 2, 1, '#2f221e');
    if (!wall(x - 1, y)) rect(px, py, 2, ART, '#6f5444');
    if (!wall(x + 1, y)) rect(px + 14, py, 2, ART, '#4a3730');
    if (!wall(x, y - 1)) rect(px, py, ART, 2, '#4a3730');
    if (wall(x, y + 1)) continue;
    const kind = noise(x, y, seed + 20);
    rect(px, py, ART, 3, '#8b6a52'); rect(px, py + 3, ART, 13, '#3a2a25'); rect(px, py + 15, ART, 1, '#17100e');
    if (kind < 0.62) { // armario con bandejas
      const body = ['#4d5a5c', '#5d4b43', '#48565c'][Math.floor(noise(x, y, 5) * 3)];
      rect(px + 1, py + 3, 14, 12, body); rect(px + 1, py + 3, 1, 12, '#8d948c'); rect(px + 14, py + 3, 1, 12, '#2a2422');
      for (let u = 0; u < 3; u++) { rect(px + 3, py + 4 + u * 4, 10, 3, '#241c1b'); rect(px + 4, py + 5 + u * 4, 4 + Math.floor(noise(x, y, u) * 3), 1, '#6d716b'); }
    } else if (kind < 0.78) { // tuberías
      for (const [ty, color] of [[5, '#a4623a'], [10, '#6d7d74']] as const) { rect(px, py + ty, ART, 3, color); rect(px, py + ty, ART, 1, '#e2b98d'); rect(px + 3 + Math.floor(noise(x, y, ty) * 8), py + ty - 1, 2, 5, '#3a2a25'); }
    } else if (kind < 0.86) { // papel pegado con cinta
      rect(px + 4, py + 5, 8, 8, '#e8dcb8'); rect(px + 6, py + 4, 4, 2, '#c9a95e');
      for (let u = 0; u < 3; u++) rect(px + 5, py + 7 + u * 2, 4 + (u % 2) * 2, 1, '#7c6b52');
    } else { // ladrillo
      for (let u = 0; u < 3; u++) for (let v = -1; v < 2; v++) rect(px + Math.max(0, v * 9 + (u % 2) * 4), py + 4 + u * 4, 8, 3, '#6e4433');
    }
  }
  cache.set(s.tiles, c);
  return c;
}

/** LEDs que parpadean sobre los armarios (misma decisión de tipo que arriba). */
export function ledAt(s: GameState, x: number, y: number, now: number): { x: number; y: number; color: string }[] {
  if (s.act !== undefined) return actLights(s, x, y, now);
  const seed = s.floor * 97 + (s.seed & 1023);
  if (s.tiles[y * s.w + x] !== WALL || y + 1 >= s.h || s.tiles[(y + 1) * s.w + x] === WALL || noise(x, y, seed + 20) >= 0.62) return [];
  return [0, 1, 2].filter(u => noise(x, y, u + 30) > 0.35 && Math.floor(now / (240 + noise(x, y, u) * 600) + u) % 3)
    .map(u => ({ x: x * ART + 11, y: y * ART + 5 + u * 4, color: noise(x, y, u + 31) > 0.8 ? '#ffb02e' : '#a8ec5a' }));
}

/** La luz cálida de linterna de siempre. */
export const mood = (s: GameState) => (s.act !== undefined ? actMood(s) : { near: 'rgba(255,176,84,.10)', mid: 'rgba(120,56,20,.08)', far: 'rgba(14,6,10,.62)' });
