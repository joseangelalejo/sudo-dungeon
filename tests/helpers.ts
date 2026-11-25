import { Game, IDLE } from '../src/engine/game';
import { FLOOR, WALL } from '../src/engine/map';
import type { ClassId, Input } from '../src/engine/types';
import { sysadmin } from '../src/themes/sysadmin';

export const X = 10.5, Y = 10.5, DEG = Math.PI / 180;
/** Sala despejada, sin infección ni objetos, con el jugador en (X, Y). */
export function arena(cls: ClassId = 'sysadmin', arm?: string) {
  const g = Game.create(sysadmin, cls, 21, arm), s = g.s;
  s.tiles = s.tiles.map((_, i) => { const x = i % s.w, y = Math.floor(i / s.w); return x && y && x < s.w - 1 && y < s.h - 1 ? FLOOR : WALL; });
  s.hazard.fill(0); s.enemies = []; s.items = []; s.stairs = null;
  Object.assign(s.player, { x: X, y: Y, invuln: 0 });
  return g;
}
/** Enemigo a una distancia y un ángulo (0 = derecha) del jugador. Quieto, salvo que se pida lo contrario. */
export function dummy(g: Game, dist: number, deg = 0, id = 'bug', frozen = true) {
  g.spawn(id, { x: g.s.player.x + Math.cos(deg * DEG) * dist, y: g.s.player.y + Math.sin(deg * DEG) * dist });
  const e = g.s.enemies[g.s.enemies.length - 1];
  Object.assign(e, { awake: true, stun: frozen ? 999 : 0, cooldown: frozen ? 1 : 0, hp: 999, maxHp: 999 });
  return e;
}
export const wall = (g: Game, x: number, y: number) => { g.s.tiles[y * g.s.w + x] = WALL; };
export const run = (g: Game, n: number, input: Partial<Input> = {}) => { for (let i = 0; i < n; i++) g.step({ ...IDLE, ...input }); };
export const count = (g: Game, kind: string) => g.fx.filter(f => f.kind === kind).length;
