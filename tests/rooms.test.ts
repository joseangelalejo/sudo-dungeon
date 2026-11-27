import { describe, expect, it } from 'vitest';
import { COFFEE_HEAL, ELITE_SHARDS, Game, IDLE, INCIDENT_ESCORT, INCIDENT_GAP, INCIDENT_WARN, PLAYER_R, TICK_RATE } from '../src/engine/game';
import { reveal } from '../src/engine/fov';
import { FLOOR, type Room } from '../src/engine/map';
import { campaignOf } from '../src/engine/meta';
import { mapMarks } from '../src/engine/minimap';
import { forksOf, inRoom, isShut } from '../src/engine/routes';
import { actRunOf, emptySave, loadSave } from '../src/engine/save';
import type { Enemy, Pos, RoomKind } from '../src/engine/types';
import { sysadmin } from '../src/themes/sysadmin';
import { cuesFor } from '../src/ui/cues';

const act = sysadmin.acts![0];
const cls = sysadmin.classes[0];
const copy = <T>(v: T): T => JSON.parse(JSON.stringify(v));
function down(g: Game) {
  Object.assign(g.s.player, { x: g.s.stairs!.x + 0.5, y: g.s.stairs!.y + 0.5 });
  expect(g.descend()).toBe(true);
  if (g.choosing) g.choose(0);
}
/** Una partida del acto con salas, en el primer piso que puede ofrecer una del tipo pedido (o en el que se diga). */
function withRoom(seed: number, kind: RoomKind, floor = act.floors.findIndex(f => f.forks!.some(plan => plan.flat().includes(kind))) + 1) {
  // Las salas cambian de un intento a otro: se prueba a partir de la semilla hasta que toca.
  for (let n = 0; n < 80; n++) {
    const g = Game.create(sysadmin, cls.id, seed + n * 997, undefined, { ...campaignOf(sysadmin, cls, emptySave().profile), act: act.id, routes: true });
    while (g.s.floor < floor) down(g);
    const fork = forksOf(g.s).find(f => f.options.some(o => o.kind === kind));
    if (!fork) continue;
    const k = fork.options.findIndex(o => o.kind === kind);
    g.s.enemies = []; g.s.hazard = g.s.hazard.map(() => 0);
    return { g, fork, k, door: fork.options[k], other: fork.options[1 - k] };
  }
  throw new Error(`ninguna semilla trae ${kind} en el piso ${floor}`);
}
const mid = (r: Room): Pos => ({ x: r.x + (r.w >> 1) + 0.5, y: r.y + (r.h >> 1) + 0.5 });
const tile = (g: Game, i: number): Pos => ({ x: (i % g.s.w) + 0.5, y: Math.floor(i / g.s.w) + 0.5 });
const incidents = (g: Game) => g.s.enemies.filter(e => e.incident);
const wait = (g: Game, seconds: number) => { for (let t = 0; t < Math.ceil(seconds * TICK_RATE); t++) g.step(IDLE); };
/** Remata a todos los del incidente, copias incluidas, a golpes de verdad. */
function clearOut(g: Game) {
  for (let round = 0; round < 12 && incidents(g).length; round++) {
    for (const e of incidents(g)) { e.born = 0; e.guard = 0; (g as unknown as { damage(e: Enemy, raw: number, pierce: boolean): void }).damage(e, 99999, true); }
    if (g.choosing) g.choose(0);
  }
}
const SEEDS = Array.from({ length: 60 }, (_, i) => i * 31 + 5);

describe('incidente abierto', () => {
  it.each([2, 3])('en el piso %i aparecen dentro una élite y su escolta, avisando y lejos de ti', floor => {
    for (const seed of SEEDS) {
      const { g, fork, door, other } = withRoom(seed, 'incident', floor), s = g.s, where = `semilla ${seed}`;
      Object.assign(s.player, { x: door.room.x + 0.5, y: door.room.y + 0.5 });
      g.step(IDLE);
      expect(fork.locked, where).toBe(true);
      for (const i of [...door.gates, ...other.gates]) expect(isShut(s, i), where).toBe(true);
      const wave = incidents(g);
      expect(wave, where).toHaveLength(1 + INCIDENT_ESCORT + (floor >= 3 ? 1 : 0));
      expect(wave.filter(e => e.elite), where).toHaveLength(1);
      for (const e of wave) {
        const d = g.enemyDef(e);
        expect(d.behaviour === 'ambush' || !!d.link || d.behaviour === 'boss', where).toBe(false);
        expect(inRoom(door.room, e), where).toBe(true);
        expect(g.fits(e.x, e.y, g.radius(e)), where).toBe(true);
        expect(g.ghost(e), `${where}: se le puede tocar antes de aparecer`).toBe(true);
        expect(Math.hypot(e.x - s.player.x, e.y - s.player.y), where).toBeGreaterThanOrEqual(Math.min(INCIDENT_GAP, 1.5));
      }
      expect(g.fx.some(f => f.kind === 'incident'), where).toBe(true);
      expect(g.events, where).toContain('incident');
    }
  });

  it('al entrar por cualquier borde no te quedas atascado: las compuertas caen lejos de la sala', () => {
    for (const seed of SEEDS) {
      const { g, door } = withRoom(seed, 'incident'), s = g.s, r = door.room;
      for (const i of door.gates) {
        const at = tile(g, i);
        const gap = Math.max(r.x - at.x, at.x - (r.x + r.w), r.y - at.y, at.y - (r.y + r.h));
        expect(gap, `semilla ${seed}`).toBeGreaterThanOrEqual(1);
      }
      Object.assign(s.player, { x: r.x + PLAYER_R + 0.01, y: r.y + PLAYER_R + 0.01 });
      g.step(IDLE);
      expect(g.fits(s.player.x, s.player.y, PLAYER_R), `semilla ${seed}`).toBe(true);
      // Se puede llegar andando a todos los que aparecen.
      const open = new Set([Math.floor(s.player.y) * s.w + Math.floor(s.player.x)]), todo = [...open];
      while (todo.length) { const i = todo.pop()!; for (const n of [i - 1, i + 1, i - s.w, i + s.w]) if (!open.has(n) && s.tiles[n] === FLOOR && !isShut(s, n)) { open.add(n); todo.push(n); } }
      for (const e of incidents(g)) expect(open.has(Math.floor(e.y) * s.w + Math.floor(e.x)), `semilla ${seed}`).toBe(true);
    }
  });

  it('mientras aparecen no hacen daño', () => {
    for (const seed of SEEDS.slice(0, 20)) {
      const { g, door } = withRoom(seed, 'incident'), s = g.s;
      Object.assign(s.player, mid(door.room));
      g.step(IDLE);
      const hp = s.player.hp;
      for (const e of incidents(g)) Object.assign(e, { x: s.player.x, y: s.player.y });
      wait(g, INCIDENT_WARN - 0.1);
      expect(s.player.hp, `semilla ${seed}`).toBe(hp);
    }
  });

  it('la sala no se reabre hasta que no queda ninguno, y entonces deja una pieza rara y commits', () => {
    for (const seed of SEEDS.slice(0, 20)) {
      const { g, fork, door, other } = withRoom(seed, 'incident'), s = g.s;
      Object.assign(s.player, mid(door.room));
      g.step(IDLE);
      const shards = s.shards!;
      const [first, ...rest] = incidents(g).sort((a, b) => Number(!!a.elite) - Number(!!b.elite));
      for (const e of [first, ...rest.slice(0, -1)]) { e.born = 0; (g as unknown as { damage(e: Enemy, r: number, p: boolean): void }).damage(e, 99999, true); }
      if (g.choosing) g.choose(0);
      g.step(IDLE);
      expect(fork.locked, `semilla ${seed}`).toBe(true);
      s.loot = [];
      s.player.bag = Array(99).fill(s.player.gear!.weapon);
      clearOut(g);
      s.player.invuln = 99;
      g.step(IDLE);
      expect(incidents(g)).toHaveLength(0);
      expect(fork.locked, `semilla ${seed}`).toBe(false);
      expect(door.done).toBe(true);
      for (const i of door.gates) expect(isShut(s, i)).toBe(false);
      for (const i of other.gates) expect(isShut(s, i)).toBe(true);
      expect(s.shards! - shards).toBeGreaterThanOrEqual(ELITE_SHARDS);
      expect(s.loot!.some(l => l.gear.rarity >= 1), `semilla ${seed}`).toBe(true);
      expect(g.events).toContain('resolved');
      // Salir y volver a entrar no abre otro.
      Object.assign(s.player, mid(door.room));
      g.step(IDLE);
      expect(incidents(g)).toHaveLength(0);
      expect(fork.locked).toBe(false);
    }
  });

  it('las dos copias de una élite replicada también hay que cerrarlas', () => {
    const { g, fork, door } = withRoom(5, 'incident'), s = g.s;
    Object.assign(s.player, mid(door.room));
    g.step(IDLE);
    const elite = incidents(g).find(e => e.elite)!;
    s.enemies = [elite];
    elite.elite = 'replica'; elite.guard = 0; elite.born = 0;
    (g as unknown as { damage(e: Enemy, r: number, p: boolean): void }).damage(elite, 99999, true);
    if (g.choosing) g.choose(0);
    expect(incidents(g)).toHaveLength(2);
    g.step(IDLE);
    expect(fork.locked).toBe(true);
    clearOut(g);
    g.step(IDLE);
    expect(fork.locked).toBe(false);
  });

  it('quien estuviera en la entrada al cerrarse se queda fuera, sin atascarse', () => {
    for (const seed of SEEDS.slice(0, 20)) {
      const { g, door } = withRoom(seed, 'incident');
      const out = g.spawn('bug', tile(g, door.gates[0]));
      out.stun = 999;
      Object.assign(g.s.player, mid(door.room));
      g.step(IDLE);
      expect(g.fits(out.x, out.y, g.radius(out)), `semilla ${seed}`).toBe(true);
      for (const i of door.gates) expect(Math.floor(out.y) * g.s.w + Math.floor(out.x), `semilla ${seed}`).not.toBe(i);
    }
  });

  it('guardar a mitad y continuar mantiene la sala cerrada; una versión anterior no la deja cerrada', () => {
    const { g, fork, door } = withRoom(36, 'incident'), s = g.s;
    Object.assign(s.player, mid(door.room));
    g.step(IDLE);
    const run = actRunOf(loadSave(copy({ ...emptySave(), actRun: s }), sysadmin).save, sysadmin)!;
    const again = new Game(sysadmin, run);
    expect(forksOf(run).find(f => f.locked)).toBeTruthy();
    expect(incidents(again)).toHaveLength(incidents(g).length);
    for (const i of door.gates) expect(again.isFloor(i % run.w, Math.floor(i / run.w))).toBe(false);
    // La versión 3.1 no conoce `locked`: para ella solo está cerrada la sala no elegida.
    expect(door.gates.every(i => run.tiles[i] === FLOOR)).toBe(true);
    // Y si el intento llega sin nadie del incidente, la sala se abre sola.
    again.s.enemies = [];
    again.step(IDLE);
    expect(forksOf(again.s).some(f => f.locked)).toBe(false);
    expect(fork.locked).toBe(true);
  });

  it('el minimapa lo anuncia al ver el cartel', () => {
    const { g, fork, door } = withRoom(5, 'incident');
    for (const o of fork.options) g.s.seen[o.gates[0]] = 1;
    expect(mapMarks(g).find(m => inRoom(door.room, m))?.kind).toBe('incident');
  });
});

describe('sala del café', () => {
  const arrive = (seed = 5) => {
    const found = withRoom(seed, 'coffee'), s = found.g.s;
    Object.assign(s.player, mid(found.door.room));
    found.g.step(IDLE);
    return found;
  };
  const kinds = (g: Game) => cuesFor(g, false).map(c => c.kind);

  it('solo se usa de cerca', () => {
    const { g } = withRoom(5, 'coffee'), hp = g.s.player.hp;
    g.s.player.hp = 1;
    expect(g.takeBreak('drink')).toBe(false);
    expect(g.takeBreak('read')).toBe(false);
    expect(g.s.player.hp).toBe(1);
    expect(hp).toBeGreaterThan(1);
  });

  it('el café devuelve el 40 % de la integridad, una sola vez', () => {
    const { g, door } = arrive(), s = g.s, p = s.player;
    expect(g.nearCoffee).toBe(true);
    p.hp = 10;
    expect(g.takeBreak('drink')).toBe(true);
    expect(p.hp).toBe(10 + Math.round(p.maxHp * COFFEE_HEAL));
    expect(door.done).toBe(true);
    expect(g.fx.some(f => f.kind === 'rest')).toBe(true);
    const after = p.hp;
    expect(g.takeBreak('drink')).toBe(false);
    expect(g.takeBreak('read')).toBe(false);
    expect(p.hp).toBe(after);
    expect(g.choosing).toBe(false);
  });

  it('con la integridad al máximo no se gasta', () => {
    const { g, door } = arrive();
    g.s.player.hp = g.s.player.maxHp;
    expect(g.takeBreak('drink')).toBe(false);
    expect(door.done).toBeUndefined();
    expect(g.nearCoffee).toBe(true);
  });

  it('leer la documentación ofrece parches y gasta el descanso', () => {
    const { g, door } = arrive(), s = g.s, hp = (s.player.hp = 10), before = s.player.patches!.length;
    expect(g.takeBreak('read')).toBe(true);
    expect(g.choosing).toBe(true);
    expect(s.offer!.length).toBe(3);
    // Lo ofrecido y lo gastado sobreviven a guardar.
    const run = actRunOf(loadSave(copy({ ...emptySave(), actRun: s }), sysadmin).save, sysadmin)!;
    expect(run.offer).toEqual(s.offer);
    expect(forksOf(run).flatMap(f => f.options).find(o => o.kind === 'coffee')!.done).toBe(true);
    expect(g.choose(0)).toBe(true);
    expect(s.player.patches).toHaveLength(before + 1);
    expect(s.player.hp).toBeGreaterThanOrEqual(hp);
    expect(door.done).toBe(true);
    expect(g.takeBreak('drink')).toBe(false);
  });

  it('tiene su pista mientras queda descanso, y su marca en el minimapa', () => {
    const { g, door } = arrive();
    expect(kinds(g)).toContain('coffee');
    expect(cuesFor(g, false).find(c => c.kind === 'coffee')!.text).toBe('Enter · Descanso');
    expect(cuesFor(g, true).find(c => c.kind === 'coffee')!.text).toBe('Toca «Sala del café»');
    // En la partida se descubre andando; aquí se ha llegado de golpe.
    reveal(g.s);
    expect(mapMarks(g).find(m => inRoom(door.room, m))?.kind).toBe('coffee');
    g.s.player.hp = 5;
    g.takeBreak('drink');
    expect(kinds(g)).not.toContain('coffee');
    expect(mapMarks(g).some(m => m.kind === 'coffee')).toBe(false);
  });

  it('si eliges la otra sala, la cafetera se queda al otro lado', () => {
    const { g, other } = withRoom(5, 'coffee');
    Object.assign(g.s.player, mid(other.room));
    g.step(IDLE);
    expect(g.coffee).toBeNull();
  });
});

describe('sin salas activadas', () => {
  it('no hay cafetera ni incidentes', () => {
    const g = Game.create(sysadmin, cls.id, 5, undefined, { ...campaignOf(sysadmin, cls, emptySave().profile), act: act.id, routes: false });
    for (let floor = 1; floor <= 4; floor++) {
      if (floor > 1) down(g);
      expect(g.coffee).toBeNull();
      expect(g.takeBreak('drink')).toBe(false);
      expect(g.s.enemies.some(e => e.incident)).toBe(false);
    }
  });
});
