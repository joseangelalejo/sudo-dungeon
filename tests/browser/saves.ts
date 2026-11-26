/** Situaciones de partida creadas con el propio motor. */
import { Game } from '../../src/engine/game';
import { reveal } from '../../src/engine/fov';
import { FLOOR, WALL } from '../../src/engine/map';
import { emptySave, type SaveData } from '../../src/engine/save';
import { sysadmin } from '../../src/themes/sysadmin';

export function saveWith(change: (g: Game) => void, floor = 1, seed = 21): SaveData {
  const g = Game.create(sysadmin, 'sysadmin', seed);
  if (floor > 1) { g.s.floor = floor; g.buildFloor(); }
  change(g);
  return { ...emptySave(), updatedAt: 1, run: g.s };
}
/** Un piso entero abierto y sin nada que ataque. */
export function open(g: Game) {
  const s = g.s;
  s.tiles = s.tiles.map((_, i) => { const x = i % s.w, y = Math.floor(i / s.w); return x && y && x < s.w - 1 && y < s.h - 1 ? FLOOR : WALL; });
  s.hazard.fill(0); s.enemies = []; s.items = []; s.chests = []; s.loot = []; s.shop = null; s.stairs = null;
}
export function at(g: Game, x: number, y: number) {
  Object.assign(g.s.player, { x, y, hp: 999, maxHp: 999, history: [] });
  g.s.seen.fill(0); reveal(g.s);
}
