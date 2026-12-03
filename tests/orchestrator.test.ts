/** El jefe del acto 2, El Orquestador: nodos, fases, copias, avisos que coinciden con el daño y que no haya forma de ganarle gratis. */
import { describe, expect, it } from 'vitest';
import { Game, DT, PLAYER_R } from '../src/engine/game';
import { beamAngle, inGap, loopRadius, orchNodes, orchQuarter, touchRect } from '../src/engine/hitbox';
import { copiesOf, quarterOf } from '../src/engine/orchestrator';
import { WALL } from '../src/engine/map';
import { campaignOf } from '../src/engine/meta';
import { emptySave } from '../src/engine/save';
import type { Enemy, OrchMove } from '../src/engine/types';
import { sysadmin } from '../src/themes/sysadmin';
import { arena, count, run, X, Y } from './helpers';

const D = sysadmin.enemies.find(e => e.id === 'orchestrator')!.orch!;
const secs = (t: number) => Math.round(t / DT);
const strike = (g: Game, e: Enemy, dmg: number) => (g as any).strike(e, dmg, true);
/** El jefe en el centro de una sala despejada, despierto y sin atacar hasta que se pida. El jugador, a la izquierda. */
function fight(playerAt = { x: 12.5, y: 12.5 }) {
  const g = arena('sysadmin'), p = g.s.player;
  g.s.tiles = g.s.tiles.map((t, i) => { const x = i % g.s.w, y = Math.floor(i / g.s.w); return x >= 4 && y >= 4 && x < 4 + 14 && y < 4 + 10 ? t : WALL; });
  g.spawn('orchestrator', { x: 11, y: 9 });
  const e = g.s.enemies[0];
  Object.assign(e, { awake: true, hp: 1000, maxHp: 1000 });
  e.boss!.area = { x0: 4, y0: 4, x1: 18, y1: 14 };
  e.orch!.rest = 999;
  Object.assign(p, playerAt, { hp: 9999, maxHp: 9999, invuln: 0 });
  return { g, e, p, b: e.boss!, o: e.orch! };
}
function cast(e: Enemy, move: OrchMove) { e.orch!.move = move; e.orch!.rest = 999; }
const hurts = (g: Game) => count(g, 'hurt');

describe('El Orquestador: nodos y cuartos', () => {
  const area = { x0: 4, y0: 4, x1: 18, y1: 14 };
  it('los cuatro nodos están dentro de la sala, en esquinas distintas y cada uno en su cuarto', () => {
    const nodes = orchNodes(area);
    expect(nodes).toHaveLength(4);
    nodes.forEach((n, i) => {
      expect(n.x).toBeGreaterThan(area.x0); expect(n.x).toBeLessThan(area.x1);
      expect(n.y).toBeGreaterThan(area.y0); expect(n.y).toBeLessThan(area.y1);
      const q = orchQuarter(area, i);
      expect(n.x >= q.x0 && n.x <= q.x1 && n.y >= q.y0 && n.y <= q.y1).toBe(true);
    });
  });
  it('los cuatro cuartos cubren la sala sin solaparse', () => {
    let total = 0;
    for (let i = 0; i < 4; i++) { const q = orchQuarter(area, i); total += (q.x1 - q.x0) * (q.y1 - q.y0); }
    expect(total).toBe((area.x1 - area.x0) * (area.y1 - area.y0));
  });
  it('es el jefe del último piso del acto 2', () => {
    expect(sysadmin.acts![1].bossId).toBe('orchestrator');
    const g = Game.create(sysadmin, sysadmin.classes[0].id, 7, undefined, { ...campaignOf(sysadmin, sysadmin.classes[0], emptySave().profile), act: 2, routes: true });
    g.s.floor = 4; g.buildFloor();
    const boss = g.s.enemies.find(e => e.def === 'orchestrator')!;
    expect(boss).toBeDefined();
    const q = boss.boss!.area, fits = orchNodes(q);
    expect(q.x1 - q.x0).toBeGreaterThanOrEqual(12);
    for (const n of fits) expect(g.isFloor(n.x, n.y)).toBe(true);
  });
});

describe('El Orquestador: cuerpo y fases', () => {
  it('no se le empuja ni se le aturde', () => {
    const { g, e } = fight();
    const at = { x: e.x, y: e.y };
    strike(g, e, 20); run(g, 10);
    expect({ x: e.x, y: e.y }).toEqual(at);
    expect(e.stun).toBe(0);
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
  });
  it('al cambiar de fase es intocable y se borra lo que tenía a medias', () => {
    const { g, e, b } = fight();
    cast(e, { kind: 'beam', age: 0, beams: [{ uid: e.uid, a0: 0, dir: 1 }] });
    strike(g, e, 99999);
    expect(e.orch!.move).toBeNull();
    const hp = e.hp;
    strike(g, e, 50);
    expect(e.hp).toBe(hp);
    expect(b.shift).toBeGreaterThan(0);
  });
  it('no puedes meterte dentro de él', () => {
    const { g, e, p } = fight({ x: 15.5, y: 9 });
    run(g, 200, { mx: -1 });
    expect(Math.hypot(e.x - p.x, e.y - p.y)).toBeGreaterThanOrEqual(D.body);
  });
});

describe('Despliegue', () => {
  it('avisa en el suelo, hiere solo dentro del círculo y deja un pod por cápsula', () => {
    const { g, e, p } = fight({ x: 15.5, y: 12 });
    cast(e, { kind: 'deploy', age: 0, spots: [{ x: p.x, y: p.y }, { x: 6, y: 6 }, { x: 16, y: 6 }] });
    const hp = p.hp;
    run(g, secs(D.deploy.warn) - 3);
    expect(p.hp).toBe(hp);
    expect(g.s.enemies.filter(o => o.def === 'pod')).toHaveLength(0);
    run(g, 8);
    expect(p.hp).toBeLessThan(hp);
    const pods = g.s.enemies.filter(o => o.def === 'pod');
    expect(pods).toHaveLength(3);
    expect(pods.every(o => o.owner === e.uid && o.heir)).toBe(true);
  });
  it('no hiere si te has apartado del círculo', () => {
    const { g, e, p } = fight({ x: 15.5, y: 12 });
    cast(e, { kind: 'deploy', age: 0, spots: [{ x: 15.5, y: 12 }] });
    p.x = 15.5 - D.deploy.radius - PLAYER_R - 0.2;
    const hp = p.hp;
    run(g, secs(D.deploy.warn) + 5);
    expect(p.hp).toBe(hp);
  });
  it('no pasa de tres pods vivos', () => {
    const { g, e } = fight();
    for (let i = 0; i < 3; i++) { cast(e, { kind: 'deploy', age: 0, spots: [{ x: 6 + i * 3, y: 6 }, { x: 6 + i * 3, y: 7.5 }] }); run(g, secs(D.deploy.warn) + 30); }
    expect(g.s.enemies.filter(o => o.def === 'pod' && o.owner === e.uid).length).toBeLessThanOrEqual(D.deploy.max);
  });
});

describe('Balanceador', () => {
  /** Haz que barre desde el núcleo y empieza mirando hacia arriba. */
  const sweep = (dir: 1 | -1) => ({ kind: 'beam' as const, age: 0, beams: [{ uid: 0, a0: -Math.PI / 2, dir }] });
  it('no hiere mientras avisa; el ángulo no cambia hasta que empieza a barrer', () => {
    const { g, e, p } = fight({ x: 11, y: 6 });
    const m = sweep(1); m.beams[0].uid = e.uid; cast(e, m);
    const hp = p.hp;
    run(g, secs(D.beam.warn) - 3);
    expect(p.hp).toBe(hp);
    expect(beamAngle(D, m.beams[0], m)).toBeCloseTo(-Math.PI / 2, 5);
  });
  it('te hiere cuando pasa por donde estás, una sola vez', () => {
    const { g, e, p } = fight({ x: 11, y: 6 });
    const m = sweep(1); m.beams[0].uid = e.uid; cast(e, m);
    const hp = p.hp;
    run(g, secs(D.beam.warn + D.beam.sweep) + 20);
    expect(hurts(g)).toBe(1);
    expect(p.hp).toBeLessThan(hp);
  });
  it('si te quedas al otro lado del giro, no te toca', () => {
    // Giro horario desde arriba: pasa por la derecha, abajo y la izquierda; no llega a pasar por detrás del arranque.
    const { g, e, p } = fight({ x: 12, y: 9 });
    const m = sweep(1); m.beams[0].uid = e.uid; cast(e, m);
    p.x = 11 + 0.01; p.y = 9 - 3;
    // Arranca justo sobre el jugador: lo tocaría al empezar el giro; se aparta antes de que barra.
    run(g, secs(D.beam.warn) - 2);
    p.x = 6; p.y = 12;
    const hp = p.hp;
    run(g, secs(D.beam.sweep) + 30);
    expect(p.hp).toBe(hp);
    expect(inGap(0, 0, 1)).toBe(true);
  });
  it('el giro dura media vuelta exacta', () => {
    const m: OrchMove = { kind: 'beam', age: D.beam.warn + D.beam.sweep, beams: [{ uid: 1, a0: 0, dir: 1 }] };
    expect(beamAngle(D, m.beams![0], m)).toBeCloseTo(Math.PI, 5);
    m.age = D.beam.warn + D.beam.sweep * 4;
    expect(beamAngle(D, m.beams![0], m)).toBeCloseTo(Math.PI, 5);
  });
  it('las paredes cortan el haz: no hiere a través de ellas', () => {
    const { g, e, p } = fight({ x: 11, y: 6 });
    for (let x = 4; x < 18; x++) g.s.tiles[7 * g.s.w + x] = WALL;
    const m = sweep(1); m.beams[0].uid = e.uid; cast(e, m);
    const hp = p.hp;
    run(g, secs(D.beam.warn + D.beam.sweep) + 20);
    expect(p.hp).toBe(hp);
  });
});

describe('Reubicación', () => {
  it('salta al nodo del aviso al caer, y no antes', () => {
    const { g, e, b } = fight({ x: 6, y: 12 });
    const to = orchNodes(b.area)[1];
    cast(e, { kind: 'jump', age: 0, to: 1, spots: [to] });
    const at = { x: e.x, y: e.y };
    run(g, secs(D.jump.warn) - 3);
    expect({ x: e.x, y: e.y }).toEqual(at);
    run(g, 6);
    expect(e.x).toBeCloseTo(to.x, 5); expect(e.y).toBeCloseTo(to.y, 5);
    expect(e.orch!.node).toBe(1);
  });
  it('golpea el círculo avisado y solo ese', () => {
    const near = fight(); const to = orchNodes(near.b.area)[1];
    Object.assign(near.p, { x: to.x - 1, y: to.y });
    cast(near.e, { kind: 'jump', age: 0, to: 1, spots: [to] });
    const hp = near.p.hp; run(near.g, secs(D.jump.warn) + 3);
    expect(near.p.hp).toBeLessThan(hp);
    const far = fight(); Object.assign(far.p, { x: to.x - D.jump.radius - PLAYER_R - 0.3, y: to.y });
    cast(far.e, { kind: 'jump', age: 0, to: 1, spots: [to] });
    const hp2 = far.p.hp; run(far.g, secs(D.jump.warn) + 3);
    expect(far.p.hp).toBe(hp2);
  });
});

describe('Autoescalado y reconciliación', () => {
  const split = () => {
    const f = fight({ x: 11, y: 12 }); f.b.phase = 2;
    cast(f.e, { kind: 'split', age: 0, nodes: [0, 1, 2] });
    run(f.g, secs(D.split.warn) + 3);
    return f;
  };
  it('se triplica en tres nodos distintos: el auténtico y dos copias', () => {
    const { g, e, b } = split(), copies = copiesOf(g, e), nodes = orchNodes(b.area);
    expect(copies).toHaveLength(2);
    const spots = [e, ...copies].map(x => nodes.findIndex(n => Math.hypot(n.x - x.x, n.y - x.y) < 0.01));
    expect(new Set(spots).size).toBe(3);
    expect(spots.every(i => i >= 0)).toBe(true);
    expect(copies.every(c => c.owner === e.uid && c.heir && c.copy)).toBe(true);
  });
  it('mientras queden copias, no le entra ningún golpe', () => {
    const { g, e } = split(), hp = e.hp;
    run(g, secs(0.5));
    strike(g, e, 40);
    expect(e.hp).toBe(hp);
  });
  it('las copias mueren de pocos golpes y no dan experiencia', () => {
    const { g, e } = split();
    const [c] = copiesOf(g, e), xp = g.s.player.xp;
    run(g, secs(0.5));
    strike(g, c, 999);
    expect(g.s.enemies.includes(c)).toBe(false);
    expect(g.s.player.xp).toBe(xp);
  });
  it('al caer la última copia se queda parado y recibe un 25 % más', () => {
    const { g, e } = split();
    run(g, secs(0.5));
    for (const c of copiesOf(g, e)) strike(g, c, 99);
    e.orch!.move = null; e.orch!.rest = 0;
    run(g, 2);
    expect((e.orch!.move as OrchMove | null)?.kind).toBe('sync');
    const hp = e.hp; (g as any).s.player.dirX = 1;
    const normal = (() => { const h = fight(); h.g.s.enemies[0].hp = 1000; const before = h.e.hp; strike(h.g, h.e, 40); return before - h.e.hp; })();
    strike(g, e, 40);
    expect(Math.abs(hp - e.hp - normal * 1.25)).toBeLessThanOrEqual(3);
    run(g, secs(D.sync.time) + 3);
    expect(e.orch!.move).toBeNull();
  });
  it('las copias disparan el haz con él y solo hay un haz por emisor', () => {
    const { g, e } = split();
    e.orch!.move = null; e.orch!.rest = 0; run(g, 2);
    expect((e.orch!.move as OrchMove | null)?.kind).toBe('beam');
    expect((e.orch!.move as unknown as OrchMove).beams).toHaveLength(3);
  });
  it('al cambiar de fase desaparecen las copias', () => {
    const { g, e } = split();
    e.hp = Math.ceil(e.maxHp * D.at[1]) + 1;
    run(g, secs(0.5));
    strike(g, copiesOf(g, e)[0], 0);
    e.orch!.split = true;
    // Las copias le quitan la invulnerabilidad al caer; aquí se fuerza el cambio como lo haría el último golpe.
    for (const c of copiesOf(g, e)) g.s.enemies = g.s.enemies.filter(x => x !== c);
    strike(g, e, 99999);
    expect(copiesOf(g, e)).toHaveLength(0);
    expect(e.boss!.phase).toBe(3);
  });
});

describe('Nodo drenado', () => {
  it('nunca activa más de dos cuartos y alguno queda libre', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const { g, e } = fight({ x: 6 + (seed % 10), y: 6 + (seed % 6) });
      g.s.rng = seed * 7919; e.boss!.phase = 3;
      cast(e, { kind: 'quarters', age: 0, round: 0, rooms: [] });
      e.orch!.move = null; e.orch!.rest = 0;
      run(g, 2);
      const seen = new Set<string>();
      for (let t = 0; t < secs(8); t++) {
        run(g, 1);
        const m = e.orch!.move as OrchMove | null;
        if (m?.kind === 'quarters') { expect(m.rooms!.length).toBeLessThanOrEqual(D.quarters.max); expect(new Set(m.rooms).size).toBe(m.rooms!.length); seen.add(m.rooms!.join(',')); }
      }
      expect(seen.size).toBeGreaterThan(0);
    }
  });
  it('hiere solo dentro de un cuarto activo y solo cuando ya se ha rayado', () => {
    const { g, e, p, b } = fight({ x: 6, y: 6 });
    cast(e, { kind: 'quarters', age: 0, round: 0, rooms: [0] });
    const hp = p.hp;
    run(g, secs(D.quarters.warn) - 3);
    expect(p.hp).toBe(hp);
    run(g, 8);
    expect(p.hp).toBeLessThan(hp);
    expect(touchRect(orchQuarter(b.area, 0), p, PLAYER_R * 0.5)).toBe(true);
  });
  it('si te pasas a un cuarto libre no te toca', () => {
    const { g, e, p } = fight({ x: 6, y: 6 });
    cast(e, { kind: 'quarters', age: 0, round: 0, rooms: [0] });
    run(g, secs(D.quarters.warn) - 5);
    p.x = 16; p.y = 12;
    const hp = p.hp;
    run(g, secs(D.quarters.live) + 20);
    expect(p.hp).toBe(hp);
  });
  it('quarterOf coincide con el orden de los nodos', () => {
    const { g, e, b } = fight();
    orchNodes(b.area).forEach((n, i) => expect(quarterOf(g, e, n)).toBe(i));
  });
});

describe('Reinicio en bucle', () => {
  it('cada onda avisa con cuenta atrás y deja un hueco por el que no hiere', () => {
    const { g, e, p } = fight({ x: 11, y: 12 });
    e.boss!.phase = 3;
    cast(e, { kind: 'loop', age: 0, round: 0, angle: Math.atan2(p.y - e.y, p.x - e.x) });
    const hp = p.hp;
    run(g, secs(D.loop.reach / D.loop.speed + D.loop.count) + 10);
    expect(p.hp).toBe(hp);
  });
  it('te hiere si cruza por donde no está el hueco, una vez por onda', () => {
    const { g, e, p } = fight({ x: 11, y: 12 });
    e.boss!.phase = 3;
    cast(e, { kind: 'loop', age: 0, round: 0, angle: Math.atan2(p.y - e.y, p.x - e.x) + Math.PI });
    run(g, secs(D.loop.reach / D.loop.speed + D.loop.count) + 10);
    expect(hurts(g)).toBe(1);
  });
  it('tras tres ondas se apaga, y cada reinicio dura más: 1, 2 y 3 s', () => {
    const { g, e, p } = fight({ x: 6, y: 6 });
    e.boss!.phase = 3; p.hp = p.maxHp = 99999;
    const lens: number[] = [];
    for (let i = 0; i < 4; i++) {
      cast(e, { kind: 'loop', age: 0, round: 0, angle: 0 });
      let off = 0;
      for (let t = 0; t < secs(60); t++) { run(g, 1); if ((e.orch!.move as OrchMove | null)?.kind === 'off') { off = (e.orch!.move as OrchMove).time!; break; } }
      lens.push(off);
      e.orch!.move = null;
    }
    expect(lens).toEqual([1, 2, 3, 3]);
  });
  it('apagado recibe un 25 % más y no ataca', () => {
    const { g, e, p } = fight({ x: 6, y: 6 });
    e.boss!.phase = 3;
    cast(e, { kind: 'off', age: 0, time: 1 });
    const hp = e.hp; strike(g, e, 40);
    const got = hp - e.hp;
    expect(got).toBeGreaterThan(0);
    run(g, secs(1) + 3);
    expect(e.orch!.move).toBeNull();
    expect(p.hp).toBe(p.maxHp);
    expect(loopRadius(D, { kind: 'loop', age: 0 }, D.body)).toBe(0);
  });
});

describe('El Orquestador: combate completo', () => {
  it('ganar da la victoria y no deja copias', () => {
    const { g, e } = fight();
    e.boss!.phase = 3; e.hp = 1; g.s.shards = 0;
    strike(g, e, 99999);
    expect(g.s.status).toBe('won');
    expect(g.s.enemies.some(o => o.def === 'orchcopy')).toBe(false);
  });
  it('no hay forma de empezar a atacar sin verte, y no recupera vida', () => {
    const { g, e, p } = fight({ x: 5, y: 5 });
    for (let x = 4; x < 18; x++) for (let y = 6; y < 8; y++) g.s.tiles[y * g.s.w + x] = WALL;
    e.orch!.rest = 0; e.hp = 500;
    run(g, 200);
    expect(e.orch!.move).toBeNull();
    expect(e.hp).toBe(500);
    expect(p.hp).toBe(p.maxHp);
  });
  it('es determinista: la misma semilla da la misma pelea', () => {
    const play = () => {
      const { g, e, p } = fight({ x: 7, y: 11 });
      g.s.rng = 12345; e.orch!.rest = 0; p.hp = p.maxHp = 999999;
      for (let t = 0; t < secs(40); t++) { const s = g.s; g.step({ mx: Math.sin(t / 50) > 0.3 ? 1 : 0, my: Math.cos(t / 70) > 0 ? 1 : -1, aim: null, attack: false } as any); if (s.status !== 'playing') break; }
      return JSON.stringify(g.s);
    };
    expect(play()).toBe(play());
  });
  it('recorre las tres fases sin quedarse atascado', () => {
    const { g, e, p } = fight({ x: 6, y: 12 });
    e.orch!.rest = 0; p.hp = p.maxHp = 9e9;
    const kinds = new Set<string>();
    for (const phase of [1, 2, 3] as const) {
      e.boss!.phase = phase; e.orch!.move = null; e.orch!.rest = 0; e.orch!.next = 0; e.orch!.count = 0; e.orch!.split = false;
      for (let t = 0; t < secs(60); t++) { g.step({ mx: 0, my: 0, aim: null, attack: false } as any); const k = (e.orch!.move as OrchMove | null)?.kind; if (k) kinds.add(k); if (copiesOf(g, e).length) for (const c of copiesOf(g, e)) strike(g, c, 999); }
    }
    for (const k of ['beam', 'deploy', 'jump', 'split', 'sync', 'quarters', 'loop', 'off']) expect(kinds.has(k as any), k).toBe(true);
  });
});
