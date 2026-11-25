import { look } from '../themes/active';
import { makeCanvas } from './pixel';

export { ART, disc, line, makeCanvas, noise, ring } from './pixel';
const { palette, sprites } = look;

const OUTLINE = '#160d10';
const cache = new Map<string, HTMLCanvasElement>();
export const frames = (name: string) => sprites[name].length;

/** Sprite con contorno (1 px de margen). `flash` lo pinta entero de blanco para los golpes. */
export function sprite(name: string, frame = 0, flash = false): HTMLCanvasElement {
  const index = frame % sprites[name].length, key = `${name}:${index}:${flash}`;
  let c = cache.get(key);
  if (c) return c;
  const rows = sprites[name][index], w = Math.max(...rows.map(r => r.length)), h = rows.length;
  c = makeCanvas(w + 2, h + 2);
  const g = c.getContext('2d')!;
  const solid = (x: number, y: number) => (rows[y]?.[x] ?? '.') !== '.';
  for (let y = -1; y <= h; y++) for (let x = -1; x <= w; x++) {
    if (solid(x, y)) g.fillStyle = flash ? '#fff7e6' : palette[rows[y][x]];
    else if (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1)) g.fillStyle = OUTLINE;
    else continue;
    g.fillRect(x + 1, y + 1, 1, 1);
  }
  cache.set(key, c);
  return c;
}

