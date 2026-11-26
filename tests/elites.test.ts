/** Élites: cada modificador hace lo que anuncia, la recompensa se cobra y las partidas siguen siendo válidas. */
import { describe, expect, it } from 'vitest';
import { CIPHER_GUARD, COPY_BORN, DT, ELITE_HP, ELITE_SHARDS, Game, TRAIL_EVERY, TURBO_REST, TURBO_SPEED } from '../src/engine/game';
import { validRun } from '../src/engine/save';
import type { EliteKind } from '../src/engine/types';
import { sysadmin } from '../src/themes/sysadmin';
import { arena, count, dummy, run } from './helpers';

const seconds = (s: number) => Math.round(s / DT);
const elite = (g: Game, kind: EliteKind, dist = 1.2, id = 'bug', frozen = true) => {
  const e = dummy(g, dist, 0, id, frozen);
  g.promote(e, kind);
  return e;
};
/** Mata de un golpe directo del arma. */
const finish = (g: Game, e: { hp: number; guard?: number; uid: number }) => { e.hp = 1; e.guard = 0; run(g, 1, { aim: { x: 1, y: 0 }, attack: true }); run(g, seconds(0.3)); };
/** Baja hasta ese piso por la escalera, como en una partida. */
function atFloor(seed: number, floor: number) {
  const g = Game.create(sysadmin, 'sysadmin', seed);
  while (g.s.floor < floor) { const st = g.s.stairs!; g.s.player.x = st.x + 0.5; g.s.player.y = st.y + 0.5; g.descend(); g.s.offer = null; }
  return g;
}

describe('dónde salen', () => {
  it('ninguno en el piso 1, uno en el 2 y uno o dos después, todos distintos', () => {
    const seen = new Set<string>(), counts = new Set<number>();
    for (let seed = 1; seed <= 150; seed++) {
      for (let floor = 1; floor <= 5; floor++) {
        const g = atFloor(seed, floor), list = g.s.enemies.filter(e => e.elite);
        if (floor === 1) expect(list).toHaveLength(0);
        else if (floor === 2) expect(list).toHaveLength(1);
        else { expect(list.length === 1 || list.length === 2).toBe(true); counts.add(list.length); }
        expect(new Set(list.map(e => e.elite)).size).toBe(list.length);
        for (const e of list) {
          expect(['boss', 'ambush']).not.toContain(g.enemyDef(e).behaviour);
          if (e.elite === 'persist') expect(g.enemyDef(e).behaviour).not.toBe('spreader');
          expect(e.guard !== undefined).toBe(e.elite === 'cipher');
          seen.add(e.elite!);
        }
      }
    }
    expect([...seen].sort()).toEqual(['cipher', 'persist', 'replica', 'root', 'turbo']);
    expect([...counts].sort()).toEqual([1, 2]);
  });
  it('la misma semilla da los mismos élites', () => {
    const pick = () => atFloor(77, 4).s.enemies.filter(e => e.elite).map(e => `${e.uid}:${e.def}:${e.elite}`);
    expect(pick()).toEqual(pick());
  });
  it('aguantan más que uno normal y su nombre lo dice', () => {
    const g = arena(), plain = dummy(g, 3);
    g.spawn('bug', { x: 14.5, y: 14.5 });
    const e = g.s.enemies[g.s.enemies.length - 1], base = e.maxHp;
    g.promote(e, 'turbo');
    expect(e.maxHp).toBe(Math.round(base * ELITE_HP));
    expect(e.hp).toBe(e.maxHp);
    expect(g.enemyName(e)).toBe('Bug Turbo');
    expect(g.enemyName(plain)).toBe('Bug');
  });
  it('se presentan al verte, o al primer golpe si les pillas dormidos', () => {
    const g = arena(), a = elite(g, 'root', 3);
    Object.assign(a, { awake: false, stun: 0 });
    run(g, 2);
    expect(g.s.log.at(-1)).toContain('¡Élite! Bug Root');
    expect(count(g, 'elite')).toBe(1);
    const h = arena(), b = elite(h, 'cipher');
    b.awake = false;
    h.skill(0);
    expect(count(h, 'elite')).toBe(1);
  });
});

describe('recompensa', () => {
  it('deja una pieza rara o épica y da commits', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const g = arena(), e = elite(g, 'turbo');
      g.s.rng = seed * 7919;
      const shards = g.s.shards!, pieces = () => g.s.loot!.length + g.bag.length + [g.gear.armor, ...g.gear.modules].filter(Boolean).length;
      const before = pieces();
      finish(g, e);
      expect(g.s.enemies).not.toContain(e);
      expect(g.s.shards).toBe(shards + ELITE_SHARDS);
      expect(pieces()).toBe(before + 1);
      const drop = g.s.loot![0]?.gear ?? g.bag[0] ?? g.gear.modules.find(Boolean) ?? g.gear.armor!;
      expect(drop.rarity).toBeGreaterThanOrEqual(1);
      expect(count(g, 'spoils')).toBe(1);
    }
  });
});

describe('Replicado', () => {
  it('al caer salen dos copias débiles, y el mismo golpe no se las lleva', () => {
    const g = arena(), e = elite(g, 'replica');
    e.hp = 1;
    run(g, 1, { aim: { x: 1, y: 0 }, attack: true });
    for (let i = 0; i < seconds(0.2) && g.s.enemies.includes(e); i++) run(g, 1);
    const copies = g.s.enemies;
    expect(copies).toHaveLength(2);
    run(g, seconds(0.2));
    for (const c of copies) {
      expect(c.copy).toBe(true);
      expect(c.elite).toBeUndefined();
      expect(c.hp).toBe(c.maxHp);
      expect(c.maxHp).toBeLessThan(e.maxHp / 2);
      expect(g.enemyName(c)).toBe('Bug (copia)');
    }
    expect(count(g, 'split')).toBe(1);
  });
  it('mientras salen no se les puede apuntar ni herir, y después sí', () => {
    const g = arena(), e = elite(g, 'replica');
    finish(g, e);
    const g2 = arena(), e2 = elite(g2, 'replica');
    e2.hp = 1;
    g2.skill(0);
    expect(g2.s.enemies.every(c => c.born)).toBe(true);
    expect(g2.targets(5)).toHaveLength(0);
    run(g2, seconds(COPY_BORN) + 2);
    expect(g2.targets(5)).toHaveLength(2);
  });
  it('las copias no dan experiencia, créditos, commits ni piezas, y no se vuelven a dividir', () => {
    const g = arena(), e = elite(g, 'replica');
    finish(g, e);
    run(g, seconds(COPY_BORN));
    const before = { xp: g.s.player.xp, level: g.s.player.level, coins: g.s.coins, shards: g.s.shards, loot: g.s.loot!.length };
    for (const c of [...g.s.enemies]) { Object.assign(c, { x: g.s.player.x + 1.2, y: g.s.player.y, stun: 999 }); c.hp = 1; }
    g.s.player.attackCd = 0;
    finish(g, g.s.enemies[0]);
    expect(g.s.enemies).toHaveLength(0);
    expect({ xp: g.s.player.xp, level: g.s.player.level, coins: g.s.coins, shards: g.s.shards, loot: g.s.loot!.length }).toEqual(before);
  });
});

describe('Cifrado', () => {
  it('el escudo se lleva todo el daño hasta romperse, y lo que sobra no pasa', () => {
    const g = arena(), e = elite(g, 'cipher');
    e.hp = e.maxHp = 100; e.guard = Math.round(100 * CIPHER_GUARD);
    run(g, 1, { aim: { x: 1, y: 0 }, attack: true }); run(g, seconds(0.3));
    expect(e.hp).toBe(100);
    expect(e.guard).toBeLessThan(40);
    expect(g.events).toContain('guard');
    // Los golpes lo empujan: se le devuelve a su sitio.
    const x = e.x;
    const back = () => { e.x = x; e.kx = e.ky = 0; g.s.player.attackCd = 0; };
    back(); e.guard = 1;
    run(g, 1, { aim: { x: 1, y: 0 }, attack: true }); run(g, seconds(0.3));
    expect(e.guard).toBe(0);
    expect(e.hp).toBe(100);
    expect(count(g, 'shatter')).toBe(1);
    back();
    run(g, 1, { aim: { x: 1, y: 0 }, attack: true }); run(g, seconds(0.3));
    expect(e.hp).toBeLessThan(100);
  });
  it('ni lo que ignora la defensa atraviesa el escudo', () => {
    const g = arena('pentester'), e = elite(g, 'cipher', 3);
    const hp = e.hp, guard = e.guard!;
    g.skill(0);
    run(g, seconds(0.5));
    expect(e.hp).toBe(hp);
    expect(e.guard).toBeLessThan(guard);
  });
});

describe('Turbo', () => {
  const walked = (kind?: EliteKind) => {
    const g = arena(), e = kind ? elite(g, kind, 6, 'bug', false) : dummy(g, 6, 0, 'bug', false);
    Object.assign(e, { stun: 0, cooldown: 0 });
    const x = e.x;
    run(g, seconds(0.5));
    return x - e.x;
  };
  it('corre más', () => { expect(walked('turbo') / walked()).toBeCloseTo(TURBO_SPEED, 1); });
  it('descansa menos, pero avisa el mismo tiempo antes de golpear', () => {
    const times = (kind?: EliteKind) => {
      const g = arena(), e = kind ? elite(g, kind, 0.9, 'bug', false) : dummy(g, 0.9, 0, 'bug', false);
      Object.assign(e, { stun: 0, cooldown: 0 });
      g.s.player.maxHp = g.s.player.hp = 999;
      run(g, 1);
      let wind = 0;
      while (e.act) { run(g, 1); wind++; }
      return { wind, rest: e.cooldown };
    };
    const a = times(), b = times('turbo');
    expect(b.wind).toBe(a.wind);
    expect(b.rest / a.rest).toBeCloseTo(TURBO_REST, 2);
  });
});

describe('Root', () => {
  it('no se le empuja ni se le aturde', () => {
    const g = arena(), e = elite(g, 'root');
    e.stun = 0; e.cooldown = 99;
    g.skill(0);
    expect(e.stun).toBe(0);
    expect([e.kx, e.ky]).toEqual([0, 0]);
  });
  it('el martillo no le corta el ataque', () => {
    for (const [kind, cut] of [['root', false], ['turbo', true]] as const) {
      const g = arena('devops', 'hammer'), e = elite(g, kind, 1.4, 'miner');
      e.stun = 0; e.act = { kind: 'melee', phase: 'wind', age: -5, dx: -1, dy: 0 };
      run(g, 1, { aim: { x: 1, y: 0 }, attack: true }); run(g, seconds(0.45));
      expect(e.act === null).toBe(cut);
    }
  });
});

describe('Persistente', () => {
  it('va infectando las casillas que pisa, a su ritmo', () => {
    const g = arena(), e = elite(g, 'persist', 6, 'bug', false);
    Object.assign(e, { stun: 0, cooldown: 99 });
    run(g, seconds(TRAIL_EVERY) - 2);
    expect(g.s.hazard.filter(Boolean)).toHaveLength(0);
    run(g, 4);
    expect(g.s.hazard.filter(Boolean)).toHaveLength(1);
    expect(g.s.hazard[Math.floor(e.y) * g.s.w + Math.floor(e.x)]).toBe(1);
    expect(count(g, 'ooze')).toBe(1);
  });
});

describe('partidas guardadas', () => {
  it('una partida con élites y copias se guarda, se carga y sigue igual', () => {
    const g = atFloor(5, 4), e = g.s.enemies.find(x => x.elite)!;
    const copy = JSON.parse(JSON.stringify(g.s));
    expect(validRun(copy, sysadmin)).toBe(true);
    const h = new Game(sysadmin, copy);
    expect(h.enemyName(h.s.enemies.find(x => x.uid === e.uid)!)).toBe(g.enemyName(e));
    run(g, 120); run(h, 120);
    expect(h.s).toEqual(g.s);
  });
  it('un modificador que esta versión no conoce se juega como un enemigo normal', () => {
    const g = arena(), e = dummy(g, 3);
    (e as { elite?: string }).elite = 'del-futuro';
    run(g, 5);
    expect(g.enemyName(e)).toBe('Bug');
  });
});
