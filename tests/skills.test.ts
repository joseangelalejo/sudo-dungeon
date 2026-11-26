/** Habilidades y objetos: lo que se ve y lo que dice la descripción tiene que pasar de verdad. */
import { describe, expect, it } from 'vitest';
import { BURST_WARN, DT, Game, HURT_R, REWIND_TIME } from '../src/engine/game';
import { FIREWALL_R, shotTravel } from '../src/engine/hitbox';
import { validRun } from '../src/engine/save';
import type { Projectile } from '../src/engine/types';
import { sysadmin } from '../src/themes/sysadmin';
import { X, Y, arena, count, dummy, run, wall } from './helpers';

const bullet = (g: Game, dx: number, dy = 0, speed = 6): Projectile => {
  const p = g.s.player, d = Math.hypot(dx, dy);
  const b = { uid: g.s.nextUid++, x: p.x + dx, y: p.y + dy, vx: (-dx / d) * speed, vy: (-dy / d) * speed, ttl: 2, damage: 12, friendly: false, pierce: false, source: 'x', hits: [] };
  g.s.projectiles.push(b);
  return b;
};
const seconds = (s: number) => Math.round(s / DT);

describe('Firewall', () => {
  it('quema los disparos que llegan, vengan de donde vengan', () => {
    const g = arena(), p = g.s.player;
    expect(g.skill(1)).toBe(true);
    for (const [dx, dy] of [[2, 0], [-2, 0], [0, 2], [0, -2], [1.4, 1.4]]) bullet(g, dx, dy);
    run(g, seconds(0.6));
    expect(p.hp).toBe(p.maxHp);
    expect(g.s.projectiles).toHaveLength(0);
    expect(count(g, 'block')).toBe(5);
    expect(g.events).toContain('block');
  });
  it('los disparos se apagan en las llamas, no al llegar al cuerpo', () => {
    const g = arena(), p = g.s.player;
    g.skill(1); bullet(g, 2.5);
    run(g, seconds(0.6));
    const at = g.fx.find(f => f.kind === 'block')!;
    expect(Math.hypot(at.x - p.x, at.y - p.y)).toBeGreaterThan(FIREWALL_R - 0.15);
  });
  it('no toca tus disparos', () => {
    const g = arena('pentester');
    g.s.player.shield = 4; g.s.player.shieldTurns = 5;
    const e = dummy(g, 3);
    run(g, 40, { aim: { x: 1, y: 0 }, attack: true });
    expect(e.hp).toBeLessThan(999);
  });
  it('quema una y otra vez a quien toca las llamas, y a nadie más lejos', () => {
    const g = arena();
    g.skill(1);
    const near = dummy(g, FIREWALL_R + HURT_R - 0.05), far = dummy(g, FIREWALL_R + HURT_R + 0.1, 180);
    run(g, 2);
    const first = near.hp;
    expect(first).toBeLessThan(999);
    run(g, seconds(0.6));
    expect(near.hp).toBeLessThan(first);
    expect(far.hp).toBe(999);
  });
  it('no quema a través de una pared', () => {
    const g = arena();
    g.s.player.x = X + 0.15;
    wall(g, 11, 10);
    g.skill(1);
    const e = dummy(g, 1.25);
    run(g, seconds(1));
    expect(e.hp).toBe(999);
  });
  it('se apaga a los 5 segundos: ni quema ni para balas', () => {
    const g = arena(), p = g.s.player;
    g.skill(1);
    run(g, seconds(5.1));
    const e = dummy(g, 1);
    bullet(g, -2);
    run(g, seconds(0.6));
    expect(e.hp).toBe(999);
    expect(p.hp).toBeLessThan(p.maxHp);
  });
});

describe('rollback', () => {
  const walk = (g: Game, s: number, mx = 1) => run(g, seconds(s), { mx });
  it('se puede usar con la integridad llena y sin enemigos', () => {
    const g = arena('devops');
    walk(g, 1);
    expect(g.skill(1)).toBe(true);
  });
  it('te devuelve donde estabas hace 3 segundos', () => {
    const g = arena('devops'), p = g.s.player;
    walk(g, 1);
    run(g, seconds(1));
    const past = { x: p.x, y: p.y };
    run(g, seconds(REWIND_TIME - 1));
    walk(g, 1);
    expect(p.x).toBeGreaterThan(past.x + 3);
    g.skill(1);
    expect(p.x).toBeCloseTo(past.x, 1);
    expect(p.y).toBeCloseTo(past.y, 1);
    expect(g.s.projectiles).toHaveLength(0);
  });
  it('recupera la integridad que tenías entonces', () => {
    const g = arena('devops'), p = g.s.player;
    run(g, seconds(4));
    p.hp = 5;
    run(g, seconds(1));
    g.skill(1);
    expect(p.hp).toBe(p.maxHp);
  });
  it('cura al menos un 20 % aunque el daño sea antiguo, sin pasarse del máximo', () => {
    const g = arena('devops'), p = g.s.player;
    p.hp = 10;
    run(g, seconds(4));
    g.skill(1);
    expect(p.hp).toBe(10 + Math.ceil(p.maxHp * 0.2));
  });
  it('te hace intocable un segundo, también en la infección, y corta golpe y esquiva', () => {
    const g = arena('devops'), p = g.s.player;
    run(g, seconds(4), {});
    g.s.hazard.fill(1);
    p.hazardCd = 0;
    g.skill(1);
    const hp = p.hp;
    bullet(g, 1);
    run(g, seconds(0.9));
    expect(p.hp).toBe(hp);
    expect(p.dash).toBeNull();
  });
  it('no retrocede a un piso anterior', () => {
    const g = arena('devops'), p = g.s.player;
    walk(g, 2);
    g.s.stairs = { x: Math.floor(p.x), y: Math.floor(p.y) };
    g.descend(); g.choose(0);
    const start = { x: p.x, y: p.y };
    g.skill(1);
    expect({ x: p.x, y: p.y }).toEqual(start);
  });
  it('una partida guardada sin historial sigue funcionando', () => {
    const g = arena('devops');
    delete g.s.player.history;
    const saved: unknown = JSON.parse(JSON.stringify(g.s));
    expect(validRun(saved, sysadmin)).toBe(true);
    const again = new Game(sysadmin, saved as typeof g.s);
    const at = { x: again.s.player.x, y: again.s.player.y };
    expect(again.skill(1)).toBe(true);
    expect({ x: again.s.player.x, y: again.s.player.y }).toEqual(at);
  });
});

describe('nmap', () => {
  it('deja el piso escaneado, y solo ese piso', () => {
    const g = arena('pentester'), p = g.s.player;
    expect(g.scanned).toBe(false);
    g.skill(1);
    expect(g.scanned).toBe(true);
    g.s.stairs = { x: Math.floor(p.x), y: Math.floor(p.y) };
    g.descend(); g.choose(0);
    expect(g.scanned).toBe(false);
  });
  it('marca lo que queda por recoger, la tienda, la salida y los troyanos disfrazados', () => {
    const g = arena('pentester'), s = g.s;
    s.items = [{ x: 3.5, y: 3.5, def: 'backup' }];
    s.chests = [{ x: 5.5, y: 3.5, open: false }, { x: 6.5, y: 3.5, open: true }];
    s.stairs = { x: 20, y: 8 };
    s.shop = { x: 22.5, y: 9.5, stock: [] };
    g.spawn('trojan', { x: 30.5, y: 12.5 });
    g.spawn('bug', { x: 31.5, y: 12.5 });
    expect(g.scan()).toEqual([]);
    g.skill(1);
    expect(g.scan().map(m => m.kind).sort()).toEqual(['chest', 'item', 'item', 'shop', 'stairs']);
  });
  it('no gasta CPU si no queda nada que escanear ni limpiar', () => {
    const g = arena('pentester'), p = g.s.player;
    g.skill(1);
    run(g, 40);
    const cpu = p.cpu;
    expect(g.skill(1)).toBe(false);
    expect(p.cpu).toBe(cpu);
  });
});

describe('antivirus', () => {
  const use = (g: Game) => { g.s.player.inventory = ['antivirus']; return g.use(0); };
  it('daña a todo cuerpo que toca la onda, y a ninguno más', () => {
    const g = arena('pentester');
    const touching = dummy(g, 4 + HURT_R - 0.05), outside = dummy(g, 4 + HURT_R + 0.1, 180);
    use(g);
    expect(touching.hp).toBeLessThan(999);
    expect(outside.hp).toBe(999);
  });
  it('limpia la infección dentro del círculo que se dibuja', () => {
    const g = arena('pentester'), s = g.s;
    const at = (x: number, y: number) => y * s.w + x;
    s.hazard[at(14, 10)] = 1; s.hazard[at(14, 14)] = 1;
    use(g);
    expect(s.hazard[at(14, 10)]).toBe(0);
    expect(s.hazard[at(14, 14)]).toBe(1);
  });
});

describe('Cryptominer', () => {
  it('avisa de la CPU que te roba', () => {
    const g = arena(), p = g.s.player;
    const e = dummy(g, 0.8, 0, 'miner', false);
    run(g, seconds(1.2));
    expect(e).toBeTruthy();
    expect(p.cpu).toBeLessThan(p.maxCpu);
    expect(g.fx.find(f => f.kind === 'drain')?.value).toBe(2);
  });
});

describe('ráfaga del jefe', () => {
  const setup = () => {
    const g = arena(); g.s.player.hp = g.s.player.maxHp = 9999;
    const boss = dummy(g, 6, 0, 'ransomware');
    Object.assign(boss, { stun: 0, special: 2, cooldown: 999 });
    return { g, boss };
  };
  it('avisa antes de disparar, una vez por ráfaga y sin cambiar su ritmo', () => {
    const { g } = setup();
    let warned = -1, fired = -1, warnings = 0;
    for (let t = 0; t < seconds(3); t++) {
      g.step();
      if (g.events.includes('warn') && fired < 0) { warnings++; warned = t; }
      g.events = [];
      if (fired < 0 && g.s.projectiles.length) fired = t;
    }
    expect(fired * DT).toBeCloseTo(2, 1);
    expect(warnings).toBe(1);
    expect((fired - warned) * DT).toBeCloseTo(BURST_WARN, 1);
  });
  it('la línea de aviso del Spyware llega tan lejos como su disparo', () => {
    const spy = sysadmin.enemies.find(e => e.id === 'spyware')!.shot!;
    const g = arena(), e = dummy(g, 5.5, 0, 'spyware', false);
    for (let t = 0; t < seconds(1) && !g.s.projectiles.length; t++) g.step();
    const b = g.s.projectiles[0];
    expect(e).toBeTruthy();
    expect(Math.hypot(b.vx, b.vy) * b.ttl).toBeCloseTo(shotTravel(spy), 1);
  });
});
