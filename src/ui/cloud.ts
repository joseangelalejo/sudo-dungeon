/** Lo que el acto 2 añade al dibujo: carriles de tráfico, descargas de botnet, escudos, rastros de réplica y pods. */
import { botnets, lanesNow, LANE_SPEED } from '../engine/cloud';
import { canSee } from '../engine/fov';
import type { Game } from '../engine/game';
import type { Enemy, Pos } from '../engine/types';
import { ART, disc, line, ring, sprite } from './art';

type G = CanvasRenderingContext2D;
const DANGER = '#ff5a3c', CYAN = '#86f3e6';

/** Cuánto se hincha un Autoescalador mientras prepara un pod. */
export const swellOf = (game: Game, e: Enemy) => {
  const d = game.enemyDef(e).scaler;
  return d && e.build ? 1 + 0.22 * Math.min(1, e.build.age / d.warn) : 1;
};

/** Franjas del suelo con flechas que corren hacia donde arrastran; antes de invertirse parpadean en rojo. */
function lanes(g: G, game: Game, cx: number, cy: number, now: number) {
  const s = game.s;
  for (const { lane, dx, dy, blink } of lanesNow(game)) {
    const hot = blink && Math.floor(now / 110) % 2 === 0, tint = hot ? DANGER : '#fbd34a';
    const shift = ((now / 1000) * LANE_SPEED * ART) % ART;
    for (let y = lane.y0; y <= lane.y1; y++) for (let x = lane.x0; x <= lane.x1; x++) {
      if (!s.seen[y * s.w + x]) continue;
      const px = x * ART - cx, py = y * ART - cy;
      g.fillStyle = hot ? 'rgba(255,90,60,.16)' : 'rgba(251,211,74,.09)'; g.fillRect(px, py, ART, ART);
      // Bordes de la franja: el de fuera de cada lado.
      g.fillStyle = hot ? 'rgba(255,90,60,.5)' : 'rgba(251,211,74,.35)';
      if (y === lane.y0) g.fillRect(px, py, ART, 1);
      if (y === lane.y1) g.fillRect(px, py + ART - 1, ART, 1);
      if (x === lane.x0) g.fillRect(px, py, 1, ART);
      if (x === lane.x1) g.fillRect(px + ART - 1, py, 1, ART);
      for (const k of [0, 8]) {
        const along = ((k + shift) % ART) - ART / 2, mx = px + ART / 2 + dx * along, my = py + ART / 2 + dy * along;
        const tip = { x: mx + dx * 3, y: my + dy * 3 }, back = { x: mx - dx * 2, y: my - dy * 2 };
        for (const side of [-1, 1]) line(g, tip.x, tip.y, back.x - dy * side * 4, back.y + dx * side * 4, tint, 1);
      }
    }
  }
}

/** Los bots que están juntos se unen con hilos; al cargar, el círculo de la descarga se llena hasta el estallido. */
function botnet(g: G, game: Game, cx: number, cy: number, now: number, where: (uid: number, at: Pos) => Pos) {
  for (const net of botnets(game)) {
    if (!net.members.some(m => canSee(game.s, m))) continue;
    const at = (e: Enemy) => { const p = where(e.uid, e); return { x: p.x * ART - cx, y: p.y * ART - cy - 3 }; };
    const pts = net.members.map(at), hot = net.armed;
    for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
      if (Math.hypot(net.members[i].x - net.members[j].x, net.members[i].y - net.members[j].y) > game.enemyDef(net.members[0]).botnet!.gather) continue;
      line(g, pts[i].x, pts[i].y, pts[j].x, pts[j].y, hot ? (Math.floor(now / (120 - 80 * net.k)) % 2 ? '#fff3da' : DANGER) : 'rgba(134,243,230,.4)', 1);
    }
    if (!hot) continue;
    const c = at(net.anchor), r = net.radius * ART;
    disc(g, c.x, c.y, r, 'rgba(255,90,60,.17)');
    disc(g, c.x, c.y, Math.max(1, r * net.k), `rgba(255,90,60,${0.18 + 0.22 * net.k})`);
    ring(g, c.x, c.y, r, net.k > 0.75 && Math.floor(now / 60) % 2 ? '#fff3da' : DANGER, 1);
  }
}

/** El rastro que va a repetir la Réplica y, en la carrera, lo que le queda por recorrer y su radio de contacto. */
function echoes(g: G, game: Game, cx: number, cy: number, now: number, where: (uid: number, at: Pos) => Pos) {
  for (const e of game.s.enemies) {
    const run = e.echo, d = game.enemyDef(e).echo;
    if (!run || !d || !canSee(game.s, e)) continue;
    const pt = (p: Pos) => ({ x: p.x * ART - cx, y: p.y * ART - cy - 3 });
    const from = run.phase === 'warn' ? 0 : Math.max(0, run.i), path = run.path.slice(from).map(pt);
    if (run.phase === 'warn') {
      const k = Math.min(1, run.age / d.delay), hot = k > 0.75 && Math.floor(now / 60) % 2 === 0;
      for (let i = 1; i < path.length; i++) line(g, path[i - 1].x, path[i - 1].y, path[i].x, path[i].y, 'rgba(134,243,230,.3)', 5);
      for (let i = 1; i < path.length; i++) line(g, path[i - 1].x, path[i - 1].y, path[i].x, path[i].y, hot ? '#fff3da' : CYAN, 1);
      // De dónde sale: aquí aparece cuando se acaba el aviso.
      const a = path[0];
      disc(g, a.x, a.y + 3, 7 * k, 'rgba(134,243,230,.25)');
      ring(g, a.x, a.y + 3, 7, hot ? '#fff3da' : CYAN, 1);
      g.globalAlpha = 0.35 + 0.35 * k; const img = sprite('echo', 0); g.drawImage(img, Math.round(a.x - img.width / 2), Math.round(a.y + 6 - img.height)); g.globalAlpha = 1;
      // Hacia dónde va: la punta del recorrido.
      const z = path[path.length - 1]; ring(g, z.x, z.y + 3, 3 + Math.sin(now / 90) * 1, hot ? '#fff3da' : DANGER, 1);
    } else {
      const here = pt(where(e.uid, e));
      if (path.length) { line(g, here.x, here.y, path[0].x, path[0].y, 'rgba(255,90,60,.3)', 5); for (let i = 1; i < path.length; i++) line(g, path[i - 1].x, path[i - 1].y, path[i].x, path[i].y, 'rgba(255,90,60,.3)', 5); }
      disc(g, here.x, here.y, d.width * ART, 'rgba(255,90,60,.2)');
      ring(g, here.x, here.y, d.width * ART, DANGER, 1);
    }
  }
}

/** Dónde va a salir el siguiente pod: círculo que se llena y se cierra al nacer. */
function pods(g: G, game: Game, cx: number, cy: number, now: number) {
  for (const e of game.s.enemies) {
    const d = game.enemyDef(e).scaler;
    if (!e.build || !d || !canSee(game.s, e)) continue;
    const k = Math.min(1, e.build.age / d.warn), x = e.build.at.x * ART - cx, y = e.build.at.y * ART - cy - 3, r = 0.5 * ART;
    disc(g, x, y, r, 'rgba(154,217,79,.17)');
    disc(g, x, y, Math.max(1, r * k), `rgba(154,217,79,${0.2 + 0.25 * k})`);
    ring(g, x, y, r, k > 0.75 && Math.floor(now / 60) % 2 ? '#fff3da' : '#9ad94f', 1);
    const from = { x: e.x * ART - cx, y: e.y * ART - cy - 3 };
    for (let i = 0; i < 6; i++) { const t = (i + (now / 140) % 1) / 6; g.fillStyle = 'rgba(154,217,79,.8)'; g.fillRect(Math.round(from.x + (x - from.x) * t), Math.round(from.y + (y - from.y) * t), 1, 1); }
  }
}

/** Todo lo del acto 2 que va en el suelo, bajo los personajes. */
export function cloudGround(g: G, game: Game, cx: number, cy: number, now: number, where: (uid: number, at: Pos) => Pos) {
  if (game.s.lanes?.length) lanes(g, game, cx, cy, now);
  if (game.s.enemies.length) { botnet(g, game, cx, cy, now, where); echoes(g, game, cx, cy, now, where); pods(g, game, cx, cy, now); }
}

/** El arco del escudo del WAF: cubre exactamente los ángulos desde los que no recibe daño. Con el escudo bajado, solo un trazo apagado. */
export function shieldArc(g: G, game: Game, e: Enemy, x: number, y: number, now: number) {
  const d = game.enemyDef(e).shield;
  if (!d || e.face === undefined || !e.awake) return;
  const from = e.face - d.arc, to = e.face + d.arc, cyY = y - 4;
  if (e.lower) { ring(g, x, cyY, 13, 'rgba(143,42,36,.55)', 1, from, to); return; }
  ring(g, x, cyY, 14, '#160d10', 4, from, to);
  ring(g, x, cyY, 14, '#7ab8ff', 2, from, to);
  ring(g, x, cyY, 14, Math.floor(now / 400) % 2 ? '#fff3da' : '#bcd9ff', 1, from, to);
  for (const a of [from, to]) { disc(g, x + Math.cos(a) * 14, cyY + Math.sin(a) * 14, 2, '#fff3da'); }
}
