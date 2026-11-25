import { describe, expect, it } from 'vitest';
import { Game } from '../src/engine/game';
import { FLOOR, generate } from '../src/engine/map';
import { sysadmin } from '../src/themes/sysadmin';
import { sprites, palette } from '../src/themes/sysadmin/sprites';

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
describe('partida', () => {
  it('misma semilla, mismo resultado, también tras guardar y cargar', () => {
    const a = Game.create(sysadmin, 'devops', 42), b = Game.create(sysadmin, 'devops', 42);
    for (let i = 0; i < 20; i++) a.act({ type: 'wait' });
    for (let i = 0; i < 10; i++) b.act({ type: 'wait' });
    const c = new Game(sysadmin, JSON.parse(JSON.stringify(b.s)));
    for (let i = 0; i < 10; i++) c.act({ type: 'wait' });
    expect(c.s).toEqual(a.s);
  });
  it('matar al jefe gana y morir termina', () => {
    const g = Game.create(sysadmin, 'sysadmin', 7);
    g.s.floor = 5; g.buildFloor();
    const boss = g.s.enemies.find(e => e.def === 'ransomware')!;
    g.s.enemies = [boss]; boss.hp = 1; g.s.player.x = boss.x - 1; g.s.player.y = boss.y;
    g.act({ type: 'move', dx: 1, dy: 0 });
    expect(g.s.status).toBe('won');
    const d = Game.create(sysadmin, 'pentester', 7);
    d.s.player.hp = 1; d.s.hazard[d.s.player.y * 40 + d.s.player.x] = 1;
    d.act({ type: 'wait' });
    expect(d.s.status).toBe('dead');
    expect(d.act({ type: 'wait' })).toBe(false);
  });
  it('las 3 clases sobreviven a miles de acciones aleatorias sin romperse', () => {
    for (let seed = 1; seed <= 150; seed++) {
      const g = Game.create(sysadmin, sysadmin.classes[seed % 3].id, seed);
      let r = seed;
      for (let i = 0; i < 400 && g.s.status === 'playing'; i++) {
        r = (r * 48271) % 2147483647;
        const k = r % 10;
        if (k < 4) g.act({ type: 'move', dx: [1, -1, 0, 0][k], dy: [0, 0, 1, -1][k] });
        else if (k === 4) g.act({ type: 'attack' });
        else if (k === 5) g.act({ type: 'skill', slot: 0 });
        else if (k === 6) g.act({ type: 'skill', slot: 1 });
        else if (k === 7) g.act({ type: 'use', slot: 0 });
        else if (k === 8) g.act({ type: 'descend' });
        else g.act({ type: 'wait' });
        expect(g.s.player.hp).toBeGreaterThanOrEqual(0);
        expect(g.s.player.cpu).toBeGreaterThanOrEqual(0);
        expect(g.walkable(g.s.player)).toBe(true);
      }
    }
  });
});
describe('sprites', () => {
  it('son 12x12, usan la paleta y existen todos', () => {
    for (const rows of Object.values(sprites)) { expect(rows).toHaveLength(12); for (const r of rows) { expect(r).toHaveLength(12); for (const c of r) if (c !== '.') expect(palette[c]).toBeDefined(); } }
    for (const d of [...sysadmin.classes, ...sysadmin.enemies, ...sysadmin.items]) expect(sprites[d.sprite]).toBeDefined();
  });
});
