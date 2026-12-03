/** Enemigos y peligro del acto 2: lo que avisan, lo que hieren y cómo se evita. */
import { describe, expect, it } from 'vitest';
import { botnets, lanesNow, LANE_SPEED } from '../src/engine/cloud';
import { Game } from '../src/engine/game';
import { campaignOf } from '../src/engine/meta';
import { emptySave } from '../src/engine/save';
import { sysadmin } from '../src/themes/sysadmin';
import { arena, count, dummy, run, X, Y } from './helpers';

const cls = sysadmin.classes[0], act2 = sysadmin.acts![1];
const ticks = (s: number) => Math.round(s * 60);
const strike = (g: Game, e: ReturnType<typeof dummy>, from: { x: number; y: number }) =>
  (g as unknown as { strike: (e: unknown, raw: number, p: boolean, push: { x: number; y: number }) => void }).strike(e, 5, false, { x: e.x - from.x, y: e.y - from.y });
const start = (floor: number, seed = 7) => {
  const g = Game.create(sysadmin, cls.id, seed, undefined, { ...campaignOf(sysadmin, cls, emptySave().profile), act: 2, routes: true });
  g.s.offer = null; delete g.s.picks;
  for (let f = 1; f < floor; f++) { g.s.floor = f + 1; g.buildFloor(); }
  return g;
};

describe('Bots de botnet', () => {
  /** Tres bots juntos, quietos, con el jugador dentro del círculo. */
  const pack = () => {
    const g = arena(), bots = [dummy(g, 1, 0, 'bot'), dummy(g, 1, 120, 'bot'), dummy(g, 1, 240, 'bot')];
    for (const b of bots) b.stun = 999;
    return { g, bots, def: g.enemyDef(bots[0]).botnet! };
  };
  it('sale en grupos de tres, pegados', () => {
    const g = start(1);
    const bots = g.s.enemies.filter(e => e.def === 'bot');
    expect(bots.length % 3).toBe(0);
    expect(bots.length).toBeGreaterThanOrEqual(3);
    for (const e of bots.slice(0, 3)) expect(bots.filter(o => o !== e && Math.hypot(o.x - e.x, o.y - e.y) <= 3.2).length).toBeGreaterThanOrEqual(2);
  });
  it('avisa antes de descargar y hiere solo si sigues dentro del círculo', () => {
    const { g, def } = pack(), hp = g.s.player.hp;
    run(g, ticks(def.rest) + 3);
    const net = botnets(g)[0];
    expect(net.armed).toBe(true);
    expect(g.s.player.hp).toBe(hp);
    run(g, ticks(def.warn));
    expect(g.s.player.hp).toBeLessThan(hp);
    expect(count(g, 'discharge')).toBe(1);
  });
  it('salir del círculo antes de que acabe te libra', () => {
    const { g, def } = pack(), hp = g.s.player.hp;
    run(g, ticks(def.rest) + 3);
    g.s.player.x = X + 6; g.s.player.y = Y + 6;
    run(g, ticks(def.warn) + 2);
    expect(g.s.player.hp).toBe(hp);
    expect(count(g, 'discharge')).toBe(1);
  });
  it('matar a uno corta la carga', () => {
    const { g, bots, def } = pack();
    run(g, ticks(def.rest) + 10);
    expect(botnets(g)[0].armed).toBe(true);
    g.s.enemies = g.s.enemies.filter(e => e !== bots[0]);
    run(g, 2);
    expect(botnets(g)).toHaveLength(0);
    run(g, ticks(def.warn + 1));
    expect(count(g, 'discharge')).toBe(0);
  });
  it('separarlos corta la carga', () => {
    const { g, bots, def } = pack();
    run(g, ticks(def.rest) + 10);
    bots[0].x = X + 7; bots[0].y = Y + 7;
    run(g, ticks(def.warn + 1));
    expect(count(g, 'discharge')).toBe(0);
  });
  it('tras descargar callan antes de volver a hacerlo', () => {
    const { g, def } = pack();
    run(g, ticks(def.rest + def.warn) + 6);
    expect(count(g, 'discharge')).toBe(1);
    g.s.player.hp = g.s.player.maxHp;
    run(g, ticks(def.rest) - 20);
    expect(botnets(g)[0]?.armed ?? false).toBe(false);
  });
});

describe('WAF', () => {
  it('de frente no recibe daño; por detrás, sí', () => {
    const g = arena(), e = dummy(g, 2, 0, 'waf'), hp = e.hp;
    e.face = Math.PI; e.stun = 0;
    strike(g, e, g.s.player);
    expect(e.hp).toBe(hp);
    expect(count(g, 'ward')).toBe(1);
    e.face = 0;
    strike(g, e, g.s.player);
    expect(e.hp).toBeLessThan(hp);
  });
  it('el escudo cubre exactamente el arco que se dibuja', () => {
    const g = arena(), e = dummy(g, 2, 0, 'waf'), arc = g.enemyDef(e).shield!.arc, hp = e.hp;
    e.face = Math.PI + (arc - 0.05);
    strike(g, e, g.s.player);
    expect(e.hp).toBe(hp);
    e.face = Math.PI + (arc + 0.1);
    strike(g, e, g.s.player);
    expect(e.hp).toBeLessThan(hp);
  });
  it('gira despacio hacia ti: rodearlo funciona', () => {
    const g = arena(), e = dummy(g, 2, 0, 'waf', false), turn = g.enemyDef(e).shield!.turn;
    e.cooldown = 99;
    e.face = Math.PI;
    run(g, 6);
    // Ha girado como mucho lo que permite su velocidad.
    expect(Math.abs(e.face! - Math.PI)).toBeLessThanOrEqual(turn * (6 / 60) + 1e-6);
  });
  it('tras atacar baja el escudo y se le puede pegar de frente', () => {
    const g = arena(), e = dummy(g, 2, 0, 'waf', false), hp = e.hp, drop = g.enemyDef(e).shield!.drop;
    e.face = Math.PI; e.cooldown = 99;
    e.act = { kind: 'melee', phase: 'wind', age: 0, dx: -1, dy: 0 };
    run(g, 1);
    e.act = null;
    run(g, 1);
    expect(e.lower).toBeGreaterThan(0);
    strike(g, e, g.s.player);
    expect(e.hp).toBeLessThan(hp);
    run(g, ticks(drop) + 2);
    expect(e.lower).toBe(0);
  });
  it('un dormido no se protege', () => {
    const g = arena(), e = dummy(g, 2, 0, 'waf'), hp = e.hp;
    e.awake = false; e.face = Math.PI;
    strike(g, e, g.s.player);
    expect(e.hp).toBeLessThan(hp);
  });
});

describe('Réplica con retardo', () => {
  /** Hace que el jugador recorra un camino y después deja a la réplica lista para avisar. */
  const walked = () => {
    const g = arena(), p = g.s.player;
    p.x = X - 3;
    for (let i = 0; i < 90; i++) g.step({ mx: 1, my: 0, aim: null, attack: false });
    const e = dummy(g, 4, 0, 'echo', false);
    e.x = p.x + 4; e.cooldown = 0;
    return { g, e, def: g.enemyDef(e).echo! };
  };
  it('avisa con tu rastro y espera el retardo antes de salir', () => {
    const { g, e, def } = walked();
    run(g, 1);
    expect(e.echo?.phase).toBe('warn');
    expect(e.echo!.path.length).toBeGreaterThan(3);
    run(g, ticks(def.delay) - 5);
    expect(e.echo?.phase).toBe('warn');
    run(g, 8);
    expect(e.echo?.phase).toBe('run');
  });
  it('recorre el camino y hiere si vuelves sobre tus pasos', () => {
    const { g, e, def } = walked(), hp = g.s.player.hp;
    run(g, 1);
    const start = { ...e.echo!.path[0] };
    run(g, ticks(def.delay) + 2);
    expect(Math.hypot(e.x - start.x, e.y - start.y)).toBeLessThan(1.2);
    // El jugador sigue donde acabó el rastro: la réplica llega a él.
    run(g, ticks(1.2));
    expect(g.s.player.hp).toBeLessThan(hp);
  });
  it('si te apartas del camino no te toca', () => {
    const { g, e, def } = walked(), hp = g.s.player.hp;
    run(g, 1);
    g.s.player.y += 3;
    run(g, ticks(def.delay + 1.5));
    expect(g.s.player.hp).toBe(hp);
    expect(e.echo).toBeUndefined();
    expect(e.cooldown).toBeGreaterThan(0);
  });
  it('un golpe durante el aviso lo corta', () => {
    const { g, e } = walked();
    run(g, 1);
    expect(e.echo?.phase).toBe('warn');
    strike(g, e, { x: e.x + 1, y: e.y });
    run(g, 2);
    expect(e.echo).toBeUndefined();
  });
  it('sin camino recorrido no avisa', () => {
    const g = arena(), e = dummy(g, 4, 0, 'echo', false);
    e.cooldown = 0;
    run(g, 5);
    expect(e.echo).toBeUndefined();
  });
});

describe('Autoescalador', () => {
  const scaler = () => { const g = arena(), e = dummy(g, 6, 0, 'scaler', false); e.cooldown = 0; return { g, e, def: g.enemyDef(e).scaler! }; };
  it('avisa dónde saldrá el pod y lo crea al terminar', () => {
    const { g, e, def } = scaler();
    run(g, 2);
    expect(e.build).toBeDefined();
    const at = { ...e.build!.at };
    run(g, ticks(def.warn) + 2);
    const pod = g.s.enemies.find(o => o.owner === e.uid)!;
    expect(pod).toBeDefined();
    expect(Math.hypot(pod.x - at.x, pod.y - at.y)).toBeLessThan(0.01);
  });
  it('no pasa de tres pods vivos', () => {
    const { g, e, def } = scaler();
    run(g, ticks((def.every + def.warn) * 6));
    expect(g.s.enemies.filter(o => o.owner === e.uid)).toHaveLength(def.max);
  });
  it('los pods no dan premio ni experiencia', () => {
    const { g, e, def } = scaler();
    run(g, ticks(def.warn) + 10);
    const pod = g.s.enemies.find(o => o.owner === e.uid)!;
    pod.born = 0; pod.hp = 1;
    const coins = g.s.coins, xp = g.s.player.xp, level = g.s.player.level;
    strike(g, pod, g.s.player);
    expect(g.s.enemies.includes(pod)).toBe(false);
    expect([g.s.coins, g.s.player.xp, g.s.player.level]).toEqual([coins, xp, level]);
  });
  it('no ataca: te acercas y se aparta', () => {
    const { g, e } = scaler();
    e.x = g.s.player.x + 1.5; e.y = g.s.player.y; e.cooldown = 99;
    const hp = g.s.player.hp, d0 = Math.hypot(e.x - g.s.player.x, e.y - g.s.player.y);
    run(g, 120);
    expect(g.s.player.hp).toBe(hp);
    expect(Math.hypot(e.x - g.s.player.x, e.y - g.s.player.y)).toBeGreaterThan(d0);
  });
});

describe('carriles de tráfico', () => {
  it('no hay carriles en el piso 1 y sí desde el 2', () => {
    expect(start(1).s.lanes).toBeUndefined();
    for (const f of [2, 3, 4]) expect(start(f).s.lanes?.length, `piso ${f}`).toBe(act2.floors[f - 1].lanes!.count);
  });
  it('nunca cruzan la sala de entrada ni la de la bajada', () => {
    for (let seed = 1; seed <= 12; seed++) for (const f of [2, 3, 4]) {
      const g = start(f, seed), s = g.s, from = s.player, stairs = s.stairs;
      for (const l of s.lanes ?? []) {
        expect(from.x >= l.x0 && from.x < l.x1 + 1 && from.y >= l.y0 && from.y < l.y1 + 1, `entrada ${seed}/${f}`).toBe(false);
        if (stairs) expect(Math.abs((l.x0 + l.x1) / 2 - stairs.x) < 3 && Math.abs((l.y0 + l.y1) / 2 - stairs.y) < 3, `bajada ${seed}/${f}`).toBe(false);
        // Todas las casillas son suelo.
        for (let y = l.y0; y <= l.y1; y++) for (let x = l.x0; x <= l.x1; x++) expect(g.isFloor(x + 0.5, y + 0.5), `suelo ${seed}/${f}/${x},${y}`).toBe(true);
      }
    }
  });
  const lane = (g: Game, flip = 0) => { g.s.lanes = [{ x0: 8, x1: 14, y0: 10, y1: 11, axis: 'x', sign: 1, flip }]; };
  it('arrastra por igual al jugador y a los enemigos, sin hacer daño', () => {
    const g = arena(), e = dummy(g, 2, 0, 'bug', false);
    e.cooldown = 99; e.stun = 0; e.awake = false;
    lane(g);
    const hp = g.s.player.hp, p0 = g.s.player.x, e0 = e.x;
    run(g, 30);
    expect(g.s.player.x - p0).toBeCloseTo(LANE_SPEED * 0.5, 1);
    expect(e.x - e0).toBeGreaterThan(0.5);
    expect(g.s.player.hp).toBe(hp);
  });
  it('fuera de la franja no arrastra', () => {
    const g = arena(); lane(g); g.s.player.y = 13.5;
    const x0 = g.s.player.x;
    run(g, 30);
    expect(g.s.player.x).toBe(x0);
  });
  it('se detiene en la pared', () => {
    const g = arena(); lane(g); g.s.player.x = 37.5; g.s.player.y = 10.5; g.s.lanes![0].x1 = 38;
    run(g, 120);
    expect(g.s.player.x).toBeLessThan(39 - 0.3 + 1e-6);
  });
  it('en el piso 4 cambia de sentido cada 6 s y parpadea antes', () => {
    const g = arena(); lane(g, 6);
    expect(lanesNow(g)[0]).toMatchObject({ dx: 1, blink: false });
    g.s.ticks = ticks(5.2);
    expect(lanesNow(g)[0]).toMatchObject({ dx: 1, blink: true });
    g.s.ticks = ticks(6) + 1;
    expect(lanesNow(g)[0]).toMatchObject({ dx: -1, blink: false });
    g.s.ticks = ticks(12) + 1;
    expect(lanesNow(g)[0].dx).toBe(1);
  });
  it('la esquiva no se ve arrastrada', () => {
    const g = arena(); lane(g);
    g.step({ mx: 0, my: -1, aim: null, attack: false, dodge: true });
    expect(g.dashing).toBe(true);
  });
});

describe('el acto 1 y el modo clásico no cambian', () => {
  it('ningún enemigo del acto 2 sale fuera de él', () => {
    const ids = ['bot', 'waf', 'echo', 'scaler', 'pod'];
    for (const id of ids) expect(sysadmin.enemies.find(d => d.id === id)?.actOnly).toBe(true);
    for (const f of sysadmin.acts![0].floors) for (const id of [f.signature.id, ...f.pool]) expect(ids).not.toContain(id);
    for (let seed = 1; seed <= 8; seed++) {
      const g = Game.create(sysadmin, cls.id, seed);
      for (let f = 1; f <= 5; f++) { g.s.floor = f; g.buildFloor(); expect(g.s.enemies.every(e => !ids.includes(e.def))).toBe(true); expect(g.s.lanes).toBeUndefined(); }
    }
  });
});
