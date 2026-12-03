/**
 * El jefe del acto 2: su núcleo, los nodos, las copias y sus avisos. Todo lo marcado sale de la misma
 * geometría que decide el daño (engine/hitbox.ts).
 */
import type { Game } from '../engine/game';
import { canSee } from '../engine/fov';
import { beamAngle, beamLive, loopRadius, orchNodes, orchQuarter } from '../engine/hitbox';
import type { Enemy, OrchBeam, OrchDef, OrchMove, Pos } from '../engine/types';
import { ART, disc, line, ring, sprite } from './art';
import { band } from './legacy';

type G = CanvasRenderingContext2D;
type Where = (uid: number, at: Pos) => Pos;
const DANGER = '#ff5a3c', SAFE = '#a8ec5a', CYAN = '#86f3e6';
const blinking = (k: number, now: number) => k > 0.75 && Math.floor(now / 60) % 2 === 0;
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function* bosses(game: Game): Generator<{ e: Enemy; d: OrchDef }> {
  for (const e of game.s.enemies) { const d = game.enemyDef(e).orch; if (d && e.orch && canSee(game.s, e)) yield { e, d }; }
}
const toPx = (cx: number, cy: number) => (p: Pos) => ({ x: p.x * ART - cx, y: p.y * ART - cy - 3 });

/** Dónde queda cada emisor de haces ahora mismo (el núcleo o una copia). */
function source(game: Game, e: Enemy, beam: OrchBeam, where: Where): Pos | null {
  const src = beam.uid === e.uid ? e : game.s.enemies.find(o => o.uid === beam.uid);
  return src ? where(src.uid, src) : null;
}

/** Contorno de la zona que barre un haz: cada rayo, cortado por las paredes como lo corta el daño. */
function sweepOutline(game: Game, d: OrchDef, src: Pos, beam: OrchBeam, to: (p: Pos) => Pos): Pos[] {
  const pts: Pos[] = [], steps = 24;
  for (let i = 0; i <= steps; i++) {
    const a = beam.a0 + beam.dir * Math.PI * (i / steps), len = game.reachClear(src, a, d.beam.length);
    pts.push(to({ x: src.x + Math.cos(a) * len, y: src.y + Math.sin(a) * len }));
  }
  return pts;
}

/** Avisos pintados en el suelo, por debajo de los personajes. */
export function orchGround(g: G, game: Game, cx: number, cy: number, now: number, where: Where) {
  const to = toPx(cx, cy);
  for (const { e, d } of bosses(game)) {
    const o = e.orch!, b = e.boss!, m = o.move;
    // Los nodos: placas en las esquinas. El nodo en el que está el núcleo brilla; en la última fase se ponen en rojo.
    orchNodes(b.area).forEach((n, i) => {
      const c = to(n), here = o.node === i, hot = b.phase === 3, color = hot ? DANGER : CYAN;
      g.fillStyle = hot ? '#3b1a1c' : '#1b3342'; g.fillRect(Math.round(c.x) - 8, Math.round(c.y) - 8, 16, 16);
      g.strokeStyle = here ? '#fff3da' : color; g.globalAlpha = here ? 1 : 0.55; g.lineWidth = 1; g.strokeRect(Math.round(c.x) - 7.5, Math.round(c.y) - 7.5, 15, 15);
      g.globalAlpha = 1;
      g.fillStyle = color; for (const [dx, dy] of [[-5, -5], [4, -5], [-5, 4], [4, 4]]) g.fillRect(Math.round(c.x) + dx, Math.round(c.y) + dy, 1, 1);
    });
    if (!m) continue;
    const at = where(e.uid, e), c = to(at);
    if (m.kind === 'deploy') {
      const k = Math.min(1, m.age / d.deploy.warn), r = d.deploy.radius * ART;
      for (const spot of m.spots!) {
        const s = to(spot);
        disc(g, s.x, s.y, r, 'rgba(255,90,60,.14)');
        disc(g, s.x, s.y, Math.max(1, r * k), `rgba(255,90,60,${0.18 + 0.24 * k})`);
        ring(g, s.x, s.y, r, blinking(k, now) ? '#fff3da' : DANGER, 1);
        line(g, s.x - 3, s.y, s.x + 3, s.y, '#fff3da', 1); line(g, s.x, s.y - 3, s.x, s.y + 3, '#fff3da', 1);
      }
    } else if (m.kind === 'beam') {
      const k = Math.min(1, m.age / d.beam.warn), live = beamLive(d, m);
      for (const beam of m.beams!) {
        const src = source(game, e, beam, where);
        if (!src) continue;
        const sc = to(src), pts = sweepOutline(game, d, src, beam, to);
        // Toda la zona que va a barrer, con la línea de salida y la flecha del giro.
        g.fillStyle = live ? 'rgba(255,90,60,.1)' : `rgba(255,90,60,${0.06 + 0.1 * k})`;
        g.beginPath(); g.moveTo(sc.x, sc.y); for (const q of pts) g.lineTo(q.x, q.y); g.closePath(); g.fill();
        if (!live && m.age < d.beam.warn) {
          const len = game.reachClear(src, beam.a0, d.beam.length), tip = to({ x: src.x + Math.cos(beam.a0) * len, y: src.y + Math.sin(beam.a0) * len });
          line(g, sc.x, sc.y, tip.x, tip.y, blinking(k, now) ? '#fff3da' : DANGER, k > 0.7 ? 2 : 1);
          const r = 24, from = beam.a0, end = beam.a0 + beam.dir * 0.9, arrow = { x: sc.x + Math.cos(end) * r, y: sc.y + Math.sin(end) * r };
          ring(g, sc.x, sc.y, r, DANGER, 1, Math.min(from, end), Math.max(from, end));
          const tan = end + beam.dir * Math.PI / 2;
          line(g, arrow.x, arrow.y, arrow.x + Math.cos(tan - beam.dir * 2.5) * 4, arrow.y + Math.sin(tan - beam.dir * 2.5) * 4, DANGER, 1);
          line(g, arrow.x, arrow.y, arrow.x + Math.cos(tan + beam.dir * 2.5 + Math.PI) * 4, arrow.y + Math.sin(tan + beam.dir * 2.5 + Math.PI) * 4, DANGER, 1);
        }
      }
    } else if (m.kind === 'jump') {
      const k = Math.min(1, m.age / d.jump.warn), s = to(m.spots![0]), r = d.jump.radius * ART;
      line(g, c.x, c.y, s.x, s.y, `rgba(255,90,60,${0.15 + 0.2 * k})`, 1);
      disc(g, s.x, s.y, r, 'rgba(255,90,60,.16)');
      disc(g, s.x, s.y, Math.max(1, r * k), `rgba(255,90,60,${0.2 + 0.25 * k})`);
      ring(g, s.x, s.y, r, blinking(k, now) ? '#fff3da' : DANGER, 1);
    } else if (m.kind === 'split') {
      const k = Math.min(1, m.age / d.split.warn);
      for (const n of m.nodes!) { const s = to(orchNodes(b.area)[n]); ring(g, s.x, s.y, 14 - 6 * k, blinking(k, now) ? '#fff3da' : CYAN, 2); }
    } else if (m.kind === 'quarters') {
      const live = m.age > d.quarters.warn, k = Math.min(1, m.age / d.quarters.warn);
      for (const i of m.rooms!) {
        const q = orchQuarter(b.area, i), a = to({ x: q.x0, y: q.y0 }), w = Math.round((q.x1 - q.x0) * ART), h = Math.round((q.y1 - q.y0) * ART);
        g.save(); g.beginPath(); g.rect(Math.round(a.x), Math.round(a.y), w, h); g.clip();
        g.fillStyle = live ? 'rgba(134,243,230,.4)' : `rgba(255,90,60,${0.08 + 0.2 * k})`; g.fillRect(Math.round(a.x), Math.round(a.y), w, h);
        // El cuarto se riza: rayas que se desplazan, más rápido cuanto más cerca de caer.
        const skew = calm() ? 0 : Math.floor(now / (live ? 40 : 90)) % 4;
        for (let y = 0; y < h; y += 6) { const dx = ((y * 7 + skew * 13) % 11) - 5; line(g, a.x + dx, a.y + y, a.x + dx + w * 0.6, a.y + y, live ? '#fff3da' : `rgba(255,90,60,${0.2 + 0.3 * k})`, 1); }
        g.restore();
        g.strokeStyle = live || blinking(k, now) ? '#fff3da' : DANGER; g.lineWidth = 1; g.strokeRect(Math.round(a.x) + 0.5, Math.round(a.y) + 0.5, w - 1, h - 1);
      }
    } else if (m.kind === 'loop' && m.age < d.loop.count) {
      // Mientras cuenta atrás se marca por dónde va a quedar el hueco.
      const far = d.loop.reach * ART, a0 = m.angle! - d.loop.gap / 2, a1 = m.angle! + d.loop.gap / 2;
      g.fillStyle = 'rgba(154,236,90,.16)';
      g.beginPath(); g.moveTo(c.x, c.y); g.arc(c.x, c.y, far, a0, a1); g.closePath(); g.fill();
      for (const a of [a0, a1]) for (let j = 2; j < 22; j += 2) line(g, c.x + Math.cos(a) * far * (j / 22), c.y + Math.sin(a) * far * (j / 22), c.x + Math.cos(a) * far * ((j + 1) / 22), c.y + Math.sin(a) * far * ((j + 1) / 22), SAFE, 1);
    }
  }
}

/** Lo que va por encima de los cuerpos: el haz, las cápsulas que caen y la onda. */
export function orchAir(g: G, game: Game, cx: number, cy: number, now: number, where: Where) {
  const to = toPx(cx, cy);
  for (const { e, d } of bosses(game)) {
    const m = e.orch!.move;
    if (!m) continue;
    if (m.kind === 'deploy') {
      // Cada cápsula cae del cielo sobre su círculo.
      const k = Math.min(1, m.age / d.deploy.warn), img = sprite(d.deploy.pod, 0);
      if (m.age < d.deploy.warn + 0.1) for (const spot of m.spots!) {
        const s = to(spot), drop = (1 - k * k) * 70;
        g.globalAlpha = Math.min(1, 0.25 + k);
        g.drawImage(img, Math.round(s.x - img.width / 2), Math.round(s.y + 4 - img.height - drop));
        g.globalAlpha = 1;
      }
    } else if (m.kind === 'beam' && beamLive(d, m)) {
      for (const beam of m.beams!) {
        const src = source(game, e, beam, where);
        if (!src) continue;
        const a = beamAngle(d, beam, m), len = game.reachClear(src, a, d.beam.length), sc = to(src), tip = to({ x: src.x + Math.cos(a) * len, y: src.y + Math.sin(a) * len }), half = (d.beam.width / 2) * ART;
        g.fillStyle = 'rgba(134,243,230,.5)'; band(g, sc, tip, half); g.fill();
        g.strokeStyle = '#fff3da'; g.lineWidth = 1; band(g, sc, tip, half); g.stroke();
        line(g, sc.x, sc.y, tip.x, tip.y, '#fff3da', 1);
        disc(g, tip.x, tip.y, half + 1, 'rgba(255,243,218,.8)');
      }
    } else if (m.kind === 'loop') {
      const r = loopRadius(d, m, d.body) * ART;
      if (!r) continue;
      const c = to(where(e.uid, e)), w = Math.round(d.loop.width * ART), from = m.angle! + d.loop.gap / 2, end = m.angle! - d.loop.gap / 2 + Math.PI * 2;
      ring(g, c.x, c.y, r, 'rgba(255,90,60,.85)', w, from, end);
      ring(g, c.x, c.y, r, '#fff3da', 1, from, end);
      for (const a of [from, end]) disc(g, c.x + Math.cos(a) * r, c.y + Math.sin(a) * r, w / 2, SAFE);
    }
  }
}

/** El cuerpo: el núcleo del auténtico y el de las copias. El LED lo distingue: fijo en el auténtico, parpadeando en las copias. */
export function orchBody(g: G, game: Game, e: Enemy, x: number, y: number, now: number) {
  const def = game.enemyDef(e), boss = !!e.orch, d = def.orch;
  const o = e.orch, b = e.boss, m: OrchMove | null = o?.move ?? null, phase = b?.phase ?? 1;
  const off = m?.kind === 'off', sync = m?.kind === 'sync';
  const bob = calm() ? 0 : Math.round(Math.sin(now / 260 + e.uid) * 2), lift = 9 + bob;
  const frame = !e.awake || off ? 0 : Math.floor(now / (phase === 3 ? 140 : 300)) % 2;
  const img = sprite('orch', frame, e.flash > 0);
  const size = boss ? 1 : 0.9;
  disc(g, x, y + 12, (boss ? 11 : 9) - bob * 0.4, 'rgba(10,18,26,.42)', 0.36);
  // Una copia se corta una fracción de segundo de vez en cuando: un detalle, no una pista fiable.
  const glitch = !boss && !calm() && Math.floor(now / 90 + e.uid) % 13 === 0 ? 1 : 0;
  g.save();
  if (off) g.globalAlpha = 0.6;
  g.translate(Math.round(x) + glitch, Math.round(y - lift + 4));
  g.scale(size, size);
  g.drawImage(img, -Math.floor(img.width / 2), -img.height + 8);
  g.restore();
  g.globalAlpha = 1;
  // El LED del centro.
  const led = { x: Math.round(x) + glitch, y: Math.round(y - lift - 6) };
  const cell = (color: string) => { g.fillStyle = color; g.fillRect(led.x - 1, led.y - 1, 2, 2); };
  if (off) cell('#3a2a2a');
  else if (boss) {
    const counting = m?.kind === 'loop' && m.age < (d?.loop.count ?? 0);
    cell(counting ? (Math.floor(now / 110) % 2 ? '#ff5a3c' : '#fbd34a') : '#7dff7a');
    if (!counting) ring(g, led.x, led.y, 3, 'rgba(125,255,122,.35)', 1);
  } else cell(Math.floor(now / 220 + e.uid) % 2 ? '#ff5a3c' : '#4a1d1a');
  if (!boss) return;
  const dd = d!;
  if (m?.kind === 'loop' && m.age < dd.loop.count) {
    // Cuenta atrás: un anillo que se cierra sobre el núcleo.
    const k = m.age / dd.loop.count;
    ring(g, led.x, led.y + 4, 24 - 14 * k, blinking(k, now) ? '#fff3da' : DANGER, 2);
  }
  if (sync && m) {
    // Rueda de carga: tu momento de atacar.
    const k = Math.min(1, m.age / dd.sync.time);
    ring(g, led.x, led.y + 4, 16, 'rgba(134,196,255,.3)', 3);
    ring(g, led.x, led.y + 4, 16, '#86c4ff', 3, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - k));
    ring(g, led.x, led.y + 4, 19 + (Math.floor(now / 200) % 2), 'rgba(134,196,255,.75)', 1);
  }
  if (off && m) {
    const k = Math.min(1, m.age / (m.time ?? 1));
    g.fillStyle = '#160d10'; g.fillRect(led.x - 14, led.y - 30, 28, 5);
    g.fillStyle = '#4796e0'; g.fillRect(led.x - 13, led.y - 29, Math.ceil(26 * (1 - k)), 3);
    ring(g, led.x, led.y + 4, 19 + (Math.floor(now / 200) % 2), 'rgba(134,196,255,.75)', 1);
  }
  if (b!.phase >= 3 && !off && e.awake && !calm()) for (let i = 0; i < 4; i++) {
    const t = (now / 400 + i * 0.37) % 1, sx = x + Math.sin(i * 7.7) * 12, sy = y + 4 - t * 18;
    g.fillStyle = i % 2 ? '#fff3da' : '#ff5a3c'; g.fillRect(Math.round(sx), Math.round(sy), t < 0.5 ? 2 : 1, 1);
  }
  if (b!.shift > 0) {
    ring(g, led.x, led.y + 4, 16, Math.floor(now / 70) % 2 ? '#fff3da' : '#fbd34a', 2);
    ring(g, led.x, led.y + 4, 21, 'rgba(255,243,218,.35)', 1);
  }
}
