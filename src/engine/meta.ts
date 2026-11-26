/**
 * Progreso permanente de la campaña: mejoras, almacén y rescate de equipo. Vive en el perfil del guardado
 * y solo usa campos nuevos, que una versión anterior conserva sin tocarlos.
 */
import { validGear } from './gear';
import type { Profile } from './save';
import type { ClassDef, GameState, Gear, Theme } from './types';

/** Lo que cuesta, en moneda permanente, cada nivel de cada mejora. */
export const UPGRADE_COSTS = {
  vigor: [6, 12, 20],
  energy: [8, 16],
  kit: [5, 10],
  wallet: [4, 8],
  shelf: [6, 12],
  rescue: [18],
  pocket: [30],
} as const;
export type UpgradeKind = keyof typeof UPGRADE_COSTS;
export const UPGRADE_KINDS = Object.keys(UPGRADE_COSTS) as UpgradeKind[];

/** Lo que da cada nivel. */
export const PERKS = { vigor: 4, energy: 1, wallet: 15 } as const;
export const STASH_SIZE = 8, STASH_STEP = 4;
/** Cuántas piezas puedes rescatar al caer y al ganar (antes de mejoras). */
export const RESCUE_LOSS = 1, RESCUE_WIN = 3;
/** Una pieza del almacén entra al servidor como mucho con este ataque extra y esta defensa. */
export const CARRY_BONUS = 2, CARRY_ARMOR = 2;
/** Lo que devuelve reciclar una pieza del almacén, según su calidad. */
export const RECYCLE_VALUE = [1, 2, 4] as const;

/** Piezas que esperan a que elijas cuáles te llevas. */
export interface Rescue { pieces: Gear[]; picks: number; won: boolean }
/** Con qué entras en un intento de campaña. */
export interface Campaign { levels: Partial<Record<UpgradeKind, number>>; carry: Gear[]; /** Acto al que se baja; sin él, los cinco pisos. */ act?: number; /** Los pisos del acto tienen bifurcaciones. */ routes?: boolean }

export const upgradeLevel = (p: Profile, kind: UpgradeKind) =>
  Math.max(0, Math.min(UPGRADE_COSTS[kind].length, Math.floor(Number(p.upgrades?.[kind]) || 0)));
/** Precio del siguiente nivel, o null si ya está al máximo. */
export const upgradeCost = (p: Profile, kind: UpgradeKind): number | null => UPGRADE_COSTS[kind][upgradeLevel(p, kind)] ?? null;

export function buyUpgrade(p: Profile, kind: UpgradeKind): boolean {
  const cost = upgradeCost(p, kind);
  if (cost === null || (p.shards ?? 0) < cost) return false;
  p.shards = p.shards! - cost;
  p.upgrades = { ...p.upgrades, [kind]: upgradeLevel(p, kind) + 1 };
  return true;
}

export const stashOf = (p: Profile): Gear[] => (Array.isArray(p.stash) ? p.stash : []);
export const stashSize = (p: Profile) => STASH_SIZE + STASH_STEP * upgradeLevel(p, 'shelf');
export const carryLimit = (p: Profile) => 1 + upgradeLevel(p, 'pocket');

/** ¿Sirve esta pieza guardada para esta clase? Las de otra ambientación o versión se guardan sin usarse. */
export const usable = (theme: Theme, cls: ClassDef, g: Gear) => validGear(theme, cls, g);

/** Las piezas elegidas para el próximo intento que sirven para esta clase, sin pasarse del límite. */
export function carried(theme: Theme, cls: ClassDef, p: Profile): Gear[] {
  const chosen = Array.isArray(p.carry) ? p.carry : [];
  const out: Gear[] = [];
  for (const uid of chosen) {
    const g = stashOf(p).find(x => x.uid === uid);
    if (g && usable(theme, cls, g) && !out.some(o => clash(o, g)) && out.length < carryLimit(p)) out.push(g);
  }
  return out;
}
/** Dos piezas que no se pueden llevar a la vez: mismo hueco, o dos módulos iguales. */
const clash = (a: Gear, b: Gear) => a.slot === b.slot && (a.slot !== 'module' || a.effect === b.effect);

/** Marca o desmarca una pieza para llevarla. Si no cabe, sustituye a la que estorba o a la más antigua. */
export function toggleCarry(theme: Theme, cls: ClassDef, p: Profile, uid: number): boolean {
  const g = stashOf(p).find(x => x.uid === uid);
  if (!g || !usable(theme, cls, g)) return false;
  const now = carried(theme, cls, p);
  if (now.some(x => x.uid === uid)) { p.carry = now.filter(x => x.uid !== uid).map(x => x.uid); return true; }
  const keep = now.filter(x => !clash(x, g));
  while (keep.length >= carryLimit(p)) keep.shift();
  p.carry = [...keep, g].map(x => x.uid);
  return true;
}

/** Cómo queda una pieza del almacén al entrar en el servidor. */
export function carryCopy(theme: Theme, g: Gear): Gear {
  const copy: Gear = { ...g, kept: true };
  if (g.slot === 'weapon') copy.bonus = Math.min(g.bonus, CARRY_BONUS);
  if (g.slot === 'armor') {
    const power = (id: string) => theme.items.find(i => i.id === id)?.power ?? 0;
    if (power(g.base) > CARRY_ARMOR) {
      const best = theme.items.filter(i => i.kind === 'armor' && i.power <= CARRY_ARMOR).sort((a, b) => b.power - a.power)[0];
      if (best) copy.base = best.id;
    }
  }
  return copy;
}

export const campaignOf = (theme: Theme, cls: ClassDef, p: Profile): Campaign => ({
  levels: Object.fromEntries(UPGRADE_KINDS.map(k => [k, upgradeLevel(p, k)])),
  carry: carried(theme, cls, p),
});

/**
 * Lo que se puede rescatar al terminar: lo puesto y lo de la mochila. No cuentan las copias del almacén
 * (ya las tienes) ni el arma común de serie, que no vale nada.
 */
export function rescuable(run: GameState): Gear[] {
  const gear = run.player.gear;
  const all = gear ? [gear.weapon, gear.armor, ...gear.modules, ...(run.player.bag ?? [])] : [];
  return all.filter((g): g is Gear => !!g && !g.kept && !(g.slot === 'weapon' && g.rarity === 0 && !g.bonus && !g.effect));
}

/**
 * Cierra un intento de campaña (muerte, victoria o abandono): deja pendiente el rescate.
 * Se puede llamar varias veces: cada intento solo cuenta una.
 */
export function settleRun(p: Profile, run: GameState): Rescue | null {
  if (run.mode !== 'campaign' || run.settled) return null;
  run.settled = true;
  const won = run.status === 'won';
  const pieces = rescuable(run).map(g => ({ ...g }));
  const picks = Math.min(pieces.length, (won ? RESCUE_WIN : RESCUE_LOSS) + (run.rescueBonus ?? 0));
  if (!picks) return null;
  // Si quedaba un rescate sin resolver, no se pierde: se juntan.
  const before = p.pending;
  p.pending = { pieces: [...(before?.pieces ?? []), ...pieces], picks: (before?.picks ?? 0) + picks, won };
  return p.pending;
}

const nextUid = (p: Profile) => stashOf(p).reduce((max, g) => Math.max(max, g.uid), 0) + 1;

/**
 * Guarda en el almacén las piezas elegidas (por posición) y cierra el rescate; las demás se quedan en el
 * servidor. Falla sin cambiar nada si eliges de más o no hay sitio.
 */
export function rescue(p: Profile, chosen: number[]): boolean {
  const pending = p.pending;
  if (!pending) return false;
  const picked = [...new Set(chosen)].filter(i => pending.pieces[i]);
  if (picked.length !== chosen.length || picked.length > pending.picks) return false;
  if (stashOf(p).length + picked.length > stashSize(p)) return false;
  const stash = [...stashOf(p)];
  let uid = nextUid(p);
  for (const i of picked) { const { kept: _, ...g } = pending.pieces[i]; stash.push({ ...g, uid: uid++ }); }
  p.stash = stash;
  delete p.pending;
  return true;
}

/** Desmonta una pieza del almacén a cambio de algo de moneda permanente. */
export function recycle(p: Profile, uid: number): number {
  const g = stashOf(p).find(x => x.uid === uid);
  if (!g) return 0;
  const value = RECYCLE_VALUE[g.rarity] ?? 1;
  p.stash = stashOf(p).filter(x => x.uid !== uid);
  if (p.carry) p.carry = p.carry.filter(x => x !== uid);
  p.shards = (p.shards ?? 0) + value;
  return value;
}
