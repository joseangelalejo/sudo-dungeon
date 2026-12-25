/** Acto 5, «Shadow IT»: pisos, enemigos propios y jefe. */
import { describe, expect, it } from 'vitest';
import { bouncePath } from '../src/engine/bounce';
import { covered } from '../src/engine/coverage';
import { DT, Game, IDLE } from '../src/engine/game';
import { campaignOf } from '../src/engine/meta';
import { emptySave } from '../src/engine/save';
import { WALL } from '../src/engine/map';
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

const clear = (g: Game) => { g.s.enemies.length = 0; return g; };
const run = (g: Game, secs: number) => { for (let i = 0; i < secs / DT; i++) g.step({ ...IDLE }); };
/** Sala final despejada, con sitio de sobra. */
function arena() {
  const g = clear(casa(4)), W = g.s.w;
  for (let y = 5; y < 16; y++) for (let x = 5; x < 20; x++) g.s.tiles[y * W + x] = g.s.tiles[Math.floor(g.s.player.y) * W + Math.floor(g.s.player.x)];
  delete g.s.routes; delete g.s.lanes;
  Object.assign(g.s.player, { x: 12, y: 10 });
  return g;
}
const put = (g: Game, id: string, x: number, y: number) => {
  g.spawn(id, { x, y });
  return Object.assign(g.s.enemies[g.s.enemies.length - 1], { x, y, awake: true, born: 0, stun: 0, cooldown: 0 });
};

describe('Cobertura (acto 5)', () => {
  it('hay zonas con regleta en los tres primeros pisos, ninguna en la sala del jefe ni fuera del acto', () => {
    for (const seed of [3, 7, 11, 21, 40]) for (let floor = 1; floor <= 3; floor++) {
      const g = casa(floor, seed);
      expect(g.s.zones!.length).toBeGreaterThan(0);
      for (const z of g.s.zones!) expect(g.fits(z.strip.x, z.strip.y, 0.3)).toBe(true);
    }
    expect(casa(4).s.zones).toBeUndefined();
    expect(Game.create(sysadmin, cls.id, 5).s.zones).toBeUndefined();
  });
  it('dentro recuperas CPU más rápido que fuera', () => {
    const g = clear(casa()), z = g.s.zones![0];
    Object.assign(g.s.player, { x: z.x, y: z.y, cpu: 0 });
    g.s.zones!.forEach(o => { o.strip = { x: -9, y: -9 }; });
    run(g, 4.1);
    const inside = g.s.player.cpu;
    g.s.zones!.length = 0; g.s.player.cpu = 0; run(g, 4.1);
    expect(inside - g.s.player.cpu).toBe(4);
  });
  it('la regleta apaga su zona un rato y hay que volver a pisarla', () => {
    const g = clear(casa()), z = g.s.zones![0];
    Object.assign(g.s.player, { x: z.strip.x, y: z.strip.y });
    g.step({ ...IDLE });
    expect(z.off).toBeGreaterThan(7);
    expect(covered(g, z)).toBe(false);
    run(g, 9);
    expect(z.off).toBe(0);
    expect(covered(g, z)).toBe(true);
  });
  it('el repetidor lleva la zona, no ataca y la zona muere con él', () => {
    const g = arena(), r = put(g, 'repetidor', 13, 10);
    expect(covered(g, g.s.player)).toBe(true);
    const hp = g.s.player.hp; run(g, 4);
    expect(g.s.player.hp).toBe(hp);
    g.s.enemies.splice(g.s.enemies.indexOf(r), 1);
    expect(covered(g, g.s.player)).toBe(false);
  });
  it('con cobertura los enemigos avanzan más', () => {
    const walk = (signal: boolean) => {
      const g = arena(); g.s.player.x = 17;
      if (signal) g.s.zones = [{ x: 8, y: 10, r: 6, strip: { x: -9, y: -9 }, off: 0 }];
      const e = put(g, 'bug', 7, 10); run(g, 1);
      return e.x - 7;
    };
    expect(walk(true) / walk(false)).toBeCloseTo(1.35, 1);
  });
  it('el altavoz te aparta al golpear y avisa con su onda', () => {
    const g = arena(), e = put(g, 'altavoz', 11, 10);
    g.s.player.invuln = 0;
    let waved = false;
    for (let i = 0; i < 1.2 / DT; i++) { g.step({ ...IDLE }); waved ||= g.fx.some(f => f.kind === 'wave'); g.fx.length = 0; }
    expect(waved).toBe(true);
    expect(g.s.player.x - e.x).toBeGreaterThan(2);
  });
  it('el aspirador rebota en la pared y recorre justo el camino avisado', () => {
    const g = arena(), e = put(g, 'aspirador', 7, 7), def = g.enemyDef(e), a = def.melee as { speed: number; time: number };
    const dir = { x: -0.98, y: 0.199 };
    for (let y = 4; y < 17; y++) g.s.tiles[y * g.s.w + 5] = WALL;
    const path = bouncePath(g, e, dir, a.speed, a.time, g.radius(e));
    expect(path).toHaveLength(3);
    Object.assign(g.s.player, { x: 18, y: 14 });
    e.act = { kind: 'melee', phase: 'strike', age: 0, dx: dir.x, dy: dir.y };
    while (e.act) (g as any).updateAct(e, e.act, g.radius(e));
    expect(e.x).toBeCloseTo(path[2].x, 3);
    expect(e.y).toBeCloseTo(path[2].y, 3);
  });
  it('la tablet dispara anuncios', () => {
    const g = arena(), e = put(g, 'tablet', 8, 10);
    for (let i = 0; i < 1.2 / DT && !g.s.projectiles.length; i++) g.step({ ...IDLE });
    expect(g.s.projectiles[0]?.look).toBe('ad');
    expect(e.def).toBe('tablet');
  });
});
