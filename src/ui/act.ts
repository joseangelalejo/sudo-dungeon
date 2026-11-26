/** Lo que el acto añade al dibujo: carretes lanzados, cables entre nodos y restos que van a levantarse. */
import type { Game } from '../engine/game';
import { canSee } from '../engine/fov';
import type { Enemy, Pos } from '../engine/types';
import { ART, disc, line, ring, sprite } from './art';

type G = CanvasRenderingContext2D;
const DANGER = '#ff5a3c';

/** Dónde va a caer cada carrete: el círculo marcado es exactamente el que hiere, y se llena hasta el impacto. */
export function lobMarks(g: G, game: Game, cx: number, cy: number, now: number) {
  for (const l of game.s.lobs ?? []) {
    const x = l.tx * ART - cx, y = l.ty * ART - cy - 3, r = l.r * ART, k = Math.min(1, l.age / l.time);
    disc(g, x, y, r, 'rgba(255,90,60,.17)');
    disc(g, x, y, Math.max(1, r * k), `rgba(255,90,60,${0.18 + 0.22 * k})`);
    ring(g, x, y, r, k > 0.75 && Math.floor(now / 60) % 2 ? '#fff3da' : DANGER, 1);
  }
}

/** El carrete describe un arco desde quien lo lanza hasta el centro del círculo, soltando cinta. */
export function lobsInFlight(g: G, game: Game, cx: number, cy: number) {
  for (const l of game.s.lobs ?? []) {
    const k = Math.min(1, l.age / l.time);
    const at = (t: number) => ({ x: (l.x + (l.tx - l.x) * t) * ART - cx, y: (l.y + (l.ty - l.y) * t) * ART - cy - 6 - Math.sin(t * Math.PI) * 30 });
    let from = at(Math.max(0, k - 0.3));
    for (let i = 1; i <= 6; i++) {
      const to = at(Math.max(0, k - 0.3 + (0.3 * i) / 6));
      line(g, from.x, from.y + Math.sin(i * 2 + k * 30) * 2, to.x, to.y + Math.sin((i + 1) * 2 + k * 30) * 2, '#8a5230', 1);
      from = to;
    }
    // Su sombra va por el suelo: dice a qué altura está.
    disc(g, (l.x + (l.tx - l.x) * k) * ART - cx, (l.y + (l.ty - l.y) * k) * ART - cy + 3, 3 + 2 * k, 'rgba(18,9,6,.4)', 0.45);
    const img = sprite('reel'), p = at(k);
    g.save(); g.translate(Math.round(p.x), Math.round(p.y)); g.rotate((Math.floor(k * 10) % 4) * (Math.PI / 2)); g.drawImage(img, -img.width / 2, -img.height / 2); g.restore();
  }
}

/**
 * Cables entre parejas. En reposo cuelgan flojos y no hacen nada; al avisar se tensan en rojo y parpadean;
 * con corriente, la franja que brilla es tan ancha como la que hiere. Si una pared lo corta, solo quedan los cabos.
 * Devuelve lo que va por encima de los cuerpos.
 */
export function cables(g: G, game: Game, cx: number, cy: number, now: number, where: (uid: number, at: Pos) => Pos): () => void {
  const over: (() => void)[] = [];
  for (const c of game.cables()) {
    if (!canSee(game.s, c.a) && !canSee(game.s, c.b)) continue;
    const screen = (e: Enemy) => { const p = where(e.uid, e); return { x: p.x * ART - cx, y: p.y * ART - cy - 3 }; };
    const a = screen(c.a), b = screen(c.b), len = Math.hypot(b.x - a.x, b.y - a.y) || 1, ux = (b.x - a.x) / len, uy = (b.y - a.y) / len;
    if (!c.connected) {
      for (const [from, s] of [[a, 1], [b, -1]] as const) {
        line(g, from.x, from.y, from.x + ux * s * 9, from.y + uy * s * 9 + 4, '#160d10', 3);
        line(g, from.x, from.y, from.x + ux * s * 9, from.y + uy * s * 9 + 4, '#a9561b', 1);
      }
      continue;
    }
    if (c.phase === 'rest') {
      let ox = a.x, oy = a.y;
      for (let i = 1; i <= 16; i++) {
        const k = i / 16, x = a.x + (b.x - a.x) * k, y = a.y + (b.y - a.y) * k + Math.sin(k * Math.PI) * Math.max(2, 9 - len / 16);
        line(g, ox, oy, x, y, '#160d10', 3); line(g, ox, oy, x, y, '#a9561b', 1); ox = x; oy = y;
      }
      continue;
    }
    const half = Math.round(c.width * ART);
    if (c.phase === 'warn') {
      line(g, a.x, a.y, b.x, b.y, 'rgba(255,90,60,.28)', half * 2 + 1);
      line(g, a.x, a.y, b.x, b.y, Math.floor(now / (110 - 70 * c.k)) % 2 ? '#fff3da' : DANGER, 1);
      continue;
    }
    line(g, a.x, a.y, b.x, b.y, 'rgba(134,243,230,.55)', half * 2 + 1);
    // El chispazo se pinta encima de los personajes: se ve a quién atraviesa.
    over.push(() => {
      let ox = a.x, oy = a.y;
      const steps = Math.max(3, Math.round(len / 6));
      for (let i = 1; i <= steps; i++) {
        const k = i / steps, off = i === steps ? 0 : Math.sin(i * 12.9 + Math.floor(now / 45) * 7.3) * half;
        const x = a.x + (b.x - a.x) * k - uy * off, y = a.y + (b.y - a.y) * k + ux * off;
        line(g, ox, oy, x, y, '#fff3da', 1); ox = x; oy = y;
      }
      for (const p of [a, b]) ring(g, p.x, p.y, 4 + (Math.floor(now / 60) % 2) * 2, '#86f3e6');
    });
  }
  return () => over.forEach(o => o());
}

/** Restos: se agitan cada vez más y el círculo que los rodea se llena hasta que se levanta. */
export function remains(g: G, game: Game, e: Enemy, x: number, y: number, now: number) {
  const total = game.enemyDef(e).revive!.after, k = 1 - Math.max(0, e.down!) / total;
  disc(g, x, y + 6, 8, 'rgba(18,9,6,.38)', 0.42);
  disc(g, x, y + 4, 11, `rgba(154,217,79,${0.1 + 0.15 * k})`, 0.6);
  ring(g, x, y + 4, 12, 'rgba(22,13,16,.8)', 3);
  ring(g, x, y + 4, 12, k > 0.75 && Math.floor(now / 70) % 2 ? '#fff3da' : '#9ad94f', 2, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k);
  const shake = Math.round(Math.sin(now / (60 - 40 * k)) * k * 2);
  const img = sprite('remains', Math.floor(now / (320 - 250 * k)), e.flash > 0);
  g.drawImage(img, Math.round(x - img.width / 2) + shake, Math.round(y + 8 - img.height));
  if (e.hp < e.maxHp * 0.25) { g.fillStyle = '#160d10'; g.fillRect(Math.round(x) - 5, Math.round(y) - 12, 10, 4); g.fillStyle = '#e4533f'; g.fillRect(Math.round(x) - 4, Math.round(y) - 11, 8, 2); }
}
