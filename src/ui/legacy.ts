/**
 * El jefe del acto: su cuerpo, sus avisos y sus ataques. Todo lo marcado sale de la misma geometría que
 * decide el daño (engine/hitbox.ts).
 */
import type { Game } from '../engine/game';
import { canSee } from '../engine/fov';
import { ringRadius, stripBands, trayLength } from '../engine/hitbox';
import type { Enemy, LegacyDef, LegacyMove, Pos, Rect } from '../engine/types';
import { ART, disc, line, ring, sprite } from './art';

type G = CanvasRenderingContext2D;
type Where = (uid: number, at: Pos) => Pos;
const DANGER = '#ff5a3c', SAFE = '#a8ec5a';
const blinking = (k: number, now: number) => k > 0.75 && Math.floor(now / 60) % 2 === 0;

/** Jefes con un ataque en curso que el jugador puede ver. */
function* attacking(game: Game, where: Where): Generator<{ e: Enemy; d: LegacyDef; m: LegacyMove; at: Pos }> {
  for (const e of game.s.enemies) {
    const d = game.enemyDef(e).legacy, m = e.boss?.move;
    if (d && m && canSee(game.s, e)) yield { e, d, m, at: where(e.uid, e) };
  }
}

function screenRect(q: Rect, cx: number, cy: number) {
  return [Math.round(q.x0 * ART - cx), Math.round(q.y0 * ART - cy - 3), Math.round((q.x1 - q.x0) * ART), Math.round((q.y1 - q.y0) * ART)] as const;
}

/** Franja recta de ancho dado: la silueta de lo que puede tocar la bandeja. */
export function band(g: G, a: Pos, b: Pos, half: number) {
  const len = Math.hypot(b.x - a.x, b.y - a.y) || 1, ux = (b.x - a.x) / len, uy = (b.y - a.y) / len;
  g.beginPath();
  g.moveTo(a.x - uy * half, a.y + ux * half); g.lineTo(b.x - uy * half, b.y + ux * half);
  g.arc(b.x, b.y, half, Math.atan2(ux, -uy), Math.atan2(-ux, uy), true);
  g.lineTo(a.x + uy * half, a.y - ux * half); g.closePath();
}

/** Avisos pintados en el suelo, por debajo de los personajes. */
export function legacyGround(g: G, game: Game, cx: number, cy: number, now: number, where: Where) {
  for (const { e, d, m, at } of attacking(game, where)) {
    const to = (p: Pos) => ({ x: p.x * ART - cx, y: p.y * ART - cy - 3 }), c = to(at);
    if (m.kind === 'tray' && m.age < d.tray.aim) {
      const k = m.age / d.tray.aim, len = m.length ?? d.tray.length, half = (d.tray.width / 2) * ART;
      const tip = to({ x: at.x + m.dx * len, y: at.y + m.dy * len }), locked = m.age >= d.tray.aim - d.tray.lock;
      g.fillStyle = 'rgba(255,90,60,.16)'; band(g, c, tip, half); g.fill();
      g.fillStyle = `rgba(255,90,60,${0.18 + 0.24 * k})`; band(g, c, { x: c.x + (tip.x - c.x) * k, y: c.y + (tip.y - c.y) * k }, half); g.fill();
      g.strokeStyle = blinking(k, now) ? '#fff3da' : DANGER; g.lineWidth = locked ? 2 : 1; band(g, c, tip, half); g.stroke();
    } else if (m.kind === 'print') {
      // Una línea por cada hoja que va a salir.
      const q = d.print, base = Math.atan2(m.dy, m.dx), k = Math.min(1, (m.age - (m.burst ?? 0) * q.warn) / q.warn);
      for (let i = 0; i < q.count; i++) {
        const a = base - q.spread / 2 + (i * q.spread) / (q.count - 1), len = game.reachClear(e, a, q.range);
        const end = to({ x: at.x + Math.cos(a) * len, y: at.y + Math.sin(a) * len });
        line(g, c.x, c.y, end.x, end.y, `rgba(255,90,60,${0.14 + 0.3 * k})`, k > 0.7 ? 3 : 1);
        for (let j = 0; j < 14; j++) {
          const t = (j + ((now / 150) % 1)) / 14;
          g.fillStyle = blinking(k, now) ? '#fff3da' : 'rgba(255,90,60,.85)';
          g.fillRect(Math.round(c.x + (end.x - c.x) * t) - 1, Math.round(c.y + (end.y - c.y) * t) - 1, 2, 2);
        }
      }
    } else if (m.kind === 'whip') {
      const k = Math.min(1, m.age / d.whip.windup), r = d.whip.radius * ART;
      disc(g, c.x, c.y, r, 'rgba(255,90,60,.17)');
      disc(g, c.x, c.y, Math.max(1, r * k), `rgba(255,90,60,${0.18 + 0.22 * k})`);
      ring(g, c.x, c.y, r, blinking(k, now) ? '#fff3da' : DANGER, 1);
    } else if (m.kind === 'strips') {
      const live = m.age > d.strips.warn, k = Math.min(1, m.age / d.strips.warn);
      for (const q of stripBands(d, e.boss!.area, m)) {
        const [x, y, w, h] = screenRect(q, cx, cy);
        g.fillStyle = live ? 'rgba(134,243,230,.45)' : `rgba(255,90,60,${0.1 + 0.25 * k})`; g.fillRect(x, y, w, h);
        g.strokeStyle = live ? '#fff3da' : blinking(k, now) ? '#fff3da' : DANGER; g.lineWidth = 1; g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
        // El cable que recorre la franja.
        const along = m.axis === 'y';
        line(g, x + (along ? 0 : w / 2), y + (along ? h / 2 : 0), x + (along ? w : w / 2), y + (along ? h / 2 : h), live ? '#86f3e6' : '#a9561b', 2);
      }
    } else if (m.kind === 'ring' && m.age < d.ring.charge) {
      // Mientras carga se marca por dónde va a quedar el hueco.
      const k = m.age / d.ring.charge, far = d.ring.reach * ART, a0 = m.angle! - d.ring.gap / 2, a1 = m.angle! + d.ring.gap / 2;
      g.fillStyle = 'rgba(154,236,90,.16)';
      g.beginPath(); g.moveTo(c.x, c.y); g.arc(c.x, c.y, far, a0, a1); g.closePath(); g.fill();
      for (const a of [a0, a1]) for (let j = 2; j < 22; j += 2) line(g, c.x + Math.cos(a) * far * (j / 22), c.y + Math.sin(a) * far * (j / 22), c.x + Math.cos(a) * far * ((j + 1) / 22), c.y + Math.sin(a) * far * ((j + 1) / 22), SAFE, 1);
      for (let i = 0; i < 2; i++) { const t = (k * 2.5 + i / 2) % 1; ring(g, c.x, c.y, d.body * ART + 30 * (1 - t), `rgba(255,90,60,${0.3 + 0.7 * t})`, 2, a1, a0 + Math.PI * 2); }
    } else if (m.kind === 'summon') {
      const k = Math.min(1, m.age / d.summon.open);
      for (const side of [-1, 1]) {
        const s = to({ x: at.x + side * (d.body + 0.7), y: at.y + 0.3 });
        disc(g, s.x, s.y + 4, 3 + 7 * k, 'rgba(154,217,79,.4)', 0.6); ring(g, s.x, s.y + 4, 11, blinking(k, now) ? '#fff3da' : '#9ad94f', 1);
        line(g, c.x, c.y + 6, s.x, s.y + 4, '#4e8f2e', 1);
      }
    }
  }
}

/** Lo que va por encima de los cuerpos: la bandeja, el anillo y la corriente. */
export function legacyAir(g: G, game: Game, cx: number, cy: number, now: number, where: Where) {
  for (const { e, d, m, at } of attacking(game, where)) {
    const c = { x: at.x * ART - cx, y: at.y * ART - cy - 3 };
    if (m.kind === 'tray') {
      const len = trayLength(d, m) * ART, half = (d.tray.width / 2) * ART;
      if (len < 3) continue;
      const tip = { x: c.x + m.dx * len, y: c.y + m.dy * len };
      g.fillStyle = '#8b857a'; band(g, c, tip, half); g.fill();
      g.strokeStyle = '#160d10'; g.lineWidth = 2; band(g, c, tip, half); g.stroke();
      line(g, c.x, c.y, tip.x, tip.y, '#b5ab98', 3);
      // El disco, en la punta, sigue girando.
      disc(g, tip.x, tip.y, half - 1, '#86f3e6'); disc(g, tip.x, tip.y, half - 3, '#fff3da'); disc(g, tip.x, tip.y, 2, '#160d10');
      const a = now / 60;
      line(g, tip.x + Math.cos(a) * 2, tip.y + Math.sin(a) * 2, tip.x + Math.cos(a) * (half - 1), tip.y + Math.sin(a) * (half - 1), '#c58cff', 1);
      // Quieta y fuera: es el momento de pegarle.
      if (m.age > d.tray.aim + d.tray.out && m.age < d.tray.aim + d.tray.out + d.tray.hold) ring(g, tip.x, tip.y, half + 2 + (Math.floor(now / 120) % 2), SAFE, 1);
    } else if (m.kind === 'strips' && m.age > d.strips.warn) {
      for (const q of stripBands(d, e.boss!.area, m)) {
        const [x, y, w, h] = screenRect(q, cx, cy), along = m.axis === 'y', total = along ? w : h;
        let ox = along ? x : x + w / 2, oy = along ? y + h / 2 : y;
        for (let t = 8; t <= total; t += 8) {
          const off = Math.sin(t * 12.9 + Math.floor(now / 45) * 7.3) * (along ? h : w) * 0.4;
          const nx = along ? x + t : x + w / 2 + off, ny = along ? y + h / 2 + off : y + t;
          line(g, ox, oy, nx, ny, '#fff3da', 1); ox = nx; oy = ny;
        }
      }
    } else if (m.kind === 'ring') {
      const r = ringRadius(d, m) * ART;
      if (!r) continue;
      const w = Math.round(d.ring.width * ART), from = m.angle! + d.ring.gap / 2, to = m.angle! - d.ring.gap / 2 + Math.PI * 2;
      ring(g, c.x, c.y, r, 'rgba(71,150,224,.85)', w, from, to);
      ring(g, c.x, c.y, r, '#fff3da', 1, from, to);
      for (const a of [from, to]) disc(g, c.x + Math.cos(a) * r, c.y + Math.sin(a) * r, w / 2, SAFE);
    }
  }
}

/** El cuerpo: monitor en azul si está colgado, chispas en la última fase y escudo al cambiar de fase. */
export function legacyBody(g: G, game: Game, e: Enemy, x: number, y: number, now: number) {
  const d = game.enemyDef(e).legacy!, b = e.boss!, m = b.move, hung = m?.kind === 'hang';
  const beat = !e.awake ? 0 : Math.floor(now / (b.phase === 3 ? 90 : hung ? 380 : 220)) % 2;
  const img = sprite(hung ? `${e.def}_hang` : e.def, beat, e.flash > 0);
  // Las balizas C2 sin cortar: un hilo rojo hasta cada una.
  if (game.enemyDef(e).beacons) for (const o of game.s.enemies) if (game.enemyDef(o).beacon) {
    const bx = x + (o.x - e.x) * ART, by = y + (o.y - e.y) * ART, pulse = Math.floor(now / 260) % 2;
    line(g, x, y, bx, by, '#160d10', 3); line(g, x, y, bx, by, pulse ? '#ff5a43' : '#8f2a24', 1);
  }
  disc(g, x, y + 14, d.body * ART + 4, 'rgba(18,9,6,.42)', 0.36);
  const shaking = (b.shift > 0 || (m?.kind === 'whip') || b.phase === 3) && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const dx = shaking ? Math.round(Math.sin(now / 23) * (b.phase === 3 && !m ? 0.7 : 1.4)) : 0;
  g.drawImage(img, Math.round(x - img.width / 2) + dx, Math.round(y + 17 - img.height));
  if (m?.kind === 'whip') {
    // Los cables del hombro dan vueltas cada vez más deprisa antes de soltar el latigazo.
    const k = Math.min(1, m.age / d.whip.windup), spin = now / (130 - 90 * k);
    for (const [i, color] of ['#e4533f', '#fbd34a', '#4796a0'].entries()) {
      const a = spin + (i * Math.PI * 2) / 3, r = 20 + 12 * k;
      line(g, x, y - 12, x + Math.cos(a) * r, y - 8 + Math.sin(a) * r * 0.5, '#160d10', 3);
      line(g, x, y - 12, x + Math.cos(a) * r, y - 8 + Math.sin(a) * r * 0.5, color, 1);
    }
  }
  if (b.phase >= 2 && e.awake) for (let i = 0; i < (b.phase === 3 ? 6 : 2); i++) {
    const t = (now / 420 + i * 0.37) % 1, sx = x + Math.sin(i * 7.7) * 18, sy = y + 12 - t * (b.phase === 3 ? 16 : 8);
    g.fillStyle = i % 2 ? '#fff3da' : '#fbd34a'; g.fillRect(Math.round(sx), Math.round(sy), t < 0.5 ? 2 : 1, 1);
  }
  if (hung) {
    // Colgado: es cuando más daño recibe.
    const k = Math.min(1, m!.age / d.hang.time), top = Math.round(y - 33);
    g.fillStyle = '#160d10'; g.fillRect(Math.round(x) - 14, top - 1, 28, 5);
    g.fillStyle = '#4796e0'; g.fillRect(Math.round(x) - 13, top, Math.ceil(26 * (1 - k)), 3);
    ring(g, x, y - 3, d.hurt * ART + 2 + (Math.floor(now / 200) % 2), 'rgba(134,196,255,.75)', 1);
  }
  if (b.shift > 0) {
    ring(g, x, y - 5, d.hurt * ART + 5, Math.floor(now / 70) % 2 ? '#fff3da' : '#fbd34a', 2);
    ring(g, x, y - 5, d.hurt * ART + 9, 'rgba(255,243,218,.35)', 1);
  }
}

/** Hoja de papel continuo que gira al volar. */
export function paper(g: G, x: number, y: number, r: number, now: number, uid: number) {
  const turn = Math.floor(now / 70 + uid) % 2, w = r + 2, h = turn ? r : Math.max(2, r - 2);
  g.fillStyle = '#160d10'; g.fillRect(Math.round(x - w) - 1, Math.round(y - h) - 1, w * 2 + 2, h * 2 + 2);
  g.fillStyle = '#fff3da'; g.fillRect(Math.round(x - w), Math.round(y - h), w * 2, h * 2);
  g.fillStyle = '#ff5a3c'; g.fillRect(Math.round(x - w), Math.round(y - h), 1, h * 2); g.fillRect(Math.round(x + w) - 1, Math.round(y - h), 1, h * 2);
  g.fillStyle = '#655d55'; for (let i = -h + 1; i < h - 1; i += 2) g.fillRect(Math.round(x - w) + 2, Math.round(y + i), w * 2 - 4, 1);
}
