/** El jefe del acto 1: fases, ataques, avisos que coinciden con el daño y que no haya forma de ganarle gratis. */
import { describe, expect, it } from 'vitest';
import { Game, IDLE, DT, PLAYER_R } from '../src/engine/game';
import { legacySees } from '../src/engine/legacy';
import { inGap, ringRadius, stripBands, touchRect, trayLength } from '../src/engine/hitbox';
import type { Enemy, LegacyMove, LegacyMoveKind } from '../src/engine/types';
import { sysadmin } from '../src/themes/sysadmin';
import { arena, count, run, wall, X, Y } from './helpers';

const D = sysadmin.enemies.find(e => e.id === 'legacy')!.legacy!;
const strike = (g: Game, e: Enemy, dmg: number) => (g as any).strike(e, dmg, true);
/** El jefe a `dist` casillas a la derecha del jugador, despierto y sin atacar hasta que se pida. */
function fight(dist = 4) {
  const g = arena('sysadmin'), p = g.s.player;
  g.spawn('legacy', { x: p.x + dist, y: p.y });
  const e = g.s.enemies[0];
  Object.assign(e, { awake: true, hp: 1000, maxHp: 1000 });
  e.boss!.area = { x0: 1, y0: 1, x1: g.s.w - 1, y1: g.s.h - 1 };
  e.boss!.rest = 999;
  p.hp = p.maxHp = 999;
  return { g, e, p, b: e.boss! };
}
/** Lanza un ataque concreto ya, como lo haría el jefe. */
function cast(g: Game, e: Enemy, move: Partial<LegacyMove> & { kind: LegacyMoveKind }) {
  const p = g.s.player, len = Math.hypot(p.x - e.x, p.y - e.y) || 1;
  e.boss!.move = { age: 0, dx: (p.x - e.x) / len, dy: (p.y - e.y) / len, ...move };
  e.boss!.rest = 999;
}
const secs = (t: number) => Math.round(t / DT);
const hurts = (g: Game) => count(g, 'hurt');

describe('El Legacy: cuerpo y fases', () => {
  it('es el jefe del último piso del acto y no toca la clásica', () => {
    expect(sysadmin.acts![0].bossId).toBe('legacy');
    expect(sysadmin.bossId).toBe('ransomware');
  });

  it('no se mueve, ni se le empuja, aturde o corta', () => {
    const { g, e } = fight(2.4);
    const at = { x: e.x, y: e.y };
    cast(g, e, { kind: 'whip' });
    strike(g, e, 20);
    run(g, 10);
    expect({ x: e.x, y: e.y }).toEqual(at);
    expect(e.stun).toBe(0);
    expect(e.boss!.move?.kind).toBe('whip');
  });

  it('no puedes meterte dentro de él', () => {
    const { g, e, p } = fight(3);
    run(g, 120, { mx: 1 });
    expect(Math.hypot(e.x - p.x, e.y - p.y)).toBeGreaterThanOrEqual(D.body);
  });

  it('un golpe enorme no se salta fases: la vida se queda en la marca', () => {
    const { g, e, b } = fight();
    strike(g, e, 99999);
    expect(b.phase).toBe(2);
    expect(e.hp).toBe(650);
    run(g, secs(D.shift) + 1);
    strike(g, e, 99999);
    expect(b.phase).toBe(3);
    expect(e.hp).toBe(300);
    expect(g.s.status).toBe('playing');
  });

  it('al cambiar de fase es intocable 1,2 s, limpia sus disparos y anuncia el nombre', () => {
    const { g, e, b } = fight();
    g.shoot(e, { x: 0, y: 1 }, 1, 5, 3, false, 'x');
    strike(g, e, 400);
    expect(b.shift).toBeCloseTo(1.2);
    expect(g.s.projectiles).toHaveLength(0);
    expect(g.fx.find(f => f.kind === 'phase')?.text).toBe('Parche en caliente');
    const hp = e.hp;
    strike(g, e, 100);
    expect(e.hp).toBe(hp);
    run(g, secs(D.shift) + 1);
    strike(g, e, 100);
    expect(e.hp).toBeLessThan(hp);
  });

  it('colgado recibe un 25 % más', () => {
    const a = fight(), c = fight();
    cast(c.g, c.e, { kind: 'hang' });
    strike(a.g, a.e, 100);
    strike(c.g, c.e, 100);
    expect(1000 - c.e.hp).toBe(Math.round((1000 - a.e.hp) * 1.25));
  });

  it('en la segunda fase se cuelga cada tres ataques', () => {
    const { g, b, p } = fight(5);
    b.phase = 2; b.rest = 0;
    const seen: string[] = [];
    let last: unknown = null;
    for (let i = 0; i < secs(40) && seen.length < 8; i++) {
      p.hp = 999; Object.assign(p, { x: X, y: Y });
      g.step(IDLE);
      if (b.move && b.move !== last) seen.push(b.move.kind);
      last = b.move;
    }
    expect(seen[3]).toBe('hang');
    expect(seen[7]).toBe('hang');
    expect(seen.filter(k => k === 'hang')).toHaveLength(2);
  });

  it('descansa un 20 % menos en la última fase y entonces se arrastra', () => {
    expect(D.rest[2]).toBeCloseTo(D.rest[1] * 0.8);
    const { g, e, b } = fight(6);
    b.phase = 3;
    run(g, secs(1));
    expect(e.x).toBeCloseTo(X + 6 - D.crawl, 1);
  });

  it('al caer da 10 commits, gana el intento y se apaga', () => {
    const { g, e, b } = fight();
    b.phase = 3;
    const before = g.s.shards!;
    strike(g, e, 99999);
    expect(g.s.status).toBe('won');
    expect(g.s.shards! - before).toBe(10);
    expect(g.events).toContain('shutdown');
    expect(count(g, 'shutdown')).toBe(1);
  });

  it('no recupera vida si te escondes, y entonces tampoco ataca', () => {
    const { g, e, b, p } = fight(6);
    for (let y = 1; y < g.s.h - 1; y++) wall(g, 13, y);
    b.rest = 0; e.hp = 500;
    run(g, secs(8));
    expect(b.move).toBeNull();
    expect(e.hp).toBe(500);
    expect(p.hp).toBe(999);
  });
});

describe('El Legacy: lo que se ve es lo que hiere', () => {
  it('la bandeja avisa, hiere solo al salir y luego se queda quieta para pegarle', () => {
    const { g, e, p } = fight(4);
    cast(g, e, { kind: 'tray' });
    run(g, secs(D.tray.aim) - 1);
    expect(hurts(g)).toBe(0);
    expect(trayLength(D, e.boss!.move!)).toBe(0);
    run(g, secs(D.tray.out) + 2);
    expect(hurts(g)).toBe(1);
    p.invuln = 0;
    run(g, secs(D.tray.hold) - 4);
    expect(hurts(g)).toBe(1);
    expect(trayLength(D, e.boss!.move!)).toBeGreaterThan(5);
  });

  it('la bandeja se esquiva dando un paso al lado cuando la franja queda fija', () => {
    const { g, e } = fight(4);
    cast(g, e, { kind: 'tray' });
    run(g, secs(D.tray.aim - D.tray.lock) + 1);
    run(g, secs(D.tray.lock + D.tray.out), { my: 1 });
    expect(hurts(g)).toBe(0);
  });

  it('la impresora lanza tres ráfagas de papel en abanico', () => {
    const { g, e } = fight(5);
    cast(g, e, { kind: 'print', burst: 0 });
    const seen = new Set<number>();
    for (let i = 0; i < secs(D.print.warn * D.print.bursts) + 2; i++) {
      g.step(IDLE);
      for (const q of g.s.projectiles) if (q.look === 'paper') seen.add(q.uid);
    }
    expect(seen.size).toBe(D.print.count * D.print.bursts);
    expect(e.boss!.move).toBeNull();
  });

  it('entre dos líneas de la impresora no te da', () => {
    const { g, e } = fight(5);
    const a = D.print.spread / (D.print.count - 1) / 2;
    cast(g, e, { kind: 'print', burst: 0, dx: -Math.cos(a), dy: -Math.sin(a) });
    run(g, secs(D.print.warn) + secs(0.55));
    expect(hurts(g)).toBe(0);
  });

  it('el cortafuegos quema el papel', () => {
    const { g, e, p } = fight(5);
    p.shield = 10; p.shieldTurns = 5;
    cast(g, e, { kind: 'print', burst: 0 });
    run(g, secs(D.print.warn) + secs(1));
    expect(count(g, 'block')).toBeGreaterThan(0);
    expect(hurts(g)).toBe(0);
  });

  it.each([[2.4, 1], [D.whip.radius + PLAYER_R + 0.1, 0]])('el latigazo a %f casillas hiere %i veces', (dist, hits) => {
    const { g, e } = fight(dist);
    cast(g, e, { kind: 'whip' });
    run(g, secs(D.whip.windup) - 1);
    expect(hurts(g)).toBe(0);
    run(g, 2);
    expect(hurts(g)).toBe(hits);
  });

  it('si te pegas a él usa el latigazo, y no dos veces seguidas', () => {
    const { g, b, p } = fight(2);
    b.rest = 0;
    run(g, 1);
    expect(b.move?.kind).toBe('whip');
    run(g, secs(D.whip.windup + D.rest[0]) + 2);
    expect(p.hp).toBeLessThan(999);
    expect(b.move?.kind).not.toBe('whip');
  });

  it('las franjas siempre dejan hueco suficiente', () => {
    const area = { x0: 4, y0: 3, x1: 16, y1: 12 };
    for (let offset = 0; offset < D.strips.period; offset += 0.1) for (const axis of ['x', 'y'] as const) {
      const bands = stripBands(D, area, { kind: 'strips', age: 0, dx: 0, dy: 0, axis, offset });
      expect(bands.every(q => (axis === 'x' ? q.x1 - q.x0 : q.y1 - q.y0) <= D.strips.width + 1e-9)).toBe(true);
      let free = 0, total = 0;
      for (let a = (axis === 'x' ? area.x0 : area.y0) + PLAYER_R; a < (axis === 'x' ? area.x1 : area.y1) - PLAYER_R; a += 0.05, total++) {
        const at = axis === 'x' ? { x: a, y: 7 } : { x: 9, y: a };
        if (!bands.some(q => touchRect(q, at, PLAYER_R * 0.5))) free++;
      }
      expect(free / total).toBeGreaterThan(0.3);
    }
  });

  it.each([true, false])('las franjas hieren solo encendidas y solo encima (encima: %s)', inside => {
    const { g, e, p } = fight(4);
    cast(g, e, { kind: 'strips', axis: 'x', offset: 0.4 });
    const bands = stripBands(D, e.boss!.area, e.boss!.move!);
    p.x = inside ? (bands[3].x0 + bands[3].x1) / 2 : (bands[3].x1 + bands[4].x0) / 2;
    run(g, secs(D.strips.warn) - 1);
    expect(hurts(g)).toBe(0);
    run(g, secs(D.strips.live) + 2);
    expect(hurts(g)).toBe(inside ? 1 : 0);
  });

  it('invoca como mucho dos zombis, que no dan premio', () => {
    const { g, e, p } = fight(5);
    const minions = () => g.s.enemies.filter(o => o.heir);
    for (let i = 0; i < 3; i++) { cast(g, e, { kind: 'summon' }); run(g, secs(D.summon.open) + 2); }
    expect(minions()).toHaveLength(2);
    expect(minions().every(z => z.def === 'zombie')).toBe(true);
    run(g, 40);
    const coins = g.s.coins, xp = p.xp, z = minions()[0];
    expect(g.enemyName(z)).toBe('Proceso zombi');
    strike(g, z, 9999);
    expect(g.s.enemies.some(o => o.uid === z.uid)).toBe(false);
    expect(g.s.coins).toBe(coins);
    expect(p.xp).toBe(xp);
    expect(g.s.loot).toHaveLength(0);
  });

  it.each([[Math.PI, 0], [0, 1]])('el anillo con el hueco hacia %f hiere %i veces', (angle, times) => {
    const { g, e } = fight(5);
    cast(g, e, { kind: 'ring', angle });
    run(g, secs(D.ring.charge) - 1);
    expect(hurts(g)).toBe(0);
    run(g, secs(2));
    expect(hurts(g)).toBe(times);
    expect(inGap(Math.PI, Math.PI, D.ring.gap)).toBe(true);
  });

  it('el anillo se atraviesa esquivando', () => {
    const { g, e } = fight(5);
    cast(g, e, { kind: 'ring', angle: 0 });
    while (ringRadius(D, e.boss!.move!) < 5 - 0.8) g.step(IDLE);
    g.step({ ...IDLE, mx: 1, dodge: true });
    run(g, secs(1.5));
    expect(hurts(g)).toBe(0);
  });

  it('el hueco del anillo nunca sale donde estás', () => {
    for (let seed = 0; seed < 30; seed++) {
      const { g, e, b, p } = fight(5);
      g.s.rng = seed * 977 + 1; b.phase = 3; b.rest = 0;
      run(g, 1);
      expect(b.move?.kind).toBe('ring');
      expect(inGap(Math.atan2(p.y - e.y, p.x - e.x), b.move!.angle!, D.ring.gap)).toBe(false);
    }
  });

  it('una partida guardada a mitad de un ataque vuelve sin él y con tiempo para reaccionar', () => {
    const { g, e } = fight();
    cast(g, e, { kind: 'tray' });
    const loaded = new Game(sysadmin, JSON.parse(JSON.stringify(g.s)));
    const boss = loaded.s.enemies.find(o => o.uid === e.uid)!;
    expect(boss.boss!.move).toBeNull();
    expect(boss.boss!.rest).toBeGreaterThanOrEqual(1);
  });
});

describe('El Legacy: no se le gana gratis', () => {
  it('desde cualquier sitio desde el que se le puede disparar, te ve y te alcanza', () => {
    // El alcance más largo del jugador es la habilidad que atraviesa: 14 casillas/s durante 0,6 s.
    const reach = 14 * 0.6 + D.hurt;
    expect(D.print.range).toBeGreaterThanOrEqual(reach);
    expect(D.ring.reach).toBeGreaterThanOrEqual(reach);
    let spots = 0;
    for (let seed = 1; seed <= 25; seed++) {
      const g = Game.create(sysadmin, sysadmin.classes[1].id, seed);
      g.s.floor = 4; g.s.act = 1; g.buildFloor();
      const boss = g.s.enemies.find(o => o.boss)!;
      expect(boss).toBeDefined();
      for (let i = 0; i < g.s.tiles.length; i++) for (const [ox, oy] of [[0.5, 0.5], [0.31, 0.31], [0.69, 0.69], [0.31, 0.69], [0.69, 0.31]]) {
        const at = { x: (i % g.s.w) + ox, y: Math.floor(i / g.s.w) + oy };
        // Un disparo tuyo solo acierta si hay línea hasta su centro.
        if (!g.fits(at.x, at.y, PLAYER_R) || Math.hypot(at.x - boss.x, at.y - boss.y) > reach || !g.clearPath(at, boss)) continue;
        spots++;
        Object.assign(g.s.player, at);
        expect(legacySees(g, boss), `semilla ${seed} en ${at.x},${at.y}`).toBe(true);
      }
    }
    expect(spots).toBeGreaterThan(1000);
  });

  it.each([1, 2, 3] as const)('quieto en una esquina de la sala, en la fase %i te acaba alcanzando', phase => {
    const { g, e, b, p } = fight(4);
    b.area = { x0: 8, y0: 6, x1: 20, y1: 15 };
    Object.assign(e, { x: 14, y: 10.5 });
    Object.assign(p, { x: 8.4, y: 6.4 });
    b.phase = phase; b.rest = 0;
    for (let i = 0; i < secs(25); i++) g.step(IDLE);
    expect(p.hp).toBeLessThan(979);
  });
});
