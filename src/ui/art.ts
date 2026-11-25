import { palette, sprites } from '../themes/sysadmin/sprites';

const OUTLINE = '#160d10';
const cache = new Map<string, HTMLCanvasElement>();
export const makeCanvas = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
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

/** Ruido estable por casilla: el mismo sitio se ve siempre igual. */
export const noise = (x: number, y: number, n = 0) => {
  let h = Math.imul(x + 374761, 668265263) ^ Math.imul(y + 982451, 2246822519) ^ Math.imul(n + 1, 3266489917);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
/** Círculo y línea sin suavizado, para que todo sea píxel de verdad. */
export function disc(g: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string, squash = 1) {
  g.fillStyle = color;
  const ry = r * squash;
  for (let y = Math.floor(-ry); y <= ry; y++) {
    const w = Math.floor(r * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry || 1))) + 0.4);
    g.fillRect(Math.round(cx) - w, Math.round(cy) + y, w * 2 + 1, 1);
  }
}
export function line(g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, color: string, size = 1) {
  g.fillStyle = color;
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
  for (let i = 0; i <= n; i++) g.fillRect(Math.round(x0 + ((x1 - x0) * i) / n - size / 2), Math.round(y0 + ((y1 - y0) * i) / n - size / 2), size, size);
}
export function ring(g: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string, size = 1, from = 0, to = Math.PI * 2) {
  g.fillStyle = color;
  const n = Math.ceil(r * Math.abs(to - from)) + 1;
  for (let i = 0; i <= n; i++) {
    const a = from + ((to - from) * i) / n;
    g.fillRect(Math.round(cx + Math.cos(a) * r - size / 2), Math.round(cy + Math.sin(a) * r - size / 2), size, size);
  }
}
