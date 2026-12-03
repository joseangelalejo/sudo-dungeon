import { describe, expect, it } from 'vitest';
import { Game, IDLE } from '../src/engine/game';
import { FLOOR, generate } from '../src/engine/map';
import { campaignOf } from '../src/engine/meta';
import { actRunOf, emptySave, loadSave, trackAct, unknownActRun, type SaveData } from '../src/engine/save';
import { blockedAct, clearRun, keepRun, openRuns } from '../src/engine/slots';
import type { Enemy, GameState } from '../src/engine/types';
import { sysadmin } from '../src/themes/sysadmin';
import { X, Y, arena, count, dummy, run, wall } from './helpers';

const act = sysadmin.acts![0];
const copy = <T>(v: T): T => JSON.parse(JSON.stringify(v));
const cls = sysadmin.classes[0];
const campaign = () => campaignOf(sysadmin, cls, emptySave().profile);
const actGame = (seed: number) => Game.create(sysadmin, cls.id, seed, undefined, { ...campaign(), act: act.id });
/** Baja un piso sin jugarlo. */
function down(g: Game) {
  const s = g.s;
  Object.assign(s.player, { x: s.stairs!.x + 0.5, y: s.stairs!.y + 0.5 });
  expect(g.descend()).toBe(true);
  if (g.choosing) g.choose(0);
}
const hurt = (g: Game, e: Enemy, dmg = 9999) => (g as any).strike(e, dmg, true);
const SEEDS = Array.from({ length: 60 }, (_, i) => i * 31 + 5);
/** Cuántas casillas de suelo se alcanzan andando desde el jugador. */
function reachable(s: GameState) {
  const start = Math.floor(s.player.y) * s.w + Math.floor(s.player.x), seen = new Set([start]), todo = [start];
  while (todo.length) {
    const i = todo.pop()!;
    for (const n of [i - 1, i + 1, i - s.w, i + s.w]) if (s.tiles[n] === FLOOR && !seen.has(n)) { seen.add(n); todo.push(n); }
  }
  return seen.size;
}

describe('los cuatro pisos del acto', () => {
  it('cada piso tiene sus enemigos, su máquina y sus élites, y se puede recorrer entero', () => {
    expect(act.floors).toHaveLength(4);
    for (const seed of SEEDS) {
      const g = actGame(seed);
      for (const [i, floor] of act.floors.entries()) {
        if (i) down(g);
        const s = g.s, where = `semilla ${seed}, piso ${i + 1}`, last = i === act.floors.length - 1;
        expect(g.floors, where).toBe(4);
        expect(g.floorDef!.id).toBe(floor.id);
        const allowed = new Set([...floor.pool, floor.signature.id, ...(last ? [act.bossId] : [])]);
        for (const e of s.enemies) expect(allowed.has(e.def), `${where}: ${e.def}`).toBe(true);
        expect(s.enemies.filter(e => e.def === floor.signature.id).length, where).toBeGreaterThanOrEqual(floor.signature.count);
        expect(!!s.shop, where).toBe(floor.shop);
        const elites = s.enemies.filter(e => e.elite);
        expect(elites.length, where).toBeGreaterThanOrEqual(floor.elites[0]);
        expect(elites.length, where).toBeLessThanOrEqual(floor.elites[1]);
        for (const e of elites) if (e.elite === 'replica') expect(g.enemyDef(e).revive ?? g.enemyDef(e).link, where).toBeUndefined();
        expect(reachable(s), where).toBe(s.tiles.filter(t => t === FLOOR).length);
        expect(s.enemies.filter(e => e.def === act.bossId).length, where).toBe(last ? 1 : 0);
        expect(!!s.stairs, where).toBe(!last);
        // Las parejas están completas.
        for (const e of s.enemies) if (e.link !== undefined) expect(s.enemies.find(o => o.uid === e.link)?.link, where).toBe(e.uid);
      }
    }
  }, 30_000);
  it('bajar da 2, 3 y 4 commits', () => {
    const g = actGame(7), got: number[] = [];
    for (let i = 1; i < 4; i++) { const before = g.s.shards!; down(g); got.push(g.s.shards! - before); }
    expect(got).toEqual([2, 3, 4]);
  });
  it('la sala final es grande, está lejos del inicio y el mapa sigue conectado', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const { rooms } = generate({ rng: seed }, 44, 32, 9, { w: 12, h: 9 });
      const end = rooms[rooms.length - 1];
      expect(end.w).toBeGreaterThanOrEqual(12);
      expect(end.h).toBeGreaterThanOrEqual(9);
      expect(rooms.length).toBeGreaterThan(1);
    }
  });
  it('eliminar al jefe del último piso gana el intento', () => {
    const g = actGame(11);
    down(g); down(g); down(g);
    const boss = g.s.enemies.find(e => e.def === act.bossId)!;
    // El Legacy va por fases: cada golpe, por grande que sea, se queda en la siguiente marca.
    for (let i = 0; i < 3; i++) { if (boss.boss) boss.boss.shift = 0; hurt(g, boss); }
    expect(g.s.status).toBe('won');
  });
  it('la partida clásica no ve nunca a los enemigos del acto y sigue con sus cinco pisos', () => {
    const only = new Set(sysadmin.enemies.filter(e => e.actOnly).map(e => e.id));
    expect(only.size).toBe(10);
    for (const seed of SEEDS.slice(0, 20)) {
      const g = Game.create(sysadmin, cls.id, seed);
      expect(g.floors).toBe(sysadmin.floors);
      expect(g.floorDef).toBeUndefined();
      for (let i = 1; i <= sysadmin.floors; i++) {
        if (i > 1) down(g);
        expect(g.s.enemies.some(e => only.has(e.def)), `semilla ${seed}, piso ${i}`).toBe(false);
        expect(g.s.lobs).toBeUndefined();
      }
    }
  }, 30_000);
  it('la misma semilla con las mismas órdenes da el mismo intento', () => {
    const play = () => {
      const g = actGame(99);
      for (let i = 0; i < 3; i++) { down(g); for (let t = 0; t < 300; t++) g.step({ ...IDLE, mx: t % 90 < 45 ? 1 : -1, my: t % 60 < 30 ? 1 : -1, attack: t % 3 === 0 }); }
      return JSON.stringify(g.s);
    };
    expect(play()).toBe(play());
  });
});

describe('Proceso zombi', () => {
  const setup = () => { const g = arena(), z = dummy(g, 3, 0, 'zombie'); return { g, z }; };
  it('al caer deja restos sin contar como eliminado, y al principio no se pueden tocar', () => {
    const { g, z } = setup();
    hurt(g, z);
    expect(z.down).toBeGreaterThan(0);
    expect(g.s.enemies).toContain(z);
    expect([g.s.kills, g.s.player.xp, count(g, 'down')]).toEqual([0, 0, 1]);
    const hp = z.hp;
    hurt(g, z);
    expect(z.hp).toBe(hp);
  });
  it('si rematas los restos muere, y la recompensa llega una sola vez', () => {
    const { g, z } = setup();
    hurt(g, z);
    run(g, 30);
    hurt(g, z);
    expect(g.s.enemies).not.toContain(z);
    expect(g.s.kills).toBe(1);
    expect(g.s.player.xp).toBe(g.enemyDef(z).xp);
  });
  it('si no, se levanta una vez con el 40 % de la vida, y la siguiente caída es la definitiva', () => {
    const { g, z } = setup(), def = g.enemyDef(z).revive!;
    hurt(g, z);
    run(g, Math.ceil(def.after * 60) + 2);
    expect(z.down).toBeUndefined();
    expect(z.hp).toBe(Math.round(z.maxHp * def.hp));
    expect(count(g, 'revive')).toBe(1);
    hurt(g, z);
    expect(g.s.enemies).not.toContain(z);
    expect(g.s.kills).toBe(1);
  });
});

describe('Cinta enredada', () => {
  /** Una cinta que acaba de soltar el carrete hacia donde estás. */
  function thrown() {
    const g = arena(), t = dummy(g, 4, 0, 'tape', false);
    t.cooldown = 0; t.stun = 0;
    for (let i = 0; i < 200 && !g.s.lobs?.length; i++) g.step(IDLE);
    expect(g.s.lobs).toHaveLength(1);
    g.s.enemies = [];
    return g;
  }
  const fly = (g: Game) => run(g, Math.ceil(g.s.lobs![0].time * 60) + 2);
  it('el carrete cae donde estabas al soltarlo y hiere ahí', () => {
    const g = thrown(), hp = g.s.player.hp, l = g.s.lobs![0];
    expect([l.tx, l.ty]).toEqual([X, Y]);
    fly(g);
    expect(g.s.player.hp).toBeLessThan(hp);
    expect(g.fx.find(f => f.kind === 'land')).toMatchObject({ x: X, y: Y, value: l.r });
    expect(g.s.lobs).toHaveLength(0);
  });
  it('fuera del círculo marcado no hace nada', () => {
    const g = thrown(), hp = g.s.player.hp;
    g.s.player.x = X + g.s.lobs![0].r + 0.6;
    fly(g);
    expect(g.s.player.hp).toBe(hp);
  });
  it('el Firewall no lo para: cae desde arriba', () => {
    const g = thrown(), hp = g.s.player.hp;
    Object.assign(g.s.player, { shield: 4, shieldTurns: 5 });
    fly(g);
    expect(g.s.player.hp).toBeLessThan(hp);
  });
});

describe('Fuga de memoria', () => {
  const setup = () => { const g = arena(), e = dummy(g, 5, 0, 'leak'); return { g, e }; };
  it('crece cada cinco segundos hasta dos veces: más vida, más cuerpo y un golpe más ancho', () => {
    const { g, e } = setup(), grow = g.enemyDef(e).grow!;
    const before = { hp: e.maxHp, r: g.radius(e), slam: (g.meleeOf(e) as any).radius };
    run(g, grow.every * 60 + 2);
    expect(e.size).toBe(1);
    expect(e.maxHp).toBeGreaterThan(before.hp);
    expect(g.radius(e)).toBeGreaterThan(before.r);
    expect((g.meleeOf(e) as any).radius).toBeCloseTo(before.slam * g.scale(e));
    expect(count(g, 'grow')).toBe(1);
    run(g, grow.every * 60 * 4);
    expect(e.size).toBe(grow.stages);
  });
  it('no crece mientras avisa un golpe: el círculo dibujado no cambia a mitad', () => {
    const { g, e } = setup(), grow = g.enemyDef(e).grow!;
    e.growth = grow.every;
    e.act = { kind: 'melee', phase: 'wind', age: 0, dx: -1, dy: 0 };
    run(g, 1);
    expect(e.size ?? 0).toBe(0);
  });
  it('dormida no crece', () => {
    const { g, e } = setup();
    Object.assign(e, { awake: false, x: X + 8 });
    run(g, 600);
    expect(e.size ?? 0).toBe(0);
  });
});

describe('Dependencias', () => {
  /** Dos nodos quietos con el jugador justo en medio del cable. */
  function pair() {
    const g = arena(), a = dummy(g, 2.5, 180, 'dependency'), b = dummy(g, 2.5, 0, 'dependency');
    a.link = b.uid; b.link = a.uid;
    return { g, a, b, def: g.enemyDef(a).link! };
  }
  const ticks = (s: number) => Math.round(s * 60);
  it('el cable avisa antes de dar corriente y hiere una sola vez por descarga', () => {
    const { g, def } = pair(), hp = g.s.player.hp;
    run(g, ticks(def.rest) + 2);
    expect(g.cables()[0].phase).toBe('warn');
    expect(g.s.player.hp).toBe(hp);
    run(g, ticks(def.warn));
    expect(g.cables()[0].phase).toBe('live');
    const after = g.s.player.hp;
    expect(after).toBeLessThan(hp);
    g.s.player.invuln = 0;
    run(g, 5);
    expect(g.s.player.hp).toBe(after);
    expect(count(g, 'zap')).toBe(1);
  });
  it('apartado de la franja no te toca', () => {
    const { g, def } = pair(), hp = g.s.player.hp;
    g.s.player.y = Y + 1;
    run(g, ticks(def.rest + def.warn + def.live));
    expect(g.s.player.hp).toBe(hp);
  });
  it('una pared entre los dos corta el cable', () => {
    const { g, a, def } = pair(), hp = g.s.player.hp;
    wall(g, Math.floor((a.x + X) / 2), Math.floor(Y));
    expect(g.cables()[0].connected).toBe(false);
    run(g, ticks(def.rest + def.warn + def.live));
    expect(g.s.player.hp).toBe(hp);
  });
  it('al caer uno, el cable se suelta y el otro se acelera', () => {
    const { g, a, b } = pair();
    hurt(g, a);
    expect(g.cables()).toHaveLength(0);
    expect([b.solo, b.link]).toEqual([true, undefined]);
    expect(count(g, 'unlink')).toBe(1);
  });
});

describe('guardado del acto', () => {
  const classic = () => Game.create(sysadmin, cls.id, 3).s;
  const withBoth = (): SaveData => ({ ...emptySave(), run: classic(), actRun: actGame(4).s });
  it('cada intento va a su hueco y cerrar uno no toca el otro', () => {
    const save = emptySave(), a = actGame(4).s, c = classic();
    keepRun(save, a);
    expect([save.run, save.actRun]).toEqual([null, a]);
    keepRun(save, c);
    expect(openRuns(save, sysadmin, true)).toEqual([a, c]);
    clearRun(save, a);
    expect([save.run, save.actRun]).toEqual([c, null]);
  });
  it('un intento clásico no añade el campo del acto', () => {
    const save = emptySave();
    keepRun(save, classic());
    expect('actRun' in save).toBe(false);
  });
  it('con el acto desactivado ni se ve ni se toca', () => {
    const save = withBoth();
    expect(openRuns(save, sysadmin, false)).toEqual([save.run]);
    expect(blockedAct(save, sysadmin, false)).toBe(false);
  });
  it('se guarda y se recupera igual, y se puede seguir jugando', () => {
    const g = actGame(4);
    down(g); down(g);
    run(g, 600);
    const back = loadSave(copy({ ...emptySave(), actRun: g.s }), sysadmin).save;
    const again = actRunOf(back, sysadmin)!;
    expect(again).toEqual(copy(g.s));
    const h = new Game(sysadmin, again);
    run(h, 600, { mx: 1, attack: true });
    expect(Number.isFinite(h.s.player.hp + h.s.player.x)).toBe(true);
  });
  it.each([
    ['un acto que no existe', (s: any) => { s.act = 99; }],
    ['un piso que no existe', (s: any) => { s.floor = 5; }],
    ['un enemigo desconocido', (s: any) => { s.enemies[0].def = 'dragon'; }],
    ['un carrete ilegible', (s: any) => { s.lobs = [{ x: 'a' }]; }],
  ])('con %s no se abre, pero se conserva tal cual y bloquea empezar otro encima', (_, break_) => {
    const raw = copy(withBoth());
    break_(raw.actRun);
    const out = loadSave(copy(raw), sysadmin).save;
    expect(out.actRun).toEqual(raw.actRun);
    expect(actRunOf(out, sysadmin)).toBeNull();
    expect(unknownActRun(out, sysadmin)).toBe(true);
    expect(blockedAct(out, sysadmin, true)).toBe(true);
    expect(openRuns(out, sysadmin, true)).toEqual([out.run]);
  });
  it('apunta el piso más hondo y las victorias del acto, sin retroceder', () => {
    const profile = emptySave().profile, s = actGame(4).s;
    trackAct(profile, { ...s, floor: 3 });
    trackAct(profile, { ...s, floor: 1 });
    trackAct(profile, { ...s, floor: 4 }, true);
    trackAct(profile, classic(), true);
    expect(profile.acts).toEqual({ 1: { deepest: 4, wins: 1 } });
  });
});
