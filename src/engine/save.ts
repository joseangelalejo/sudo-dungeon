/**
 * Formato de guardado. Separa lo permanente (estadísticas y `profile`) del intento en curso (`run`).
 *
 * Solo se añaden campos: `meta` y `run` siguen donde estaban, así una versión antigua del juego (por
 * ejemplo un ZIP viejo en itch.io) puede leer el guardado, y al reescribirlo conserva lo que no entiende.
 */
import { validGear } from './gear';
import type { Rescue, UpgradeKind } from './meta';
import type { ClassId, GameState, Gear, Theme } from './types';

export const SAVE_VERSION = 2;
export const RUN_VERSION = 2;

export interface Meta { runs: number; wins: number; kills: number; bestFloor: number }
/** Progreso permanente: sobrevive a la muerte y al empezar otro intento. */
export interface Profile {
  /** Arma elegida para cada clase. */
  loadout: Record<ClassId, string>;
  /** Moneda permanente. Se gana en los intentos y se gasta en la base. */
  shards?: number;
  /** Campaña: nivel de cada mejora, almacén, piezas elegidas para el próximo intento y rescate sin resolver. */
  upgrades?: Partial<Record<UpgradeKind, number>>;
  stash?: Gear[];
  carry?: number[];
  pending?: Rescue;
  /** Clase elegida en la base, cuántas veces has entrado al servidor y cómo acabó la última. */
  cls?: ClassId;
  nights?: number;
  last?: 'dead' | 'won';
  /** Avance en cada acto, por su número: el piso más hondo al que has llegado y las veces que lo has terminado. */
  acts?: Record<string, { deepest: number; wins: number }>;
  /** Ids de los logros conseguidos (ver achievements.ts). */
  achievements?: string[];
  /** Guardia 24/7: la mejor marca (oleadas superadas) y las partidas jugadas. */
  waves?: { best: number; runs: number };
}
export interface SaveData {
  version: number; updatedAt: number; meta: Meta; profile: Profile; run: GameState | null;
  /**
   * Intento de un acto a medias. Va aparte de `run` para que las versiones anteriores lo conserven sin
   * mirarlo. Puede venir de una versión más nueva: antes de usarlo, pasa por `actRunOf`. Que falte el
   * campo no es lo mismo que `null`: la API conserva el que tenía si el guardado no lo trae.
   */
  actRun?: GameState | null;
  /** Intento de Guardia 24/7 a medias. Aparte de `run` por lo mismo que `actRun`. */
  waveRun?: GameState | null;
}

export const emptySave = (): SaveData => ({
  version: SAVE_VERSION, updatedAt: 0, meta: { runs: 0, wins: 0, kills: 0, bestFloor: 0 }, profile: { loadout: {} }, run: null,
});

export interface Loaded {
  save: SaveData;
  /** Lo escribió una versión más nueva del juego: no se debe sobrescribir. */
  newer: boolean;
  /** Se ha convertido desde un formato anterior (conviene guardar una copia del original). */
  converted: boolean;
  /** Había un intento que no se puede continuar. */
  dropped: boolean;
}

const isObject = (v: unknown): v is Record<string, any> => !!v && typeof v === 'object' && !Array.isArray(v);
const count = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);

/** ¿Se puede continuar este intento con el contenido de esta ambientación? */
export function validRun(run: unknown, theme: Theme): run is GameState {
  if (!isObject(run) || run.version !== RUN_VERSION || run.status !== 'playing' || !isObject(run.player)) return false;
  const size = run.w * run.h;
  if (![run.tiles, run.seen, run.hazard].every(a => Array.isArray(a) && a.length === size && size > 0)) return false;
  if (![run.enemies, run.items, run.projectiles, run.log, run.player.inventory].every(Array.isArray)) return false;
  if (![run.floor, run.rng, run.player.x, run.player.y, run.player.hp].every(Number.isFinite)) return false;
  const item = (id: unknown) => theme.items.some(i => i.id === id);
  return theme.classes.some(c => c.id === run.player.cls)
    && run.enemies.every((e: any) => theme.enemies.some(d => d.id === e?.def))
    && run.items.every((o: any) => item(o?.def))
    && run.player.inventory.every(item)
    && [run.player.armor, run.player.weapon].every(id => id === null || item(id))
    // Un acto que esta versión no conoce (o que aún no está activado) no se puede continuar.
    && (run.act === undefined || run.floor <= (theme.acts?.find(a => a.id === run.act)?.floors.length ?? 0))
    && validExtras(run, theme);
}

/** El intento del acto que esta versión sabe continuar, o null. */
export function actRunOf(save: SaveData, theme: Theme): GameState | null {
  const run: unknown = save.actRun;
  return validRun(run, theme) && run.act !== undefined ? run : null;
}
/** El intento de Guardia 24/7 que esta versión sabe continuar, o null. */
export function waveRunOf(save: SaveData, theme: Theme): GameState | null {
  const run: unknown = save.waveRun;
  return !!theme.waves && validRun(run, theme) && run.mode === 'waves' && isObject(run.arena) && count(run.arena.n) >= 0 && ['rest', 'fight'].includes(run.arena.phase) ? run : null;
}
/** Hay algo en `waveRun` que esta versión no sabe continuar: no se toca. */
export const unknownWaveRun = (save: SaveData, theme: Theme) => !!save.waveRun && !waveRunOf(save, theme);
/** Apunta la mejor marca de Guardia 24/7 (las oleadas superadas del intento). */
export function trackWaves(profile: Profile, run: GameState, ended = false) {
  if (run.mode !== 'waves' || !run.arena) return;
  const before = profile.waves;
  profile.waves = { best: Math.max(count(before?.best), count(run.arena.cleared)), runs: count(before?.runs) + (ended ? 1 : 0) };
}

/** Hay algo en `actRun` que esta versión no sabe continuar: no se toca salvo que el jugador lo descarte. */
export const unknownActRun = (save: SaveData, theme: Theme) => !!save.actRun && !actRunOf(save, theme);
/** Apunta hasta dónde se ha llegado en un acto y, si se termina, la victoria. */
export function trackAct(profile: Profile, run: GameState, won = false) {
  if (run.act === undefined) return;
  const before = profile.acts?.[run.act];
  profile.acts = { ...profile.acts, [run.act]: { ...before, deepest: Math.max(count(before?.deepest), run.floor), wins: count(before?.wins) + (won ? 1 : 0) } };
}

/** Un acto está abierto si es el primero o ya se ha ganado el anterior. */
export function actOpen(theme: Theme, profile: Profile, id: number): boolean {
  const index = theme.acts?.findIndex(a => a.id === id) ?? -1;
  return index === 0 || (index > 0 && count(profile.acts?.[theme.acts![index - 1].id]?.wins) > 0);
}
/** El acto al que se baja: el que se pide, si está abierto, y si no el último abierto. */
export function chosenAct(theme: Theme, profile: Profile, wanted?: number) {
  const open = theme.acts?.filter(a => actOpen(theme, profile, a.id)) ?? [];
  return open.find(a => a.id === wanted) ?? open[open.length - 1];
}

/** Lo añadido con el equipo es opcional, pero si está tiene que existir en esta ambientación. */
function validExtras(run: Record<string, any>, theme: Theme): boolean {
  const p = run.player, cls = theme.classes.find(c => c.id === p.cls);
  if (!cls) return false;
  const list = (v: unknown, ok: (x: any) => boolean) => v === undefined || (Array.isArray(v) && v.every(ok));
  const gear = (g: unknown) => validGear(theme, cls, g);
  const patch = (id: unknown) => theme.patches.some(d => d.id === id);
  const equipped = p.gear === undefined || (isObject(p.gear) && gear(p.gear.weapon) && (p.gear.armor === null || gear(p.gear.armor))
    && Array.isArray(p.gear.modules) && p.gear.modules.every((m: unknown) => m === null || gear(m)));
  return equipped && list(p.bag, gear) && list(p.patches, patch)
    && (run.offer === null || list(run.offer, patch))
    && (run.picks === undefined || Number.isInteger(run.picks))
    && list(run.chests, c => isObject(c))
    && list(run.loot, l => isObject(l) && gear(l.gear))
    && list(run.pulses, q => isObject(q) && Array.isArray(q.hits))
    && (run.routes === undefined || validRoutes(run.routes))
    && list(run.lobs, l => isObject(l) && [l.x, l.y, l.tx, l.ty, l.age, l.time, l.r, l.damage].every(Number.isFinite))
    && (run.shop === undefined || run.shop === null || (isObject(run.shop) && list(run.shop.stock, e => isObject(e) && (e.item ? theme.items.some(i => i.id === e.item) : gear(e.gear)))));
}

/** Las puertas tienen que estar enteras; el tipo de sala puede ser de una versión más nueva. */
function validRoutes(r: unknown): boolean {
  const door = (d: unknown) => isObject(d) && typeof d.kind === 'string' && isObject(d.room) && [d.room.x, d.room.y, d.room.w, d.room.h].every(Number.isFinite)
    && Array.isArray(d.gates) && d.gates.length > 0 && d.gates.every(Number.isInteger);
  return isObject(r) && Number.isFinite(r.floor) && Array.isArray(r.forks)
    && r.forks.every((f: unknown) => isObject(f) && Array.isArray(f.options) && f.options.every(door));
}

/**
 * Pasa al perfil la moneda permanente de un intento que termina o se abandona.
 * Se puede llamar varias veces: solo suma lo que aún no se había sumado.
 */
export function bankRun(save: SaveData, run: GameState): number {
  const gained = Math.max(0, (run.shards ?? 0) - (run.banked ?? 0));
  save.profile.shards = (save.profile.shards ?? 0) + gained;
  run.banked = (run.banked ?? 0) + gained;
  return gained;
}

/** El perfil se conserva entero, también lo que no se entiende; solo se aparta lo que rompería el juego. */
function sanitize(profile: Record<string, any>): Profile {
  const out: Record<string, any> = { ...profile, loadout: isObject(profile.loadout) ? profile.loadout : {} };
  if (profile.shards !== undefined) out.shards = count(profile.shards);
  const piece = (g: unknown) => isObject(g) && Number.isFinite(g.uid) && typeof g.slot === 'string' && typeof g.base === 'string';
  if (out.stash !== undefined) out.stash = Array.isArray(out.stash) ? out.stash.filter(piece) : [];
  if (out.carry !== undefined && !Array.isArray(out.carry)) delete out.carry;
  if (out.upgrades !== undefined && !isObject(out.upgrades)) delete out.upgrades;
  if (out.acts !== undefined && !isObject(out.acts)) delete out.acts;
  if (out.waves !== undefined && !isObject(out.waves)) delete out.waves;
  if (out.pending !== undefined && !(isObject(out.pending) && Array.isArray(out.pending.pieces) && out.pending.pieces.every(piece) && count(out.pending.picks) > 0)) delete out.pending;
  return out as unknown as Profile;
}

/** Convierte cualquier guardado (de este navegador o de la nube) al formato actual. Nunca lanza. */
export function loadSave(raw: unknown, theme: Theme): Loaded {
  const base = emptySave(), result = { newer: false, converted: false, dropped: false };
  if (!isObject(raw)) return { save: base, ...result };
  if (count(raw.version) > SAVE_VERSION || count(raw.run?.version) > RUN_VERSION)
    // Se devuelve tal cual para mostrar lo que se pueda, pero quien lo use no debe reescribirlo.
    return { save: { ...base, ...raw, meta: { ...base.meta, ...raw.meta }, profile: { loadout: {} }, run: null } as SaveData, ...result, newer: true };

  const meta = isObject(raw.meta) ? raw.meta : {};
  const profile = isObject(raw.profile) ? raw.profile : {};
  const run = validRun(raw.run, theme) ? raw.run : null;
  return {
    save: {
      ...raw,
      version: SAVE_VERSION,
      updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : 0,
      meta: { ...meta, runs: count(meta.runs), wins: count(meta.wins), kills: count(meta.kills), bestFloor: count(meta.bestFloor) },
      profile: sanitize(profile),
      run,
    },
    newer: false,
    converted: raw.version !== SAVE_VERSION,
    dropped: !!raw.run && !run,
  };
}
