/** Acto 5, «Shadow IT»: pisos, enemigos propios y jefe. */
import { describe, expect, it } from 'vitest';
import { DT, Game, IDLE } from '../src/engine/game';
import { campaignOf } from '../src/engine/meta';
import { emptySave } from '../src/engine/save';
import { sysadmin } from '../src/themes/sysadmin';
import { sprites } from '../src/themes/sysadmin/sprites';

const cls = sysadmin.classes[0];
const act = sysadmin.acts!.find(a => a.id === 5)!;
function casa(floor = 1, seed = 5) {
  const g = Game.create(sysadmin, cls.id, seed, undefined, { ...campaignOf(sysadmin, cls, emptySave().profile), act: 5, routes: true });
  g.s.offer = null; delete g.s.picks;
  for (let f = 2; f <= floor; f++) { g.s.floor = f; g.buildFloor(); }
  Object.assign(g.s.player, { hp: 999, maxHp: 999 });
  return g;
}

describe('acto 5 (Shadow IT)', () => {
  it('tiene 4 pisos, ambientes propios y a El Cuñado de jefe', () => {
    expect(act.floors.map(f => f.id)).toEqual(['salon', 'teletrabajo', 'trastero', 'cuadro']);
    expect(act.bossId).toBe('cunado');
  });
  it('cada piso presenta a su enemigo y no se rompe al simular', () => {
    for (const seed of [3, 7, 11, 21, 40]) for (let floor = 1; floor <= 4; floor++) {
      const g = casa(floor, seed);
      expect(g.s.enemies.some(e => e.def === act.floors[floor - 1].signature.id), `semilla ${seed}, piso ${floor}`).toBe(true);
      for (let i = 0; i < 6 / DT; i++) g.step({ ...IDLE });
      g.fx.length = 0;
      expect(g.s.status).toBe('playing');
    }
  });
  it('todo lo que usa existe y tiene sprite; lo propio no sale en la clásica', () => {
    for (const id of [...act.floors.flatMap(f => f.pool), ...Object.values(act.eventFoes)]) {
      const d = sysadmin.enemies.find(e => e.id === id)!;
      expect(sprites[d.sprite], id).toBeDefined();
    }
    for (const id of ['repetidor', 'altavoz', 'aspirador', 'tablet', 'cunado']) expect(sysadmin.enemies.find(e => e.id === id)?.actOnly).toBe(true);
  });
  it('se gana al vencer al jefe', () => {
    const g = casa(4), boss = g.s.enemies.find(e => e.def === 'cunado')!;
    Object.assign(boss, { awake: true, born: 0 });
    (g as any).strike(boss, 99999, true);
    expect(g.s.status).toBe('won');
  });
});
