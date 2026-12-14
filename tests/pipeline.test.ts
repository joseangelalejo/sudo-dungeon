import { describe, expect, it } from 'vitest';
import { Game, IDLE, INCIDENT_WARN, MIGRATION_LUCK, PIPELINE_FOES, SECRET_RISK } from '../src/engine/game';
import { center } from '../src/engine/map';
import { campaignOf } from '../src/engine/meta';
import { forksOf, inRoom } from '../src/engine/routes';
import { emptySave } from '../src/engine/save';
import type { EventKind } from '../src/engine/types';
import { sysadmin } from '../src/themes/sysadmin';

const cls = sysadmin.classes[0];
const pick = (g: Game) => { for (let n = 0; n < 5 && g.choosing; n++) g.choose(0); };
const start = (seed: number, act = 2) => { const g = Game.create(sysadmin, cls.id, seed, undefined, { ...campaignOf(sysadmin, cls, emptySave().profile), act, routes: true }); pick(g); return g; };
function down(g: Game) {
  pick(g);
  Object.assign(g.s.player, { x: g.s.stairs!.x + 0.5, y: g.s.stairs!.y + 0.5, hp: g.s.player.maxHp });
  expect(g.descend()).toBe(true);
  pick(g);
}
/** Entra en la consola de la sala pedida (pipeline o terminal con ese suceso) de un piso del acto 2. */
function at(kind: 'pipeline' | EventKind, seedBase = 3, floors = [2, 3]) {
  for (let n = 0; n < 200; n++) {
    const g = start(seedBase + n * 613);
    for (const floor of floors) {
      while (g.s.floor < floor) down(g);
      const door = forksOf(g.s).flatMap(f => f.options).find(d => kind === 'pipeline' ? d.kind === 'pipeline' : d.kind === 'event');
      if (!door) continue;
      if (kind !== 'pipeline') door.event = kind;
      const c = center(door.room);
      Object.assign(g.s.player, { x: c.x - 0.5, y: c.y + 0.5 });
      g.step(IDLE);
      g.s.enemies = []; g.s.hazard = g.s.hazard.map(() => 0);
      const t = g.terminal!;
      Object.assign(g.s.player, { x: t.x - 1, y: t.y, hp: g.s.player.maxHp });
      g.step(IDLE);
      pick(g);
      g.events.length = 0; g.fx.length = 0;
      return { g, door: g.terminal!.door };
    }
  }
  throw new Error('ninguna semilla trae esa sala');
}
/** Las piezas nuevas desde esa uid, estén en el suelo, en la mochila o ya puestas. */
const fresh = (g: Game, uid: number) => [...g.s.loot!.map(l => l.gear), ...g.bag, g.gear.weapon, g.gear.armor, ...g.gear.modules].filter(x => x && x.uid >= uid);
const clear = (g: Game) => { g.s.enemies = g.s.enemies.filter(e => !e.incident); g.step(IDLE); };

describe('Pipeline', () => {
  it('solo existe en el acto 2, y nunca junto a un incidente en el mismo piso', () => {
    let seen = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const g1 = start(seed, 1);
      for (let f = 1; f <= 4; f++) { if (f > 1) down(g1); expect(forksOf(g1.s).flatMap(x => x.options).some(d => d.kind === 'pipeline')).toBe(false); }
      const g = start(seed);
      for (let f = 1; f <= 4; f++) {
        if (f > 1) down(g);
        const kinds = forksOf(g.s).flatMap(x => x.options.map(d => d.kind));
        if (kinds.includes('pipeline')) { seen++; expect(kinds.includes('incident')).toBe(false); }
      }
    }
    expect(seen).toBeGreaterThan(5);
  });

  it('tres oleadas: cierra la sala, premia al momento y se puede dejar entre una y otra', () => {
    const { g, door } = at('pipeline'), fork = forksOf(g.s).find(f => f.options.includes(door))!;
    const coins = g.s.coins ?? 0, uid = g.s.nextUid;
    for (let stage = 0; stage < 3; stage++) {
      expect(g.nearTerminal).toBe(true);
      expect(g.eventTerms('pipeline').stage).toBe(stage + 1);
      expect(g.useTerminal()).toBe(true);
      expect(door.running).toBe(true);
      expect(fork.locked).toBe(true);
      expect(g.nearTerminal).toBe(false);
      const foes = g.s.enemies.filter(e => e.incident);
      expect(foes.length).toBeGreaterThanOrEqual(PIPELINE_FOES[stage]);
      for (const e of foes) { expect(inRoom(door.room, e)).toBe(true); expect(e.born).toBe(INCIDENT_WARN); }
      if (stage === 2) expect(foes.some(e => e.elite)).toBe(true);
      clear(g);
      expect(door.running).toBe(false);
      expect(fork.locked).toBe(false);
      expect(door.wave).toBe(stage + 1);
      expect(g.events).toContain('resolved');
      if (stage === 0) { expect(g.s.coins).toBeGreaterThan(coins); expect(fresh(g, uid)).toHaveLength(0); }
      else expect(fresh(g, uid)).toHaveLength(stage);
    }
    expect(door.done).toBe(true);
    expect(g.useTerminal()).toBe(false);
  });

  it('el premio sube de calidad: rara en la segunda, épica en la tercera', () => {
    const { g } = at('pipeline', 11), uid = g.s.nextUid;
    for (let stage = 0; stage < 3; stage++) { g.useTerminal(); clear(g); }
    const [rare, epic] = fresh(g, uid).sort((a, b) => a!.uid - b!.uid);
    expect(rare!.rarity).toBeGreaterThanOrEqual(1);
    expect(epic!.rarity).toBe(2);
  });

  it('mientras dura la oleada no se puede volver a lanzar', () => {
    const { g, door } = at('pipeline', 21);
    expect(g.useTerminal()).toBe(true);
    const n = g.s.enemies.length;
    expect(g.useTerminal()).toBe(false);
    expect(g.s.enemies.length).toBe(n);
    expect(door.wave ?? 0).toBe(0);
  });
});

describe('sucesos nuevos del acto 2', () => {
  it('el acto 1 nunca los saca', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const g = start(seed, 1);
      for (let f = 1; f <= 4; f++) {
        if (f > 1) down(g);
        for (const d of forksOf(g.s).flatMap(x => x.options).filter(x => x.kind === 'event')) expect(['pipeline', 'migration', 'secret', 'rmrf']).not.toContain(d.event);
      }
    }
  });

  it('Migración: cambia la pieza de más calidad por otra distinta, y avisa cuál antes', () => {
    const { g } = at('migration');
    const terms = g.eventTerms('migration'), before = JSON.stringify(g.gear);
    expect(terms.piece).not.toBe('');
    expect(g.useTerminal()).toBe(true);
    expect(JSON.stringify(g.gear)).not.toBe(before);
    expect(g.events).toContain('hack');
    expect(MIGRATION_LUCK).toBeGreaterThan(0);
  });

  it('Clave: siempre da créditos y a veces trae un WAF, con la probabilidad que anuncia', () => {
    const bad: boolean[] = [];
    for (let i = 0; i < 80; i++) {
      const { g } = at('secret', 5 + i * 17), coins = g.s.coins ?? 0, terms = g.eventTerms('secret');
      expect(terms.risk).toBe(SECRET_RISK);
      expect(g.useTerminal()).toBe(true);
      expect(g.s.coins).toBe(coins + terms.coins);
      const waf = g.s.enemies.filter(e => e.def === 'waf');
      bad.push(waf.length > 0);
    }
    const p = bad.filter(Boolean).length / bad.length;
    expect(Math.abs(p - SECRET_RISK)).toBeLessThan(0.2);
  });

  it('rm -rf: pierde el último parche y ofrece elegir otro; sin parches queda bloqueado', () => {
    const { g } = at('rmrf');
    g.s.player.patches = [];
    expect(g.eventBlocked('rmrf')).not.toBeNull();
    expect(g.useTerminal()).toBe(false);
    const p = g.s.player;
    p.patches = ['p_vigor']; p.maxHp += 10; p.hp = p.maxHp;
    expect(g.eventBlocked('rmrf')).toBeNull();
    const max = p.maxHp;
    expect(g.eventTerms('rmrf').patch).not.toBe('');
    expect(g.useTerminal()).toBe(true);
    expect(p.patches).toHaveLength(0);
    expect(p.maxHp).toBe(max - 10);
    expect(p.hp).toBeLessThanOrEqual(p.maxHp);
    expect(g.s.offer?.length ?? 0).toBeGreaterThan(0);
  });
});
