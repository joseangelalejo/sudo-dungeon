/** Aspecto de los élites: un color y una silueta propios por modificador, para reconocerlos de un vistazo. */
import { HURT_R } from '../engine/game';
import type { Enemy, EliteKind } from '../engine/types';
import { ART, disc, line, ring } from './art';

type G = CanvasRenderingContext2D;
export const ELITE_COLOR: Record<EliteKind, string> = { replica: '#a8ec5a', cipher: '#7ab8ff', turbo: '#fbd34a', root: '#e8dcc0', persist: '#c58cff' };
export const eliteColor = (kind?: string) => ELITE_COLOR[kind as EliteKind] ?? '#fff3da';

/** Vértices de un hexágono tumbado como los demás efectos. */
const hexagon = (x: number, y: number, r: number, turn: number) =>
  Array.from({ length: 6 }, (_, i) => { const a = turn + (i * Math.PI) / 3; return { x: x + Math.cos(a) * r, y: y + Math.sin(a) * r }; });

/** Lo que va en el suelo y por detrás del cuerpo. (x, y) es el centro del enemigo en píxeles de arte. */
export function under(g: G, e: Enemy, x: number, y: number, now: number) {
  const kind = e.elite!, color = eliteColor(kind), beat = Math.sin(now / 220 + e.uid) * 1.2;
  disc(g, x, y + 5, 11 + beat, `${color}38`, 0.5);
  // Aplastada contra el suelo, para que no se confunda con la burbuja del escudo.
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2 + now / 900, b = a + Math.PI / 14, r = 12 + beat;
    line(g, x + Math.cos(a) * r, y + 5 + Math.sin(a) * r * 0.45, x + Math.cos(b) * r, y + 5 + Math.sin(b) * r * 0.45, color);
  }
  // Motas que suben: se ven aunque el suelo sea claro.
  for (let i = 0; i < 4; i++) {
    const k = (now / 900 + i / 4 + e.uid * 0.13) % 1;
    g.fillStyle = color; g.globalAlpha = 1 - k;
    g.fillRect(Math.round(x + Math.sin(i * 2.3 + e.uid) * 10), Math.round(y + 6 - k * 20), 1, 2);
  }
  g.globalAlpha = 1;
  if (kind === 'root') {
    // Anclado: escuadras de metal clavadas alrededor de sus pies.
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      const cx = x + sx * 10, cy = y + 5 + sy * 4;
      line(g, cx, cy, cx - sx * 5, cy, '#160d10', 3); line(g, cx, cy, cx, cy - sy * 3, '#160d10', 3);
      line(g, cx, cy, cx - sx * 5, cy, color); line(g, cx, cy, cx, cy - sy * 3, color);
    }
  } else if (kind === 'persist') {
    disc(g, x, y + 6, 8 + beat, 'rgba(140,60,190,.45)', 0.4);
  }
}

/** Ecos del propio cuerpo: las copias que lleva dentro el Replicado y la estela del Turbo. */
export function ghosts(g: G, e: Enemy, x: number, y: number, now: number, moved: { x: number; y: number }, body: (dx: number, dy: number) => void) {
  if (e.elite === 'replica') {
    const off = 4 + Math.sin(now / 240 + e.uid) * 2;
    g.globalAlpha = 0.32; body(-off, 0); body(off, 0); g.globalAlpha = 1;
  } else if (e.elite === 'turbo') {
    const len = Math.hypot(moved.x, moved.y);
    if (len < 0.001) return;
    const ux = moved.x / len, uy = moved.y / len;
    for (let i = 2; i >= 1; i--) { g.globalAlpha = 0.3 / i; body(-ux * i * 5, -uy * i * 5); }
    g.globalAlpha = 1;
    for (const s of [-5, 0, 5]) {
      const k = (now / 160 + s) % 1, px = x - uy * s - ux * (9 + k * 5), py = y - 3 + ux * s - uy * (9 + k * 5);
      line(g, px, py, px - ux * 6, py - uy * 6, '#fff3da');
    }
  }
}

/** Lo que va por delante del cuerpo. */
export function over(g: G, e: Enemy, x: number, y: number, now: number) {
  const color = eliteColor(e.elite);
  if (e.guard) {
    // Burbuja de cifrado: tan grande como la zona donde se le puede golpear.
    const r = HURT_R * ART + 3, corners = hexagon(x, y - 2, r, now / 1400);
    disc(g, x, y - 2, r - 2, 'rgba(122,184,255,.16)');
    corners.forEach((a, i) => {
      const b = corners[(i + 1) % 6];
      line(g, a.x, a.y, b.x, b.y, Math.floor(now / 140) % 6 === i ? '#fff3da' : color);
      g.fillStyle = '#fff3da'; g.fillRect(Math.round(a.x) - 1, Math.round(a.y) - 1, 2, 2);
    });
  }
  if (e.elite === 'turbo') for (let k = 0; k < 2; k++) {
    const a = now / 110 + k * Math.PI;
    ring(g, x, y - 3, 10, color, 1, a, a + 0.9);
  }
  if (e.elite === 'persist') for (let i = 0; i < 3; i++) {
    const k = (now / 700 + i / 3) % 1, dx = Math.round(x - 6 + i * 6), dy = Math.round(y - 6 + k * k * 12);
    g.fillStyle = '#160d10'; g.fillRect(dx - 1, dy - 1, 3, 4); g.fillStyle = color; g.fillRect(dx, dy, 1, 2);
  }
}
