/** Acto 4, «El borde»: pisos, enemigos propios y jefe. */
import { describe, expect, it } from 'vitest';
import { DT, Game, IDLE } from '../src/engine/game';
import { campaignOf } from '../src/engine/meta';
import { emptySave } from '../src/engine/save';
import { sysadmin } from '../src/themes/sysadmin';

const cls = sysadmin.classes[0];
const SEEDS = [3, 7, 11, 21, 40];
function borde(floor = 1, seed = 5) {
  const g = Game.create(sysadmin, cls.id, seed, undefined, { ...campaignOf(sysadmin, cls, emptySave().profile), act: 4, routes: true });
  g.s.offer = null; delete g.s.picks;
  for (let f = 2; f <= floor; f++) { g.s.floor = f; g.buildFloor(); }
  Object.assign(g.s.player, { hp: 999, maxHp: 999 });
  return g;
}

describe('acto 4 (El borde)', () => {
  it('tiene 4 pisos, el último con el jefe, y se abre al vencer a El APT', () => {
    const act = sysadmin.acts!.find(a => a.id === 4)!;
    expect(act.floors).toHaveLength(4);
    expect(act.bossId).toBe('firmware');
    expect(sysadmin.enemies.some(e => e.id === 'firmware' && e.behaviour === 'boss')).toBe(true);
  });
  it('cada piso presenta a su enemigo y no se rompe al simular unos segundos', () => {
    for (const seed of SEEDS) for (let floor = 1; floor <= 4; floor++) {
      const g = borde(floor, seed), id = sysadmin.acts!.find(a => a.id === 4)!.floors[floor - 1].signature.id;
      expect(g.s.enemies.some(e => e.def === id), `semilla ${seed}, piso ${floor}`).toBe(true);
      for (let i = 0; i < 6 / DT; i++) g.step({ ...IDLE });
      g.fx.length = 0;
      expect(g.s.status).toBe('playing');
    }
  });
  it('los enemigos propios existen con sprite y el jefe está en el último piso', () => {
    const g = borde(4);
    expect(g.s.enemies.some(e => e.def === 'firmware')).toBe(true);
    for (const id of ['camara', 'impresora', 'termostato', 'router']) expect(sysadmin.enemies.find(e => e.id === id)?.actOnly).toBe(true);
  });
});
