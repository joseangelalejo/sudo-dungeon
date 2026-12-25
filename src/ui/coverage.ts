/** Acto 5: las zonas de Cobertura en el suelo y sus regletas. */
import { STRIP_OFF, zonesOf } from '../engine/coverage';
import type { Game } from '../engine/game';
import type { Enemy, Pos } from '../engine/types';
import { ART, disc, line, ring } from './art';

type G = CanvasRenderingContext2D;

export function coverage(g: G, game: Game, cx: number, cy: number, now: number, where: (uid: number, at: Pos) => Pos, still: boolean) {
  if (game.s.act !== 5) return;
  // El borde es exactamente hasta donde llega la señal; las ondas de dentro solo adornan.
  for (const z of zonesOf(game)) {
    const at = z.from ? where((z.from as Enemy).uid, z.from) : z, x = at.x * ART - cx, y = at.y * ART - cy, r = z.r * ART;
    disc(g, x, y, r, 'rgba(134,243,230,.13)');
    ring(g, x, y, r, 'rgba(134,243,230,.85)', 1);
    for (let i = 0; i < 2; i++) {
      const k = still ? (i + 0.5) / 2 : (now / 1400 + i / 2) % 1;
      ring(g, x, y, Math.max(1, r * k), `rgba(134,243,230,${0.4 * (1 - k)})`, 1);
    }
  }
  for (const z of game.s.zones ?? []) {
    const x = Math.round(z.strip.x * ART - cx), y = Math.round(z.strip.y * ART - cy), on = z.off <= 0;
    if (!on) {
      // Apagada: el contorno en gris y un arco que dice cuánto falta para que vuelva.
      const zx = z.x * ART - cx, zy = z.y * ART - cy;
      ring(g, zx, zy, z.r * ART, 'rgba(101,93,85,.6)', 1);
      ring(g, zx, zy, z.r * ART, 'rgba(255,243,218,.8)', 2, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (z.off / STRIP_OFF));
    }
    line(g, x, y, z.x * ART - cx, z.y * ART - cy, 'rgba(22,13,16,.45)', 1); // su cable hasta la zona
    g.fillStyle = '#160d10'; g.fillRect(x - 8, y - 4, 16, 8);
    g.fillStyle = '#e8e0c8'; g.fillRect(x - 7, y - 3, 14, 6);
    g.fillStyle = '#1c1114'; for (let i = 0; i < 3; i++) g.fillRect(x - 5 + i * 3, y - 1, 2, 2);
    g.fillStyle = on ? '#e4533f' : '#655d55'; g.fillRect(x + 4, y - 2, 2, 4);
    if (on && !still && Math.floor(now / 500) % 2) ring(g, x, y, 10, 'rgba(255,90,60,.55)', 1);
  }
}
