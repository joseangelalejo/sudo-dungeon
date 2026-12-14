/** Dibujo del minimapa: el pequeño de la esquina y el grande que para el tiempo. Qué se enseña lo decide el motor. */
import { canSee } from '../engine/fov';
import type { Game } from '../engine/game';
import { mapCell, mapMarks, type MapMark } from '../engine/minimap';
import type { Pos } from '../engine/types';
import { h } from './dom';
import type { View } from './render';
import { viewSize } from './view';

/** Píxeles del lienzo por casilla; se amplía sin suavizar. */
const CELL = 4;
const CELLS = ['', '#5a3a2e', '#8b6a52', '#c0997a', '#c93a86', '#e4533f'];
const INK = '#160d10';

/** Cada marca tiene su forma además de su color. '#' es el color de la marca, '+' el de detalle y 'k' el contorno. */
type Glyph = { color: string; detail: string; rows: string[]; name: string };
export const GLYPHS: Record<MapMark['kind'] | 'you', Glyph> = {
  you: { name: 'Tú', color: '#ffffff', detail: '#ffb347', rows: ['.kkk.', 'k###k', 'k#+#k', 'k###k', '.kkk.'] },
  stairs: { name: 'Salida', color: '#fff3da', detail: '#fbd34a', rows: ['kkkkkkk', 'k#####k', 'kkk###k', 'k+kkk#k', 'k+++kkk', 'kkkkkkk'] },
  shop: { name: 'Máquina', color: '#86f3e6', detail: '#fff3da', rows: ['kkkkk', 'k###k', 'k+++k', 'k###k', 'k#k#k', 'kkkkk'] },
  chest: { name: 'Caja', color: '#f7922d', detail: '#fbd34a', rows: ['kkkkkk', 'k####k', 'k++++k', 'k####k', 'kkkkkk'] },
  gear: { name: 'Equipo', color: '#fbd34a', detail: '#fff3da', rows: ['...k...', '..k#k..', '.k#+#k.', 'k##+##k', '.k###k.', '..k#k..', '...k...'] },
  item: { name: 'Objeto', color: '#a8ec5a', detail: '#e6ffc4', rows: ['kkkk', 'k+#k', 'k##k', 'kkkk'] },
  incident: { name: 'Incidente', color: '#ff5a3c', detail: '#fff3da', rows: ['...k...', '..k#k..', '..k+k..', '.k#+#k.', '.k###k.', 'k##+##k', 'kkkkkkk'] },
  coffee: { name: 'Café', color: '#d9a066', detail: '#fff3da', rows: ['.+.+..', 'kkkkk.', 'k###kk', 'k###k#', 'k###kk', 'kkkkk.'] },
  event: { name: 'Terminal', color: '#a8ec5a', detail: '#fff3da', rows: ['kkkkkkk', 'k#####k', 'k#+kk#k', 'k#k++#k', 'k#####k', 'kkkkkkk'] },
  pipeline: { name: 'Pipeline', color: '#86c4ff', detail: '#fff3da', rows: ['kkkkkkk', 'k#####k', 'k#+#+#k', 'k#####k', 'k+#+#+k', 'kkkkkkk'] },
  shut: { name: 'Puerta cerrada', color: '#e4533f', detail: '#fff3da', rows: ['kkkkk', 'k+k+k', 'kk#kk', 'k+k+k', 'kkkkk'] },
  boss: { name: 'Jefe', color: '#f2599f', detail: '#fff3da', rows: ['k.....k', 'kk...kk', 'k#kkk#k', 'k#####k', 'k#+#+#k', '.k###k.', '..kkk..'] },
};

function glyph(g: CanvasRenderingContext2D, kind: keyof typeof GLYPHS, x: number, y: number) {
  const d = GLYPHS[kind], w = d.rows[0].length, left = Math.round(x - w / 2), top = Math.round(y - d.rows.length / 2);
  d.rows.forEach((row, j) => [...row].forEach((c, i) => {
    if (c === '.') return;
    g.fillStyle = c === 'k' ? INK : c === '+' ? d.detail : d.color;
    g.fillRect(left + i, top + j, 1, 1);
  }));
}

/** El de la esquina enseña los alrededores, para que se lea en un móvil; el grande, el piso entero. */
export const AROUND = { w: 24, h: 16 };

export function paintMap(canvas: HTMLCanvasElement, game: Game, now: number, around?: { w: number; h: number }) {
  const s = game.s, w = Math.min(s.w, around?.w ?? s.w), tall = Math.min(s.h, around?.h ?? s.h);
  if (canvas.width !== w * CELL || canvas.height !== tall * CELL) { canvas.width = w * CELL; canvas.height = tall * CELL; }
  const g = canvas.getContext('2d')!;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, canvas.width, canvas.height);
  const left = Math.max(0, Math.min(s.w - w, s.player.x - w / 2)), top = Math.max(0, Math.min(s.h - tall, s.player.y - tall / 2));
  const ox = Math.round(left * CELL), oy = Math.round(top * CELL);
  g.translate(-ox, -oy);
  for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
    const cell = mapCell(s, x, y);
    if (!cell) continue;
    g.fillStyle = CELLS[cell]; g.fillRect(x * CELL, y * CELL, CELL, CELL);
  }
  // La salida, la máquina y el jefe que ya conoces no se pierden: si quedan fuera, se quedan en el borde.
  const edge = (v: number, from: number, size: number) => Math.max(from + 4, Math.min(from + size - 4, v));
  for (const m of mapMarks(game)) {
    const x = m.x * CELL, y = m.y * CELL, keep = m.kind === 'stairs' || m.kind === 'shop' || m.kind === 'boss';
    glyph(g, m.kind, keep ? edge(x, ox, canvas.width) : x, keep ? edge(y, oy, canvas.height) : y);
  }
  // Tú, siempre encima y parpadeando.
  const px = s.player.x * CELL, py = s.player.y * CELL;
  glyph(g, 'you', px, py);
  if (Math.floor(now / 400) % 2) { g.fillStyle = GLYPHS.you.detail; g.fillRect(Math.round(px) - 1, Math.round(py) - 1, 2, 2); }
}

/**
 * ¿Hay algo que necesites ver debajo del minimapa? Tú, un enemigo a la vista o un disparo.
 * `w` y `h` son la parte del tablero (de 0 a 1) que ocupa la esquina tapada.
 */
export function covers(game: Game, view: View, w: number, h_: number): boolean {
  const size = viewSize(), s = game.s;
  const under = (p: Pos) => (p.x - view.camX) / size.w > 1 - w - 0.05 && (p.y - view.camY) / size.h < h_ + 0.07;
  return under(s.player) || s.projectiles.some(b => !b.friendly && under(b)) || s.enemies.some(e => under(e) && canSee(s, e));
}

/** El minimapa grande, con su leyenda. */
export function mapPanel(game: Game, header: HTMLElement): { root: HTMLElement; canvas: HTMLCanvasElement } {
  const canvas = h('canvas', { className: 'bigmap' });
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', `Mapa de lo explorado en el piso ${game.s.floor}`);
  paintMap(canvas, game, 0);
  const key = (kind: keyof typeof GLYPHS) => {
    const icon = h('canvas', { width: 7, height: 7 });
    glyph(icon.getContext('2d')!, kind, 3.5, 3.5);
    return h('li', {}, icon, GLYPHS[kind].name);
  };
  // La leyenda solo nombra lo que hay en el mapa.
  const kinds = ['you', ...new Set(mapMarks(game).map(m => m.kind))] as (keyof typeof GLYPHS)[];
  const root = h('div', { className: 'panel mappanel' }, header, canvas, h('ul', { className: 'maplegend' }, ...kinds.map(key)));
  return { root, canvas };
}
