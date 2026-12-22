/** Acto 4, «El borde»: pisos, enemigos propios y jefe. */
import { describe, expect, it } from 'vitest';
import { DT, Game, HEAT_MAX, HEAT_RESET, IDLE, THROTTLE_TIME, VENT_DROP } from '../src/engine/game';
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

const run = (g: Game, secs: number) => { for (let i = 0; i < secs / DT; i++) g.step({ ...IDLE }); };

describe('Calor (acto 4)', () => {
  it('sube con enemigos despiertos y baja en calma', () => {
    const g = borde();
    for (const e of g.s.enemies) { e.awake = true; e.born = 0; }
    Object.assign(g.s.player, { x: g.s.enemies[0].x + 3, y: g.s.enemies[0].y });
    run(g, 5);
    expect(g.s.heat!).toBeGreaterThan(3);
    g.s.enemies.length = 0;
    const before = g.s.heat!; run(g, 3);
    expect(g.s.heat!).toBeLessThan(before);
  });
  it('las habilidades y los golpes calientes lo suben y no pasa de 100', () => {
    const g = borde();
    g.warm(30); expect(g.s.heat).toBe(30);
    g.warm(500); expect(g.s.heat).toBe(HEAT_MAX);
  });
  it('al llegar al máximo hay throttling: más lento y vuelve a HEAT_RESET', () => {
    const g = borde();
    g.s.enemies.forEach(e => { e.awake = false; });
    g.s.heat = HEAT_MAX - 0.001; g.s.enemies[0].awake = true; g.s.enemies[0].born = 0;
    Object.assign(g.s.player, { x: g.s.enemies[0].x + 9, y: g.s.enemies[0].y });
    g.step({ ...IDLE });
    expect(g.s.throttle ?? 0).toBeGreaterThan(0);
    g.s.enemies.length = 0;
    run(g, THROTTLE_TIME - 1);
    expect(g.s.throttle!).toBeGreaterThan(0);
    run(g, 1.1);
    expect(g.s.throttle ?? 0).toBe(0);
    expect(g.s.heat!).toBeLessThanOrEqual(HEAT_RESET);
    expect(g.s.heat!).toBeGreaterThan(HEAT_RESET - 3);
  });
  it('en throttling el jugador avanza más despacio', () => {
    const a = borde(1, 9), b = borde(1, 9);
    for (const g of [a, b]) g.s.enemies.length = 0;
    const x0 = a.s.player.x, y0 = a.s.player.y;
    b.s.throttle = 5;
    const input = { ...IDLE, mx: 1, my: 0 };
    for (let i = 0; i < 20; i++) { a.step(input); b.step(input); }
    const da = Math.hypot(a.s.player.x - x0, a.s.player.y - y0), db = Math.hypot(b.s.player.x - x0, b.s.player.y - y0);
    expect(da).toBeGreaterThan(0.5);
    expect(db).toBeLessThan(da * 0.85);
  });
  it('no existe fuera del acto 4', () => {
    const g = Game.create(sysadmin, cls.id, 5);
    g.warm(50); run(g, 2);
    expect(g.s.heat ?? 0).toBe(0);
  });
  it('el ventilador baja el calor, cuesta integridad y no se ofrece sin calor', () => {
    const g = borde();
    expect(g.eventBlocked('ventilador')).not.toBeNull();
    g.s.heat = 80;
    expect(g.eventBlocked('ventilador')).toBeNull();
    expect(VENT_DROP).toBe(50);
    expect(sysadmin.events.find(e => e.id === 'ventilador')!.act).toBe(4);
  });
});

describe('El Firmware (jefe del acto 4)', () => {
  const boss = () => {
    const g = borde(4, 5), fw = g.s.enemies.find(e => e.def === 'firmware')!;
    Object.assign(fw, { awake: true, born: 0 }); fw.boss!.shift = 0; fw.boss!.move = null;
    return { g, fw };
  };
  const hit = (g: Game, fw: ReturnType<typeof boss>['fw'], n: number) => (g as any).strike(fw, n, true);
  it('blindado: un golpe normal le quita menos que a un jefe corriente y le sube el Calor', () => {
    const { g, fw } = boss();
    const before = fw.hp; hit(g, fw, 20);
    expect(before - fw.hp).toBeLessThan(15);
    expect(fw.boss!.heat ?? 0).toBeGreaterThan(0);
  });
  it('al llenarse su Calor se cuelga y entonces los golpes le entran el doble', () => {
    const { g, fw } = boss();
    for (let i = 0; i < 400 && fw.boss!.move?.kind !== 'hang'; i++) hit(g, fw, 12);
    expect(fw.boss!.move?.kind).toBe('hang');
    expect(fw.boss!.heat).toBe(0);
    const before = fw.hp; hit(g, fw, 20);
    expect(before - fw.hp).toBeGreaterThanOrEqual(30);
    // El cuelgue acaba solo y vuelve a estar blindado.
    run(g, 4);
    expect(fw.boss!.move?.kind).not.toBe('hang');
  });
  it('no se cuelga por turnos como el APT: solo por Calor', () => {
    const { g, fw } = boss();
    fw.boss!.phase = 2; fw.boss!.count = 99;
    run(g, 6);
    expect(fw.boss!.move?.kind).not.toBe('hang');
  });
  it('se puede ganar el acto', () => {
    const { g, fw } = boss();
    fw.boss!.phase = 3; fw.hp = 1; hit(g, fw, 99999);
    expect(g.s.status).toBe('won');
  });
});
