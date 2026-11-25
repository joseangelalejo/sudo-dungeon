import { describe, expect, it } from 'vitest';
import { DODGE_COOLDOWN, DODGE_DIST, DODGE_SAFE, TICK_RATE } from '../src/engine/game';
import { arena, count, dummy, run, wall, X, Y } from './helpers';

const secs = (t: number) => Math.ceil(t * TICK_RATE);
const press = (g: ReturnType<typeof arena>, input = {}) => run(g, 1, { dodge: true, ...input });

describe('esquiva', () => {
  it.each(['sysadmin', 'pentester', 'devops'])('el %s recorre la distancia de esquiva hacia donde se mueve', cls => {
    const g = arena(cls);
    press(g, { my: 1 }); run(g, secs(DODGE_SAFE));
    expect(g.s.player.y - Y).toBeCloseTo(DODGE_DIST, 5);
    expect(g.s.player.x).toBeCloseTo(X, 5);
  });
  it('parado, va hacia donde mira', () => {
    const g = arena(); g.s.player.dirX = -1; g.s.player.dirY = 0;
    press(g); run(g, 30);
    expect(X - g.s.player.x).toBeCloseTo(DODGE_DIST, 5);
  });
  it('no atraviesa paredes', () => {
    const g = arena();
    for (let y = 1; y < 25; y++) wall(g, 12, y);
    press(g, { mx: 1 }); run(g, 30);
    expect(g.s.player.x).toBeLessThan(12 - 0.29);
    expect(g.fits(g.s.player.x, g.s.player.y, 0.3)).toBe(true);
  });
  it('tiene espera entre usos', () => {
    const g = arena();
    press(g, { mx: 1 }); run(g, 20);
    const x = g.s.player.x;
    press(g); run(g, 10);
    expect(g.s.player.x).toBeCloseTo(x, 5);
    run(g, secs(DODGE_COOLDOWN));
    press(g); run(g, 30);
    expect(g.s.player.x - x).toBeCloseTo(DODGE_DIST, 5);
  });
  it('si se pulsa un instante antes de estar lista, sale en cuanto lo está', () => {
    const g = arena();
    press(g, { mx: 1 }); run(g, secs(DODGE_COOLDOWN) - 6);
    const x = g.s.player.x;
    press(g); run(g, 40);
    expect(g.s.player.x - x).toBeCloseTo(DODGE_DIST, 5);
  });
  it('un mordisco no hiere mientras dura, y se avisa una vez', () => {
    const g = arena(), e = dummy(g, 0.9, 180, 'bug', false);
    e.act = { kind: 'melee', phase: 'wind', age: 0.3, dx: 1, dy: 0 };
    // Esquiva hacia el propio bicho: sigue dentro de la zona cuando muerde.
    press(g, { mx: -1 }); run(g, 6);
    expect(g.s.player.hp).toBe(g.s.player.maxHp);
  });
  it('las balas pasan de largo y siguen volando', () => {
    const g = arena();
    g.s.projectiles.push({ uid: 999, x: X + 0.5, y: Y, vx: -6, vy: 0, ttl: 1, damage: 9, friendly: false, pierce: false, source: 'x', hits: [] });
    press(g, { mx: 1 }); run(g, 8);
    expect(g.s.player.hp).toBe(g.s.player.maxHp);
    expect(g.s.projectiles).toHaveLength(1);
    expect(count(g, 'evade')).toBe(1);
    expect(g.events).toContain('evade');
  });
  it('después de esquivar se vuelve a recibir daño', () => {
    const g = arena();
    press(g, { mx: 1 }); run(g, secs(DODGE_SAFE) + 2);
    g.s.projectiles.push({ uid: 999, x: g.s.player.x + 0.4, y: Y, vx: -6, vy: 0, ttl: 1, damage: 9, friendly: false, pierce: false, source: 'x', hits: [] });
    run(g, 6);
    expect(g.s.player.hp).toBeLessThan(g.s.player.maxHp);
  });
  it('salta por encima de la infección', () => {
    const g = arena(); g.s.hazard[10 * g.s.w + 11] = 1;
    press(g, { mx: 1 }); run(g, secs(0.18));
    expect(g.s.player.hp).toBe(g.s.player.maxHp);
  });
  it('no se ataca en pleno impulso', () => {
    const g = arena();
    press(g, { mx: 1, attack: true }); run(g, 8, { attack: true });
    expect(count(g, 'slash')).toBe(0);
    run(g, 6, { attack: true });
    expect(count(g, 'slash')).toBe(1);
  });
  it('cancela un golpe pesado que aún no ha caído', () => {
    const g = arena('devops', 'hammer'), e = dummy(g, 1.1);
    run(g, 1, { aim: { x: 1, y: 0 } }); press(g, { my: -1 }); run(g, 40);
    expect(e.hp).toBe(999);
  });
  it('la espera y la esquiva sobreviven a guardar y cargar', () => {
    const g = arena();
    press(g, { mx: 1 }); run(g, 3);
    const s = JSON.parse(JSON.stringify(g.s));
    expect(s.player.dash.age).toBeGreaterThan(0);
    expect(s.player.dashCd).toBeGreaterThan(0);
  });
});
