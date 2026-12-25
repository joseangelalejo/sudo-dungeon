import { canSee } from '../engine/fov';
import { FIREWALL_R, enemyZone, radiusOf, shotTravel, slamRadius, thrustLength } from '../engine/hitbox';
import { EFFECTS } from '../engine/gear';
import { BURST_WARN, CIPHER_GUARD, COPY_BORN, DODGE_SAFE, INCIDENT_WARN, type Game } from '../engine/game';
import { bouncePath } from '../engine/bounce';
import { coverage } from './coverage';
import { cables, lobMarks, lobsInFlight, remains } from './act';
import { cloudGround, shieldArc, swellOf } from './cloud';
import { alarm, doors, overFog, resetDoors } from './doors';
import { drawCues } from './cues';
import { theme } from '../themes/active';
import { legacyAir, legacyBody, legacyGround, paper } from './legacy';
import { orchAir, orchBody, orchGround } from './orchestrator';
import type { Gear, Mark, Pos, Rarity } from '../engine/types';
import { look } from '../themes/active';
import { ART, disc, frames, line, makeCanvas, noise, ring, sprite } from './art';
import * as elite from './elite';
import * as fx from './fx';
import { viewSize, type View } from './view';

export { sprite };
export type { View };
/** Se dibuja a baja resolución y se amplía ×3: todo, efectos incluidos, es píxel. */
const SCALE = 3;
export const TILE = ART * SCALE;
let buffer: HTMLCanvasElement, fog: HTMLCanvasElement, light: HTMLCanvasElement;

/** Posiciones del tick anterior, para interpolar en pantallas de más de 60 Hz. */
const previous = new Map<string, Pos>();
export function snapshot(game: Game) {
  previous.clear();
  const s = game.s;
  previous.set('p', { x: s.player.x, y: s.player.y });
  for (const e of s.enemies) previous.set(`e${e.uid}`, { x: e.x, y: e.y });
  for (const b of s.projectiles) previous.set(`b${b.uid}`, { x: b.x, y: b.y });
}
function lerp(key: string, now: Pos, a: number): Pos {
  const old = previous.get(key);
  // Un salto grande es un cambio de piso: no se interpola.
  return old && Math.abs(old.x - now.x) < 1 && Math.abs(old.y - now.y) < 1 ? { x: old.x + (now.x - old.x) * a, y: old.y + (now.y - old.y) * a } : now;
}

const facings = new Map<number, number>();
/** Estela de la esquiva: posiciones recientes del jugador, en casillas. */
let ghosts: { x: number; y: number; at: number }[] = [];
export function clearTrail() { ghosts = []; previous.clear(); facings.clear(); resetDoors(); }

const DANGER = '#ff5a3c';
/** Color de cada calidad. Además del color, las épicas llevan rayos y las raras un anillo. */
export const RARITY_COLOR: Record<Rarity, string> = ['#d9cfb4', '#86f3e6', '#fbd34a'];
/** Dibujo de una pieza de equipo: las armas se ven como en la mano. */
export const gearSprite = (game: Game, g: Gear) =>
  g.slot === 'weapon' ? game.cls.weapons.find(w => w.id === g.base)!.held : g.slot === 'armor' ? game.itemDef(g.base).sprite : 'module';

/** Estallidos de efectos: el borde que se ve es el radio que hiere en ese instante. Se pintan en el suelo. */
function pulses(g: CanvasRenderingContext2D, game: Game, cx: number, cy: number) {
  for (const q of game.s.pulses ?? []) {
    const x = q.x * ART - cx, y = q.y * ART - cy - 3, r = slamRadius(q.radius, Math.min(1, q.age / q.time)) * ART;
    const [fill, edge, inner] = q.kind === 'thorns' ? ['rgba(251,211,74,.28)', '#fbd34a', '#fff3da'] : ['rgba(247,146,45,.35)', '#f7922d', '#fbd34a'];
    disc(g, x, y, r, fill); ring(g, x, y, r, edge, 2); ring(g, x, y, Math.max(1, r - 3), inner, 1);
    // El honeypot se distingue por sus celdas.
    if (q.kind === 'thorns') for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; ring(g, x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, 3, edge, 1); }
  }
}
/** La estela que hiere al esquivar: tan ancha como su zona de impacto. */
function dashTrail(g: CanvasRenderingContext2D, game: Game, me: Pos, cx: number, cy: number) {
  const d = game.s.player.dash;
  if (!d?.from || d.age >= DODGE_SAFE || game.effect('dashstrike') < 0) return;
  const a = { x: d.from.x * ART - cx, y: d.from.y * ART - cy - 3 }, b = { x: me.x * ART - cx, y: me.y * ART - cy - 3 };
  const half = EFFECTS.dashstrike.width * ART, fade = 1 - d.age / DODGE_SAFE;
  line(g, a.x, a.y, b.x, b.y, `rgba(168,236,90,${0.4 * fade})`, Math.round(half * 2));
  disc(g, b.x, b.y, half, `rgba(168,236,90,${0.35 * fade})`);
  line(g, a.x, a.y, b.x, b.y, `rgba(255,243,218,${fade})`, 1);
}
/**
 * Cortafuegos: un anillo cerrado de llamas. Su borde es el radio en el que se paran los disparos y se queman
 * los enemigos. Se pinta en dos mitades: la de atrás queda detrás del personaje.
 */
function firewall(g: CanvasRenderingContext2D, x: number, y: number, now: number, front: boolean) {
  const r = FIREWALL_R * ART, TAU = Math.PI * 2;
  const [from, to] = front ? [0, Math.PI] : [Math.PI, TAU];
  if (!front) disc(g, x, y, r, 'rgba(247,146,45,.13)');
  ring(g, x, y, r, '#8f2a24', 3, from, to); ring(g, x, y, r, '#f7922d', 1, from, to);
  for (let i = 0; i < 20; i++) {
    const a = (now / 900 + (i / 20) * TAU) % TAU;
    if ((a < Math.PI) !== front) continue;
    const fxp = Math.round(x + Math.cos(a) * r), fyp = Math.round(y + Math.sin(a) * r), lick = (Math.floor(now / 80) + i * 3) % 4;
    if (i % 2) { g.fillStyle = '#160d10'; g.fillRect(fxp - 3, fyp - 2, 6, 4); g.fillStyle = '#c4512a'; g.fillRect(fxp - 2, fyp - 1, 4, 2); }
    g.fillStyle = '#f7922d'; g.fillRect(fxp - 1, fyp - 3 - lick, 3, 3 + lick);
    g.fillStyle = '#fbd34a'; g.fillRect(fxp, fyp - 1 - lick, 1, 2 + lick);
  }
}

/** Eco de rollback: dónde acabarías si lo usaras ahora. Solo si se puede usar y está lo bastante lejos. */
function echo(g: CanvasRenderingContext2D, game: Game, cx: number, cy: number, now: number) {
  const p = game.s.player, slot = game.cls.skills.findIndex(k => k.kind === 'rewind') as -1 | 0 | 1, past = p.history?.[0];
  if (slot < 0 || !past || p.cpu < game.skillCost(slot as 0 | 1) || Math.hypot(past.x - p.x, past.y - p.y) < 0.9) return;
  const x = past.x * ART - cx, y = past.y * ART - cy, img = sprite(game.cls.sprite, 0, true);
  ring(g, x, y + 5, 7, 'rgba(134,243,230,.55)', 1);
  const a = -now / 300;
  ring(g, x, y + 5, 10, 'rgba(134,243,230,.8)', 1, a, a + 2.2);
  g.globalAlpha = 0.28 + Math.sin(now / 250) * 0.06;
  g.drawImage(img, Math.round(x - img.width / 2), Math.round(y + 7 - img.height));
  g.globalAlpha = 1;
}

const MARK_COLOR: Record<Mark['kind'], string> = { item: '#a8ec5a', gear: '#fbd34a', chest: '#f7922d', shop: '#86f3e6', stairs: '#fff3da' };
/** De más a menos importante: si dos flechas coinciden en el borde, se queda la primera. */
const MARK_ORDER: Mark['kind'][] = ['stairs', 'shop', 'gear', 'chest', 'item'];
/**
 * Lo localizado por el escáner, por encima de la niebla. Lo que ya estás viendo no se marca. Lo que queda
 * fuera de la pantalla se señala con una flecha en el borde, hacia donde está.
 */
function scanned(g: CanvasRenderingContext2D, game: Game, cx: number, cy: number, now: number, viewW: number, viewH: number) {
  const marks = game.scan().sort((a, b) => MARK_ORDER.indexOf(a.kind) - MARK_ORDER.indexOf(b.kind));
  if (!marks.length) return;
  const W = viewW * ART, H = viewH * ART, edge = 11, taken: Pos[] = [];
  const player = { x: game.s.player.x * ART - cx, y: game.s.player.y * ART - cy };
  const image = (m: Mark) => m.sprite ? sprite(m.sprite) : m.gear ? sprite(gearSprite(game, m.gear)) : m.kind === 'chest' ? sprite('chest') : m.kind === 'shop' ? sprite('vending') : null;
  const icon = (m: Mark, x: number, y: number, size: number) => {
    const img = image(m);
    if (img) { const k = Math.min(1, size / Math.max(img.width, img.height)); g.drawImage(img, Math.round(x - (img.width * k) / 2), Math.round(y - (img.height * k) / 2), Math.round(img.width * k), Math.round(img.height * k)); }
    else for (let i = 0; i < 3; i++) { g.fillStyle = MARK_COLOR.stairs; g.fillRect(Math.round(x) - 4 + i, Math.round(y) - 3 + i * 3, 9 - i * 2, 2); } // la salida: una escalera
  };
  for (const m of marks) {
    const x = m.x * ART - cx, y = m.y * ART - cy, color = MARK_COLOR[m.kind];
    if (x >= 0 && x <= W && y >= 0 && y <= H) {
      if (canSee(game.s, m)) continue;
      const k = 8 + (Math.floor(now / 300) % 2);
      g.globalAlpha = 0.85; icon(m, x, y, 13); g.globalAlpha = 1;
      g.fillStyle = color;
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) { g.fillRect(Math.round(x + sx * k) - (sx > 0 ? 3 : 0), Math.round(y + sy * k), 4, 1); g.fillRect(Math.round(x + sx * k), Math.round(y + sy * k) - (sy > 0 ? 3 : 0), 1, 4); }
      continue;
    }
    // Fuera de la pantalla: en el borde, sobre la línea que va del jugador al objetivo.
    const dx = x - player.x, dy = y - player.y;
    const t = Math.min(dx ? ((dx > 0 ? W - edge : edge) - player.x) / dx : Infinity, dy ? ((dy > 0 ? H - edge : edge) - player.y) / dy : Infinity);
    const at = { x: player.x + dx * t, y: player.y + dy * t };
    if (taken.some(o => Math.hypot(o.x - at.x, o.y - at.y) < 15)) continue;
    taken.push(at);
    const a = Math.atan2(dy, dx), tip = { x: at.x + Math.cos(a) * 10, y: at.y + Math.sin(a) * 10 };
    disc(g, at.x, at.y, 7, 'rgba(22,13,16,.82)'); ring(g, at.x, at.y, 7, color, 1);
    for (const s of [-0.55, 0.55]) line(g, tip.x, tip.y, tip.x - Math.cos(a + s) * 4, tip.y - Math.sin(a + s) * 4, color, 2);
    icon(m, at.x, at.y, 9);
  }
}

/**
 * Avisos de ataque en el suelo. Salen de la misma geometría que decide el daño: lo marcado es lo que golpea.
 * El relleno crece y llega al borde justo en el momento del golpe.
 */
function telegraphs(g: CanvasRenderingContext2D, game: Game, cx: number, cy: number, now: number, alpha: number) {
  /** Contornos pequeños que se repiten por encima de los personajes: si no, un mordisco queda tapado. */
  const outlines: (() => void)[] = [];
  for (const e of game.s.enemies) {
    if (e.awake && e.special <= BURST_WARN && game.enemyDef(e).behaviour === 'boss' && canSee(game.s, e)) {
      // Ráfaga en preparación, en el color de sus disparos: anillos que se cierran sobre él y destellos en todas direcciones.
      const at = lerp(`e${e.uid}`, e, alpha), x = at.x * ART - cx, y = at.y * ART - cy - 3, k = 1 - Math.max(0, e.special) / BURST_WARN;
      disc(g, x, y, 8 + 12 * k, `rgba(242,89,159,${0.12 + 0.25 * k})`);
      for (let i = 0; i < 2; i++) { const t = (k * 2.5 + i / 2) % 1; ring(g, x, y, 46 - 32 * t, `rgba(242,89,159,${0.35 + 0.65 * t})`, 2); }
      outlines.push(() => {
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2 + now / 500, near = 20, far = near + 6 + 16 * k;
          line(g, x + Math.cos(a) * near, y + Math.sin(a) * near, x + Math.cos(a) * far, y + Math.sin(a) * far, k > 0.7 && Math.floor(now / 60) % 2 ? '#fff3da' : '#f2599f', 2);
        }
      });
    }
    const act = e.act;
    // Lo que se prepara para lanzar no marca nada todavía: el círculo sale cuando el carrete vuela.
    if (!act || act.kind === 'lob' || !canSee(game.s, e)) continue;
    const d = game.enemyDef(e), at = lerp(`e${e.uid}`, e, alpha), dir = { x: act.dx, y: act.dy };
    const toScreen = (p: Pos) => ({ x: p.x * ART - cx, y: p.y * ART - cy - 3 });
    if (act.kind === 'shot') {
      const shot = d.shot!, locked = act.age >= shot.windup - 0.22;
      const len = game.reachClear(e, Math.atan2(dir.y, dir.x), shotTravel(shot));
      const a = toScreen(at), b = toScreen({ x: at.x + dir.x * len, y: at.y + dir.y * len });
      if (locked) line(g, a.x, a.y, b.x, b.y, DANGER, 2);
      else for (let i = 0; i < 16; i++) {
        const k = (i + (now / 160) % 1) / 16, x = a.x + (b.x - a.x) * k, y = a.y + (b.y - a.y) * k;
        g.fillStyle = 'rgba(255,90,60,.8)'; g.fillRect(Math.round(x) - 1, Math.round(y) - 1, 2, 2);
      }
      continue;
    }
    const attack = game.meleeOf(e), wind = act.phase === 'wind', k = wind ? Math.min(1, act.age / attack.windup) : 1;
    if (attack.kind === 'lunge' && d.bounce) {
      // El camino entero, con su rebote, tan ancho como lo que te alcanza.
      const half = (game.radius(e) + 0.1) * ART, left = wind ? attack.time : Math.max(0, attack.time - act.age);
      const path = bouncePath(game, e, dir, attack.speed, left, game.radius(e), !!act.bounced).map(toScreen);
      for (let i = 1; i < path.length; i++) {
        const a = path[i - 1], b = path[i];
        line(g, a.x, a.y, b.x, b.y, `rgba(255,90,60,${0.16 + 0.2 * k})`, Math.round(half * 2));
        line(g, a.x, a.y, b.x, b.y, DANGER, 1);
        ring(g, b.x, b.y, half, DANGER, 1);
      }
      continue;
    }
    if (attack.kind === 'lunge') {
      // Pasillo por el que va a pasar: tan ancho como lo que te alcanza.
      const half = game.radius(e) + 0.1;
      const left = wind ? attack.time : Math.max(0, attack.time - act.age);
      const len = game.reachClear(at, Math.atan2(dir.y, dir.x), attack.speed * left + half);
      const a = toScreen(at), ux = dir.x, uy = dir.y, w = half * ART;
      const quad = (length: number) => {
        g.beginPath();
        g.moveTo(a.x - uy * w, a.y + ux * w); g.lineTo(a.x + ux * length - uy * w, a.y + uy * length + ux * w);
        g.lineTo(a.x + ux * length + uy * w, a.y + uy * length - ux * w); g.lineTo(a.x + uy * w, a.y - ux * w); g.closePath();
      };
      g.fillStyle = 'rgba(255,90,60,.16)'; quad(len * ART); g.fill();
      g.fillStyle = 'rgba(255,90,60,.3)'; quad(len * ART * k); g.fill();
      g.strokeStyle = DANGER; g.lineWidth = 1; quad(len * ART); g.stroke();
      continue;
    }
    if (!wind) continue;
    const zone = enemyZone(attack, at, dir)!, c = toScreen(zone), r = zone.r * ART;
    disc(g, c.x, c.y, r, 'rgba(255,90,60,.17)');
    disc(g, c.x, c.y, Math.max(1, r * k), `rgba(255,90,60,${0.18 + 0.22 * k})`);
    const edge = k > 0.75 && Math.floor(now / 60) % 2 ? '#fff3da' : DANGER;
    ring(g, c.x, c.y, r, edge, 1);
    if (attack.kind === 'bite') outlines.push(() => { g.globalAlpha = 0.75; ring(g, c.x, c.y, r, edge, 1); g.globalAlpha = 1; });
  }
  return () => outlines.forEach(o => o());
}

/** La franja que hiere la estocada va en el suelo, bajo los personajes, para no taparlos. */
function thrustBand(g: CanvasRenderingContext2D, game: Game, me: Pos, cx: number, cy: number) {
  const sw = game.s.player.swing, w = game.weapon;
  if (!sw || w.kind !== 'thrust' || sw.age >= w.time) return;
  const len = game.reachClear(game.s.player, sw.angle, thrustLength(w.reach, sw.age / w.time)) * ART;
  if (len < 2) return;
  const px = me.x * ART - cx, py = me.y * ART - cy - 3, tx = px + Math.cos(sw.angle) * len, ty = py + Math.sin(sw.angle) * len;
  const half = w.width * ART;
  line(g, px, py, tx, ty, 'rgba(134,243,230,.3)', Math.round(half * 2) + 1);
  disc(g, tx, ty, half, 'rgba(134,243,230,.3)');
}

/** La estocada y el golpe pesado se dibujan a partir del estado del motor, con su misma geometría. */
function weaponArea(g: CanvasRenderingContext2D, game: Game, me: Pos, cx: number, cy: number) {
  const sw = game.s.player.swing, w = game.weapon;
  if (!sw) return;
  const ux = Math.cos(sw.angle), uy = Math.sin(sw.angle);
  const px = me.x * ART - cx, py = me.y * ART - cy - 3;
  if (w.kind === 'thrust' && sw.age < w.time) {
    const len = game.reachClear(game.s.player, sw.angle, thrustLength(w.reach, sw.age / w.time)) * ART;
    if (len < 2) return;
    const half = w.width * ART, hand = Math.min(8, len);
    let ox = px + ux * hand, oy = py + uy * hand;
    for (let i = 1; i <= 14; i++) { // el cable sale de la mano y ondula dentro de la franja que hiere
      const k = i / 14, d = hand + (len - hand) * k, wave = Math.sin(k * 9 - sw.age * 40) * (half - 1) * (1 - k) * side(sw);
      const nx = px + ux * d - uy * wave, ny = py + uy * d + ux * wave;
      line(g, ox, oy, nx, ny, '#160d10', 4); line(g, ox, oy, nx, ny, '#4796a0', 2); ox = nx; oy = ny;
    }
    const tx = px + ux * len, ty = py + uy * len;
    g.fillStyle = '#160d10'; g.fillRect(Math.round(tx) - 4, Math.round(ty) - 4, 8, 8);
    g.fillStyle = '#86f3e6'; g.fillRect(Math.round(tx) - 3, Math.round(ty) - 3, 6, 6);
    g.fillStyle = '#fbd34a'; g.fillRect(Math.round(tx + ux * 2) - 1, Math.round(ty + uy * 2) - 1, 3, 3);
    g.fillStyle = '#fff3da'; g.fillRect(Math.round(tx) - 2, Math.round(ty) - 3, 2, 1);
  }
  if (w.kind === 'slam') {
    if (sw.age < w.windup) { // dónde va a caer
      const d = game.reachClear(game.s.player, sw.angle, w.offset) * ART, x = px + ux * d, y = py + uy * d;
      for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; ring(g, x, y, w.radius * ART, 'rgba(251,211,74,.7)', 1, a, a + 0.2); }
    } else if (sw.at && sw.age < w.windup + w.time) {
      const x = sw.at.x * ART - cx, y = sw.at.y * ART - cy - 3, r = slamRadius(w.radius, (sw.age - w.windup) / w.time) * ART;
      disc(g, x, y, r, 'rgba(247,146,45,.35)'); ring(g, x, y, r, '#f7922d', 3); ring(g, x, y, r - 3, '#fff3da', 1);
    }
  }
}
const side = (sw: { side: number }) => sw.side;

/** La infección crece como un hongo: manchas que laten, unidas por filamentos, con esporas. */
function infection(g: CanvasRenderingContext2D, game: Game, x0: number, y0: number, cx: number, cy: number, now: number, viewW: number, viewH: number) {
  const s = game.s, has = (x: number, y: number) => s.seen[y * s.w + x] && s.hazard[y * s.w + x];
  const tiles: { x: number; y: number; px: number; py: number }[] = [];
  for (let y = y0; y < Math.min(s.h, y0 + viewH + 2); y++) for (let x = x0; x < Math.min(s.w, x0 + viewW + 2); x++)
    if (has(x, y)) tiles.push({ x, y, px: x * ART - cx + 8, py: y * ART - cy + 8 });
  const layers: [number, string][] = [[1.6, '#4a1740'], [0, '#8c2468'], [-2.5, '#c93a86']];
  for (const [grow, color] of layers) for (const t of tiles) {
    for (let i = 0; i < 4; i++) {
      const wob = Math.sin(now / 420 + noise(t.x, t.y, i) * 9);
      disc(g, t.px + (noise(t.x, t.y, i + 3) - 0.5) * 10, t.py + (noise(t.y, t.x, i + 3) - 0.5) * 10, 3.4 + noise(t.x, t.y, i + 9) * 2.6 + grow + wob * 0.7, color, 0.8);
    }
    for (const [dx, dy] of [[1, 0], [0, 1]]) if (has(t.x + dx, t.y + dy)) line(g, t.px, t.py, t.px + dx * ART, t.py + dy * ART, color, Math.max(1, 5 + Math.round(grow)));
  }
  for (const t of tiles) {
    for (let i = 0; i < 3; i++) { // filamentos
      const a = noise(t.x, t.y, i + 20) * 6.28, len = 7 + noise(t.x, t.y, i + 21) * 5, sway = Math.sin(now / 600 + i + t.x) * 2;
      const mx = t.px + Math.cos(a) * len * 0.6, my = t.py + Math.sin(a) * len * 0.5;
      line(g, t.px, t.py, mx, my, '#c93a86'); line(g, mx, my, t.px + Math.cos(a) * len + sway, t.py + Math.sin(a) * len * 0.8, '#8c2468');
    }
    const pop = (now / 900 + noise(t.x, t.y, 30)) % 1; // espora que sube
    disc(g, t.px + (noise(t.x, t.y, 31) - 0.5) * 8, t.py + 2 - pop * 9, 1, `rgba(255,190,222,${1 - pop})`);
    disc(g, t.px - 3, t.py - 2, 1, '#ffbede');
  }
}

export function draw(canvas: HTMLCanvasElement, game: Game, now: number, alpha: number, moving: boolean, touch = false): View {
  const s = game.s, p = s.player;
  const { w: VIEW_W, h: VIEW_H } = viewSize(), BW = (VIEW_W + 1) * ART, BH = (VIEW_H + 1) * ART;
  if (canvas.width !== VIEW_W * TILE || canvas.height !== VIEW_H * TILE) { canvas.width = VIEW_W * TILE; canvas.height = VIEW_H * TILE; }
  if (!buffer || buffer.width !== BW || buffer.height !== BH) { buffer = makeCanvas(BW, BH); light = makeCanvas(BW, BH); }
  fog ??= makeCanvas(s.w, s.h);
  const g = buffer.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  const me = lerp('p', p, alpha);
  const camX = Math.max(0, Math.min(s.w - VIEW_W, me.x - VIEW_W / 2));
  const camY = Math.max(0, Math.min(s.h - VIEW_H, me.y - VIEW_H / 2));
  const shake = fx.offset(now);
  const exactX = camX * ART + shake.x, exactY = camY * ART + shake.y;
  const cx = Math.floor(exactX), cy = Math.floor(exactY);
  const x0 = Math.max(0, Math.floor(cx / ART)), y0 = Math.max(0, Math.floor(cy / ART));
  g.fillStyle = '#120b0c'; g.fillRect(0, 0, BW, BH);
  g.drawImage(look.scenery(s), -cx, -cy);
  for (let y = y0; y < Math.min(s.h, y0 + VIEW_H + 2); y++) for (let x = x0; x < Math.min(s.w, x0 + VIEW_W + 2); x++)
    for (const led of look.lights(s, x, y, now)) { g.fillStyle = led.color; g.fillRect(led.x - cx, led.y - cy, 2, 1); }
  infection(g, game, x0, y0, cx, cy, now, VIEW_W, VIEW_H);

  if (s.stairs && s.seen[s.stairs.y * s.w + s.stairs.x]) { // trampilla abierta al siguiente nivel
    const px = s.stairs.x * ART - cx, py = s.stairs.y * ART - cy;
    g.fillStyle = '#160d10'; g.fillRect(px + 1, py + 1, 14, 14);
    for (let i = 0; i < 4; i++) { g.fillStyle = ['#8b6a52', '#6d5040', '#4f392e', '#35251f'][i]; g.fillRect(px + 3, py + 3 + i * 3, 10 - i, 2); }
    ring(g, px + 8, py + 8, 10 + Math.sin(now / 300) * 1.5, '#fbd34a');
  }

  const shadow = (x: number, y: number, r: number) => disc(g, x, y, r, 'rgba(18,9,6,.38)', 0.42);
  /** Dibuja apoyado en el suelo (base en y), mirando a un lado u otro. */
  const stand = (img: HTMLCanvasElement, x: number, y: number, facing = 1, sx = 1, sy = 1) => {
    g.save(); g.translate(Math.round(x), Math.round(y)); g.scale(facing * sx, sy);
    g.drawImage(img, -Math.floor(img.width / 2), -img.height); g.restore();
  };
  if (!fx.reducedMotion()) for (let y = y0; y < Math.min(s.h, y0 + VIEW_H + 3); y++) for (let x = x0; x < Math.min(s.w, x0 + VIEW_W + 2); x++) look.ambient(g, s, x, y, now, cx, cy);
  const where = (uid: number, at: Pos) => lerp(`e${uid}`, at, alpha);
  coverage(g, game, cx, cy, now, where, fx.reducedMotion());
  const warnings = telegraphs(g, game, cx, cy, now, alpha);
  lobMarks(g, game, cx, cy, now);
  cloudGround(g, game, cx, cy, now, where);
  legacyGround(g, game, cx, cy, now, where);
  orchGround(g, game, cx, cy, now, where);
  alarm(g, game, cx, cy, now, fx.reducedMotion());
  const wires = cables(g, game, cx, cy, now, (uid, at) => lerp(`e${uid}`, at, alpha));
  thrustBand(g, game, me, cx, cy);
  pulses(g, game, cx, cy);
  dashTrail(g, game, me, cx, cy);
  echo(g, game, cx, cy, now);
  const bodies: { y: number; draw: () => void }[] = [];
  for (const o of s.items) if (canSee(s, o)) {
    const x = o.x * ART - cx, y = o.y * ART - cy;
    bodies.push({ y: y - 4, draw: () => {
      shadow(x, y + 6, 5);
      const bob = Math.round(Math.sin(now / 300 + o.x * 3) * 1.5);
      stand(sprite(game.itemDef(o.def).sprite, Math.floor(now / 400)), x, y + 5 + bob);
      if ((now / 700 + o.x * 0.37) % 1 < 0.18) { g.fillStyle = '#fff3da'; g.fillRect(Math.round(x) + 5, Math.round(y) - 8 + bob, 1, 3); g.fillRect(Math.round(x) + 4, Math.round(y) - 7 + bob, 3, 1); }
    } });
  }
  for (const c of s.chests ?? []) if (canSee(s, c)) {
    const x = c.x * ART - cx, y = c.y * ART - cy;
    bodies.push({ y: y - 4, draw: () => {
      shadow(x, y + 6, 7);
      stand(sprite(c.open ? 'chest_open' : 'chest'), x, y + 7);
      if (!c.open) ring(g, x, y, 10 + Math.sin(now / 320 + c.x) * 1.2, 'rgba(251,211,74,.55)');
    } });
  }
  const coffee = game.coffee;
  if (coffee && canSee(s, coffee)) {
    const x = coffee.x * ART - cx, y = coffee.y * ART - cy, used = !!coffee.door.done;
    bodies.push({ y: y - 3, draw: () => {
      shadow(x, y + 7, 8);
      if (!used) disc(g, x, y + 5, 12, 'rgba(217,160,102,.16)', 0.5);
      stand(sprite('coffeemachine', used ? 2 : Math.floor(now / 450) % 2), x, y + 8);
      if (game.nearCoffee) ring(g, x, y + 4, 14, '#d9a066');
    } });
  }
  const terminal = game.terminal;
  if (terminal && canSee(s, terminal)) {
    const x = terminal.x * ART - cx, y = terminal.y * ART - cy, used = !!terminal.door.done;
    bodies.push({ y: y - 3, draw: () => {
      shadow(x, y + 7, 8);
      if (!used) disc(g, x, y + 5, 12, 'rgba(168,236,90,.14)', 0.5);
      stand(sprite('terminal', used ? 2 : Math.floor(now / 500) % 2), x, y + 8);
      if (game.nearTerminal) ring(g, x, y + 4, 14, '#a8ec5a');
    } });
  }
  if (s.shop && canSee(s, s.shop)) {
    const shop = s.shop, x = shop.x * ART - cx, y = shop.y * ART - cy;
    bodies.push({ y: y - 3, draw: () => {
      shadow(x, y + 7, 9);
      disc(g, x, y + 5, 12, 'rgba(134,243,230,.12)', 0.5);
      stand(sprite('vending', Math.floor(now / 600)), x, y + 8);
      // Marca en el suelo mientras estás a distancia de comprar.
      if (game.nearShop) ring(g, x, y + 4, 14, '#86f3e6');
    } });
  }
  for (const o of s.loot ?? []) if (canSee(s, o)) {
    const x = o.x * ART - cx, y = o.y * ART - cy, rarity = o.gear.rarity;
    bodies.push({ y: y - 4, draw: () => {
      const color = RARITY_COLOR[rarity], bob = Math.round(Math.sin(now / 280 + o.x * 2) * 1.5);
      disc(g, x, y + 5, 8, rarity === 2 ? 'rgba(251,211,74,.28)' : rarity === 1 ? 'rgba(134,243,230,.25)' : 'rgba(217,207,180,.16)', 0.5);
      if (rarity > 0) ring(g, x, y, 9 + Math.sin(now / 250) * 1.2, color);
      if (rarity === 2) for (let i = 0; i < 4; i++) { const a = now / 700 + i * 1.571; line(g, x + Math.cos(a) * 10, y + Math.sin(a) * 10, x + Math.cos(a) * 14, y + Math.sin(a) * 14, color); }
      stand(sprite(gearSprite(game, o.gear)), x, y + 5 + bob);
    } });
  }
  // Dónde va a aparecer cada proceso de un incidente o de una terminal: una mira que se cierra mientras aún no se le puede tocar ni él a ti.
  for (const e of s.enemies) if (!e.copy && e.born && canSee(s, e)) {
    const x = e.x * ART - cx, y = e.y * ART - cy, left = e.born / INCIDENT_WARN, r = 7 + left * 14;
    ring(g, x, y + 5, r, '#ff5a3c', 1);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) line(g, x + dx * (r - 3), y + 5 + dy * (r - 3), x + dx * (r + 3), y + 5 + dy * (r + 3), '#fff3da', 1);
  }
  const gates = doors(g, game, theme.ui.rooms, cx, cy, now);
  bodies.push(...gates.bodies);
  /** Nombres de los élites y de las salas a la vista: se escriben al final, a resolución completa. */
  const tags: { x: number; y: number; text: string; color: string; size?: number; keep?: boolean }[] = [...gates.tags];
  for (const e of s.enemies) {
    if (!canSee(s, e)) continue;
    const d = game.enemyDef(e), at = lerp(`e${e.uid}`, e, alpha), x = at.x * ART - cx, y = at.y * ART - cy;
    if (d.behaviour === 'ambush' && !e.awake) { bodies.push({ y, draw: () => { shadow(x, y + 6, 5); stand(sprite(d.disguise ?? d.sprite), x, y + 5 + Math.round(Math.sin(now / 300 + Math.floor(at.x) * 3) * 1.5)); } }); continue; }
    if (e.orch || d.inert) { bodies.push({ y, draw: () => orchBody(g, game, e, x, y, now) }); continue; }
    if (e.boss) { bodies.push({ y, draw: () => legacyBody(g, game, e, x, y, now) }); continue; }
    if (e.down !== undefined) { bodies.push({ y: y - 2, draw: () => remains(g, game, e, x, y, now) }); continue; }
    bodies.push({ y, draw: () => {
      const boss = d.behaviour === 'boss', flying = d.behaviour === 'shooter';
      if (Math.abs(p.x - e.x) > 0.2) facings.set(e.uid, p.x > e.x ? 1 : -1);
      const t = now + e.uid * 137, frame = e.awake ? Math.floor(t / (boss ? 300 : 150)) : 0;
      const hover = flying ? 4 + Math.sin(t / 220) * 2 : 0;
      const act = e.act, winding = act?.phase === 'wind';
      const charge = winding ? Math.min(1, act.age / (act.kind === 'shot' ? d.shot!.windup : act.kind === 'lob' ? d.lob!.windup : d.melee.windup)) : 0;
      // Lo que crece se dibuja tan grande como el cuerpo que se puede golpear.
      const grown = game.scale(e), tall = Math.round((grown - 1) * 16);
      // Al preparar un golpe se agacha y tiembla; al embestir se estira.
      const breathe = winding ? 1 - charge * 0.18 : act?.phase === 'strike' ? 0.82 : 1 + Math.sin(t / (e.awake ? 90 : 420)) * 0.05;
      const tremble = winding && !fx.reducedMotion() ? Math.round(Math.sin(now / 18) * charge) : 0;
      const lean = winding && act.kind === 'melee' ? -charge * 3 : act?.phase === 'strike' ? 3 : 0;
      shadow(x, y + 6, boss ? 11 : 6 * grown);
      if (e.elite) elite.under(g, e, x, y - hover, now);
      const img = sprite(d.sprite, frames(d.sprite) > 1 ? frame : 0, e.flash > 0 || (charge > 0.8 && Math.floor(now / 50) % 2 === 0));
      const bx = x + tremble + (act?.dx ?? 0) * lean, by = y + 7 - hover + (act?.dy ?? 0) * lean, side = look.facing.includes(d.sprite) ? facings.get(e.uid) ?? 1 : 1;
      const swell = swellOf(game, e);
      const body = (dx: number, dy: number) => stand(img, bx + dx, by + dy, side, (2 - breathe) * grown * swell, breathe * grown * swell);
      if (e.elite) {
        const before = previous.get(`e${e.uid}`) ?? e;
        elite.ghosts(g, e, x, y - hover, now, { x: e.x - before.x, y: e.y - before.y }, body);
      }
      // Una copia que está saliendo parpadea y se va haciendo sólida: aún no se la puede tocar.
      if (e.born) g.globalAlpha = (Math.floor(now / 45) % 2 ? 0.35 : 0.65) * Math.max(0, 1 - e.born / COPY_BORN) + 0.15;
      // Mientras la réplica prepara su carrera se vuelve inestable.
      if (e.echo?.phase === 'warn') g.globalAlpha = Math.floor(now / 55) % 2 ? 0.4 : 0.85;
      body(0, 0);
      g.globalAlpha = 1;
      shieldArc(g, game, e, x, y - hover, now);
      if (e.copy) for (let i = 0; i < 3; i++) { // interferencias: se nota que es una copia
        g.fillStyle = 'rgba(168,236,90,.55)'; g.fillRect(Math.round(x) - 7 + ((i * 5) % 4), Math.round(y - hover - 6 + i * 4 + (now / 90) % 4), 13, 1);
      }
      if (e.elite) {
        elite.over(g, e, x, y - hover, now);
        tags.push({ x, y: y - 24 - hover - tall, text: game.enemyName(e), color: elite.eliteColor(e.elite) });
      }
      if (winding) { // signo de aviso sobre la cabeza
        const top = Math.round(y - (boss ? 30 : 21) - hover) - tall, left = Math.round(x) - 1;
        g.fillStyle = '#160d10'; g.fillRect(left - 1, top - 1, 4, 9); g.fillStyle = DANGER; g.fillRect(left, top, 2, 4); g.fillRect(left, top + 5, 2, 2);
      }
      // Antes de lanzar, voltea el carrete sobre la cabeza.
      if (act?.kind === 'lob') {
        const spin = now / (90 - 55 * charge), rx = x + Math.cos(spin) * 7, ry = y - 17 - Math.abs(Math.sin(spin)) * 3;
        line(g, x, y - 7, rx, ry, '#54301f', 1); stand(sprite('reel'), rx, ry + 5);
      }
      // Al quedarse sin pareja va acelerado: chispas.
      if (e.solo && e.awake) for (let i = 0; i < 3; i++) {
        const a = now / 70 + i * 2.1;
        line(g, x + Math.cos(a) * 6, y - 4 + Math.sin(a) * 5, x + Math.cos(a) * 11, y - 4 + Math.sin(a) * 9, i % 2 ? '#fff3da' : '#fbd34a');
      }
      // Aviso antes de disparar: el ojo se carga
      if (act?.kind === 'shot') ring(g, x, y - 5 - hover, 3 + (1 - charge) * 9, DANGER);
      if (boss && e.awake && e.special < 0.8) ring(g, x, y - 4, 10 + e.special * 28, Math.floor(now / 80) % 2 ? '#f2599f' : '#fbd34a', 2);
      // Los élites enseñan siempre su vida, con una barra más ancha; el Cifrado, además, su escudo.
      if (e.hp < e.maxHp || e.elite) {
        const w = boss ? 24 : e.elite ? 18 : 12, top = Math.round(y - (boss ? 22 : e.elite ? 17 : 15) - hover) - tall, left = Math.round(x - w / 2);
        g.fillStyle = '#160d10'; g.fillRect(left - 1, top - 1, w + 2, 4);
        g.fillStyle = '#e4533f'; g.fillRect(left, top, Math.ceil(w * (e.hp / e.maxHp)), 2);
        if (e.guard) {
          g.fillStyle = '#160d10'; g.fillRect(left - 1, top - 4, w + 2, 3);
          g.fillStyle = elite.ELITE_COLOR.cipher; g.fillRect(left, top - 3, Math.ceil(w * Math.min(1, e.guard / (e.maxHp * CIPHER_GUARD))), 2);
        }
      }
    } });
  }
  const px = me.x * ART - cx, py = me.y * ART - cy;
  const facing = fx.attack.age < 0.35 ? (Math.cos(fx.attack.angle) < -0.1 ? -1 : 1) : p.dirX < -0.1 ? -1 : 1;
  if (game.dashing) ghosts.push({ x: me.x, y: me.y, at: now });
  ghosts = ghosts.filter(gh => now - gh.at < 160).slice(-8);
  bodies.push({ y: py, draw: () => {
    ghosts.forEach((gh, i) => {
      if (i % 2) return;
      g.globalAlpha = 0.3 * (1 - (now - gh.at) / 160);
      stand(sprite(game.cls.sprite, 1, true), gh.x * ART - cx, gh.y * ART - cy + 7, facing);
    });
    g.globalAlpha = 1;
    // Al atacar, el cuerpo se lanza hacia delante (o retrocede si dispara)
    const push = fx.attack.age < 0.16 ? Math.sin((fx.attack.age / 0.16) * Math.PI) * (p.cls === 'pentester' ? -2 : 4) : 0;
    const bx = px + Math.cos(fx.attack.angle) * push, by = py + Math.sin(fx.attack.angle) * push;
    const frame = moving ? [1, 0, 2, 0][Math.floor(now / 100) % 4] : 0;
    const bob = moving ? (Math.floor(now / 100) % 2 ? 1 : 0) : Math.sin(now / 450) > 0.5 ? 1 : 0;
    const behind = fx.attack.age < 0.5 && Math.sin(fx.attack.angle) < -0.4;
    const dash = game.dashing;
    shadow(px, py + 6, 6);
    // En su último segundo parpadea para avisar de que se apaga.
    const shieldUp = game.firewall && (p.shieldTurns > 1 || !!(Math.floor(now / 100) % 2));
    if (shieldUp) firewall(g, px, py - 3, now, false);
    if (p.boost && game.effect('failover') >= 0) { // failover activo: aura que se apaga con él
      for (let i = 0; i < 3; i++) {
        const k = (now / 500 + i / 3) % 1;
        ring(g, px, py + 5 - k * 14, 9 - k * 4, `rgba(251,211,74,${0.9 * (1 - k) * Math.min(1, p.boost)})`);
      }
    }
    g.globalAlpha = dash ? 0.65 : p.invuln > 0 && Math.floor(now / 80) % 2 ? 0.35 : 1;
    if (behind) fx.weapon(g, game, bx, by - 3, facing);
    stand(sprite(game.cls.sprite, frame), bx, by + 7 - bob, facing, dash ? 1.22 : 1, dash ? 0.8 : 1);
    if (!behind) fx.weapon(g, game, bx, by - 3 - bob, facing);
    g.globalAlpha = 1;
    if (shieldUp) firewall(g, px, py - 3, now, true);
  } });
  bodies.sort((a, b) => a.y - b.y).forEach(b => b.draw());
  warnings();
  wires();
  legacyAir(g, game, cx, cy, now, where);
  orchAir(g, game, cx, cy, now, where);
  weaponArea(g, game, me, cx, cy);

  for (const b of s.projectiles) {
    const at = lerp(`b${b.uid}`, b, alpha), x = at.x * ART - cx, y = at.y * ART - cy - 3; // misma altura que el arco y los cuerpos
    const speed = Math.hypot(b.vx, b.vy) || 1, ux = b.vx / speed, uy = b.vy / speed;
    const [outer, mid] = !b.friendly ? ['#8c2468', '#f2599f'] : b.pierce ? ['#a9561b', '#fbd34a'] : ['#4e8f2e', '#a8ec5a'];
    const r = radiusOf(b) * ART - 1; // el borde dibujado (r + 1) es el que impacta
    shadow(x, y + 9, r);
    if (b.look === 'ad') { // una ventana de anuncio: su marco cubre lo mismo que impacta
      const h = Math.round(r) + 1, X = Math.round(x), Y = Math.round(y);
      for (let i = 3; i >= 1; i--) { g.fillStyle = 'rgba(242,89,159,.45)'; g.fillRect(Math.round(x - ux * i * 5) - 1, Math.round(y - uy * i * 5) - 1, 3, 3); }
      g.fillStyle = '#160d10'; g.fillRect(X - h, Y - h, h * 2, h * 2);
      g.fillStyle = Math.floor(now / 120 + b.uid) % 2 ? '#fbd34a' : '#f2599f'; g.fillRect(X - h + 1, Y - h + 1, h * 2 - 2, h * 2 - 2);
      g.fillStyle = '#e4533f'; g.fillRect(X - h + 1, Y - h + 1, h * 2 - 2, 2); g.fillStyle = '#fff3da'; g.fillRect(X + h - 3, Y - h + 1, 2, 2);
      continue;
    }
    if (b.look === 'paper') { paper(g, x, y, Math.round(r) + 1, now, b.uid); continue; }
    for (let i = 4; i >= 1; i--) disc(g, x - ux * i * (b.pierce ? 5 : 3), y - uy * i * (b.pierce ? 5 : 3), Math.max(0.6, r - i * 0.6), outer);
    disc(g, x, y, r + 1, outer); disc(g, x, y, r, mid); disc(g, x, y, Math.max(0, r - 1.8), '#fff3da');
  }
  lobsInFlight(g, game, cx, cy);
  fx.render(g, cx, cy, px, py - 3);

  // Niebla suave: un píxel por casilla, ampliado con suavizado
  const f = fog.getContext('2d')!, mask = f.createImageData(s.w, s.h);
  for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
    const i = y * s.w + x, near = Math.abs(x - p.x) < 10 && Math.abs(y - p.y) < 9;
    mask.data.set([18, 11, 12, !s.seen[i] ? 255 : near && canSee(s, { x, y }) ? 0 : 150], i * 4);
  }
  f.putImageData(mask, 0, 0);
  g.imageSmoothingEnabled = true;
  g.drawImage(fog, -cx, -cy, s.w * ART, s.h * ART);
  g.imageSmoothingEnabled = false;
  // Luz de linterna con un leve parpadeo; el color lo pone el ambiente
  const l = light.getContext('2d')!, flicker = fx.reducedMotion() ? 0 : Math.sin(now / 130) * 2 + Math.sin(now / 47);
  l.clearRect(0, 0, BW, BH);
  const dark = l.createRadialGradient(px, py - 4, 26, px, py - 4, 140 + flicker);
  const mood = look.mood(s);
  dark.addColorStop(0, mood.near); dark.addColorStop(0.35, mood.mid); dark.addColorStop(1, mood.far);
  l.fillStyle = dark; l.fillRect(0, 0, BW, BH);
  g.drawImage(light, 0, 0);
  overFog(g, game, cx, cy, now, VIEW_W * ART, VIEW_H * ART);
  scanned(g, game, cx, cy, now, VIEW_W, VIEW_H);
  tags.push(...drawCues(g, game, cx, cy, now, fx.reducedMotion(), touch));
  const tint = fx.damageTint();
  if (tint > 0) {
    const v = g.createRadialGradient(BW / 2, BH / 2, 60, BW / 2, BH / 2, 190);
    v.addColorStop(0, 'rgba(228,60,40,0)'); v.addColorStop(1, `rgba(228,60,40,${tint})`);
    g.fillStyle = v; g.fillRect(0, 0, BW, BH);
  }

  const out = canvas.getContext('2d')!;
  out.imageSmoothingEnabled = false;
  out.drawImage(buffer, -Math.round((exactX - cx) * SCALE), -Math.round((exactY - cy) * SCALE), BW * SCALE, BH * SCALE);
  // Textos a resolución completa para que se lean
  out.textAlign = 'center'; out.textBaseline = 'middle'; out.lineJoin = 'round';
  out.font = `700 17px 'Pixelify Sans', monospace`;
  const written: { x: number; y: number; w: number }[] = [];
  for (const t of tags.sort((a, b) => b.y - a.y)) {
    out.font = `700 ${t.size ?? 17}px 'Pixelify Sans', monospace`;
    const w = out.measureText(t.text).width;
    let x = (t.x + cx - exactX) * SCALE, y = (t.y + cy - exactY) * SCALE;
    // La pista de la salida no se corta en el borde mientras la escalera esté en pantalla.
    if (t.keep && x > 0 && x < canvas.width && y > -TILE && y < canvas.height) {
      x = Math.max(w / 2 + 6, Math.min(canvas.width - w / 2 - 6, x)); y = Math.max(12, y);
    }
    // Si dos élites se juntan, el nombre de arriba sube para no montarse.
    for (let moved = true; moved;) {
      moved = false;
      for (const o of written) if (Math.abs(o.x - x) < (o.w + w) / 2 + 4 && Math.abs(o.y - y) < 17) { y = o.y - 18; moved = true; }
    }
    written.push({ x, y, w });
    out.lineWidth = t.size ? 4 : 5; out.strokeStyle = '#160d10'; out.strokeText(t.text, x, y);
    out.fillStyle = t.color; out.fillText(t.text, x, y);
  }
  for (const t of fx.labels) {
    const k = t.age / t.life, size = 22 * t.size * (k < 0.12 ? 0.7 + k * 4 : 1);
    const x = (t.x - exactX) * SCALE, y = (t.y - exactY) * SCALE - Math.min(1, k * 2) * 18;
    out.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1;
    out.font = `700 ${Math.round(size)}px 'Pixelify Sans', monospace`;
    out.lineWidth = 6; out.strokeStyle = '#160d10'; out.strokeText(t.text, x, y);
    out.fillStyle = t.color; out.fillText(t.text, x, y);
  }
  out.globalAlpha = 1;
  // Acto 4, throttling: un velo de calor naranja en los bordes que pulsa mientras dura.
  if ((game.s.throttle ?? 0) > 0) {
    const pulse = 0.55 + 0.25 * Math.sin(now / 120), w = canvas.width, h = canvas.height;
    const veil = out.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75);
    veil.addColorStop(0, 'rgba(255,90,30,0)'); veil.addColorStop(1, `rgba(255,70,20,${(0.5 * pulse).toFixed(3)})`);
    out.fillStyle = veil; out.fillRect(0, 0, w, h);
  }
  return { camX, camY };
}
