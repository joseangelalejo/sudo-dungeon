import { describe, expect, it } from 'vitest';
import { Game, IDLE, PLAYER_R, TICK_RATE } from '../src/engine/game';
import { FLOOR, generate } from '../src/engine/map';
import type { Input } from '../src/engine/types';
import { sysadmin } from '../src/themes/sysadmin';
import { sprites, palette } from '../src/themes/sysadmin/sprites';

const run = (g: Game, n: number, input: Partial<Input> = {}) => { for (let i = 0; i < n; i++) g.step({ ...IDLE, ...input }); };
/** Entradas pseudoaleatorias que dependen solo del número de tick. */
const scripted = (t: number): Input => {
  const k = Math.floor(t / 25) * 2654435761 >>> 8;
  return { mx: (k % 3) - 1, my: ((k >> 3) % 3) - 1, aim: k % 5 === 0 ? { x: 1, y: 0 } : null, attack: k % 2 === 0 };
};

describe('mapa', () => {
  it('es conexo en 300 semillas', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const { tiles } = generate({ rng: seed }, 40, 26);
      const start = tiles.indexOf(FLOOR), seen = new Set([start]), q = [start];
      while (q.length) { const i = q.pop()!; for (const n of [i - 1, i + 1, i - 40, i + 40]) if (tiles[n] === FLOOR && !seen.has(n)) { seen.add(n); q.push(n); } }
      expect(seen.size).toBe(tiles.filter(t => t === FLOOR).length);
    }
  });
});
describe('partida en tiempo real', () => {
  it('misma semilla y entradas, mismo resultado, también tras guardar y cargar', () => {
    const a = Game.create(sysadmin, 'devops', 42), b = Game.create(sysadmin, 'devops', 42);
    for (let t = 0; t < 900; t++) a.step(scripted(t));
    for (let t = 0; t < 450; t++) b.step(scripted(t));
    const c = new Game(sysadmin, JSON.parse(JSON.stringify(b.s)));
    for (let t = 450; t < 900; t++) c.step(scripted(t));
    expect(c.s).toEqual(a.s);
  });
  it('el movimiento es continuo y la diagonal no es más rápida', () => {
    const g = Game.create(sysadmin, 'devops', 3); g.s.enemies = [];
    const x = g.s.player.x; run(g, 1, { mx: 1 });
    expect(g.s.player.x - x).toBeGreaterThan(0); expect(g.s.player.x - x).toBeLessThan(0.1);
    const a = { ...g.s.player }; run(g, 1, { mx: 1, my: 1 });
    expect(Math.hypot(g.s.player.x - a.x, g.s.player.y - a.y)).toBeCloseTo(4.9 / TICK_RATE, 5);
  });
  it('las paredes bloquean', () => {
    const g = Game.create(sysadmin, 'sysadmin', 5); g.s.enemies = [];
    run(g, 600, { mx: -1, my: -1 });
    expect(g.fits(g.s.player.x, g.s.player.y, PLAYER_R)).toBe(true);
  });
  it('el disparo del pentester alcanza y el ataque tiene espera', () => {
    const g = Game.create(sysadmin, 'pentester', 9), p = g.s.player;
    g.s.enemies = []; g.spawn('bug', { x: p.x + 1.5, y: p.y }); const e = g.s.enemies[0];
    run(g, 20, { aim: { x: 1, y: 0 } });
    expect(e.hp).toBeLessThan(e.maxHp);
    expect(g.s.projectiles.length).toBeLessThanOrEqual(1);
  });
  it('hay invulnerabilidad tras un golpe', () => {
    const g = Game.create(sysadmin, 'sysadmin', 11), p = g.s.player;
    g.s.enemies = []; p.invuln = 0; g.spawn('trojan', { x: p.x + 0.3, y: p.y }); g.spawn('trojan', { x: p.x - 0.3, y: p.y });
    // Los dos terminan de preparar el mordisco en el mismo instante.
    for (const e of g.s.enemies) Object.assign(e, { awake: true, def: 'bug', act: { kind: 'melee', phase: 'wind', age: 5, dx: Math.sign(p.x - e.x), dy: 0 } });
    run(g, 1);
    const hp = p.hp; expect(hp).toBeLessThan(p.maxHp); run(g, 30); expect(p.hp).toBe(hp);
  });
  it('un enemigo llega hasta ti por los pasillos', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const g = Game.create(sysadmin, 'sysadmin', seed), p = g.s.player;
      // Casilla de suelo más alejada dentro del alcance de la búsqueda.
      const start = Math.floor(p.y) * 40 + Math.floor(p.x), d = new Map([[start, 0]]), q = [start];
      for (let i = 0; i < q.length; i++) for (const n of [q[i] - 1, q[i] + 1, q[i] - 40, q[i] + 40])
        if (g.s.tiles[n] === FLOOR && !d.has(n) && d.get(q[i])! < 20) { d.set(n, d.get(q[i])! + 1); q.push(n); }
      const far = q[q.length - 1];
      g.s.enemies = []; g.s.hazard.fill(0); g.spawn('bug', { x: (far % 40) + 0.5, y: Math.floor(far / 40) + 0.5 });
      g.s.enemies[0].awake = true;
      for (let i = 0; i < 20 * TICK_RATE && p.hp === p.maxHp; i++) g.step();
      expect(p.hp, `semilla ${seed}`).toBeLessThan(p.maxHp);
    }
  });
  it('matar al jefe gana y morir termina', () => {
    const g = Game.create(sysadmin, 'sysadmin', 7);
    g.s.floor = 5; g.buildFloor();
    const boss = g.s.enemies.find(e => e.def === 'ransomware')!;
    g.s.enemies = [boss]; boss.hp = 1; Object.assign(g.s.player, { x: boss.x - 0.9, y: boss.y });
    run(g, 1, { aim: { x: 1, y: 0 } });
    expect(g.s.status).toBe('won');
    const d = Game.create(sysadmin, 'pentester', 7);
    d.s.player.hp = 1; d.s.hazard[Math.floor(d.s.player.y) * 40 + Math.floor(d.s.player.x)] = 1;
    run(d, 1);
    expect(d.s.status).toBe('dead');
    const ticks = d.s.ticks; run(d, 5); expect(d.s.ticks).toBe(ticks);
  });
  it('las 3 clases aguantan miles de ticks aleatorios sin romperse', () => {
    for (let seed = 1; seed <= 45; seed++) {
      const g = Game.create(sysadmin, sysadmin.classes[seed % 3].id, seed);
      for (let t = 0; t < 2400 && g.s.status === 'playing'; t++) {
        g.step(scripted(t + seed * 977));
        if (t % 90 === 0) { g.skill((t % 180 ? 1 : 0) as 0 | 1); g.use(0); g.descend(); g.events = []; }
        expect(g.fits(g.s.player.x, g.s.player.y, PLAYER_R)).toBe(true);
        expect(g.s.player.hp).toBeGreaterThanOrEqual(0);
        expect(g.s.player.cpu).toBeGreaterThanOrEqual(0);
        for (const e of g.s.enemies) expect(g.isFloor(e.x, e.y)).toBe(true);
      }
    }
  }, 30_000);
});
describe('sprites', () => {
  it('usan la paleta, tienen filas regulares y existen todos', () => {
    for (const [name, list] of Object.entries(sprites)) for (const rows of list) {
      // Solo los jefes pasan de 16×16.
      const big = name === 'ransomware' ? [24, 22] : name.startsWith('legacy') || name.startsWith('apt') || name.startsWith('firmware') ? [40, 44] : name === 'orch' ? [20, 20] : null;
      const size = big ?? (name.startsWith('held_') ? [rows[0].length, 6] : [16, rows.length]);
      expect(rows.length, name).toBeLessThanOrEqual(big ? big[1] : 16);
      for (const r of rows) { expect(r.length, `${name}: "${r}"`).toBe(size[0]); for (const c of r) if (c !== '.') expect(palette[c], `${name}: ${c}`).toBeDefined(); }
    }
    for (const c of sysadmin.classes) expect(sprites[`held_${c.id}`]).toBeDefined();
    for (const d of [...sysadmin.classes, ...sysadmin.enemies, ...sysadmin.items]) expect(sprites[d.sprite]).toBeDefined();
  });
});
