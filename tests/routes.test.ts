import { describe, expect, it } from 'vitest';
import { Game, IDLE } from '../src/engine/game';
import { lineOfSight } from '../src/engine/fov';
import { CHESTS_PER_FLOOR } from '../src/engine/gear';
import { FLOOR, type Room } from '../src/engine/map';
import { campaignOf } from '../src/engine/meta';
import { mapCell, mapMarks } from '../src/engine/minimap';
import { forksOf, gatesOf, generateRoutes, inRoom, isShut, type RouteLayout } from '../src/engine/routes';
import { actRunOf, emptySave, loadSave } from '../src/engine/save';
import type { GameState, Pos } from '../src/engine/types';
import { sysadmin } from '../src/themes/sysadmin';

const act = sysadmin.acts![0];
const cls = sysadmin.classes[0];
const copy = <T>(v: T): T => JSON.parse(JSON.stringify(v));
const campaign = (routes: boolean) => ({ ...campaignOf(sysadmin, cls, emptySave().profile), act: act.id, routes });
const actGame = (seed: number, routes = true) => Game.create(sysadmin, cls.id, seed, undefined, campaign(routes));
function down(g: Game) {
  const s = g.s;
  Object.assign(s.player, { x: s.stairs!.x + 0.5, y: s.stairs!.y + 0.5 });
  expect(g.descend()).toBe(true);
  if (g.choosing) g.choose(0);
}
/** Una partida del acto en el piso pedido. */
function onFloor(seed: number, floor: number, routes = true) {
  const g = actGame(seed, routes);
  while (g.s.floor < floor) down(g);
  return g;
}
/** La primera semilla a partir de esta en la que el piso trae todas las salas pedidas. */
function floorWith(seed: number, floor: number, ...kinds: string[]) {
  for (let n = 0; n < 80; n++) {
    const g = onFloor(seed + n * 997, floor), there = forksOf(g.s).flatMap(f => f.options.map(o => o.kind as string));
    if (kinds.every(k => there.includes(k))) return g;
  }
  throw new Error(`ninguna semilla trae ${kinds.join(' y ')} en el piso ${floor}`);
}
const mid = (r: Room): Pos => ({ x: r.x + (r.w >> 1) + 0.5, y: r.y + (r.h >> 1) + 0.5 });

const W = 40, H = 26;
/** Casillas alcanzables andando desde `from`, sin pisar las de `blocked`. */
function reach(tiles: number[], from: Pos, blocked = new Set<number>()) {
  const start = Math.floor(from.y) * W + Math.floor(from.x), seen = new Set([start]), todo = [start];
  while (todo.length) {
    const i = todo.pop()!;
    for (const n of [i - 1, i + 1, i - W, i + W]) if (tiles[n] === FLOOR && !blocked.has(n) && !seen.has(n)) { seen.add(n); todo.push(n); }
  }
  return seen;
}
const tilesOf = (r: Room) => Array.from({ length: r.w * r.h }, (_, k) => (r.y + Math.floor(k / r.w)) * W + r.x + (k % r.w));
const centreIndex = (r: Room) => { const c = mid(r); return Math.floor(c.y) * W + Math.floor(c.x); };

describe('el trazado con bifurcaciones', () => {
  const cases: [string, number, { w: number; h: number } | undefined][] = [
    ['una bifurcación', 1, undefined], ['dos bifurcaciones', 2, undefined], ['con sala final', 1, { w: 12, h: 9 }],
  ];
  it.each(cases)('%s: elijas lo que elijas se llega a la salida y la otra sala queda sellada', (_, count, final) => {
    for (let seed = 1; seed <= 1500; seed++) {
      const layout: RouteLayout = generateRoutes({ rng: seed * 7919 }, W, H, count, final);
      const { tiles, rooms, forks } = layout, where = `semilla ${seed}`;
      expect(forks, where).toHaveLength(count);
      const start = mid(rooms[0]), end = rooms[rooms.length - 1], all = [...rooms, ...forks.flatMap(f => f.map(o => o.room))];
      if (final) { expect(end.w).toBeGreaterThanOrEqual(final.w); expect(end.h).toBeGreaterThanOrEqual(final.h); }
      // Salas dentro del mapa y sin pisarse ni tocarse.
      for (const [i, a] of all.entries()) {
        expect(a.x >= 1 && a.y >= 1 && a.x + a.w <= W - 1 && a.y + a.h <= H - 1, where).toBe(true);
        for (const b of all.slice(i + 1)) expect(a.x <= b.x + b.w && a.x + a.w >= b.x && a.y <= b.y + b.h && a.y + a.h >= b.y, where).toBe(false);
      }
      // El borde del mapa es pared.
      expect(tiles.every((t, i) => t !== FLOOR || (i % W > 0 && i % W < W - 1 && i >= W && i < W * (H - 1))), where).toBe(true);
      // Sin cerrar nada se llega a todas partes.
      const open = reach(tiles, start);
      for (const r of all) expect(open.has(centreIndex(r)), where).toBe(true);
      for (const [f, fork] of forks.entries()) {
        for (const o of fork) for (const g of o.gates) expect(tiles[g], where).toBe(FLOOR);
        // No hay otro camino: sin pasar por ninguna de las dos salas no se llega a la salida.
        const none = reach(tiles, start, new Set(fork.flatMap(o => o.gates)));
        expect(none.has(centreIndex(end)), `${where}: se rodea la bifurcación ${f}`).toBe(false);
        // Desde la sala común se ven las dos entradas sin haber pisado ninguna de las dos salas.
        const before = reach(tiles, start, new Set(fork.flatMap(o => tilesOf(o.room))));
        for (const o of fork) expect(before.has(o.gates[0]), where).toBe(true);
      }
      // Todas las combinaciones de elecciones.
      for (let mask = 0; mask < 1 << count; mask++) {
        const shut = new Set(forks.flatMap((fork, f) => fork[1 - ((mask >> f) & 1)].gates));
        const got = reach(tiles, start, shut);
        for (const r of rooms) expect(got.has(centreIndex(r)), `${where}, elección ${mask}: sala inalcanzable`).toBe(true);
        for (const [f, fork] of forks.entries()) {
          const chosen = (mask >> f) & 1;
          expect(got.has(centreIndex(fork[chosen].room)), where).toBe(true);
          expect(tilesOf(fork[1 - chosen].room).some(i => got.has(i)), `${where}: la sala cerrada tiene otra entrada`).toBe(false);
        }
      }
    }
  });
});

describe('salas y puertas en la partida', () => {
  const SEEDS = Array.from({ length: 60 }, (_, i) => i * 31 + 5);

  it('sin activarlas, el acto es el mismo de siempre', () => {
    for (const seed of SEEDS.slice(0, 10)) {
      const g = actGame(seed, false);
      for (let floor = 1; floor <= 4; floor++) {
        if (floor > 1) down(g);
        expect(g.s.routes).toBeUndefined();
        expect(g.s.chests).toHaveLength(CHESTS_PER_FLOOR);
        expect(g.s.chests!.some(c => c.rare)).toBe(false);
      }
    }
  });

  const pairs = (list: string[][]) => list.map(p => [...p].sort().join('+'));
  it('las salas cambian de un intento a otro, y cada reparto cumple las reglas', () => {
    for (const [n, floor] of act.floors.entries()) {
      const forks = floor.forks![0].length;
      for (const plan of floor.forks!) {
        expect(plan, floor.id).toHaveLength(forks);
        for (const pair of plan) expect(new Set(pair).size, floor.id).toBe(2);
        const all = plan.flat();
        expect(all.filter(k => k === 'incident').length, floor.id).toBeLessThanOrEqual(1);
        expect(all.filter(k => k === 'event').length, floor.id).toBeLessThanOrEqual(1);
        expect(all.filter(k => k === 'shop').length, floor.id).toBe(floor.shop ? 1 : 0);
        if (all.includes('incident')) expect(floor.elites[1], floor.id).toBeGreaterThan(0);
      }
      const seen = new Set(SEEDS.map(seed => JSON.stringify(pairs(forksOf(onFloor(seed, n + 1).s).map(f => f.options.map(o => o.kind))).sort())));
      expect(seen.size, floor.id).toBeGreaterThanOrEqual(3);
    }
  });

  it('cada piso ofrece las salas que dice la temática, y fuera de ellas no se pierde nada', () => {
    for (const seed of SEEDS) {
      const g = actGame(seed);
      for (const [n, floor] of act.floors.entries()) {
        if (n) down(g);
        const s = g.s, where = `semilla ${seed}, piso ${n + 1}`, forks = forksOf(s);
        expect(forks.length, where).toBe(floor.forks![0].length);
        expect(floor.forks!.map(pairs), where).toContainEqual(pairs(forks.map(f => f.options.map(o => o.kind))));
        for (const fork of forks) expect(new Set(fork.options.map(o => o.kind)).size, where).toBe(2);
        const doors = forks.flatMap(f => f.options), find = (k: string) => doors.find(d => d.kind === k);
        expect(doors.filter(d => d.kind === 'incident').length, `${where}: más de un incidente`).toBeLessThanOrEqual(1);
        const stash = find('stash'), shop = find('shop'), coffee = find('coffee'), event = find('event');
        expect(!!g.terminal, where).toBe(!!event);
        if (event) expect(inRoom(event.room, g.terminal!), where).toBe(true);
        if (shop) expect(inRoom(shop.room, s.shop!), where).toBe(true);
        else expect(!!s.shop, where).toBe(floor.shop);
        if (stash) {
          const inside = s.chests!.filter(c => inRoom(stash.room, c));
          expect(inside, where).toHaveLength(2);
          expect(inside.filter(c => c.rare), where).toHaveLength(1);
        }
        expect(s.chests!.length, `${where}: cajas`).toBe(stash ? CHESTS_PER_FLOOR - 1 + 2 : CHESTS_PER_FLOOR);
        expect(!!g.coffee, where).toBe(!!coffee);
        if (coffee) expect(inRoom(coffee.room, g.coffee!), where).toBe(true);
        for (const door of doors) {
          for (const e of s.enemies) expect(inRoom(door.room, e), `${where}: enemigo dentro`).toBe(false);
          for (const i of s.items) expect(inRoom(door.room, i), `${where}: objeto dentro`).toBe(false);
        }
        expect(s.enemies.filter(e => e.def === floor.signature.id).length, where).toBeGreaterThanOrEqual(floor.signature.count);
        // La máquina y la cafetera solo se usan desde dentro de su sala.
        for (const i of reach(s.tiles, s.player)) {
          const p = { x: (i % s.w) + 0.5, y: Math.floor(i / s.w) + 0.5 };
          for (const [door, thing] of [[shop, s.shop], [coffee, g.coffee], [event, g.terminal]] as const) {
            if (door && !inRoom(door.room, p)) expect(Math.hypot(p.x - thing!.x, p.y - thing!.y), where).toBeGreaterThan(1.3);
          }
        }
      }
    }
  });

  const enter = (g: Game, kind: 'stash' | 'shop') => {
    const fork = forksOf(g.s).find(f => f.options.some(o => o.kind === kind))!, k = fork.options.findIndex(o => o.kind === kind);
    g.s.enemies = [];
    Object.assign(g.s.player, mid(fork.options[k].room));
    g.step(IDLE);
    return { fork, k, other: fork.options[1 - k] };
  };

  it.each(['stash', 'shop'] as const)('al entrar en %s se cierra la otra y la salida sigue accesible', kind => {
    for (const seed of SEEDS.slice(0, 20)) {
      const g = floorWith(seed, 2, kind), s = g.s;
      expect(gatesOf(s).some(x => x.shut)).toBe(false);
      const { fork, k, other } = enter(g, kind);
      expect(fork.chosen).toBe(k);
      expect(g.events).toContain('seal');
      expect(g.fx.some(f => f.kind === 'seal')).toBe(true);
      for (const i of other.gates) {
        expect(isShut(s, i)).toBe(true);
        expect(g.isFloor(i % s.w, Math.floor(i / s.w))).toBe(false);
        expect(s.tiles[i], 'la puerta nunca se escribe en el mapa').toBe(FLOOR);
      }
      for (const i of fork.options[k].gates) expect(isShut(s, i)).toBe(false);
      const shut = new Set(other.gates), got = reach(s.tiles, s.player, shut);
      expect(got.has(s.stairs!.y * s.w + s.stairs!.x)).toBe(true);
      expect(tilesOf(other.room).some(i => got.has(i))).toBe(false);
      // Lo de la sala cerrada se pierde y el escáner no lo señala; lo de la elegida sigue.
      expect(!!s.shop).toBe(other.kind !== 'shop');
      expect(s.chests!.some(c => inRoom(other.room, c))).toBe(false);
      s.scanned = s.floor;
      expect(g.scan().some(m => inRoom(other.room, m))).toBe(false);
    }
  });

  it('una compuerta cerrada para el cuerpo, la vista y los disparos', () => {
    const g = floorWith(5, 2, 'stash'), s = g.s;
    const { other } = enter(g, 'stash');
    for (const i of other.gates) {
      const x = i % s.w, y = Math.floor(i / s.w);
      // El pasillo va en horizontal o en vertical: se mira de un lado al otro de la compuerta.
      const flat = s.tiles[i - 1] === FLOOR && s.tiles[i + 1] === FLOOR, d = flat ? { x: 1, y: 0 } : { x: 0, y: 1 };
      const a = { x: x + 0.5 - d.x, y: y + 0.5 - d.y }, b = { x: x + 0.5 + d.x, y: y + 0.5 + d.y };
      expect(g.clearPath(a, b)).toBe(false);
      expect(lineOfSight(s, a, b)).toBe(false);
      const body = { ...a };
      for (let t = 0; t < 120; t++) g.slide(body, d.x * 0.05, d.y * 0.05, 0.3);
      expect((body.x - a.x) * d.x + (body.y - a.y) * d.y).toBeLessThan(1);
    }
  });

  it('nadie se queda encerrado: quien estuviera en la sala cerrada o en la compuerta sale al otro lado', () => {
    for (const seed of SEEDS.slice(0, 20)) {
      const g = floorWith(seed, 2, 'stash'), s = g.s, fork = forksOf(s)[0], [mine, other] = fork.options;
      s.enemies = [];
      const inside = g.spawn('bug', mid(other.room));
      const gate = other.gates[0], onGate = g.spawn('bug', { x: (gate % s.w) + 0.5, y: Math.floor(gate / s.w) + 0.5 });
      for (const e of [inside, onGate]) e.stun = 999;
      Object.assign(s.player, mid(mine.room));
      g.step(IDLE);
      const got = reach(s.tiles, s.player, new Set(other.gates));
      for (const e of s.enemies) {
        expect(g.fits(e.x, e.y, g.radius(e)), `semilla ${seed}`).toBe(true);
        expect(got.has(Math.floor(e.y) * s.w + Math.floor(e.x)), `semilla ${seed}`).toBe(true);
      }
    }
  });

  it('acercarse a las dos puertas no cierra ninguna, y después no se puede rebobinar a través de ellas', () => {
    const g = onFloor(36, 2), s = g.s, fork = forksOf(s)[0];
    s.enemies = [];
    for (const o of fork.options) {
      const i = o.gates[0];
      Object.assign(s.player, { x: (i % s.w) + 0.5, y: Math.floor(i / s.w) + 0.5 });
      for (let t = 0; t < 20; t++) g.step(IDLE);
      expect(fork.chosen).toBeUndefined();
    }
    expect(fork.seen).toBe(true);
    expect(s.log).toContain(sysadmin.text.forkSeen);
    s.player.history = [{ x: 1, y: 1, hp: 10 }, { x: 2, y: 2, hp: 10 }];
    Object.assign(s.player, mid(fork.options[0].room));
    g.step(IDLE);
    expect(s.player.history).toHaveLength(1);
    expect(inRoom(fork.options[0].room, s.player.history![0])).toBe(true);
    expect(s.log.some(l => l.startsWith('Puerto cerrado'))).toBe(true);
  });

  it('la caja marcada como rara da una pieza rara o mejor', () => {
    for (const seed of SEEDS) {
      const g = floorWith(seed, 2, 'stash'), s = g.s, rare = s.chests!.find(c => c.rare)!;
      s.enemies = []; s.loot = [];
      s.player.bag = Array(99).fill(s.player.gear!.weapon);
      Object.assign(s.player, { x: rare.x, y: rare.y });
      g.step(IDLE);
      const got = [...s.loot!.map(l => l.gear), ...Object.values(s.player.gear!).flat()].filter(x => x && x.rarity >= 1);
      expect(got.length, `semilla ${seed}`).toBeGreaterThan(0);
    }
  });

  it('el minimapa apunta lo que anuncian los carteles y la puerta cerrada', () => {
    const g = floorWith(5, 2, 'stash'), s = g.s, fork = forksOf(s).find(f => f.options.some(o => o.kind === 'stash'))!;
    expect(mapMarks(g).some(m => fork.options.some(o => inRoom(o.room, m)))).toBe(false);
    for (const o of fork.options) s.seen[o.gates[0]] = 1;
    const kinds = fork.options.map(o => mapMarks(g).find(m => inRoom(o.room, m))?.kind);
    expect(kinds).toEqual(fork.options.map(o => (o.kind === 'stash' ? 'chest' : o.kind)));
    expect(mapMarks(g).some(m => m.kind === 'shut')).toBe(false);
    const { other } = enter(g, 'stash');
    for (const i of other.gates) s.seen[i] = 1;
    expect(mapMarks(g).filter(m => m.kind === 'shut')).toHaveLength(2);
    expect(mapMarks(g).some(m => inRoom(other.room, m))).toBe(false);
    for (const i of other.gates) expect(mapCell(s, i % s.w, Math.floor(i / s.w))).toBe(5);
  });
});

describe('guardados', () => {
  const stored = (run: GameState) => loadSave(copy({ ...emptySave(), actRun: run }), sysadmin).save;

  it('las puertas y lo elegido sobreviven a guardar y continuar', () => {
    const g = onFloor(5, 2), fork = forksOf(g.s)[0];
    g.s.enemies = [];
    Object.assign(g.s.player, mid(fork.options[1].room));
    g.step(IDLE);
    const run = actRunOf(stored(g.s), sysadmin)!;
    expect(run.routes).toEqual(g.s.routes);
    const again = new Game(sysadmin, run);
    for (const i of fork.options[0].gates) expect(again.isFloor(i % run.w, Math.floor(i / run.w))).toBe(false);
  });

  it('un intento empezado sin salas conserva su piso y las tiene desde el siguiente', () => {
    const before = onFloor(5, 2, false);
    const run = actRunOf(stored(before.s), sysadmin)!, g = new Game(sysadmin, run);
    g.routes = true;
    expect(forksOf(g.s)).toHaveLength(0);
    expect(g.s.tiles).toEqual(before.s.tiles);
    down(g);
    expect(forksOf(g.s)).toHaveLength(act.floors[2].forks![0].length);
  });

  it('las puertas de otro piso no cuentan: una versión anterior baja sin saber de ellas', () => {
    const g = onFloor(5, 2), s = g.s, fork = forksOf(s)[0];
    s.enemies = [];
    Object.assign(s.player, mid(fork.options[0].room));
    g.step(IDLE);
    const shut = fork.options[1].gates;
    expect(shut.every(i => isShut(s, i))).toBe(true);
    // Lo que hace una versión anterior al bajar: cambia el mapa y el piso, y deja `routes` como estaba.
    const old = onFloor(5, 3, false).s;
    const mixed: GameState = { ...copy(old), routes: copy(s.routes), built: 3 };
    const again = new Game(sysadmin, actRunOf(stored(mixed), sysadmin)!);
    expect(forksOf(again.s)).toHaveLength(0);
    expect(gatesOf(again.s)).toHaveLength(0);
    expect(shut.every(i => !isShut(again.s, i))).toBe(true);
    expect(again.s.tiles).toEqual(old.tiles);
  });

  it('unas puertas mal formadas no se aceptan', () => {
    const g = onFloor(5, 2);
    for (const routes of [{ floor: 'x', forks: [] }, { floor: 2 }, { floor: 2, forks: [{ options: [{ kind: 'shop' }] }] }]) {
      expect(actRunOf(stored({ ...copy(g.s), routes } as unknown as GameState), sysadmin)).toBeNull();
    }
    // Una sala de un tipo que esta versión no conoce no invalida el intento.
    const later = copy(g.s);
    (later.routes!.forks[0].options[0] as { kind: string }).kind = 'gimnasio';
    expect(actRunOf(stored(later), sysadmin)).not.toBeNull();
  });
});
