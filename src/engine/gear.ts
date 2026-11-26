/**
 * Equipo, efectos, parches y precios: las reglas y sus números. Los nombres y textos los pone la ambientación.
 *
 * Compatibilidad: `player.arm`, `player.weapon`, `player.armor` e `inventory` siguen usando los mismos
 * identificadores que antes. Todo lo nuevo va en campos nuevos, que una versión anterior ignora.
 */
import { int, pick, random } from './rng';
import type { ClassDef, GameState, Gear, PatchDef, Rarity, Slot, Theme, WeaponDef } from './types';

export const BAG = 8, INVENTORY = 8, STACK = 5, MODULE_SLOTS = 2;

/** Números de cada efecto: [raro, épico]. */
export const EFFECTS = {
  /** Al golpear, una descarga salta a otros enemigos cercanos y les hace esa parte del daño. */
  chain: { targets: [1, 2], range: 2.4, part: 0.45 },
  /** Los enemigos que matas estallan. */
  burst: { radius: [1.15, 1.5], part: 0.6, time: 0.28 },
  /** Cuando te hieren, sueltas un pulso a tu alrededor. */
  thorns: { radius: [1.5, 1.8], part: [0.8, 1.2], time: 0.32 },
  /** La esquiva recarga antes. */
  agile: { cooldown: [0.75, 0.6] },
  /** La esquiva hiere a quien atraviesas. */
  dashstrike: { part: [0.7, 1.1], width: 0.35 },
  /** Tras evitar un golpe esquivando, pegas más durante un rato. */
  failover: { power: [1.35, 1.6], time: 3 },
  /** Cada enemigo eliminado te cura. */
  leech: { heal: [2, 3] },
  /** Cada enemigo eliminado te devuelve CPU. */
  siphon: { energy: [1, 2] },
} as const;
export type EffectKind = keyof typeof EFFECTS;

/** Números de cada parche, por cada copia que lleves. */
export const PATCHES = {
  power: 0.12, haste: 0.1, vigor: 10, energy: 3, reach: 0.12, pierce: 0.5, sprint: 0.15, vampire: 1,
  crit: 0.15, critPower: 1.8,
  /** Los golpes críticos que matan hacen estallar al enemigo (necesita `crit`). */
  cascade: 1,
  /** Después de esquivar, tu siguiente ataque salta a dos enemigos más. */
  relay: 2,
  thrifty: 1,
} as const;
export type PatchKind = Exclude<keyof typeof PATCHES, 'critPower'>;

/** Probabilidad de que un enemigo suelte una pieza. */
export const DROP_CHANCE = 0.06;
export const CHESTS_PER_FLOOR = 2;
export const SHOP_FROM_FLOOR = 2;
const GEAR_PRICE = [24, 44, 72];
const ITEM_PRICE = { heal: 14, energy: 10, cleanse: 14, armor: 24, weapon: 24 };
const SELL_PART = 0.4;

export const itemPrice = (theme: Theme, id: string) => ITEM_PRICE[theme.items.find(i => i.id === id)!.kind];
export const gearPrice = (g: Gear) => GEAR_PRICE[g.rarity] + g.bonus * 3;
export const sellPrice = (buy: number) => Math.max(1, Math.floor(buy * SELL_PART));

/** Ataque que suma un arma encontrada: según su calidad y lo hondo que estés. */
const weaponBonus = (rarity: Rarity, floor: number) => rarity + 1 + (floor >= 4 ? 2 : floor >= 2 ? 1 : 0);

function rollRarity(s: { rng: number }, floor: number, luck: number): Rarity {
  const roll = random(s) * 100 - luck;
  const epic = 4 + floor * 3, rare = 24 + floor * 5;
  return roll < epic ? 2 : roll < epic + rare ? 1 : 0;
}

/** Crea una pieza al azar para esta clase. `luck` mejora la calidad (cofres y tienda). */
export function rollGear(theme: Theme, s: GameState, cls: ClassDef, luck = 0, slot?: Slot, atLeast: Rarity = 0): Gear {
  const r = int(s, 0, 99);
  const type: Slot = slot ?? (r < 40 ? 'weapon' : r < 70 ? 'armor' : 'module');
  let rarity = Math.max(atLeast, rollRarity(s, s.floor, luck)) as Rarity;
  // Un módulo sin efecto no serviría de nada.
  if (type === 'module' && rarity === 0) rarity = 1;
  const effects = theme.effects.filter(e => e.slot === type);
  const effect = rarity > 0 && effects.length ? pick(s, effects).id : undefined;
  const uid = s.nextUid++;
  if (type === 'weapon') return { uid, slot: type, base: pick(s, cls.weapons).id, rarity, bonus: weaponBonus(rarity, s.floor), effect };
  if (type === 'armor') {
    const armors = theme.items.filter(i => i.kind === 'armor' && i.minFloor <= s.floor);
    return { uid, slot: type, base: pick(s, armors).id, rarity, bonus: 0, effect };
  }
  return { uid, slot: type, base: effect!, rarity, bonus: 0, effect };
}

/** Identificador antiguo de mejora de arma que más se parece a un ataque extra (o null). */
export function legacyWeaponId(theme: Theme, bonus: number): string | null {
  const fits = theme.items.filter(i => i.kind === 'weapon' && i.power <= bonus).sort((a, b) => a.power - b.power);
  return fits.length ? fits[fits.length - 1].id : null;
}

/** Nombre de una pieza (sin la calidad). */
export function gearTitle(theme: Theme, cls: ClassDef, g: Gear): string {
  if (g.slot === 'module') return theme.effects.find(e => e.id === g.effect)?.name ?? g.base;
  if (g.slot === 'armor') return theme.items.find(i => i.id === g.base)?.name ?? g.base;
  return cls.weapons.find(w => w.id === g.base)?.name ?? g.base;
}

/** Defensa que da una armadura. */
export const armorPower = (theme: Theme, g: Gear | null) => (g ? theme.items.find(i => i.id === g.base)?.power ?? 0 : 0);

/** ¿La pieza existe en esta ambientación y para esta clase? */
export function validGear(theme: Theme, cls: ClassDef, g: unknown): g is Gear {
  const p = g as Gear;
  if (!p || typeof p !== 'object' || ![0, 1, 2].includes(p.rarity) || !Number.isFinite(p.bonus)) return false;
  if (p.effect !== undefined && !theme.effects.some(e => e.id === p.effect && e.slot === p.slot)) return false;
  if (p.slot === 'weapon') return cls.weapons.some(w => w.id === p.base);
  if (p.slot === 'armor') return theme.items.some(i => i.id === p.base && i.kind === 'armor');
  return p.slot === 'module' && !!p.effect;
}

export interface Stack { id: string; count: number }
/** El inventario agrupado en huecos: pilas del mismo objeto, en el orden en que aparece cada uno. */
export function stacksOf(inventory: string[]): Stack[] {
  const total = new Map<string, number>();
  for (const id of inventory) total.set(id, (total.get(id) ?? 0) + 1);
  const out: Stack[] = [];
  for (const [id, n] of total) for (let left = n; left > 0; left -= STACK) out.push({ id, count: Math.min(STACK, left) });
  return out;
}
export const hasRoom = (inventory: string[], id: string) => stacksOf([...inventory, id]).length <= Math.max(INVENTORY, stacksOf(inventory).length);

/** Tres parches distintos entre los que aún se pueden coger. */
export function offerPatches(theme: Theme, s: GameState): string[] {
  const have = (id: string) => (s.player.patches ?? []).filter(p => p === id).length;
  const pool = theme.patches.filter(p => have(p.id) < p.max && (!p.requires || have(p.requires) > 0));
  const out: PatchDef[] = [];
  while (out.length < 3 && pool.length) out.push(...pool.splice(int(s, 0, pool.length - 1), 1));
  return out.map(p => p.id);
}

/** El arma con las mejoras de alcance y ritmo aplicadas. Las reglas y el dibujo usan la misma. */
export function tunedWeapon(w: WeaponDef, reachCopies: number, hasteCopies: number): WeaponDef {
  if (!reachCopies && !hasteCopies) return w;
  const far = 1 + PATCHES.reach * reachCopies, fast = 1 - PATCHES.haste * hasteCopies;
  const duration = w.kind === 'shot' ? 0 : w.time + (w.kind === 'slam' ? w.windup : 0);
  const cooldown = Math.max(duration + 0.02, w.cooldown * fast);
  if (w.kind === 'shot') return { ...w, cooldown, range: w.range * far };
  if (w.kind === 'slam') return { ...w, cooldown, offset: w.offset * far, radius: w.radius * far };
  return { ...w, cooldown, reach: w.reach * far };
}
