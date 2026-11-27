import { describe, expect, it } from 'vitest';
import { DISK_SHARDS, Game, IDLE, INCIDENT_WARN, PORT_COST, SCRIPT_RISK, SCRIPT_ZOMBIES, TICK_RATE, USB_RISK } from '../src/engine/game';
import { reveal } from '../src/engine/fov';
import { campaignOf } from '../src/engine/meta';
import { mapMarks } from '../src/engine/minimap';
import { forksOf, inRoom } from '../src/engine/routes';
import { actRunOf, emptySave, loadSave } from '../src/engine/save';
import type { EventKind, Pos } from '../src/engine/types';
import { sysadmin } from '../src/themes/sysadmin';
import { cuesFor } from '../src/ui/cues';

const act = sysadmin.acts![0], cls = sysadmin.classes[0];
const copy = <T>(v: T): T => JSON.parse(JSON.stringify(v));
const start = (seed: number) => Game.create(sysadmin, cls.id, seed, undefined, { ...campaignOf(sysadmin, cls, emptySave().profile), act: act.id, routes: true });
function down(g: Game) {
  Object.assign(g.s.player, { x: g.s.stairs!.x + 0.5, y: g.s.stairs!.y + 0.5, hp: g.s.player.maxHp });
  expect(g.descend()).toBe(true);
  if (g.choosing) g.choose(0);
}
/** Una partida junto a una terminal del piso pedido, con el suceso que se diga y sin nadie alrededor. */
function atTerminal(seed: number, id: EventKind, floor = 2) {
  for (let n = 0; n < 80; n++) {
    const g = start(seed + n * 997);
    while (g.s.floor < floor) down(g);
    const t = g.terminal;
    if (!t) continue;
    t.door.event = id;
    g.s.enemies = []; g.s.hazard = g.s.hazard.map(() => 0);
    Object.assign(g.s.player, { x: t.x - 1, y: t.y, hp: g.s.player.maxHp });
    g.step(IDLE);
    if (g.choosing) g.choose(0);
    g.events.length = 0; g.fx.length = 0;
    return { g, door: g.terminal!.door };
  }
  throw new Error(`ninguna semilla trae una terminal en el piso ${floor}`);
}
const SEEDS = Array.from({ length: 150 }, (_, i) => i * 31 + 5);
const share = (hits: boolean[]) => hits.filter(Boolean).length / hits.length;

describe('terminal sin bloquear', () => {
  it('cada terminal trae un suceso conocido; en el último piso nunca el del disco', () => {
    const found = new Set<string>();
    for (const seed of SEEDS.slice(0, 60)) {
      const g = start(seed);
      const here: string[] = [];
      for (let floor = 1; floor <= 4; floor++) {
        if (floor > 1) down(g);
        for (const door of forksOf(g.s).flatMap(f => f.options).filter(d => d.kind === 'event')) {
          expect(sysadmin.events.map(e => e.id), `semilla ${seed}`).toContain(door.event);
          if (floor === 4) expect(door.event, `semilla ${seed}`).not.toBe('disk');
          here.push(door.event!); found.add(door.event!);
        }
      }
      // Hasta cuatro terminales por intento y cinco sucesos: no se repite ninguno.
      expect(new Set(here).size, `semilla ${seed}`).toBe(here.length);
    }
    expect(found.size).toBe(5);
  });

  it('de lejos no se puede usar, y dejarla no gasta nada', () => {
    const { g, door } = atTerminal(5, 'port');
    const home = { ...g.s.player };
    Object.assign(g.s.player, { x: door.room.x - 6 });
    expect(g.useTerminal()).toBe(false);
    expect(g.events).toContain('deny');
    Object.assign(g.s.player, { x: home.x });
    expect(g.nearTerminal).toBe(true);
    for (let t = 0; t < TICK_RATE; t++) g.step(IDLE);
    expect(door.done).toBeUndefined();
    expect(g.s.player.hp).toBe(g.s.player.maxHp);
    expect(g.nearTerminal).toBe(true);
  });

  it('solo se usa una vez', () => {
    const { g, door } = atTerminal(5, 'disk');
    expect(g.useTerminal()).toBe(true);
    expect(door.done).toBe(true);
    const shards = g.s.shards;
    expect(g.useTerminal()).toBe(false);
    expect(g.s.shards).toBe(shards);
  });

  it('el script da créditos o arranca zombis, con la probabilidad que anuncia', () => {
    const bad = SEEDS.map(seed => {
      const { g, door } = atTerminal(seed, 'script'), coins = g.s.coins!, terms = g.eventTerms('script');
      expect(terms.risk).toBe(SCRIPT_RISK);
      expect(g.useTerminal()).toBe(true);
      const spawned = g.s.enemies;
      if (!spawned.length) { expect(g.s.coins).toBe(coins + terms.coins); expect(g.events).toContain('hack'); return false; }
      expect(g.s.coins).toBe(coins);
      expect(spawned).toHaveLength(SCRIPT_ZOMBIES);
      for (const e of spawned) {
        expect(e.def).toBe('zombie');
        expect(inRoom(door.room, e)).toBe(true);
        expect(g.fits(e.x, e.y, g.radius(e))).toBe(true);
        // Avisan antes de poder hacer o recibir daño.
        expect(e.born).toBe(INCIDENT_WARN);
        expect(g.ghost(e)).toBe(true);
      }
      expect(g.events).toContain('hackbad');
      return true;
    });
    expect(Math.abs(share(bad) - SCRIPT_RISK)).toBeLessThan(0.12);
  });

  it('el USB siempre da una pieza y a veces trae un troyano despierto', () => {
    const bad = SEEDS.map(seed => {
      const { g } = atTerminal(seed, 'usb'), uid = g.s.nextUid;
      expect(g.useTerminal()).toBe(true);
      const owned = [...g.s.loot!.map(l => l.gear), ...g.bag];
      expect(owned.some(x => x.uid >= uid), `semilla ${seed}`).toBe(true);
      if (!g.s.enemies.length) return false;
      expect(g.s.enemies.map(e => e.def)).toEqual(['trojan']);
      expect(g.s.enemies[0].awake).toBe(true);
      return true;
    });
    expect(Math.abs(share(bad) - USB_RISK)).toBeLessThan(0.12);
  });

  it('el backup cura del todo y se lleva los créditos; con la integridad llena no se gasta', () => {
    const { g, door } = atTerminal(5, 'backup');
    g.s.coins = 40;
    expect(g.useTerminal()).toBe(false);
    expect(door.done).toBeUndefined();
    expect(g.s.coins).toBe(40);
    g.s.player.hp = 3;
    expect(g.useTerminal()).toBe(true);
    expect(g.s.player.hp).toBe(g.s.player.maxHp);
    expect(g.s.coins).toBe(0);
  });

  it('el puerto abierto cuesta el 30 % de la integridad actual, da un parche y nunca mata', () => {
    for (const hp of [40, 17, 2, 1]) {
      const { g } = atTerminal(5, 'port');
      g.s.player.hp = hp;
      const cost = g.eventTerms('port').cost;
      expect(cost).toBe(Math.min(hp - 1, Math.round(hp * PORT_COST)));
      expect(g.useTerminal()).toBe(true);
      expect(g.s.player.hp).toBe(hp - cost);
      expect(g.s.player.hp).toBeGreaterThan(0);
      expect(g.s.offer!.length).toBeGreaterThan(0);
    }
  });

  it('el disco da commits y añade una élite solo en el piso siguiente', () => {
    for (const [seed, floor] of SEEDS.slice(0, 25).flatMap(n => [[n, 2], [n, 3]])) {
      const { g } = atTerminal(seed, 'disk', floor), twin = new Game(sysadmin, copy(g.s));
      twin.routes = true;
      const shards = g.s.shards!;
      expect(g.useTerminal()).toBe(true);
      expect(g.s.shards).toBe(shards + DISK_SHARDS);
      // El mismo piso siguiente, con y sin haber cogido el disco.
      twin.s.rng = g.s.rng;
      down(twin); down(g);
      expect(g.s.enemies.filter(e => e.elite).length, `semilla ${seed}`).toBe(twin.s.enemies.filter(e => e.elite).length + 1);
      expect(g.s.extraElites).toBeUndefined();
    }
  });

  it('la pista, el minimapa y el guardado', () => {
    const { g, door } = atTerminal(5, 'disk');
    reveal(g.s);
    expect(cuesFor(g, false).find(c => c.kind === 'terminal')?.text).toBe('Enter · Usar');
    expect(cuesFor(g, true).find(c => c.kind === 'terminal')?.text).toBe('Toca «Usar terminal»');
    const at: Pos = g.terminal!;
    expect(mapMarks(g).some(m => m.kind === 'event' && m.x === at.x && m.y === at.y)).toBe(true);
    const stored = actRunOf(loadSave(copy({ ...emptySave(), actRun: g.s }), sysadmin).save, sysadmin)!;
    expect(new Game(sysadmin, stored).terminal!.def.id).toBe('disk');
    expect(g.useTerminal()).toBe(true);
    const used = actRunOf(loadSave(copy({ ...emptySave(), actRun: g.s }), sysadmin).save, sysadmin)!;
    expect(used.extraElites).toBe(1);
    expect(new Game(sysadmin, used).nearTerminal).toBe(false);
    expect(cuesFor(g, false).some(c => c.kind === 'terminal')).toBe(false);
    expect(door.done).toBe(true);
  });

  it('un suceso de una versión más nueva se queda en una sala sin terminal', () => {
    const { g, door } = atTerminal(5, 'disk');
    (door as { event: string }).event = 'cafetera-cuantica';
    expect(g.terminal).toBeNull();
    expect(g.useTerminal()).toBe(false);
  });

  it('la misma semilla y las mismas decisiones dan lo mismo', () => {
    const run = () => { const { g } = atTerminal(77, 'script'); g.useTerminal(); for (let t = 0; t < 90; t++) g.step(IDLE); return JSON.stringify(g.s); };
    expect(run()).toBe(run());
  });
});
