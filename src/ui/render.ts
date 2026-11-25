import { canSee } from '../engine/fov';
import { MELEE_REACH, TICK_RATE, type Game } from '../engine/game';
import { WALL } from '../engine/map';
import type { Pos } from '../engine/types';
import { palette, sprites } from '../themes/sysadmin/sprites';

export const TILE = 36, VIEW_W = 17, VIEW_H = 13;
const cache = new Map<string, HTMLCanvasElement>();
export function sprite(name: string): HTMLCanvasElement {
  let c = cache.get(name);
  if (!c) {
    c = document.createElement('canvas'); c.width = c.height = 12;
    const g = c.getContext('2d')!;
    sprites[name].forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== '.') { g.fillStyle = palette[ch]; g.fillRect(x, y, 1, 1); } }));
    cache.set(name, c);
  }
  return c;
}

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

export interface View { camX: number; camY: number }
export function draw(canvas: HTMLCanvasElement, game: Game, now: number, alpha: number, moving: boolean): View {
  const ctx = canvas.getContext('2d')!, s = game.s, p = s.player;
  const me = lerp('p', p, alpha);
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#05080b'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  const camX = Math.max(0, Math.min(s.w - VIEW_W, me.x - VIEW_W / 2));
  const camY = Math.max(0, Math.min(s.h - VIEW_H, me.y - VIEW_H / 2));
  const sx = (x: number) => Math.round((x - camX) * TILE), sy = (y: number) => Math.round((y - camY) * TILE);
  const put = (name: string, x: number, y: number, size = TILE, bob = 0) =>
    ctx.drawImage(sprite(name), sx(x) - size / 2, sy(y) - size / 2 - bob, size, size);
  const pulse = 0.35 + Math.sin(now / 260) * 0.12;
  const x0 = Math.floor(camX), y0 = Math.floor(camY);
  for (let y = y0; y <= Math.min(s.h - 1, y0 + VIEW_H); y++) for (let x = x0; x <= Math.min(s.w - 1, x0 + VIEW_W); x++) {
    const i = y * s.w + x;
    if (!s.seen[i]) continue;
    const px = sx(x), py = sy(y), lit = canSee(s, { x, y });
    if (s.tiles[i] === WALL) {
      // Racks de servidores con LEDs
      ctx.fillStyle = '#1b2733'; ctx.fillRect(px, py, TILE, TILE);
      ctx.fillStyle = '#0e161e'; for (let r = 5; r < TILE; r += 10) ctx.fillRect(px + 3, py + r, TILE - 6, 4);
      if (lit && (x * 7 + y * 13) % 5 === 0) { ctx.fillStyle = Math.floor(now / 500 + x + y) % 2 ? '#39d98a' : '#1f8a58'; ctx.fillRect(px + TILE - 9, py + 6, 3, 3); }
    } else {
      ctx.fillStyle = (x + y) % 2 ? '#10161d' : '#121a22'; ctx.fillRect(px, py, TILE, TILE);
      if (s.hazard[i]) {
        ctx.fillStyle = `rgba(176,60,255,${pulse})`; ctx.fillRect(px, py, TILE, TILE);
        ctx.fillStyle = '#d9a6ff'; for (let k = 0; k < 4; k++) ctx.fillRect(px + ((x * 11 + k * 13) % 30) + 2, py + ((y * 17 + k * 7) % 30) + 2, 3, 3);
      }
    }
    if (!lit) { ctx.fillStyle = 'rgba(3,5,8,.62)'; ctx.fillRect(px, py, TILE, TILE); }
  }
  if (s.stairs && s.seen[s.stairs.y * s.w + s.stairs.x]) {
    const px = sx(s.stairs.x), py = sy(s.stairs.y);
    ctx.fillStyle = '#06251a'; ctx.fillRect(px + 3, py + 3, TILE - 6, TILE - 6);
    ctx.strokeStyle = '#39d98a'; ctx.lineWidth = 2; ctx.strokeRect(px + 3, py + 3, TILE - 6, TILE - 6);
    ctx.fillStyle = '#39d98a'; ctx.font = 'bold 22px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('>', px + TILE / 2, py + TILE / 2 + 1);
  }
  for (const o of s.items) if (canSee(s, o)) put(game.itemDef(o.def).sprite, o.x, o.y, TILE * 0.85, Math.sin(now / 300 + o.x) * 2);
  for (const e of s.enemies) {
    if (!canSee(s, e)) continue;
    const d = game.enemyDef(e), at = lerp(`e${e.uid}`, e, alpha);
    if (d.behaviour === 'ambush' && !e.awake) { put('backup', at.x, at.y, TILE * 0.85, Math.sin(now / 300 + Math.floor(at.x)) * 2); continue; }
    const size = d.behaviour === 'boss' ? TILE * 1.4 : TILE * 0.95;
    const bob = e.awake ? Math.abs(Math.sin(now / 110 + e.uid)) * 3 : 0;
    ctx.globalAlpha = e.flash > 0 ? 0.4 : 1;
    put(d.sprite, at.x, at.y, size, bob);
    ctx.globalAlpha = 1;
    if (e.hp < e.maxHp) {
      const left = sx(at.x) - size / 2 + 3, top = sy(at.y) - size / 2 - 5;
      ctx.fillStyle = '#000'; ctx.fillRect(left, top, size - 6, 4);
      ctx.fillStyle = '#ff4d5e'; ctx.fillRect(left, top, (size - 6) * (e.hp / e.maxHp), 4);
    }
  }
  const swing = game.swing;
  if (swing && s.ticks - swing.tick < TICK_RATE * 0.14) {
    const t = (s.ticks - swing.tick) / (TICK_RATE * 0.14);
    ctx.strokeStyle = `rgba(232,240,242,${1 - t})`; ctx.lineWidth = 6; ctx.beginPath();
    ctx.arc(sx(me.x), sy(me.y), TILE * MELEE_REACH * 0.8, swing.angle - 1.3, swing.angle - 1.3 + 2.6 * Math.min(1, t + 0.4)); ctx.stroke();
  }
  // Parpadeo mientras dura la invulnerabilidad.
  ctx.globalAlpha = p.invuln > 0 && Math.floor(now / 80) % 2 ? 0.35 : 1;
  put(game.cls.sprite, me.x, me.y, TILE * 0.95, moving ? Math.abs(Math.sin(now / 90)) * 3 : 0);
  ctx.globalAlpha = 1;
  if (p.shield) { ctx.strokeStyle = '#4ea8ff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(sx(me.x), sy(me.y), TILE * 0.6, 0, Math.PI * 2); ctx.stroke(); }
  for (const b of s.projectiles) {
    const at = lerp(`b${b.uid}`, b, alpha), r = b.pierce ? 6 : 4;
    ctx.fillStyle = b.friendly ? (b.pierce ? '#ffd166' : '#39d98a') : '#ff4d5e';
    ctx.fillRect(sx(at.x) - r, sy(at.y) - r, r * 2, r * 2);
    ctx.fillStyle = '#fff'; ctx.fillRect(sx(at.x) - 1, sy(at.y) - 1, 3, 3);
  }
  return { camX, camY };
}
