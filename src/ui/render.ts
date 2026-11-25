import { canSee } from '../engine/fov';
import type { Game } from '../engine/game';
import { WALL } from '../engine/map';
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

export function draw(canvas: HTMLCanvasElement, game: Game, now: number) {
  const ctx = canvas.getContext('2d')!, s = game.s, p = s.player;
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#05080b'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  const camX = Math.max(0, Math.min(s.w - VIEW_W, p.x - (VIEW_W >> 1)));
  const camY = Math.max(0, Math.min(s.h - VIEW_H, p.y - (VIEW_H >> 1)));
  const put = (name: string, x: number, y: number) => ctx.drawImage(sprite(name), (x - camX) * TILE, (y - camY) * TILE, TILE, TILE);
  const pulse = 0.35 + Math.sin(now / 260) * 0.12;
  for (let y = camY; y < camY + VIEW_H; y++) for (let x = camX; x < camX + VIEW_W; x++) {
    const i = y * s.w + x;
    if (!s.seen[i]) continue;
    const sx = (x - camX) * TILE, sy = (y - camY) * TILE, lit = canSee(s, { x, y });
    if (s.tiles[i] === WALL) {
      // Racks de servidores con LEDs
      ctx.fillStyle = '#1b2733'; ctx.fillRect(sx, sy, TILE, TILE);
      ctx.fillStyle = '#0e161e'; for (let r = 5; r < TILE; r += 10) ctx.fillRect(sx + 3, sy + r, TILE - 6, 4);
      if (lit && (x * 7 + y * 13) % 5 === 0) { ctx.fillStyle = Math.floor(now / 500 + x + y) % 2 ? '#39d98a' : '#1f8a58'; ctx.fillRect(sx + TILE - 9, sy + 6, 3, 3); }
    } else {
      ctx.fillStyle = (x + y) % 2 ? '#10161d' : '#121a22'; ctx.fillRect(sx, sy, TILE, TILE);
      if (s.hazard[i]) {
        ctx.fillStyle = `rgba(176,60,255,${pulse})`; ctx.fillRect(sx, sy, TILE, TILE);
        ctx.fillStyle = '#d9a6ff'; for (let k = 0; k < 4; k++) ctx.fillRect(sx + ((x * 11 + k * 13) % 30) + 2, sy + ((y * 17 + k * 7) % 30) + 2, 3, 3);
      }
    }
    if (!lit) { ctx.fillStyle = 'rgba(3,5,8,.62)'; ctx.fillRect(sx, sy, TILE, TILE); }
  }
  const inView = (x: number, y: number) => x >= camX && y >= camY && x < camX + VIEW_W && y < camY + VIEW_H;
  if (s.stairs && s.seen[s.stairs.y * s.w + s.stairs.x] && inView(s.stairs.x, s.stairs.y)) {
    const sx = (s.stairs.x - camX) * TILE, sy = (s.stairs.y - camY) * TILE;
    ctx.fillStyle = '#06251a'; ctx.fillRect(sx + 3, sy + 3, TILE - 6, TILE - 6);
    ctx.strokeStyle = '#39d98a'; ctx.lineWidth = 2; ctx.strokeRect(sx + 3, sy + 3, TILE - 6, TILE - 6);
    ctx.fillStyle = '#39d98a'; ctx.font = 'bold 22px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('>', sx + TILE / 2, sy + TILE / 2 + 1);
  }
  for (const o of s.items) if (inView(o.x, o.y) && canSee(s, o)) put(game.itemDef(o.def).sprite, o.x, o.y);
  for (const e of s.enemies) {
    if (!inView(e.x, e.y) || !canSee(s, e)) continue;
    const d = game.enemyDef(e);
    if (d.behaviour === 'ambush' && !e.awake) { put('backup', e.x, e.y); continue; }
    put(d.sprite, e.x, e.y);
    if (e.hp < e.maxHp) {
      const sx = (e.x - camX) * TILE, sy = (e.y - camY) * TILE;
      ctx.fillStyle = '#000'; ctx.fillRect(sx + 3, sy, TILE - 6, 4);
      ctx.fillStyle = '#ff4d5e'; ctx.fillRect(sx + 3, sy, (TILE - 6) * (e.hp / e.maxHp), 4);
    }
  }
  if (p.shield) { ctx.strokeStyle = '#4ea8ff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc((p.x - camX + 0.5) * TILE, (p.y - camY + 0.5) * TILE, TILE * 0.55, 0, Math.PI * 2); ctx.stroke(); }
  put(game.cls.sprite, p.x, p.y);
}
