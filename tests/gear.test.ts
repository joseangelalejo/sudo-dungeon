/** Equipo, botín, parches, tienda y monedas. */
import { describe, expect, it } from 'vitest';
import { BAG, Game, IDLE, STACK, TICK_RATE } from '../src/engine/game';
import { EFFECTS, PATCHES, gearPrice, hasRoom, offerPatches, rollGear, sellPrice, stacksOf, validGear } from '../src/engine/gear';
import { slamRadius } from '../src/engine/hitbox';
import { bankRun, emptySave, loadSave } from '../src/engine/save';
import type { Gear, Rarity, Slot } from '../src/engine/types';
import { sysadmin } from '../src/themes/sysadmin';
import { arena, count, dummy, run, wall, X, Y } from './helpers';
import published from './fixtures/saves-v1.json';

const copy = <T>(v: T): T => JSON.parse(JSON.stringify(v));
let uid = 900;
const piece = (slot: Slot, base: string, rarity: Rarity = 0, effect?: string, bonus = 0): Gear => ({ uid: uid++, slot, base, rarity, bonus, effect });
const module = (effect: string, rarity: Rarity = 1) => piece('module', effect, rarity, effect);
/** Pone un efecto directamente en el equipo. */
function wear(g: Game, effect: string, rarity: Rarity = 1) {
  const d = sysadmin.effects.find(e => e.id === effect)!;
  if (d.slot === 'weapon') Object.assign(g.gear.weapon, { rarity, effect });
  else if (d.slot === 'armor') g.gear.armor = piece('armor', 'vpn', rarity, effect);
  else g.gear.modules[g.gear.modules.findIndex(m => !m)] = module(effect, rarity);
}
const patches = (g: Game, ...ids: string[]) => g.s.player.patches!.push(...ids);
const attackRight = (g: Game) => { run(g, 1, { aim: { x: 1, y: 0 } }); run(g, 30); };

describe('equipo y mochila', () => {
  it('una pieza se pone sola solo si el hueco está vacío; si no, va a la mochila sin perder nada', () => {
    const g = arena(), p = g.s.player;
    const first = piece('armor', 'vpn'), second = piece('armor', 'zerotrust', 2, 'honeypot');
    g.s.loot = [{ x: p.x, y: p.y, gear: first }];
    run(g, 1);
    expect(g.gear.armor).toEqual(first);
    g.s.loot = [{ x: p.x, y: p.y, gear: second }];
    run(g, 1);
    expect(g.gear.armor).toEqual(first);
    expect(g.bag).toEqual([second]);
  });
  it('equipar intercambia las piezas y los campos antiguos quedan al día', () => {
    const g = arena(), start = g.gear.weapon, whip = piece('weapon', 'rj45', 2, 'chain', 5);
    g.bag.push(whip);
    expect(g.equip(0)).toBe(true);
    expect(g.weapon.id).toBe('rj45');
    expect(g.bag).toEqual([start]);
    expect(g.s.player.arm).toBe('rj45');
    expect(g.s.player.weapon).toBe('rootkey');
    expect(g.attackPower).toBe(g.s.player.atk + 5);
    g.equip(0);
    expect(g.gear.weapon).toEqual(start);
    expect(g.s.player.weapon).toBeNull();
  });
  it('cambiar de arma corta el golpe en curso y no salta la espera', () => {
    const g = arena(), e = dummy(g, 1.2, 80);
    g.bag.push(piece('weapon', 'rj45'));
    run(g, 1, { aim: { x: 1, y: 0 } });
    g.equip(0);
    expect(g.s.player.attackCd).toBeCloseTo(g.weapon.cooldown);
    const hp = e.hp;
    run(g, 20);
    expect(e.hp).toBe(hp);
  });
  it('la armadura y los módulos se pueden guardar; el arma siempre va puesta', () => {
    const g = arena();
    g.gear.armor = piece('armor', 'hardened'); g.gear.modules[0] = module('gc');
    expect(g.defense).toBe(g.s.player.def + 2);
    expect(g.unequip('armor')).toBe(true);
    expect(g.unequip(0)).toBe(true);
    expect(g.defense).toBe(g.s.player.def);
    expect(g.bag).toHaveLength(2);
    expect(g.unequip(1)).toBe(false);
  });
  it('con la mochila llena la pieza se queda en el suelo y no se puede guardar nada más', () => {
    const g = arena(), p = g.s.player;
    g.gear.armor = piece('armor', 'vpn');
    for (let i = 0; i < BAG; i++) g.bag.push(piece('armor', 'vpn'));
    g.s.loot = [{ x: p.x, y: p.y, gear: piece('armor', 'zerotrust') }];
    run(g, 3);
    expect(g.bag).toHaveLength(BAG);
    expect(g.s.loot).toHaveLength(1);
    expect(g.unequip('armor')).toBe(false);
    expect(g.gear.armor).not.toBeNull();
    // Cambiar una por otra sí se puede: sale una y entra otra.
    expect(g.equip(0)).toBe(true);
    expect(g.bag).toHaveLength(BAG);
  });
  it('dos módulos iguales no se ponen a la vez ni suman', () => {
    const g = arena(), p = g.s.player;
    g.gear.modules[0] = module('gc', 1);
    g.s.loot = [{ x: p.x, y: p.y, gear: module('gc', 2) }];
    run(g, 1);
    expect(g.gear.modules[1]).toBeNull();
    g.equip(0, 1);
    expect(g.gear.modules.filter(m => m?.effect === 'gc')).toHaveLength(1);
    expect(g.effect('leech')).toBe(1);
    expect(g.bag).toHaveLength(1);
  });
});

describe('inventario por pilas', () => {
  it('agrupa por objeto y parte en pilas', () => {
    expect(stacksOf(['backup', 'coffee', 'backup'])).toEqual([{ id: 'backup', count: 2 }, { id: 'coffee', count: 1 }]);
    expect(stacksOf(Array(STACK + 2).fill('backup')).map(k => k.count)).toEqual([STACK, 2]);
  });
  it('admite repetidos hasta llenar la pila aunque no queden huecos', () => {
    const seven = Array(7 * STACK).fill('coffee');
    expect(hasRoom([...seven, 'backup'], 'backup')).toBe(true);
    expect(hasRoom([...seven, 'backup'], 'antivirus')).toBe(false);
  });
  it('un número usa una unidad de ese hueco y el resto no cambia de sitio', () => {
    const g = arena(), p = g.s.player; p.inventory = ['backup', 'coffee', 'backup']; p.hp = 1;
    expect(g.use(0)).toBe(true);
    expect(g.stacks).toEqual([{ id: 'backup', count: 1 }, { id: 'coffee', count: 1 }]);
  });
  it('lo recogido se junta con su pila', () => {
    const g = arena(), p = g.s.player; p.inventory = ['backup', 'coffee'];
    g.s.items = [{ x: p.x, y: p.y, def: 'backup' }];
    run(g, 1);
    expect(p.inventory).toEqual(['backup', 'backup', 'coffee']);
  });
  it('mover y ordenar no pierde ni crea objetos', () => {
    const g = arena(), p = g.s.player; p.inventory = ['antivirus', 'coffee', 'backup', 'coffee'];
    expect(g.moveStack(2, 0)).toBe(true);
    expect(g.stacks.map(k => k.id)).toEqual(['backup', 'antivirus', 'coffee']);
    g.sortInventory();
    expect(g.stacks).toEqual([{ id: 'backup', count: 1 }, { id: 'coffee', count: 2 }, { id: 'antivirus', count: 1 }]);
    expect(g.moveStack(0, 9)).toBe(false);
  });
});

describe('botín', () => {
  it('cada piso tiene cajas, y el equipo ya no aparece suelto', () => {
    const g = Game.create(sysadmin, 'devops', 4);
    for (let floor = 1; floor <= sysadmin.floors; floor++) {
      g.s.floor = floor; g.buildFloor();
      expect(g.s.chests).toHaveLength(2);
      expect(g.s.items.every(i => !['armor', 'weapon'].includes(g.itemDef(i.def).kind))).toBe(true);
      expect(!!g.s.shop).toBe(floor >= 2);
    }
  });
  it('una caja se abre al tocarla, una sola vez, y da créditos y una pieza', () => {
    const g = arena(), p = g.s.player;
    g.s.chests = [{ x: p.x, y: p.y, open: false }];
    run(g, 5);
    expect(g.s.chests[0].open).toBe(true);
    expect(g.s.coins).toBeGreaterThan(0);
    expect(g.bag.length + [g.gear.armor, ...g.gear.modules].filter(Boolean).length).toBe(1);
    const coins = g.s.coins;
    run(g, 5);
    expect(g.s.coins).toBe(coins);
  });
  it('todas las piezas generadas son válidas, con las dos armas de la clase y efecto si no son comunes', () => {
    for (const cls of sysadmin.classes) {
      const g = Game.create(sysadmin, cls.id, 8), styles = new Set<string>();
      for (let i = 0; i < 600; i++) {
        g.s.floor = 1 + (i % 5);
        const gear = rollGear(sysadmin, g.s, cls);
        expect(validGear(sysadmin, cls, gear)).toBe(true);
        expect(!!gear.effect).toBe(gear.rarity > 0);
        if (gear.slot === 'module') expect(gear.rarity).toBeGreaterThan(0);
        if (gear.slot === 'weapon') { styles.add(gear.base); expect(gear.bonus).toBeLessThanOrEqual(5); }
      }
      expect([...styles].sort()).toEqual(cls.weapons.map(w => w.id).sort());
    }
  });
  it('la misma semilla da el mismo botín', () => {
    const roll = () => { const g = Game.create(sysadmin, 'sysadmin', 31); return [g.s.chests, g.s.shop, rollGear(sysadmin, g.s, g.cls)]; };
    expect(roll()).toEqual(roll());
  });
});

describe('efectos', () => {
  it('Propagación salta a enemigos cercanos fuera del alcance del arma, con su rayo', () => {
    const g = arena(), near = dummy(g, 1.1), far = dummy(g, 2.9);
    wear(g, 'chain');
    const hp = far.hp;
    attackRight(g);
    expect(near.hp).toBeLessThan(999);
    expect(far.hp).toBeLessThan(hp);
    const bolt = g.fx.find(f => f.kind === 'chain')!;
    expect(bolt.targets).toHaveLength(1);
    expect(bolt.targets![0].x).toBeCloseTo(far.x);
  });
  it('la descarga no atraviesa paredes', () => {
    const g = arena(), near = dummy(g, 1.1), far = dummy(g, 1.8, -90);
    far.x = near.x; far.y = Y - 2;
    wall(g, Math.floor(near.x), Math.floor(Y - 1));
    wear(g, 'chain', 2);
    attackRight(g);
    expect(near.hp).toBeLessThan(999);
    expect(far.hp).toBe(999);
  });
  it('una descarga por ataque, aunque el golpe toque a varios', () => {
    const g = arena();
    dummy(g, 1.1, -20); dummy(g, 1.1, 20);
    wear(g, 'chain');
    attackRight(g);
    expect(count(g, 'chain')).toBe(1);
  });
  it('Fork bomb: el estallido hiere según crece, solo dentro del radio dibujado y sin encadenarse', () => {
    const g = arena(), victim = dummy(g, 1.1), inside = dummy(g, 2.6), outside = dummy(g, 3.4);
    wear(g, 'forkbomb');
    victim.hp = 1; inside.hp = 1;
    attackRight(g);
    expect(g.s.enemies.map(e => e.uid)).toEqual([outside.uid]);
    expect(outside.hp).toBe(999);
    expect(count(g, 'burst')).toBe(1);
    expect(EFFECTS.burst.radius[0]).toBeGreaterThanOrEqual(slamRadius(EFFECTS.burst.radius[0], 1) - 1e-9);
  });
  it('Honeypot responde al daño de un enemigo y no al de la infección', () => {
    const g = arena(), e = dummy(g, 1.2, 180);
    wear(g, 'honeypot');
    g.s.hazard[Math.floor(Y) * g.s.w + Math.floor(X)] = 1;
    run(g, 5);
    expect(count(g, 'burst')).toBe(0);
    g.s.hazard.fill(0);
    g.s.projectiles.push({ uid: 5000, x: X + 0.1, y: Y, vx: -1, vy: 0, ttl: 1, damage: 5, friendly: false, pierce: false, source: 'x', hits: [] });
    run(g, 30);
    expect(count(g, 'burst')).toBe(1);
    expect(e.hp).toBeLessThan(999);
  });
  it('Balanceador y Baja latencia acortan la recarga de la esquiva', () => {
    const g = arena(), base = g.dodgeCooldown;
    wear(g, 'balancer');
    expect(g.dodgeCooldown).toBeCloseTo(base * 0.75);
    patches(g, 'p_sprint');
    expect(g.dodgeCooldown).toBeCloseTo(base * 0.75 * (1 - PATCHES.sprint));
    run(g, 1, { dodge: true });
    expect(g.s.player.dashCd).toBeCloseTo(g.dodgeCooldown);
  });
  it('Ping de salida hiere una vez a quien atraviesa la esquiva y a nadie más', () => {
    const g = arena(), through = dummy(g, 1.2), aside = dummy(g, 1.5, 90);
    wear(g, 'dashping');
    run(g, 1, { dodge: true });
    run(g, 30);
    const once = 999 - through.hp;
    expect(once).toBeGreaterThan(0);
    expect(once).toBeLessThan(g.attackPower * 1.2);
    expect(aside.hp).toBe(999);
  });
  it('Failover da fuerza solo si la esquiva evita algo, y se pasa', () => {
    const g = arena();
    wear(g, 'failover');
    run(g, 1, { dodge: true });
    expect(g.s.player.boost).toBe(0);
    run(g, 80);
    run(g, 1, { dodge: true });
    g.s.projectiles.push({ uid: 5001, x: g.s.player.x, y: g.s.player.y, vx: 0, vy: 0.01, ttl: 1, damage: 5, friendly: false, pierce: false, source: 'x', hits: [] });
    run(g, 1);
    expect(g.s.player.boost).toBeGreaterThan(2.9);
    run(g, TICK_RATE * 4);
    expect(g.s.player.boost).toBe(0);
  });
  it('curación y CPU al eliminar', () => {
    const g = arena(), e = dummy(g, 1.1);
    wear(g, 'gc'); wear(g, 'cron'); patches(g, 'p_vampire');
    g.s.player.hp = 10; g.s.player.cpu = 0; e.hp = 1;
    run(g, 1, { aim: { x: 1, y: 0 } }); run(g, 12);
    expect(g.s.player.hp).toBe(10 + EFFECTS.leech.heal[0] + 1);
    expect(g.s.player.cpu).toBeGreaterThanOrEqual(1);
    expect(g.s.coins).toBeGreaterThan(0);
  });
});

describe('parches', () => {
  const down = (g: Game) => { g.s.stairs = { x: Math.floor(g.s.player.x), y: Math.floor(g.s.player.y) }; return g.descend(); };
  it('al bajar se ofrecen 3 distintos y la partida no avanza hasta elegir', () => {
    const g = arena();
    expect(down(g)).toBe(true);
    expect(new Set(g.s.offer!).size).toBe(3);
    const before = JSON.stringify(g.s);
    for (let i = 0; i < 30; i++) g.step({ ...IDLE, mx: 1, attack: true, dodge: true });
    expect(g.skill(0)).toBe(false);
    expect(g.use(0)).toBe(false);
    expect(g.descend()).toBe(false);
    expect(JSON.stringify(g.s)).toBe(before);
    expect(g.choose(7)).toBe(false);
    const picked = g.s.offer![1];
    expect(g.choose(1)).toBe(true);
    expect(g.s.player.patches).toEqual([picked]);
    expect(g.s.offer).toBeNull();
    expect(g.choose(0)).toBe(false);
  });
  it('no se ofrece lo que ya está al máximo ni lo que necesita otro parche', () => {
    const g = arena();
    const seen = new Set<string>();
    for (let i = 0; i < 200; i++) offerPatches(sysadmin, g.s).forEach(id => seen.add(id));
    expect(seen.has('p_cascade')).toBe(false);
    patches(g, 'p_crit', 'p_relay'); seen.clear();
    for (let i = 0; i < 200; i++) offerPatches(sysadmin, g.s).forEach(id => seen.add(id));
    expect(seen.has('p_cascade')).toBe(true);
    expect(seen.has('p_relay')).toBe(false);
  });
  it('el alcance extra vale igual para el daño y para lo que se dibuja', () => {
    for (const [cls, arm] of [['sysadmin', 'board'], ['sysadmin', 'rj45'], ['devops', 'hammer'], ['pentester', 'injector']]) {
      const g = arena(cls, arm), base = g.cls.weapons.find(w => w.id === arm)!;
      patches(g, 'p_reach', 'p_reach', 'p_haste');
      const tuned = g.weapon;
      expect(tuned.cooldown).toBeLessThan(base.cooldown);
      const far = (w: typeof base) => (w.kind === 'slam' ? w.offset + w.radius : w.kind === 'shot' ? w.range : w.reach);
      expect(far(tuned)).toBeCloseTo(far(base) * (1 + PATCHES.reach * 2));
      // Un enemigo que antes quedaba justo fuera ahora recibe el golpe.
      const e = dummy(g, far(base) + 0.42 + (tuned.kind === 'shot' ? 0.45 : 0.25));
      run(g, 1, { aim: { x: 1, y: 0 } }); run(g, 70);
      expect(e.hp, arm).toBeLessThan(999);
    }
  });
  it('con todo el ritmo, el golpe termina antes de que empiece el siguiente', () => {
    for (const c of sysadmin.classes) for (const w of c.weapons) {
      const g = arena(c.id, w.id);
      patches(g, 'p_haste', 'p_haste', 'p_haste');
      const t = g.weapon;
      if (t.kind !== 'shot') expect(t.cooldown).toBeGreaterThan(t.time + (t.kind === 'slam' ? t.windup : 0));
    }
  });
  it('más integridad, CPU, daño y habilidades más baratas', () => {
    const g = arena(), p = g.s.player, power = g.attackPower, cost = g.skillCost(0);
    g.s.offer = ['p_vigor']; p.hp = 5; g.choose(0);
    expect([p.maxHp, p.hp]).toEqual([g.cls.hp + 10, 15]);
    patches(g, 'p_power', 'p_thrifty');
    expect(g.attackPower).toBeGreaterThan(power);
    expect(g.skillCost(0)).toBe(cost - 1);
  });
  it('los críticos que matan estallan con Fallo en cascada', () => {
    const g = arena(); patches(g, 'p_crit', 'p_crit', 'p_crit', 'p_cascade');
    let bursts = 0;
    for (let i = 0; i < 30; i++) {
      const e = dummy(g, 1.1); e.hp = 1; g.fx = [];
      g.s.player.attackCd = 0; run(g, 1, { aim: { x: 1, y: 0 } }); run(g, 30);
      bursts += count(g, 'burst');
    }
    expect(bursts).toBeGreaterThan(3);
    expect(bursts).toBeLessThan(25);
  });
  it('Salto de red carga el ataque siguiente a una esquiva', () => {
    const g = arena(), near = dummy(g, 1.1), far = dummy(g, 2.9);
    patches(g, 'p_relay');
    attackRight(g);
    expect(far.hp).toBe(999);
    run(g, 1, { dodge: true });
    run(g, 30);
    Object.assign(g.s.player, { x: X, y: Y, attackCd: 0 });
    attackRight(g);
    expect(near.hp).toBeLessThan(999);
    expect(far.hp).toBeLessThan(999);
  });
});

describe('tienda y monedas', () => {
  const shop = (g: Game) => {
    g.s.shop = { x: g.s.player.x, y: g.s.player.y, stock: [{ item: 'backup', price: 14 }, { gear: piece('armor', 'hardened'), price: 24 }] };
    return g.s.shop;
  };
  it('compra solo con créditos suficientes, una vez cada cosa', () => {
    const g = arena(); const s = shop(g); g.s.coins = 20;
    expect(g.buy(1)).toBe(false);
    expect(g.buy(0)).toBe(true);
    expect(g.s.coins).toBe(6);
    expect(g.stacks[0].count).toBe(2);
    expect(g.buy(0)).toBe(false);
    g.s.coins = 100;
    expect(g.buy(1)).toBe(true);
    expect(g.bag).toEqual([s.stock[1].gear]);
  });
  it('sin sitio no se cobra', () => {
    const g = arena(); shop(g); g.s.coins = 100;
    g.s.player.inventory = Array(8 * STACK).fill('coffee');
    for (let i = 0; i < BAG; i++) g.bag.push(piece('armor', 'vpn'));
    expect(g.buy(0)).toBe(false);
    expect(g.buy(1)).toBe(false);
    expect(g.s.coins).toBe(100);
  });
  it('vende una unidad o una pieza de la mochila; nunca lo que llevas puesto', () => {
    const g = arena(); shop(g); g.s.player.inventory = ['backup', 'backup'];
    const gear = piece('armor', 'vpn'); g.bag.push(gear);
    expect(g.sellValue('item', 0)).toBe(sellPrice(14));
    expect(g.sell('item', 0)).toBe(true);
    expect(g.s.player.inventory).toEqual(['backup']);
    expect(g.sell('gear', 0)).toBe(true);
    expect(g.s.coins).toBe(sellPrice(14) + sellPrice(gearPrice(gear)));
    expect(g.sell('gear', 0)).toBe(false);
    expect(g.gear.weapon).toBeTruthy();
  });
  it('lejos de la tienda no se puede comprar ni vender: fuera de ella nada sale sin usarse', () => {
    const g = arena(); const s = shop(g); s.x += 5; g.s.coins = 100; g.bag.push(piece('armor', 'vpn'));
    expect(g.buy(0)).toBe(false);
    expect(g.sell('item', 0)).toBe(false);
    expect(g.sell('gear', 0)).toBe(false);
    expect(g.s.player.inventory).toEqual(['backup']);
    expect(g.bag).toHaveLength(1);
  });
  it('la moneda permanente se gana al bajar y con el jefe, y se suma al perfil una sola vez', () => {
    const g = arena(), save = emptySave();
    g.s.stairs = { x: Math.floor(X), y: Math.floor(Y) }; g.descend(); g.choose(0);
    expect(g.s.shards).toBe(1);
    expect(bankRun(save, g.s)).toBe(1);
    expect(bankRun(save, g.s)).toBe(0);
    const boss = dummy(g, 1.1, 0, 'ransomware'); boss.hp = 1;
    Object.assign(boss, { x: g.s.player.x + 1.1, y: g.s.player.y });
    g.s.player.attackCd = 0; run(g, 1, { aim: { x: 1, y: 0 } }); run(g, 30);
    expect(g.s.status).toBe('won');
    expect(bankRun(save, g.s)).toBe(10);
    expect(save.profile.shards).toBe(11);
    expect(loadSave(copy(save), sysadmin).save.profile.shards).toBe(11);
  });
});

describe('partidas anteriores al equipo', () => {
  it.each((published as any[]).map((f, i) => [f.run.player.cls, i]))('%s: se crea el equipo a partir de lo que llevaba', (_, i) => {
    const raw = copy((published as any[])[i as number]);
    raw.run.player.armor = 'hardened'; raw.run.player.weapon = 'keyboard';
    const g = new Game(sysadmin, loadSave(raw, sysadmin).save.run!);
    expect(g.gear.armor?.base).toBe('hardened');
    expect(g.gear.weapon.bonus).toBe(3);
    expect([g.s.player.armor, g.s.player.weapon]).toEqual(['hardened', 'keyboard']);
    expect(g.bag).toEqual([]);
    expect(loadSave({ ...raw, version: 2, run: copy(g.s) }, sysadmin).dropped).toBe(false);
  });
  it('una pieza suelta de antes se puede recoger sin sustituir nada por su cuenta', () => {
    const g = arena(), p = g.s.player;
    g.s.items = [{ x: p.x, y: p.y, def: 'rootkey' }];
    run(g, 1);
    expect(g.s.items).toEqual([]);
    expect(g.gear.weapon.bonus).toBe(0);
    expect(g.bag[0]).toMatchObject({ slot: 'weapon', bonus: 5 });
  });
  it('si una versión anterior cambia el arma o la armadura, mandan sus campos', () => {
    const g = arena();
    g.bag.push(piece('module', 'gc', 1, 'gc'));
    const state = copy(g.s); state.player.weapon = 'keyboard'; state.player.armor = 'vpn';
    const again = new Game(sysadmin, state);
    expect(again.gear.weapon.bonus).toBe(3);
    expect(again.gear.armor?.base).toBe('vpn');
    expect(again.bag).toHaveLength(1);
  });
  it('si una versión anterior baja de piso, no arrastra las cajas ni la tienda del piso de antes', () => {
    const g = Game.create(sysadmin, 'devops', 12);
    g.s.floor = 2; g.buildFloor();
    const state = copy(g.s); state.floor = 3;
    const again = new Game(sysadmin, state);
    expect([again.s.chests, again.s.loot, again.s.shop, again.s.pulses, again.s.offer ?? null]).toEqual([[], [], null, [], null]);
  });
  it('guardar y cargar no cambia el equipo', () => {
    const g = Game.create(sysadmin, 'devops', 12);
    g.gear.armor = piece('armor', 'zerotrust', 2, 'honeypot'); g.gear.weapon = piece('weapon', 'hammer', 1, 'forkbomb', 3);
    g.s.player.arm = 'hammer'; g.s.player.weapon = 'keyboard'; g.s.player.armor = 'zerotrust';
    const state = copy(g.s);
    expect(new Game(sysadmin, copy(state)).s).toEqual(state);
  });
  it('un intento con equipo que no existe se aparta', () => {
    const g = Game.create(sysadmin, 'devops', 12);
    g.bag.push(piece('weapon', 'rj45'));
    expect(loadSave({ ...emptySave(), run: copy(g.s) }, sysadmin).dropped).toBe(true);
  });
});

describe('enemigos por piso', () => {
  const spawned = (floor: number, id: string) => {
    const g = Game.create(sysadmin, 'sysadmin', 5);
    g.s.floor = floor; g.spawn(id, { x: g.s.player.x, y: g.s.player.y });
    return g.s.enemies[g.s.enemies.length - 1];
  };
  const base = (id: string) => sysadmin.enemies.find(e => e.id === id)!.hp;
  it('en el piso 1 no cambian', () => {
    expect(spawned(1, 'bug').maxHp).toBe(Math.round(base('bug') * 1.5));
  });
  it('cada piso aguantan más, para compensar parches y equipo; el jefe, la mitad', () => {
    expect(spawned(5, 'bug').maxHp).toBe(Math.round((Math.round(base('bug') * 1.5) + 12) * 1.56));
    expect(spawned(5, sysadmin.bossId).maxHp).toBe(Math.round(base(sysadmin.bossId) * 1.28));
  });
});
