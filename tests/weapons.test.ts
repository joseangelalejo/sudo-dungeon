import { describe, expect, it } from 'vitest';
import { Game, IDLE, swingTime, TICK_RATE } from '../src/engine/game';
import { slamRadius, thrustLength } from '../src/engine/hitbox';
import type { WeaponDef } from '../src/engine/types';
import { sysadmin } from '../src/themes/sysadmin';
import { sprites } from '../src/themes/sysadmin/sprites';
import { arena, count, dummy, run, wall, X, Y } from './helpers';

const weapon = (cls: string, id: string) => sysadmin.classes.find(c => c.id === cls)!.weapons.find(w => w.id === id)!;
const swingRight = (g: ReturnType<typeof arena>) => { run(g, 1, { aim: { x: 1, y: 0 } }); run(g, Math.ceil(swingTime(g.weapon) * TICK_RATE) + 2); };

describe('arsenal', () => {
  it('cada clase tiene al menos dos armas distintas, con dibujo en la mano', () => {
    for (const c of sysadmin.classes) {
      expect(c.weapons.length).toBeGreaterThanOrEqual(2);
      expect(new Set(c.weapons.map(w => w.id)).size).toBe(c.weapons.length);
      expect(new Set(c.weapons.map(w => `${w.kind}:${w.cooldown}`)).size).toBe(c.weapons.length);
      for (const w of c.weapons) expect(sprites[w.held], w.held).toBeDefined();
    }
  });
  it('se elige al empezar; sin elegir, o con una que no existe, es la de serie', () => {
    expect(Game.create(sysadmin, 'devops', 1, 'hammer').weapon.id).toBe('hammer');
    expect(Game.create(sysadmin, 'devops', 1).weapon.id).toBe('wrench');
    expect(Game.create(sysadmin, 'devops', 1, 'rj45').weapon.id).toBe('wrench');
  });
  it('una partida guardada sin arma usa la de serie', () => {
    const g = arena('sysadmin', 'rj45'); delete g.s.player.arm;
    expect(g.weapon.id).toBe('board');
  });
  it.each(sysadmin.classes.flatMap(c => c.weapons.map(w => [c.id, w.id])))('%s con %s: hiere sin apuntar, solo con atacar', (cls, id) => {
    const g = arena(cls, id), e = dummy(g, 1.2, 140);
    run(g, 1, { attack: true }); run(g, 50);
    expect(e.hp).toBeLessThan(999);
  });
  it.each(sysadmin.classes.flatMap(c => c.weapons.map(w => [c.id, w.id])))('%s con %s: respeta su ritmo', (cls, id) => {
    const g = arena(cls, id), w: WeaponDef = weapon(cls, id);
    run(g, TICK_RATE * 6, { attack: true });
    const attacks = count(g, w.kind === 'shot' ? 'muzzle' : 'slash');
    expect(attacks).toBeGreaterThanOrEqual(Math.floor(6 / w.cooldown) - 1);
    expect(attacks).toBeLessThanOrEqual(Math.floor(6 / w.cooldown) + 1);
  });
  it.each(sysadmin.classes.flatMap(c => c.weapons.map(w => [c.id, w.id])))('%s con %s: no atraviesa un muro', (cls, id) => {
    const g = arena(cls, id); g.s.player.x = 10.69;
    for (let y = 1; y < 25; y++) wall(g, 11, y);
    const e = dummy(g, 1.65);
    swingRight(g); run(g, 40);
    expect(e.hp).toBe(999);
  });
});

describe('látigo RJ45', () => {
  const w = weapon('sysadmin', 'rj45') as Extract<WeaponDef, { kind: 'thrust' }>;
  it('llega mucho más lejos que el barrido', () => {
    const g = arena('sysadmin', 'rj45'), e = dummy(g, 2.7);
    swingRight(g);
    expect(e.hp).toBeLessThan(999);
  });
  it('es estrecho: no toca lo que está a un lado', () => {
    const g = arena('sysadmin', 'rj45'), side = dummy(g, 1.2, 70), back = dummy(g, 1, 180);
    swingRight(g);
    expect([side.hp, back.hp]).toEqual([999, 999]);
  });
  it('atraviesa a todos los de la fila, una vez a cada uno', () => {
    const g = arena('sysadmin', 'rj45'); dummy(g, 0.9); dummy(g, 1.7, 0, 'worm'); dummy(g, 2.5, 0, 'miner');
    swingRight(g);
    expect(count(g, 'damage')).toBe(3);
  });
  it('lo lejano recibe el golpe cuando llega la punta, no antes', () => {
    const g = arena('sysadmin', 'rj45'), e = dummy(g, 2.5);
    run(g, 1, { aim: { x: 1, y: 0 } });
    expect(e.hp).toBe(999);
    expect(thrustLength(w.reach, 1 / TICK_RATE / w.time)).toBeLessThan(2.5 - 0.62);
  });
  it('la punta se detiene en la pared', () => {
    const g = arena('sysadmin', 'rj45');
    wall(g, 12, 10);
    expect(g.reachClear({ x: X, y: Y }, 0, w.reach)).toBeCloseTo(1.5, 1);
  });
});

describe('martillo de build', () => {
  const w = weapon('devops', 'hammer') as Extract<WeaponDef, { kind: 'slam' }>;
  it('no hiere mientras se levanta', () => {
    const g = arena('devops', 'hammer'), e = dummy(g, 1);
    run(g, 1, { aim: { x: 1, y: 0 } }); run(g, Math.floor(w.windup * TICK_RATE) - 2);
    expect(e.hp).toBe(999);
    run(g, 20);
    expect(e.hp).toBeLessThan(999);
  });
  it('estalla en círculo delante: toca a los lados del punto de impacto, no detrás de ti', () => {
    const g = arena('devops', 'hammer'), a = dummy(g, 1.7, 40), back = dummy(g, 1, 180);
    swingRight(g);
    expect(a.hp).toBeLessThan(999);
    expect(back.hp).toBe(999);
  });
  it('el círculo que daña es el que se dibuja', () => {
    const edge = w.offset + slamRadius(w.radius, 1) + 0.42;
    const hit = arena('devops', 'hammer'), near = dummy(hit, edge - 0.03);
    swingRight(hit);
    const miss = arena('devops', 'hammer'), far = dummy(miss, edge + 0.03);
    swingRight(miss);
    expect(near.hp).toBeLessThan(999);
    expect(far.hp).toBe(999);
  });
  it('cae donde estás al terminar de levantarlo', () => {
    const g = arena('devops', 'hammer');
    run(g, 1, { aim: { x: 1, y: 0 } }); run(g, 30, { my: 1 });
    expect(g.s.player.swing!.at!.y).toBeGreaterThan(Y + 0.2);
  });
  it('nunca cae al otro lado de una pared', () => {
    const g = arena('devops', 'hammer');
    wall(g, 11, 10);
    swingRight(g);
    expect(g.s.player.swing!.at!.x).toBeLessThanOrEqual(11);
  });
  it('corta el ataque que estaban preparando, salvo al jefe', () => {
    for (const [id, cut] of [['miner', true], ['ransomware', false]] as const) {
      const g = arena('devops', 'hammer'), e = dummy(g, 1.1, 0, id, false);
      e.special = 99; e.act = { kind: 'melee', phase: 'wind', age: 0, dx: -1, dy: 0 };
      run(g, 1, { aim: { x: 1, y: 0 } }); run(g, Math.ceil(w.windup * TICK_RATE) + 4);
      expect(e.hp).toBeLessThan(999);
      expect(!e.act).toBe(cut);
    }
  });
  it('frena mientras se levanta', () => {
    const g = arena('devops', 'hammer');
    run(g, 1, { aim: { x: 1, y: 0 } });
    const y = g.s.player.y; run(g, 6, { my: 1 });
    expect(g.s.player.y - y).toBeLessThan((4.9 * 6) / TICK_RATE * 0.5);
  });
});

describe('ping flood', () => {
  it('dispara cuatro paquetes en abanico y de cerca pegan casi todos', () => {
    const g = arena('pentester', 'flood'), e = dummy(g, 1.2);
    run(g, 1, { aim: { x: 1, y: 0 } });
    expect(g.s.projectiles).toHaveLength(4);
    run(g, 20);
    expect(count(g, 'damage')).toBeGreaterThanOrEqual(3);
    expect(e.hp).toBeLessThan(999);
  });
  it('alcanza menos que el inyector', () => {
    for (const [id, reaches] of [['flood', false], ['injector', true]] as const) {
      const g = arena('pentester', id), e = dummy(g, 4.2);
      run(g, 1, { aim: { x: 1, y: 0 } }); run(g, 60);
      expect(e.hp < 999).toBe(reaches);
    }
  });
  it('contra varios repartidos, toca a más de uno', () => {
    const g = arena('pentester', 'flood'), a = dummy(g, 2, 17), b = dummy(g, 2, -17);
    run(g, 1, { aim: { x: 1, y: 0 } }); run(g, 30);
    expect(a.hp).toBeLessThan(999);
    expect(b.hp).toBeLessThan(999);
  });
});
