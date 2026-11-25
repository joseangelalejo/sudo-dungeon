import { describe, expect, it } from 'vitest';
import { PLAYER_R, TICK_RATE } from '../src/engine/game';
import { enemyZone, touchCircle } from '../src/engine/hitbox';
import { sysadmin } from '../src/themes/sysadmin';
import { arena, count, dummy, run, wall, X, Y } from './helpers';

const def = (id: string) => sysadmin.enemies.find(d => d.id === id)!;
/** Avanza hasta que el enemigo empieza a preparar un ataque. */
function untilWindUp(g: ReturnType<typeof arena>, max = 120) {
  for (let i = 0; i < max && !g.s.enemies[0].act; i++) run(g, 1);
  expect(g.s.enemies[0].act).toBeTruthy();
}

describe.each(['bug', 'worm', 'miner', 'ransomware', 'trojan'])('ataque cuerpo a cuerpo de %s', id => {
  const a = def(id).melee;
  it('no hace daño solo por tocar: primero avisa', () => {
    const g = arena(); dummy(g, 0.65, 0, id, false); g.s.enemies[0].special = 99;
    untilWindUp(g);
    run(g, Math.floor(a.windup * TICK_RATE) - 3);
    expect(g.s.player.hp).toBe(g.s.player.maxHp);
  });
  it('si te quedas, te da', () => {
    const g = arena(); dummy(g, 0.65, 0, id, false); g.s.enemies[0].special = 99;
    untilWindUp(g);
    run(g, Math.ceil(a.windup * TICK_RATE) + 25);
    expect(g.s.player.hp).toBeLessThan(g.s.player.maxHp);
  });
});

describe('zonas de aviso', () => {
  it.each(['bug', 'worm', 'miner'])('%s: apartarse de la zona dibujada evita el daño', id => {
    const g = arena(), e = dummy(g, 0.65, 0, id, false);
    untilWindUp(g);
    const zone = enemyZone(def(id).melee, e, { x: e.act!.dx, y: e.act!.dy })!;
    // Justo fuera del círculo, en perpendicular al ataque.
    Object.assign(g.s.player, { x: zone.x, y: zone.y + zone.r + PLAYER_R + 0.03 });
    run(g, Math.ceil(def(id).melee.windup * TICK_RATE) + 1);
    expect(touchCircle(zone, zone.r, g.s.player, PLAYER_R)).toBeNull();
    expect(g.s.player.hp).toBe(g.s.player.maxHp);
  });
  it('la dirección del mordisco queda fijada al avisar', () => {
    const g = arena(), e = dummy(g, 0.8, 0, 'bug', false);
    untilWindUp(g);
    const before = { ...e.act! };
    Object.assign(g.s.player, { x: e.x, y: e.y + 1.4 });
    run(g, 5);
    expect([e.act!.dx, e.act!.dy]).toEqual([before.dx, before.dy]);
  });
  it('no muerde a través de una pared', () => {
    const g = arena(); g.s.player.x = 10.69;
    const e = dummy(g, 0.65, 0, 'miner', false);
    e.act = { kind: 'melee', phase: 'wind', age: 5, dx: -1, dy: 0 };
    for (let y = 8; y < 14; y++) wall(g, 11, y);
    e.x = 12.35;
    run(g, 1);
    expect(g.s.player.hp).toBe(g.s.player.maxHp);
  });
  it('tras atacar descansa quieto: es el hueco para contraatacar', () => {
    const g = arena(), e = dummy(g, 0.65, 0, 'bug', false);
    untilWindUp(g);
    run(g, Math.ceil(def('bug').melee.windup * TICK_RATE) + 1);
    Object.assign(g.s.player, { x: e.x - 2.5 });
    const x = e.x;
    run(g, 15);
    expect(e.x).toBeCloseTo(x, 5);
    expect(e.act).toBeFalsy();
  });
  it('los enemigos no se te meten encima', () => {
    const g = arena(), e = dummy(g, 3, 0, 'bug', false);
    let closest = 9;
    for (let i = 0; i < 400; i++) { g.s.player.hp = g.s.player.maxHp; run(g, 1); closest = Math.min(closest, Math.hypot(e.x - g.s.player.x, e.y - g.s.player.y)); }
    expect(closest).toBeGreaterThan(0.5);
  });
  it('el troyano embiste en línea recta y solo hiere una vez', () => {
    const g = arena(), e = dummy(g, 2.4, 0, 'trojan', false);
    untilWindUp(g);
    run(g, 80);
    expect(count(g, 'hurt')).toBe(1);
    expect(count(g, 'lunge')).toBe(1);
    expect(g.fits(e.x, e.y, 0.3)).toBe(true);
  });
});

describe('disparo del spyware', () => {
  const shot = def('spyware').shot!;
  it('avisa apuntando antes de disparar', () => {
    const g = arena(); dummy(g, 4, 0, 'spyware', false);
    untilWindUp(g);
    run(g, Math.floor(shot.windup * TICK_RATE) - 3);
    expect(g.s.projectiles).toHaveLength(0);
    run(g, 4);
    expect(g.s.projectiles).toHaveLength(1);
  });
  it('la línea se fija antes del disparo: quien se aparta se libra', () => {
    const g = arena(), e = dummy(g, 4, 0, 'spyware', false);
    untilWindUp(g);
    run(g, Math.ceil((shot.windup - 0.2) * TICK_RATE));
    const aim = [e.act!.dx, e.act!.dy];
    g.s.player.y = Y + 1.2;
    run(g, 3);
    expect([e.act!.dx, e.act!.dy]).toEqual(aim);
    run(g, 60);
    expect(g.s.player.hp).toBe(g.s.player.maxHp);
    expect(g.s.player.x).toBe(X);
  });
});

describe('guardado a medias', () => {
  it('un aviso en curso sigue igual al cargar', () => {
    const g = arena(); dummy(g, 0.65, 0, 'bug', false);
    untilWindUp(g); run(g, 4);
    const act = JSON.parse(JSON.stringify(g.s)).enemies[0].act;
    expect(act.phase).toBe('wind');
    expect(act.age).toBeGreaterThan(0);
  });
});
