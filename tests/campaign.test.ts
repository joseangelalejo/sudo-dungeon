/** Campaña: mejoras permanentes, almacén, rescate y compatibilidad del guardado. */
import { describe, expect, it } from 'vitest';
import { BASE_START, STATIONS, clampToFloor, nearStation, walk, walkTo, walkable } from '../src/engine/base';
import { Game, IDLE } from '../src/engine/game';
import {
  CARRY_BONUS, UPGRADE_COSTS, UPGRADE_KINDS, buyUpgrade, campaignOf, carried, carryCopy, recycle, rescuable, rescue,
  settleRun, stashSize, toggleCarry, upgradeCost, upgradeLevel,
} from '../src/engine/meta';
import { emptySave, loadSave, type Profile } from '../src/engine/save';
import type { Gear } from '../src/engine/types';
import { sysadmin } from '../src/themes/sysadmin';

const copy = <T>(v: T): T => JSON.parse(JSON.stringify(v));
const cls = (id: string) => sysadmin.classes.find(c => c.id === id)!;
const profile = (extra: Partial<Profile> = {}): Profile => ({ loadout: {}, ...extra });
const piece = (extra: Partial<Gear> & Pick<Gear, 'slot' | 'base'>): Gear => ({ uid: 1, rarity: 1, bonus: 0, ...extra });
const sword = piece({ uid: 1, slot: 'weapon', base: 'rj45', rarity: 2, bonus: 5, effect: 'chain' });
const coat = piece({ uid: 2, slot: 'armor', base: 'zerotrust', rarity: 2, effect: 'honeypot' });
const gc = piece({ uid: 3, slot: 'module', base: 'gc', effect: 'gc' });
const cron = piece({ uid: 4, slot: 'module', base: 'cron', effect: 'cron' });
const campaign = (p = profile(), id = 'sysadmin', seed = 7) => Game.create(sysadmin, id, seed, undefined, campaignOf(sysadmin, cls(id), p));

describe('mejoras permanentes', () => {
  it('cobran su precio, suben de uno en uno y paran al máximo', () => {
    const p = profile({ shards: 1000 });
    for (const kind of UPGRADE_KINDS) {
      for (const cost of UPGRADE_COSTS[kind]) {
        const before = p.shards!;
        expect(upgradeCost(p, kind)).toBe(cost);
        expect(buyUpgrade(p, kind)).toBe(true);
        expect(p.shards).toBe(before - cost);
      }
      expect(upgradeCost(p, kind)).toBeNull();
      expect(buyUpgrade(p, kind)).toBe(false);
    }
  });
  it('sin commits suficientes no se compra ni se cobra', () => {
    const p = profile({ shards: UPGRADE_COSTS.vigor[0] - 1 });
    expect(buyUpgrade(p, 'vigor')).toBe(false);
    expect(p).toEqual(profile({ shards: UPGRADE_COSTS.vigor[0] - 1 }));
  });
  it('un nivel imposible en el guardado se recorta', () => {
    expect(upgradeLevel(profile({ upgrades: { vigor: 99 } }), 'vigor')).toBe(3);
    expect(upgradeLevel(profile({ upgrades: { vigor: -2 } }), 'vigor')).toBe(0);
    expect(upgradeLevel(profile({ upgrades: { vigor: 'x' as any } }), 'vigor')).toBe(0);
  });
  it('cambian cómo empiezas un intento de campaña', () => {
    const base = Game.create(sysadmin, 'sysadmin', 7);
    const g = campaign(profile({ upgrades: { vigor: 3, energy: 2, kit: 2, wallet: 2, rescue: 1 } }));
    expect(g.s.player.maxHp).toBe(base.s.player.maxHp + 12);
    expect(g.s.player.hp).toBe(g.s.player.maxHp);
    expect(g.s.player.maxCpu).toBe(base.s.player.maxCpu + 2);
    expect(g.s.player.inventory).toEqual(['backup', 'backup', 'coffee']);
    expect(g.s.coins).toBe(30);
    expect(g.s.mode).toBe('campaign');
    expect(g.s.rescueBonus).toBe(1);
  });
  it('sin mejoras ni piezas, la campaña juega igual que la clásica', () => {
    const a = Game.create(sysadmin, 'devops', 33), b = campaign(profile(), 'devops', 33);
    for (let t = 0; t < 900; t++) { const input = { ...IDLE, mx: t % 100 < 50 ? 1 : -1, attack: true }; a.step(input); b.step(input); }
    const { mode, rescueBonus, ...rest } = b.s;
    expect(mode).toBe('campaign');
    expect(rescueBonus).toBe(0);
    expect(rest).toEqual(a.s);
  });
  it('la partida clásica no lleva nada de la campaña', () => {
    const s = Game.create(sysadmin, 'sysadmin', 7).s;
    expect(s.mode).toBeUndefined();
    expect(settleRun(profile(), { ...copy(s), status: 'dead' })).toBeNull();
  });
});

describe('almacén', () => {
  it('lleva una pieza; con la mejora, dos de huecos distintos', () => {
    const p = profile({ stash: [sword, coat, gc, cron] });
    const c = cls('sysadmin');
    toggleCarry(sysadmin, c, p, 1); toggleCarry(sysadmin, c, p, 2);
    expect(carried(sysadmin, c, p).map(g => g.uid)).toEqual([2]);
    p.upgrades = { pocket: 1 };
    toggleCarry(sysadmin, c, p, 3);
    expect(carried(sysadmin, c, p).map(g => g.uid)).toEqual([2, 3]);
    toggleCarry(sysadmin, c, p, 4);
    expect(carried(sysadmin, c, p).map(g => g.uid)).toEqual([3, 4]);
    toggleCarry(sysadmin, c, p, 3);
    expect(carried(sysadmin, c, p).map(g => g.uid)).toEqual([4]);
  });
  it('dos módulos iguales o dos armaduras no se llevan a la vez', () => {
    const p = profile({ upgrades: { pocket: 1 }, stash: [gc, { ...gc, uid: 9, rarity: 2 }] });
    toggleCarry(sysadmin, cls('sysadmin'), p, 3); toggleCarry(sysadmin, cls('sysadmin'), p, 9);
    expect(carried(sysadmin, cls('sysadmin'), p).map(g => g.uid)).toEqual([9]);
  });
  it('un arma de otra clase no se puede llevar, pero sigue guardada', () => {
    const p = profile({ stash: [sword] });
    expect(toggleCarry(sysadmin, cls('pentester'), p, 1)).toBe(false);
    p.carry = [1];
    expect(carried(sysadmin, cls('pentester'), p)).toEqual([]);
    expect(p.stash).toEqual([sword]);
  });
  it('la copia limita arma y armadura, conserva calidad y efecto y no toca el original', () => {
    expect(carryCopy(sysadmin, sword)).toMatchObject({ bonus: CARRY_BONUS, rarity: 2, effect: 'chain', kept: true });
    expect(carryCopy(sysadmin, coat)).toMatchObject({ base: 'hardened', rarity: 2, effect: 'honeypot', kept: true });
    expect(sword.bonus).toBe(5);
    expect(coat.base).toBe('zerotrust');
  });
  it('se entra con la copia puesta y el original sigue en el almacén', () => {
    const p = profile({ upgrades: { pocket: 1 }, stash: [sword, gc], carry: [1, 3] });
    const g = campaign(p);
    expect(g.gear.weapon).toMatchObject({ base: 'rj45', bonus: 2, kept: true });
    expect(g.gear.modules[0]).toMatchObject({ effect: 'gc', kept: true });
    expect(g.weapon.kind).toBe('thrust');
    expect(p.stash).toEqual([sword, gc]);
    // Cargar la partida no cambia el equipo.
    const again = new Game(sysadmin, copy(g.s));
    expect(again.gear).toEqual(g.gear);
    expect(loadSave({ ...emptySave(), run: copy(g.s) }, sysadmin).dropped).toBe(false);
  });
  it('las copias no se pueden vender', () => {
    const g = campaign(profile({ stash: [coat], carry: [2] }));
    g.unequip('armor');
    g.s.shop = { x: g.s.player.x, y: g.s.player.y, stock: [] };
    const coins = g.s.coins;
    expect(g.sellValue('gear', 0)).toBe(0);
    expect(g.sell('gear', 0)).toBe(false);
    expect(g.bag).toHaveLength(1);
    expect(g.s.coins).toBe(coins);
    expect(g.s.log.at(-1)).toBe(sysadmin.text.noSellCopy);
  });
  it('reciclar quita la pieza, la desmarca y devuelve commits según calidad', () => {
    const p = profile({ stash: [sword, gc], carry: [1], shards: 1 });
    expect(recycle(p, 1)).toBe(4);
    expect(p).toMatchObject({ stash: [gc], carry: [], shards: 5 });
    expect(recycle(p, 99)).toBe(0);
  });
});

describe('rescate', () => {
  /** Un intento de campaña terminado, con equipo encontrado. */
  const finished = (status: 'dead' | 'won' | 'playing', p = profile()) => {
    const g = campaign(p);
    g.gear.armor = piece({ uid: 90, slot: 'armor', base: 'vpn', rarity: 0 });
    g.bag.push(piece({ uid: 91, slot: 'module', base: 'cron', effect: 'cron' }), piece({ uid: 92, slot: 'module', base: 'gc', effect: 'gc' }),
      piece({ uid: 93, slot: 'weapon', base: 'board', rarity: 1, bonus: 2, effect: 'chain' }));
    g.s.status = status;
    return g.s;
  };
  it('al caer eliges una, al ganar tres, y la mejora suma una', () => {
    expect(settleRun(profile(), finished('dead'))!.picks).toBe(1);
    expect(settleRun(profile(), finished('won'))!.picks).toBe(3);
    expect(settleRun(profile(), finished('playing'))!.picks).toBe(1);
    expect(settleRun(profile(), finished('dead', profile({ upgrades: { rescue: 1 } })))!.picks).toBe(2);
  });
  it('no ofrece el arma común de serie ni las copias del almacén', () => {
    const s = finished('dead', profile({ stash: [coat], carry: [2] }));
    s.player.gear!.armor = { ...s.player.gear!.armor!, kept: true };
    expect(rescuable(s).map(g => g.uid)).toEqual([91, 92, 93]);
  });
  it('sin nada que valga no queda nada pendiente', () => {
    const p = profile(), g = campaign(p);
    g.s.status = 'dead';
    expect(settleRun(p, g.s)).toBeNull();
    expect(p.pending).toBeUndefined();
  });
  it('cada intento solo cuenta una vez, también tras guardar y cargar', () => {
    const p = profile(), s = finished('dead');
    settleRun(p, s);
    const before = copy(p.pending);
    expect(settleRun(p, s)).toBeNull();
    expect(settleRun(p, copy(s))).toBeNull();
    expect(p.pending).toEqual(before);
  });
  it('guarda lo elegido con identificadores propios y cierra el rescate', () => {
    const p = profile({ stash: [{ ...gc, uid: 40 }] });
    settleRun(p, finished('won'));
    expect(rescue(p, [0, 1, 2])).toBe(true);
    expect(p.pending).toBeUndefined();
    expect(p.stash!.map(g => g.uid)).toEqual([40, 41, 42, 43]);
    expect(p.stash!.every(g => !g.kept)).toBe(true);
  });
  it('de más, repetidas, inexistentes o sin sitio: no cambia nada', () => {
    const p = profile();
    settleRun(p, finished('dead'));
    const before = copy(p);
    for (const bad of [[0, 1], [0, 0], [17]]) expect(rescue(p, bad)).toBe(false);
    expect(p).toEqual(before);
    p.stash = Array.from({ length: stashSize(p) }, (_, i) => ({ ...gc, uid: i + 1 }));
    expect(rescue(p, [0])).toBe(false);
    expect(p.pending).toBeDefined();
    recycle(p, 1);
    expect(rescue(p, [0])).toBe(true);
  });
  it('se puede renunciar sin llevarse nada', () => {
    const p = profile();
    settleRun(p, finished('dead'));
    expect(rescue(p, [])).toBe(true);
    expect(p.pending).toBeUndefined();
    expect(p.stash ?? []).toEqual([]);
  });
  it('un rescate sin resolver no se pierde si termina otro intento', () => {
    const p = profile();
    settleRun(p, finished('dead'));
    const first = p.pending!.pieces.length;
    settleRun(p, finished('dead'));
    expect(p.pending!.pieces.length).toBe(first * 2);
    expect(p.pending!.picks).toBe(2);
  });
});

describe('guardado de la campaña', () => {
  const full = () => ({ ...emptySave(), profile: profile({ shards: 9, upgrades: { vigor: 1 }, stash: [sword, gc], carry: [3], cls: 'devops', nights: 4, last: 'dead',
    pending: { pieces: [coat], picks: 1, won: false } }) });
  it('sobrevive a guardar y cargar', () => {
    expect(loadSave(copy(full()), sysadmin).save.profile).toEqual(full().profile);
  });
  it('lo que esté roto se aparta sin perder el resto', () => {
    const raw: any = full();
    raw.profile.stash = [null, 7, gc]; raw.profile.carry = 'x'; raw.profile.upgrades = 3; raw.profile.pending = { pieces: 'no', picks: 1 };
    expect(loadSave(raw, sysadmin).save.profile).toEqual({ loadout: {}, shards: 9, stash: [gc], cls: 'devops', nights: 4, last: 'dead' });
  });
  it('un guardado anterior no gana campos', () => {
    expect(loadSave({ ...emptySave(), profile: { loadout: {}, shards: 3 } }, sysadmin).save.profile).toEqual({ loadout: {}, shards: 3 });
  });
});

describe('sala de la base', () => {
  it('se llega andando en línea recta a cada puesto desde cualquier otro y desde el inicio', () => {
    const from = [BASE_START, ...STATIONS.map(s => s.spot)];
    for (const a of from) for (const s of STATIONS) {
      expect(walkable(a.x, a.y)).toBe(true);
      const at = { ...a };
      for (let t = 0; t < 600 && Math.hypot(s.spot.x - at.x, s.spot.y - at.y) > 0.1; t++) walk(at, s.spot.x - at.x, s.spot.y - at.y, 1 / 60);
      expect(nearStation(at)?.id).toBe(s.id);
    }
  });
  it('no se atraviesan paredes ni muebles, y tocar fuera lleva a un sitio válido', () => {
    for (const [mx, my] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
      const at = { ...BASE_START };
      for (let t = 0; t < 600; t++) walk(at, mx, my, 1 / 60);
      expect(walkable(at.x, at.y)).toBe(true);
    }
    for (let x = -1; x <= 16; x += 0.5) for (let y = -1; y <= 12; y += 0.5) { const p = clampToFloor(x, y); expect(walkable(p.x, p.y)).toBe(true); }
  });
  it('en el punto de inicio no hay ningún puesto abierto por accidente', () => {
    expect(nearStation(BASE_START)).toBeNull();
  });
});

describe('andar por la base tocando', () => {
  const go = (at: { x: number; y: number }, to: { x: number; y: number }) => { for (let n = 0; n < 900 && walkTo(at, to, 1 / 60); n++); };
  const free: { x: number; y: number }[] = [];
  for (let x = 1; x <= 14; x += 0.25) for (let y = 3; y <= 10; y += 0.25) if (walkable(x, y)) free.push({ x, y });
  it('desde cualquier sitio libre se llega a cualquier puesto', () => {
    for (const from of free) for (const s of STATIONS) {
      const at = { ...from }; go(at, s.spot);
      expect(Math.hypot(s.spot.x - at.x, s.spot.y - at.y), `${from.x},${from.y} → ${s.id}`).toBeLessThan(0.1);
    }
  });
  it('también con fotogramas lentos', () => {
    for (const from of free.filter((_, i) => i % 7 === 0)) for (const s of STATIONS) {
      const at = { ...from };
      for (let n = 0; n < 200 && walkTo(at, s.spot, 0.1); n++);
      expect(Math.hypot(s.spot.x - at.x, s.spot.y - at.y), `${from.x},${from.y} → ${s.id}`).toBeLessThan(0.1);
    }
  });
  it('desde los puestos se llega a cualquier sitio libre', () => {
    for (const s of STATIONS) for (const to of free) {
      const at = { ...s.spot }; go(at, to);
      expect(Math.hypot(to.x - at.x, to.y - at.y), `${s.id} → ${to.x},${to.y}`).toBeLessThan(0.1);
    }
  });
});
