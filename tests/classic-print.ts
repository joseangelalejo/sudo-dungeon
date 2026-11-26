/** Huella de partidas clásicas guionizadas: si cambia una sola regla o tirada de azar de la clásica, cambia. */
import { createHash } from 'node:crypto';
import { Game, IDLE } from '../src/engine/game';
import { sysadmin } from '../src/themes/sysadmin';

export function classicPrint(cls: string, arm: string, seed: number): string {
  const g = Game.create(sysadmin, cls, seed, arm), hash = createHash('sha256');
  for (let floor = 1; floor <= sysadmin.floors; floor++) {
    if (floor > 1) { g.s.floor = floor; g.buildFloor(); }
    g.s.player.hp = g.s.player.maxHp = 9999;
    hash.update(JSON.stringify(g.s));
    for (let t = 0; t < 1500 && g.s.status === 'playing'; t++) {
      // Va a por el enemigo más cercano atravesando paredes, para que haya combate de verdad.
      const p = g.s.player, e = [...g.s.enemies].sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
      if (e && t % 150 === 0) { p.x = e.x; p.y = e.y; }
      g.step({ ...IDLE, mx: Math.sin(t / 40) > 0 ? 1 : -1, my: Math.cos(t / 55) > 0 ? 1 : -1, attack: true, dodge: t % 90 === 0 });
      if (t % 100 === 0) { g.choose(0); g.skill(0); g.skill(1); g.use(0); g.equip(0); g.buy(0); }
      g.events.length = 0; g.fx.length = 0;
    }
    hash.update(JSON.stringify(g.s));
    if (g.s.status !== 'playing') break;
  }
  return hash.digest('hex').slice(0, 16);
}
export const CASES = sysadmin.classes.flatMap(c => c.weapons.flatMap(w => [7, 1234].map(seed => [c.id, w.id, seed] as const)));
