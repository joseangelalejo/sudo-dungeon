import { canSee, lineOfSight, reveal, tileOf } from './fov';
import { center, FLOOR, generate, WALL } from './map';
import { int, pick, random } from './rng';
import { forksOf, generateRoutes, inRoom, isShut, type RouteLayout } from './routes';
import { FIREWALL_R, NOVA_REACH, NOVA_TIME, enemyZone, radiusOf, shotTravel, slamRadius, swingArc, thrustLength, touchCircle, touchSector, touchSegment, waveRadius } from './hitbox';
import type { ActDef, ActFloor, ClassId, Door, EventDef, EventKind, EventTerms, EliteKind, Enemy, EnemyAct, EnemyDef, EnemyAttack, Fork, GameEvent, GameState, Gear, Input, Lob, Mark, Pos, Projectile, Pulse, RoomKind, Theme, WeaponDef } from './types';
import { BAG, CHESTS_PER_FLOOR, DROP_CHANCE, EFFECTS, INVENTORY, MODULE_SLOTS, PATCHES, SHOP_FROM_FLOOR, armorPower, gearPrice, hasRoom, itemPrice, gearTitle, legacyWeaponId, offerPatches, rollGear, sellPrice, stacksOf, tunedWeapon, type EffectKind, type PatchKind } from './gear';
export { BAG, INVENTORY, STACK } from './gear';
import { PERKS, carryCopy, type Campaign } from './meta';
import { bounceStep } from './bounce';
import { covered, makeZones, SIGNAL_SPEED, updateCoverage } from './coverage';
import { echoTick, makeLanes, scalerTick, shieldTick, shielded, updateBotnets, updateLanes, TRACK_MAX } from './cloud';
import { legacyArea, legacyDamage, legacyPhase, legacyPush, legacyResume, newLegacy, updateLegacy } from './legacy';
import { orchNodes } from './hitbox';
import * as waves from './waves';
import { newOrch, orchDamage, orchGone, orchResume, updateOrch } from './orchestrator';

export const MAP_W = 40, MAP_H = 26, HAZARD_DAMAGE = 2;
/** Hasta dónde hay que acercarse a la tienda y a un cofre. */
export const SHOP_REACH = 1.3, CHEST_REACH = 0.75;
const SHARDS_FOR_BOSS = 10;
/** Lo que ganan los enemigos por cada piso bajado: vida (el jefe, la mitad) y daño. */
export const FLOOR_HP = 0.14, BOSS_HP = 0.07, FLOOR_DAMAGE = 1;
/** Las llamas del cortafuegos queman cada BURN_EVERY segundos con esta parte de tu ataque. */
export const BURN_EVERY = 0.5, BURN_PART = 0.4;
/** Rebobinar: cuánto tiempo atrás vuelves, lo mínimo que curas y cuánto quedas intocable. */
export const REWIND_TIME = 3, REWIND_HEAL = 0.2, REWIND_SAFE = 1;
/** Con cuánta antelación avisa el jefe de su ráfaga, y cada cuánto la repite. */
export const BURST_WARN = 0.8, BURST_EVERY = 4.5;
/** Élites: desde qué piso salen, cuánta vida tienen y qué dan al caer. */
export const ELITE_FROM_FLOOR = 2, ELITE_HP = 1.8, ELITE_SHARDS = 2, ELITE_REWARD = 2;
/**
 * Incidente abierto: lo que se ve venir cada proceso antes de aparecer del todo, a qué distancia mínima de ti
 * aparece y cuántos acompañan a la élite (uno más a partir del tercer piso).
 */
export const INCIDENT_WARN = 0.9, INCIDENT_GAP = 2.2, INCIDENT_ESCORT = 2;
/** Pipeline: créditos de la primera oleada (fijos + por piso), enemigos por oleada y calidad mínima de cada premio. */
export const PIPELINE_COINS = 20, PIPELINE_COINS_FLOOR = 10, PIPELINE_FOES = [3, 4, 4] as const, PIPELINE_RARITY = [0, 1, 2] as const;
/** Clave en el repositorio: cuántos créditos, y con qué probabilidad sale además un WAF. */
export const SECRET_COINS = 40, SECRET_COINS_FLOOR = 20, SECRET_RISK = 0.4;
/** Migración a medias: suerte de la pieza nueva. */
export const MIGRATION_LUCK = 6;
/** Sala del café: la parte de la integridad que devuelve el café. */
export const COFFEE_HEAL = 0.4;
/** Terminal sin bloquear: probabilidades, premios y precios. */
export const SCRIPT_RISK = 0.3, SCRIPT_COINS = 12, SCRIPT_COINS_FLOOR = 6, SCRIPT_ZOMBIES = 2;
export const USB_RISK = 1 / 3, USB_LUCK = 8;
export const PORT_COST = 0.3, DISK_SHARDS = 3;
/** Acto 3: la barra de Alerta. Sube sola con enemigos despiertos y con ruido; a ALERT_MAX se produce el Escalado y vuelve a ALERT_RESET. */
export const ALERT_MAX = 100, ALERT_RESET = 40, ALERT_COMBAT = 1.1, ALERT_CHEST = 8, ALERT_TERMINAL = 10, ALERT_SKILL = 5;
/** Acto 5: lo que tarda en apartarte un empujón. */
export const SHOVE_TIME = 0.15;
/** Acto 4: la barra de Calor. Sube con habilidades, peleas y golpes calientes; a HEAT_MAX hay throttling y después vuelve a HEAT_RESET. */
export const HEAT_MAX = 100, HEAT_RESET = 40, HEAT_COMBAT = 0.9, HEAT_SKILL = 9, HEAT_COOL = 1.2, THROTTLE_TIME = 6, THROTTLE_SPEED = 0.7, THROTTLE_ATTACK = 1.5;
/** Ventilador de una terminal: lo que baja el Calor, lo que cuesta en integridad y el Calor mínimo para que sirva. */
export const VENT_DROP = 50, VENT_COST = 0.12, VENT_MIN = 30;
/** Playbook: lo que baja la alerta, lo que cuesta en integridad y la alerta mínima para que sirva. */
export const PLAYBOOK_DROP = 50, PLAYBOOK_COST = 0.15, PLAYBOOK_MIN = 30;
/** Cifrado: tamaño del escudo respecto a su vida. */
export const CIPHER_GUARD = 0.4;
/** Turbo: cuánto más corre y cuánto menos descansa. El aviso antes de golpear no cambia. */
export const TURBO_SPEED = 1.35, TURBO_REST = 0.65;
/** Replicado: vida de cada copia (respecto a un enemigo normal) y lo que tarda en salir. */
export const COPY_HP = 0.35, COPY_BORN = 0.35;
/** Restos: al principio, mientras se desploma, no se les puede rematar (así no cae todo de un solo golpe). */
export const DOWN_SAFE = 0.35;
/** Un cuerpo que crece deja de ensancharse al chocar a este radio: tiene que seguir cabiendo por un pasillo. */
const GROWN_R = 0.4;
/** Sin pareja, lo que descansa de menos. */
const SOLO_REST = 0.7;
/** Hasta qué distancia intenta el segundo de una pareja dejarte en medio del cable. */
const FLANK_REACH = 7;
/** Persistente: cada cuánto infecta la casilla que pisa. */
export const TRAIL_EVERY = 0.9;
/** Paso fijo de simulación: mismas entradas y semilla dan la misma partida. */
export const TICK_RATE = 60, DT = 1 / TICK_RATE;
export const PLAYER_R = 0.3, ENEMY_R = 0.32, BOSS_R = 0.45;
/** Radio del cuerpo para recibir golpes. Cubre lo que se ve del sprite; es mayor que el de colisión. */
export const HURT_R = 0.42, BOSS_HURT_R = 0.68;
/** Cada cuántos ticks se apunta por dónde vas. */
const MOMENT_TICKS = 15;
const DRAIN = 2;
const HAZARD_CAP = 60, INVULN = 0.8, STRIKE_REACH = 1.9;
/** Esquiva: recorre DODGE_DIST en DODGE_TIME; es intocable algo más (DODGE_SAFE) y tarda DODGE_COOLDOWN en volver. */
export const DODGE_DIST = 2.3, DODGE_TIME = 0.18, DODGE_SAFE = 0.28, DODGE_COOLDOWN = 0.9;
/** Si se pulsa esquivar un instante antes de tenerla, se hace en cuanto se pueda. */
const DODGE_BUFFER = 0.15;
/** Cualquier golpe terminado: así no sigue hiriendo. */
export const SWING_DONE = 99;
/** Duración total de un golpe con esa arma. */
export const swingTime = (w: WeaponDef) => (w.kind === 'shot' ? 0 : w.time + (w.kind === 'slam' ? w.windup : 0));
export const IDLE: Input = { mx: 0, my: 0, aim: null, attack: false };
/** Cuántos pisos tiene este intento: los del acto o los de siempre. */
export const actOf = (theme: Theme, id: number | undefined) => (id === undefined ? undefined : theme.acts?.find(a => a.id === id));
export const floorsOf = (theme: Theme, s: GameState) => s.mode === 'waves' ? 9999 : actOf(theme, s.act)?.floors.length ?? theme.floors;
export type WirePhase = 'rest' | 'warn' | 'live';
/** Un cable entre dos: dónde está, en qué momento va (`k` avanza de 0 a 1 en cada fase) y si ninguna pared lo corta. */
export interface Cable { a: Enemy; b: Enemy; phase: WirePhase; k: number; connected: boolean; width: number }

const dist = (a: Pos, b: Pos) => Math.hypot(a.x - b.x, a.y - b.y);
const unit = (x: number, y: number): Pos => { const l = Math.hypot(x, y); return l ? { x: x / l, y: y / l } : { x: 0, y: 0 }; };
/** Ángulo desde `from` hacia `to`. */
const unitAngle = (from: Pos, to: Pos) => Math.atan2(to.y - from.y, to.x - from.x);
const mid = (p: Pos): Pos => ({ x: p.x + 0.5, y: p.y + 0.5 });

/** Aviso visual para la interfaz. No forma parte del guardado ni afecta a las reglas. */
export interface Fx {
  kind: 'slash' | 'muzzle' | 'impact' | 'damage' | 'die' | 'hurt' | 'wake' | 'enemyshot' | 'nova' | 'skill' | 'item' | 'text' | 'levelup' | 'wall'
    | 'dodge' | 'evade' | 'wave' | 'slam' | 'bite' | 'quake' | 'lunge' | 'interrupt' | 'chain' | 'burst' | 'chest' | 'coins' | 'equip'
    | 'block' | 'burn' | 'drain' | 'elite' | 'spoils' | 'guard' | 'shatter' | 'split' | 'ooze'
    | 'down' | 'revive' | 'land' | 'grow' | 'zap' | 'unlink' | 'ward' | 'discharge' | 'pod'
    | 'phase' | 'lash' | 'surge' | 'slots' | 'hang' | 'shutdown' | 'seal'
    | 'incident' | 'resolved' | 'rest' | 'hack';
  x: number; y: number; angle?: number; value?: number; text?: string; id?: string; targets?: Pos[];
}

export class Game {
  events: GameEvent[] = [];
  fx: Fx[] = [];
  /** Los pisos que se creen a partir de ahora tienen bifurcaciones. Las puertas ya guardadas valen siempre. */
  routes = false;
  /** Por dónde has ido en los últimos instantes (un punto por tick). No se guarda: la Réplica solo lo necesita desde hace un momento. */
  track: Pos[] = [];
  private flow: { key: string; cost: Int16Array } | null = null;
  constructor(public theme: Theme, public s: GameState) { this.adopt(); }

  /**
   * Completa una partida guardada antes de que existiera el equipo. Si una versión anterior ha cambiado
   * el arma o la armadura después, manda lo que dicen sus campos.
   */
  private adopt() {
    const s = this.s, p = s.player, cls = this.theme.classes.find(c => c.id === p.cls);
    if (!cls) return;
    s.coins ??= 0; s.shards ??= 0; s.chests ??= []; s.loot ??= []; s.pulses ??= [];
    // Una versión anterior puede haber cambiado de piso sin saber nada de esto.
    if (s.built !== undefined && s.built !== s.floor) { s.chests = []; s.loot = []; s.pulses = []; s.shop = null; s.offer = null; delete s.picks; s.built = s.floor; }
    p.bag ??= []; p.patches ??= [];
    const arm = (cls.weapons.find(w => w.id === p.arm) ?? cls.weapons[0]).id;
    const piece = (slot: 'weapon' | 'armor', base: string, bonus: number): Gear => ({ uid: s.nextUid++, slot, base, rarity: 0, bonus });
    const bonus = p.weapon ? this.itemDef(p.weapon).power : 0;
    if (!p.gear) p.gear = { weapon: piece('weapon', arm, bonus), armor: p.armor ? piece('armor', p.armor, 0) : null, modules: Array(MODULE_SLOTS).fill(null) };
    else {
      const w = p.gear.weapon;
      if (w.base !== arm || legacyWeaponId(this.theme, w.bonus) !== p.weapon) p.gear.weapon = piece('weapon', arm, bonus);
      if ((p.gear.armor?.base ?? null) !== p.armor) p.gear.armor = p.armor ? piece('armor', p.armor, 0) : null;
    }
    this.mirror();
    for (const e of s.enemies) { legacyResume(e); orchResume(e); }
  }

  /** Copia el equipo a los campos que entienden las versiones anteriores. */
  private mirror() {
    const p = this.s.player, gear = p.gear!;
    p.arm = gear.weapon.base;
    p.weapon = legacyWeaponId(this.theme, gear.weapon.bonus);
    p.armor = gear.armor?.base ?? null;
  }

  get gear() { return this.s.player.gear!; }
  get bag() { return this.s.player.bag!; }
  get stacks() { return stacksOf(this.s.player.inventory); }
  patchDef(id: string) { return this.theme.patches.find(d => d.id === id)!; }
  effectDef(id: string) { return this.theme.effects.find(d => d.id === id)!; }
  /** Cuántas copias llevas de un parche de este tipo. */
  patch(kind: PatchKind) { return (this.s.player.patches ?? []).filter(id => this.patchDef(id)?.kind === kind).length; }
  /** Nivel de un efecto entre lo que llevas puesto: -1 si no lo tienes, 0 raro, 1 épico. No se acumulan. */
  effect(kind: EffectKind): number {
    const { weapon, armor, modules } = this.gear;
    let level = -1;
    for (const g of [weapon, armor, ...modules]) if (g?.effect && this.effectDef(g.effect)?.kind === kind) level = Math.max(level, g.rarity === 2 ? 1 : 0);
    return level;
  }
  /** Nombre de una pieza (sin la calidad). */
  gearName(g: Gear) { return gearTitle(this.theme, this.cls, g); }

  /** Con `campaign`, el intento empieza con las mejoras compradas y las piezas sacadas del almacén. */
  static create(theme: Theme, cls: ClassId, seed: number, arm?: string, campaign?: Campaign, arena = false): Game {
    const c = theme.classes.find(k => k.id === cls);
    if (!c) throw new Error(`Clase desconocida: ${cls}`);
    const s: GameState = {
      version: 2, seed, rng: seed | 0, floor: 1, ticks: 0, kills: 0, nextUid: 1,
      w: MAP_W, h: MAP_H, tiles: [], seen: [], hazard: [], stairs: null, enemies: [], items: [], projectiles: [],
      player: { cls, x: 0, y: 0, hp: c.hp, maxHp: c.hp, cpu: c.cpu, maxCpu: c.cpu, atk: c.atk, def: c.def,
        level: 1, xp: 0, shield: 0, shieldTurns: 0, armor: null, weapon: null,
        inventory: [theme.items.find(i => i.kind === 'heal')!.id],
        dirX: 1, dirY: 0, attackCd: 0, skillCd: 0, invuln: 0, hazardCd: 0,
        arm: (c.weapons.find(w => w.id === arm) ?? c.weapons[0]).id },
      log: [], status: 'playing', cause: '',
    };
    const g = new Game(theme, s);
    if (campaign) g.outfit(campaign);
    g.routes = !!campaign?.routes;
    if (arena) g.buildArena(); else g.buildFloor();
    g.log(arena ? theme.waves!.hint : theme.text.start);
    const picks = g.act?.startPatches ?? 0;
    if (picks > 0) { s.picks = picks; g.nextPick(); }
    return g;
  }

  private outfit({ levels, carry, act }: Campaign) {
    const s = this.s, p = s.player, gear = p.gear!;
    s.mode = 'campaign'; s.rescueBonus = levels.rescue ?? 0;
    if (act !== undefined) s.act = act;
    p.maxHp += PERKS.vigor * (levels.vigor ?? 0); p.hp = p.maxHp;
    p.maxCpu += PERKS.energy * (levels.energy ?? 0); p.cpu = p.maxCpu;
    s.coins = PERKS.wallet * (levels.wallet ?? 0);
    // El primer nivel añade una cura; el segundo, energía.
    const extra = (['heal', 'energy'] as const).slice(0, levels.kit ?? 0);
    for (const kind of extra) p.inventory.push(this.theme.items.find(i => i.kind === kind)!.id);
    for (const stored of carry) {
      const piece = { ...carryCopy(this.theme, stored), uid: s.nextUid++ };
      if (piece.slot === 'weapon') gear.weapon = piece;
      else if (piece.slot === 'armor') gear.armor = piece;
      else { const free = gear.modules.indexOf(null); if (free >= 0) gear.modules[free] = piece; else p.bag!.push(piece); }
    }
    this.mirror();
  }

  show(kind: Fx['kind'], at: Pos, extra: Partial<Fx> = {}) {
    this.fx.push({ ...extra, kind, x: at.x, y: at.y });
    if (this.fx.length > 120) this.fx.shift();
  }
  get cls() { return this.theme.classes.find(c => c.id === this.s.player.cls)!; }
  enemyDef(e: Enemy) { return this.theme.enemies.find(d => d.id === e.def)!; }
  itemDef(id: string) { return this.theme.items.find(d => d.id === id)!; }
  eliteDef(e: Enemy) { return e.elite ? this.theme.elites.find(d => d.id === e.elite) : undefined; }
  /** Como se le llama: con su modificador si es de élite. */
  enemyName(e: Enemy) {
    const name = this.enemyDef(e).name, elite = this.eliteDef(e);
    return elite ? `${name} ${elite.name}` : e.copy && !e.heir ? this.theme.text.copyName(name) : name;
  }
  /** No se le puede empujar, aturdir ni cortar el ataque. */
  private anchored(e: Enemy) { return e.elite === 'root' || this.enemyDef(e).behaviour === 'boss' || !!this.enemyDef(e).inert; }
  /** Cuánto descansa respecto a lo normal. */
  private rest(e: Enemy) { return (e.elite === 'turbo' ? TURBO_REST : 1) * (e.solo ? SOLO_REST : 1); }
  /** Cuánto ha crecido su cuerpo respecto al de salida: 1 si no crece. */
  scale(e: Enemy) { return 1 + (this.enemyDef(e).grow?.size ?? 0) * (e.size ?? 0); }
  radius(e: Enemy) { const d = this.enemyDef(e); return d.behaviour === 'boss' ? d.legacy?.body ?? d.orch?.body ?? BOSS_R : d.size?.body ?? Math.min(GROWN_R, ENEMY_R * this.scale(e)); }
  /** Su golpe tal como es ahora: el círculo de quien crece, crece con él. */
  meleeOf(e: Enemy): EnemyAttack {
    const a = this.enemyDef(e).melee, k = this.scale(e);
    return k === 1 || a.kind !== 'slam' ? a : { ...a, radius: a.radius * k };
  }
  /** Mientras sale de una copia o se está desplomando no se le puede tocar. */
  ghost(e: Enemy) { return !!e.born || !!e.boss?.shift || (e.down !== undefined && e.down > this.enemyDef(e).revive!.after - DOWN_SAFE); }
  /** Pisos de este intento y, si es de un acto, cómo es el piso en el que estás. */
  get floors() { return floorsOf(this.theme, this.s); }
  get act(): ActDef | undefined { return actOf(this.theme, this.s.act); }
  get floorDef(): ActFloor | undefined { return this.act?.floors[this.s.floor - 1]; }
  /** El arma que llevas, con las mejoras de alcance y ritmo ya aplicadas. */
  get weapon(): WeaponDef {
    const base = this.cls.weapons.find(w => w.id === this.s.player.arm) ?? this.cls.weapons[0];
    return tunedWeapon(base, this.patch('reach'), this.patch('haste'));
  }
  get dodgeCooldown() {
    const agile = this.effect('agile');
    return DODGE_COOLDOWN * (agile < 0 ? 1 : EFFECTS.agile.cooldown[agile]) * (1 - PATCHES.sprint * this.patch('sprint'));
  }
  skillCost(slot: 0 | 1) { return Math.max(1, this.cls.skills[slot].cost - PATCHES.thrifty * this.patch('thrifty')); }
  /** En pleno impulso de la esquiva. */
  get dashing() { const d = this.s.player.dash; return !!d && d.age < DODGE_TIME; }
  /** Intocable por estar esquivando. */
  get evading() { const d = this.s.player.dash; return !!d && d.age < DODGE_SAFE; }
  get attackPower() { return Math.round((this.s.player.atk + this.gear.weapon.bonus) * (1 + PATCHES.power * this.patch('power'))); }
  get defense() { const p = this.s.player; return p.def + p.shield + armorPower(this.theme, this.gear.armor); }
  get xpNeeded() { return this.s.player.level * 14; }
  get seconds() { return Math.floor(this.s.ticks / TICK_RATE); }
  get onStairs() { const st = this.s.stairs; return !!st && dist(this.s.player, mid(st)) < 0.7; }
  get nearShop() { const shop = this.s.shop; return !!shop && dist(this.s.player, shop) < SHOP_REACH; }
  /** La cafetera de este piso, si la sala del café es una de las que puedes usar. */
  get coffee(): { x: number; y: number; door: Door } | null {
    for (const fork of forksOf(this.s)) for (const [k, door] of fork.options.entries()) {
      if (door.kind === 'coffee' && (fork.chosen === undefined || fork.chosen === k)) return { ...mid(center(door.room)), door };
    }
    return null;
  }
  get nearCoffee() { const c = this.coffee; return !!c && !c.door.done && dist(this.s.player, c) < SHOP_REACH; }
  get coffeeHeal() { return Math.round(this.s.player.maxHp * COFFEE_HEAL); }
  /** La terminal de este piso y lo que tiene en pantalla, si su sala es una de las que puedes usar. */
  get terminal(): { x: number; y: number; door: Door; def: EventDef } | null {
    // Puede haber una terminal y un pipeline en el mismo piso: vale la de la sala elegida y, si no, la más cercana.
    let best: { x: number; y: number; door: Door; def: EventDef } | null = null, rank = Infinity;
    for (const fork of forksOf(this.s)) for (const [k, door] of fork.options.entries()) {
      const def = (door.kind === 'event' || door.kind === 'pipeline') && this.theme.events.find(e => e.id === (door.kind === 'pipeline' ? 'pipeline' : door.event));
      if (!def || !(fork.chosen === undefined || fork.chosen === k)) continue;
      const at = mid(center(door.room)), r = (fork.chosen === k ? 0 : 1e6) + dist(this.s.player, at);
      if (r < rank) { rank = r; best = { ...at, door, def }; }
    }
    return best;
  }
  get nearTerminal() { const t = this.terminal; return !!t && !t.door.done && !t.door.running && dist(this.s.player, t) < SHOP_REACH; }
  eventTerms(id: EventKind): EventTerms {
    const s = this.s, p = s.player, stage = Math.min(3, (this.terminal?.door.wave ?? 0) + 1);
    const coins = id === 'secret' ? SECRET_COINS + s.floor * SECRET_COINS_FLOOR : id === 'pipeline' ? PIPELINE_COINS + s.floor * PIPELINE_COINS_FLOOR : SCRIPT_COINS + s.floor * SCRIPT_COINS_FLOOR;
    const swap = id === 'migration' ? this.migrationTarget() : null, last = p.patches?.[p.patches.length - 1];
    return {
      risk: id === 'script' ? SCRIPT_RISK : id === 'usb' ? USB_RISK : id === 'secret' ? SECRET_RISK : 0,
      coins, heal: p.maxHp - p.hp, cost: Math.min(p.hp - 1, Math.round(p.hp * (id === 'playbook' ? PLAYBOOK_COST : id === 'ventilador' ? VENT_COST : PORT_COST))),
      lose: s.coins ?? 0, shards: DISK_SHARDS, stage,
      piece: swap ? this.gearName(swap.gear) : '', patch: last ? this.patchDef(last).name : '',
    };
  }
  /** Por qué no se puede aceptar ahora lo que hay en la terminal, o `null` si se puede. */
  eventBlocked(id: EventKind): string | null {
    const text = this.theme.ui.terminal;
    if (id === 'backup' && this.s.player.hp >= this.s.player.maxHp) return text.full;
    if (id === 'playbook' && (this.s.alert ?? 0) < PLAYBOOK_MIN) return 'La alerta está tan baja que no hay nada que automatizar.';
    if (id === 'ventilador' && (this.s.heat ?? 0) < VENT_MIN) return 'Aquí no hace calor: el ventilador no tiene nada que enfriar.';
    if (id === 'rmrf' && !(this.s.player.patches ?? []).length) return text.noPatches;
    if (id === 'port' || id === 'rmrf') {
      const patches = this.s.player.patches ?? [];
      const left = this.theme.patches.some(d => patches.filter(x => x === d.id).length < d.max && (!d.requires || patches.includes(d.requires)));
      if (!left) return text.nothingNew;
    }
    return null;
  }
  /** Hay algo que elegir antes de seguir. */
  get choosing() { return !!this.s.offer?.length; }
  /** El cortafuegos está levantado. */
  get firewall() { return this.s.player.shield > 0 && this.s.player.shieldTurns > 0; }
  get scanned() { return this.s.scanned === this.s.floor; }
  /** Lo que el escaneo tiene localizado. Un emboscador dormido engaña también al escáner: sale como lo que aparenta. */
  scan(): Mark[] {
    const s = this.s;
    if (!this.scanned) return [];
    const marks: Mark[] = [
      ...s.items.map(i => ({ x: i.x, y: i.y, kind: 'item' as const, sprite: this.itemDef(i.def).sprite })),
      ...s.enemies.flatMap(e => {
        const d = this.enemyDef(e);
        return !e.awake && d.disguise ? [{ x: e.x, y: e.y, kind: 'item' as const, sprite: d.disguise }] : [];
      }),
      ...s.loot!.map(l => ({ x: l.x, y: l.y, kind: 'gear' as const, gear: l.gear })),
      ...s.chests!.filter(c => !c.open).map(c => ({ x: c.x, y: c.y, kind: 'chest' as const })),
    ];
    if (s.shop) marks.push({ x: s.shop.x, y: s.shop.y, kind: 'shop' });
    if (s.stairs) marks.push({ ...mid(s.stairs), kind: 'stairs' });
    return marks;
  }
  private moment() { const p = this.s.player; return { x: p.x, y: p.y, hp: p.hp }; }
  log(m: string) { if (this.s.log[this.s.log.length - 1] === m) return; this.s.log.push(m); if (this.s.log.length > 30) this.s.log.shift(); }
  private idx(p: Pos) { return Math.floor(p.y) * this.s.w + Math.floor(p.x); }
  isFloor(x: number, y: number) {
    if (x < 0 || y < 0 || x >= this.s.w || y >= this.s.h) return false;
    const i = Math.floor(y) * this.s.w + Math.floor(x);
    return this.s.tiles[i] === FLOOR && !isShut(this.s, i);
  }
  /** ¿Cabe un cuerpo de radio r centrado en (x,y) sin tocar paredes? */
  fits(x: number, y: number, r: number) {
    return this.isFloor(x - r, y - r) && this.isFloor(x + r, y - r) && this.isFloor(x - r, y + r) && this.isFloor(x + r, y + r);
  }
  /** Mueve por ejes para poder deslizarse por las paredes. */
  slide(o: Pos, dx: number, dy: number, r: number) {
    if (dx && this.fits(o.x + dx, o.y, r)) o.x += dx;
    if (dy && this.fits(o.x, o.y + dy, r)) o.y += dy;
  }

  /** Guardia 24/7: una sola sala y ningún piso. La primera oleada llega tras unos segundos y un parche a elegir. */
  private buildArena() {
    const s = this.s;
    s.mode = 'waves'; s.arena = waves.newArena();
    const { tiles, x0, y0 } = waves.arenaTiles(s);
    s.tiles = tiles; s.seen = tiles.map(() => 1); s.hazard = tiles.map(() => 0);
    s.enemies = []; s.items = []; s.projectiles = []; s.chests = []; s.loot = []; s.pulses = []; s.shop = null; s.stairs = null; s.lobs = [];
    s.built = s.floor;
    Object.assign(s.player, { x: x0 + waves.ARENA_W / 2, y: y0 + waves.ARENA_H / 2 });
    s.player.history = [this.moment()];
    this.offerPick();
    reveal(s);
  }

  /** Abre la elección de un parche (si queda alguno por ofrecer). */
  offerPick() { this.s.picks = 1; this.nextPick(); }

  buildFloor() {
    const s = this.s, last = s.floor === this.floors, floor = this.floorDef;
    const forks = this.routes && floor?.forks ? pick(s, floor.forks) : [];
    const layout = forks.length ? generateRoutes(s, s.w, s.h, forks.length, floor!.finalRoom) : null;
    // En un piso con bifurcaciones, `rooms` son solo las salas normales: en las de elegir no aparece nada suelto.
    const { tiles, rooms } = layout ?? generate(s, s.w, s.h, undefined, floor?.finalRoom);
    delete s.routes;
    s.tiles = tiles; s.seen = tiles.map(() => 0); s.hazard = tiles.map(() => 0);
    s.enemies = []; s.items = []; s.projectiles = []; s.wave = null; s.player.swing = null; s.player.dash = null; this.flow = null;
    s.chests = []; s.loot = []; s.pulses = []; s.shop = null; s.built = s.floor;
    if (floor) s.lobs = [];
    this.track = [];
    if (floor?.lanes) s.lanes = makeLanes(s, rooms, floor.lanes); else delete s.lanes;
    // Acto 5: en la sala del jefe no hay zonas todavía (las pondrá El Cuñado).
    if (s.act === 5 && floor && !floor.finalRoom) s.zones = makeZones(this, rooms, s.floor >= 3 ? 3 : 2); else delete s.zones;
    delete s.shove;
    if (s.zones?.length && s.floor === 1) this.log('Las zonas de WiFi aceleran a los enemigos y te recargan la CPU. Pisa la regleta para apagarlas.');
    Object.assign(s.player, mid(center(rooms[0])));
    s.player.invuln = 1;
    // No se puede rebobinar a otro piso.
    s.player.history = [this.moment()];
    const end = center(rooms[rooms.length - 1]);
    s.stairs = last ? null : end;

    const used = new Set<string>([`${end.x},${end.y}`]);
    const free = (): Pos | null => {
      for (let i = 0; i < 100; i++) {
        const r = pick(s, rooms.slice(1));
        const p = { x: int(s, r.x, r.x + r.w - 1), y: int(s, r.y, r.y + r.h - 1) };
        const key = `${p.x},${p.y}`;
        if (!used.has(key)) { used.add(key); return p; }
      }
      return null;
    };
    if (last) {
      const boss = this.spawn(floor ? this.act!.bossId : this.theme.bossId, mid(end)), room = rooms[rooms.length - 1];
      if (boss.boss) boss.boss.area = { x0: room.x, y0: room.y, x1: room.x + room.w, y1: room.y + room.h };
      const beacons = this.enemyDef(boss).beacons;
      if (beacons) this.placeBeacons(boss, room, beacons.count);
    }
    const total = 5 + s.floor * 2;
    if (floor) {
      // Primero los que presentan el piso, para que no dependa de la suerte que aparezcan.
      let placed = 0;
      while (placed < total) {
        const id = placed < floor.signature.count ? floor.signature.id : pick(s, floor.pool);
        const p = free();
        if (!p) break;
        placed += this.populate(id, mid(p));
      }
    } else {
      const pool = this.theme.enemies.filter(e => e.behaviour !== 'boss' && !e.actOnly && e.minFloor <= s.floor);
      for (let i = 0; i < total; i++) { const p = free(); if (p) this.spawn(pick(s, pool).id, mid(p)); }
    }

    // Por el suelo solo hay consumibles; el equipo sale de cofres, de la tienda y de algún enemigo.
    const loose = this.theme.items.filter(i => i.minFloor <= s.floor && i.kind !== 'armor' && i.kind !== 'weapon');
    const heal = this.theme.items.find(i => i.kind === 'heal')!;
    for (let i = 0; i < 5; i++) { const p = free(); if (p) s.items.push({ ...mid(p), def: i < 2 ? heal.id : pick(s, loose).id }); }
    const offered = new Set(forks.flat());
    // Con armario de repuestos, parte de las cajas sueltas se muda a él.
    const loosened = offered.has('stash') ? CHESTS_PER_FLOOR - 1 : CHESTS_PER_FLOOR;
    for (let i = 0; i < loosened; i++) { const p = free(); if (p) s.chests.push({ ...mid(p), open: false }); }
    if (!offered.has('shop') && (floor ? floor.shop : s.floor >= SHOP_FROM_FLOOR)) { const p = free(); if (p) s.shop = { ...mid(p), stock: this.stockShop() }; }
    if (layout) this.furnish(layout.forks, forks);
    for (let i = 0; i < s.floor - 1; i++) { const p = free(); if (p) s.hazard[this.idx(p)] = 1; }
    this.placeElites();
    reveal(s);
  }

  /** Reparte las salas de cada bifurcación entre sus dos puertas y pone lo que hay dentro. */
  private furnish(built: RouteLayout['forks'], kinds: RoomKind[][]) {
    const s = this.s;
    const forks: Fork[] = built.map((pair, i) => {
      const order = random(s) < 0.5 ? [0, 1] : [1, 0];
      return { options: pair.map((o, k) => ({ kind: kinds[i][order[k]], ...o })) };
    });
    s.routes = { floor: s.floor, forks };
    for (const door of forks.flatMap(f => f.options)) {
      const { kind, room } = door;
      if (kind === 'event') door.event = this.drawEvent();
      const c = mid(center(room));
      if (kind === 'shop') s.shop = { ...c, stock: this.stockShop() };
      // Dos cajas separadas; la primera guarda al menos una pieza rara.
      else if (kind === 'stash') s.chests!.push({ x: c.x - 1, y: c.y, open: false, rare: true }, { x: c.x + 1, y: c.y, open: false });
    }
  }

  /** El suceso de una terminal: primero los que aún no han salido en este intento. */
  private drawEvent(): EventKind {
    const s = this.s, seen = s.events ?? [];
    // En el último piso no hay siguiente en el que cobrarse el disco.
    const pool = this.theme.events.filter(e => e.id !== 'pipeline' && (e.act === undefined || e.act === s.act)).map(e => e.id).filter(id => id !== 'disk' || s.floor < this.floors);
    const fresh = pool.filter(id => !seen.includes(id));
    // En el acto 3 la mitad de las terminales ofrecen un Playbook: es lo que baja la alerta.
    const id: EventKind = s.act === 3 && pool.includes('playbook') && random(s) < 0.5 ? 'playbook'
      : s.act === 4 && pool.includes('ventilador') && random(s) < 0.5 ? 'ventilador' : pick(s, fresh.length ? fresh : pool);
    s.events = [...seen, id];
    return id;
  }

  /** Al entrar en una de las salas de una bifurcación, las demás se cierran: solo un puerto abierto. */
  private updateRoutes() {
    for (const fork of forksOf(this.s)) {
      if (fork.locked && !this.s.enemies.some(e => e.incident)) this.resolve(fork);
      if (fork.chosen !== undefined) continue;
      if (!fork.seen && fork.options.some(o => this.s.seen[o.gates[0]])) { fork.seen = true; this.log(this.theme.text.forkSeen); }
      const k = fork.options.findIndex(o => inRoom(o.room, this.s.player));
      if (k >= 0) this.seal(fork, k);
    }
  }

  private seal(fork: Fork, chosen: number) {
    const s = this.s, p = s.player;
    fork.chosen = chosen;
    this.flow = null;
    // No se puede rebobinar al otro lado de una puerta que ya se ha cerrado.
    p.history = [this.moment()];
    const reach = this.reachableTiles();
    const tileAt = (i: number) => mid({ x: i % s.w, y: Math.floor(i / s.w) });
    for (const [k, door] of fork.options.entries()) {
      if (k === chosen) continue;
      // Lo que había dentro se pierde: así ni el escáner ni el mapa señalan algo que ya no se puede coger.
      const outside = (o: Pos) => !inRoom(door.room, o);
      s.chests = s.chests!.filter(outside); s.loot = s.loot!.filter(outside); s.items = s.items.filter(outside);
      if (s.shop && !outside(s.shop)) s.shop = null;
      const gates = door.gates.map(tileAt);
      // Nadie se queda encerrado ni metido en la compuerta: quien estuviera allí sale por el lado de la entrada.
      const exit = [...reach].map(tileAt).sort((a, b) => dist(a, gates[0]) - dist(b, gates[0]))[0];
      for (const e of s.enemies) {
        if (this.fits(e.x, e.y, this.radius(e)) && reach.has(this.idx(e))) continue;
        Object.assign(e, reach.has(this.idx(e)) ? tileAt(this.idx(e)) : exit);
        e.act = null; e.kx = 0; e.ky = 0;
      }
      this.show('seal', gates[0], { targets: gates, id: door.kind });
      this.log(this.theme.text.sealed(this.theme.ui.rooms[door.kind]));
    }
    this.events.push('seal');
    const mine = fork.options[chosen];
    if (mine.kind === 'incident' && !mine.done) this.openIncident(fork, mine);
    else if (mine.kind === 'event' && !mine.done) this.log(this.theme.text.eventSeen);
    else if (mine.kind === 'pipeline' && !mine.done) this.log(this.theme.text.pipelineSeen);
    else if (mine.kind === 'coffee') this.log(this.theme.text.coffeeSeen);
  }

  /**
   * La sala se cierra contigo dentro y aparecen una élite y su escolta, avisando antes de estar del todo.
   * Las compuertas están junto a las salas comunes, a varias casillas: al cerrarse nunca pillan a quien entra.
   */
  private openIncident(fork: Fork, door: Door) {
    const s = this.s, p = s.player, r = door.room;
    fork.locked = true;
    this.flow = null;
    p.history = [this.moment()];
    // Quien estuviera justo en una compuerta se aparta a una casilla libre de al lado.
    for (const e of s.enemies) {
      if (this.fits(e.x, e.y, this.radius(e))) continue;
      const gate = door.gates.map(i => mid({ x: i % s.w, y: Math.floor(i / s.w) })).sort((a, b) => dist(e, a) - dist(e, b))[0];
      const out = [{ x: gate.x - 1, y: gate.y }, { x: gate.x + 1, y: gate.y }, { x: gate.x, y: gate.y - 1 }, { x: gate.x, y: gate.y + 1 }]
        .filter(o => this.fits(o.x, o.y, this.radius(e))).sort((a, b) => dist(e, a) - dist(e, b))[0];
      if (out) { Object.assign(e, out); e.act = null; e.kx = 0; e.ky = 0; }
    }

    // Sin emboscadores (no engañan a nadie apareciendo así) ni parejas.
    const pool = this.floorDef!.pool.filter(id => { const d = this.theme.enemies.find(x => x.id === id)!; return d.behaviour !== 'ambush' && !d.link && !d.botnet && !d.scaler; });
    const spots = this.arrivals(r);
    const count = 1 + INCIDENT_ESCORT + (s.floor >= 3 ? 1 : 0), born: Pos[] = [];
    for (let n = 0; n < count && spots.length; n++) {
      const at = spots.splice(int(s, 0, spots.length - 1), 1)[0];
      const e = this.spawn(pick(s, pool), at);
      Object.assign(e, { incident: true, awake: true, born: INCIDENT_WARN });
      born.push(at);
      if (n) continue;
      const d = this.enemyDef(e);
      this.promote(e, pick(s, this.theme.elites.map(x => x.id).filter(k => (k !== 'persist' || d.behaviour !== 'spreader') && (k !== 'replica' || !(d.revive || d.link)))));
      this.announce(e);
    }
    this.show('incident', mid(center(r)), { text: this.theme.ui.incidentShout, targets: door.gates.map(i => mid({ x: i % s.w, y: Math.floor(i / s.w) })) });
    this.log(this.theme.text.incidentOpen);
    this.events.push('incident');
  }

  /** Las casillas de una sala donde puede aparecer alguien sin echársete encima. */
  private arrivals(r: Door['room']): Pos[] {
    const p = this.s.player, tiles: Pos[] = [];
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) tiles.push({ x: x + 0.5, y: y + 0.5 });
    const far = tiles.filter(t => dist(t, p) >= INCIDENT_GAP);
    return far.length >= 8 ? far : tiles.sort((a, b) => dist(b, p) - dist(a, p)).slice(0, 8);
  }

  /**
   * Acepta lo que ofrece la terminal. Las cifras y las probabilidades se enseñan antes (`eventTerms`) y el
   * azar sale de la semilla. Dejarlo es no llamar aquí: la terminal sigue como estaba.
   */
  useTerminal(): boolean {
    const s = this.s, p = s.player;
    if (s.status !== 'playing' || this.choosing) return false;
    const terminal = this.terminal;
    if (!terminal || !this.nearTerminal) return this.deny(this.theme.text.noTerminal);
    const { def, door } = terminal, why = this.eventBlocked(def.id);
    if (why) return this.deny(why);
    if (def.id === 'pipeline') return this.startStage(door);
    const terms = this.eventTerms(def.id), bad = terms.risk > 0 && random(s) < terms.risk;
    const spawned: Pos[] = [];
    const arrive = (ids: string[]) => {
      const spots = this.arrivals(door.room);
      for (const id of ids) {
        if (!spots.length) break;
        const at = spots.splice(int(s, 0, spots.length - 1), 1)[0];
        Object.assign(this.spawn(id, at), { awake: true, born: INCIDENT_WARN });
        spawned.push(at);
      }
    };
    const piece = () => s.loot!.push({ x: p.x, y: p.y, gear: rollGear(this.theme, s, this.cls, USB_LUCK) });
    switch (def.id) {
      case 'script': if (bad) arrive(Array(SCRIPT_ZOMBIES).fill(this.act!.eventFoes.script)); else s.coins = (s.coins ?? 0) + terms.coins; break;
      case 'backup': p.hp = p.maxHp; s.coins = 0; break;
      case 'port': p.hp -= terms.cost; s.offer = offerPatches(this.theme, s); break;
      case 'disk': s.shards! += terms.shards; s.extraElites = (s.extraElites ?? 0) + 1; break;
      case 'usb': piece(); if (bad) arrive([this.act!.eventFoes.usb]); break;
      case 'secret': s.coins = (s.coins ?? 0) + terms.coins; if (bad) arrive([this.act!.eventFoes.secret ?? 'waf']); break;
      case 'migration': this.migrate(); break;
      case 'rmrf': this.dropLastPatch(); s.offer = offerPatches(this.theme, s); break;
      case 'playbook': p.hp -= terms.cost; s.alert = Math.max(0, (s.alert ?? 0) - PLAYBOOK_DROP); break;
      case 'ventilador': p.hp -= terms.cost; s.heat = Math.max(0, (s.heat ?? 0) - VENT_DROP); break;
    }
    if (def.id !== 'playbook') this.noise(ALERT_TERMINAL);
    door.done = true;
    const outcome = bad ? def.lost ?? def.won(terms) : def.won(terms);
    this.log(outcome);
    this.show('hack', terminal, { id: bad ? 'bad' : 'good', text: bad ? this.theme.ui.terminal.bad : this.theme.ui.terminal.good, targets: spawned.length ? spawned : [{ x: p.x, y: p.y }] });
    this.events.push(bad ? 'hackbad' : 'hack');
    return true;
  }

  /** Migración a medias: la pieza equipada de más calidad (la primera si empatan). Es la que se cambia. */
  private migrationTarget(): { gear: Gear; where: 'weapon' | 'armor' | number } | null {
    const g = this.gear, all: { gear: Gear; where: 'weapon' | 'armor' | number }[] = [{ gear: g.weapon, where: 'weapon' }];
    if (g.armor) all.push({ gear: g.armor, where: 'armor' });
    g.modules.forEach((m, i) => { if (m) all.push({ gear: m, where: i }); });
    return all.reduce((a, b) => (b.gear.rarity > a.gear.rarity ? b : a));
  }
  private migrate() {
    const s = this.s, target = this.migrationTarget()!, old = target.gear, gear = this.gear;
    let next = rollGear(this.theme, s, this.cls, MIGRATION_LUCK, old.slot);
    for (let n = 0; n < 8 && next.base === old.base && next.effect === old.effect && next.rarity === old.rarity; n++) next = rollGear(this.theme, s, this.cls, MIGRATION_LUCK, old.slot);
    if (target.where === 'weapon') gear.weapon = next; else if (target.where === 'armor') gear.armor = next; else gear.modules[target.where] = next;
    this.log(this.theme.text.wears(this.gearName(next)));
    this.events.push('equip');
  }
  /** rm -rf: se pierde el último parche (el que acabas de ver) y se deshace lo que daba. */
  private dropLastPatch() {
    const p = this.s.player, id = p.patches!.pop();
    if (!id) return;
    const kind = this.patchDef(id).kind;
    if (kind === 'vigor') { p.maxHp = Math.max(1, p.maxHp - PATCHES.vigor); p.hp = Math.min(p.hp, p.maxHp); }
    if (kind === 'energy') { p.maxCpu = Math.max(1, p.maxCpu - PATCHES.energy); p.cpu = Math.min(p.cpu, p.maxCpu); }
  }

  /** Pipeline: lanza la oleada que toca. La sala se cierra hasta acabar con todos. */
  private startStage(door: Door): boolean {
    const s = this.s, r = door.room, stage = door.wave ?? 0, fork = forksOf(s).find(f => f.options.includes(door))!;
    fork.locked = true; door.running = true;
    this.flow = null;
    s.player.history = [this.moment()];
    const pool = this.floorDef!.pool.filter(id => { const d = this.theme.enemies.find(x => x.id === id)!; return d.behaviour !== 'ambush' && !d.link && !d.botnet && !d.scaler; });
    const spots = this.arrivals(r), count = PIPELINE_FOES[stage] + (s.floor >= 3 ? 1 : 0), born: Pos[] = [];
    for (let n = 0; n < count && spots.length; n++) {
      const at = spots.splice(int(s, 0, spots.length - 1), 1)[0];
      const e = this.spawn(pick(s, pool), at);
      Object.assign(e, { incident: true, awake: true, born: INCIDENT_WARN });
      born.push(at);
      // El deploy trae además una élite.
      if (stage === 2 && n === 0) {
        const d = this.enemyDef(e);
        this.promote(e, pick(s, this.theme.elites.map(x => x.id).filter(k => (k !== 'persist' || d.behaviour !== 'spreader') && (k !== 'replica' || !(d.revive || d.link)))));
        this.announce(e);
      }
    }
    this.show('incident', mid(center(r)), { text: this.theme.ui.pipelineShout[stage], targets: door.gates.map(i => mid({ x: i % s.w, y: Math.floor(i / s.w) })) });
    this.log(this.theme.ui.pipelineShout[stage]);
    this.events.push('incident');
    return true;
  }
  /** Pipeline: oleada superada. Premio al momento y las persianas se levantan; tras la tercera ya no hay más. */
  private passStage(door: Door) {
    const s = this.s, p = s.player, stage = door.wave ?? 0;
    door.running = false; door.wave = stage + 1;
    if (s.mode === 'campaign') (s.tally ??= { chests: 0, stages: 0 }).stages++;
    if (door.wave >= 3) door.done = true;
    if (stage === 0) s.coins = (s.coins ?? 0) + this.eventTerms('pipeline').coins;
    else s.loot!.push({ x: p.x, y: p.y, gear: rollGear(this.theme, s, this.cls, 0, undefined, PIPELINE_RARITY[stage]) });
    this.show('resolved', p, { text: this.theme.ui.pipelineDone[stage], targets: door.gates.map(i => mid({ x: i % s.w, y: Math.floor(i / s.w) })) });
    this.log(this.theme.ui.pipelineDone[stage]);
    this.events.push('resolved');
  }

  /** No queda nadie del incidente: las persianas se levantan. */
  private resolve(fork: Fork) {
    const s = this.s, door = fork.options[fork.chosen!];
    fork.locked = false;
    this.flow = null;
    if (door.kind === 'pipeline') return this.passStage(door);
    door.done = true;
    this.show('resolved', s.player, { text: this.theme.ui.resolvedShout, targets: door.gates.map(i => mid({ x: i % s.w, y: Math.floor(i / s.w) })) });
    this.log(this.theme.text.incidentClosed);
    this.events.push('resolved');
  }

  /** En la sala del café se elige una sola vez: recuperar integridad o leer la documentación y añadir un parche. */
  takeBreak(choice: 'drink' | 'read'): boolean {
    const s = this.s, p = s.player;
    if (s.status !== 'playing' || this.choosing) return false;
    const coffee = this.coffee;
    if (!coffee || !this.nearCoffee) return this.deny(this.theme.text.noCoffee);
    if (choice === 'drink') {
      if (p.hp >= p.maxHp) return this.deny(this.theme.ui.coffee.full);
      const healed = Math.min(p.maxHp - p.hp, this.coffeeHeal);
      p.hp += healed;
      this.log(this.theme.text.coffeeDrunk(healed));
      this.show('rest', coffee, { value: healed, targets: [{ x: p.x, y: p.y }] });
    } else {
      const offer = offerPatches(this.theme, s);
      if (!offer.length) return this.deny(this.theme.ui.coffee.nothingNew);
      s.offer = offer;
      this.log(this.theme.text.docsRead);
    }
    coffee.door.done = true;
    this.events.push('rest');
    return true;
  }

  /** Las casillas a las que se puede ir andando desde donde estás. */
  private reachableTiles(): Set<number> {
    const s = this.s, start = this.idx(s.player), seen = new Set([start]), todo = [start];
    while (todo.length) {
      const i = todo.pop()!;
      for (const n of [i - 1, i + 1, i - s.w, i + s.w]) if (!seen.has(n) && s.tiles[n] === FLOOR && !isShut(s, n)) { seen.add(n); todo.push(n); }
    }
    return seen;
  }

  /** Uno en el segundo piso y uno o dos en los siguientes, cada uno distinto. */
  private placeElites() {
    const s = this.s, floor = this.floorDef;
    if (floor ? !floor.elites[1] : s.floor < ELITE_FROM_FLOOR) return;
    const [min, max] = floor ? floor.elites : s.floor === ELITE_FROM_FLOOR ? [1, 1] : [1, 2];
    // Lo que se aceptó en una terminal se paga al llegar.
    const count = (max > min && random(s) < 0.5 ? max : min) + (s.extraElites ?? 0);
    delete s.extraElites;
    // El emboscador no puede: un nombre encima delataría el disfraz.
    const pool = s.enemies.filter(e => !['boss', 'ambush'].includes(this.enemyDef(e).behaviour));
    const kinds = this.theme.elites.map(d => d.id);
    for (let i = 0; i < count && pool.length && kinds.length; i++) {
      const e = pool.splice(int(s, 0, pool.length - 1), 1)[0];
      // A quien ya infecta el suelo no le aporta nada ser persistente.
      // Y partir en dos a quien ya revive o va en pareja solo alarga la pelea.
      const d = this.enemyDef(e);
      const fits = kinds.filter(k => (k !== 'persist' || d.behaviour !== 'spreader') && (k !== 'replica' || !(d.revive || d.link)));
      if (!fits.length) continue;
      const kind = pick(s, fits);
      kinds.splice(kinds.indexOf(kind), 1);
      this.promote(e, kind);
    }
  }

  /** Convierte a un enemigo en élite. */
  promote(e: Enemy, kind: EliteKind) {
    e.elite = kind;
    e.hp = e.maxHp = Math.round(e.maxHp * ELITE_HP);
    if (kind === 'cipher') e.guard = Math.round(e.maxHp * CIPHER_GUARD);
  }

  /** La primera vez que un élite te ve (o le das) se presenta y explica su truco. */
  private announce(e: Enemy) {
    const elite = this.eliteDef(e);
    if (!elite) return;
    this.log(this.theme.text.eliteSeen(this.enemyName(e), elite.desc));
    this.show('elite', e, { id: elite.id, text: elite.name });
    this.events.push('elite');
  }

  /** El Replicado cae y de él salen dos copias, una a cada lado. */
  private split(e: Enemy) {
    const p = this.s.player, away = unit(e.x - p.x, e.y - p.y), side = away.x || away.y ? { x: -away.y, y: away.x } : { x: 0, y: 1 };
    const hp = Math.max(1, Math.round((e.maxHp / ELITE_HP) * COPY_HP));
    const born: Pos[] = [];
    for (const k of [1, -1]) {
      const at = { x: e.x + side.x * 0.6 * k, y: e.y + side.y * 0.6 * k };
      const spot = this.fits(at.x, at.y, ENEMY_R) && this.clearPath(e, at) ? at : { x: e.x, y: e.y };
      this.s.enemies.push({ uid: this.s.nextUid++, def: e.def, x: spot.x, y: spot.y, hp, maxHp: hp, awake: true, cooldown: 0.8, special: 4,
        stun: 0, flash: 0, kx: 0, ky: 0, copy: true, born: COPY_BORN, ...(e.incident ? { incident: true } : {}) });
      born.push(spot);
    }
    this.show('split', e, { id: e.def, targets: born });
    this.events.push('split');
  }

  /** Pone un enemigo de un piso de acto; si va en pareja, los dos. Devuelve cuántos ha puesto. */
  private populate(id: string, p: Pos): number {
    this.spawn(id, p);
    const def = this.theme.enemies.find(d => d.id === id)!;
    if (def.botnet) {
      // Un grupo entero, pegado: así su descarga se ve desde la primera sala.
      const first = this.s.enemies[this.s.enemies.length - 1];
      for (let i = 1; i < def.botnet.pack; i++) this.spawn(id, this.beside(first, i));
      return def.botnet.pack;
    }
    if (!def.link) return 1;
    const a = this.s.enemies[this.s.enemies.length - 1];
    this.spawn(id, this.beside(a));
    const b = this.s.enemies[this.s.enemies.length - 1];
    a.link = b.uid; b.link = a.uid;
    return 2;
  }
  /** Un hueco cercano a la vista de `at`, para el segundo de una pareja. */
  private beside(at: Pos, skip = 0): Pos {
    const spots = [[2, 0], [-2, 0], [0, 2], [0, -2], [1, 1], [-1, -1], [1, 0], [0, 1], [-1, 0], [0, -1]];
    for (const [dx, dy] of [...spots.slice(skip % spots.length), ...spots.slice(0, skip % spots.length)]) {
      const p = { x: at.x + dx, y: at.y + dy };
      if (this.fits(p.x, p.y, ENEMY_R) && this.clearPath(at, p)) return p;
    }
    return { x: at.x, y: at.y };
  }

  spawn(id: string, p: Pos) {
    const d = this.theme.enemies.find(e => e.id === id)!;
    const boss = d.behaviour === 'boss', deeper = this.s.floor - 1;
    // Compensa los parches y el equipo: cuanto más hondo, más aguantan. El piso 1 no cambia.
    const hp = Math.round((boss ? d.hp : Math.round(d.hp * 1.5) + deeper * 3) * (1 + deeper * (boss ? BOSS_HP : FLOOR_HP)));
    const e: Enemy = { uid: this.s.nextUid++, def: id, x: p.x, y: p.y, hp, maxHp: hp, awake: false, cooldown: 1, special: 4, stun: 0, flash: 0, kx: 0, ky: 0 };
    if (d.legacy || d.orch) e.boss = newLegacy(legacyArea(p));
    if (d.orch) e.orch = newOrch();
    this.s.enemies.push(e);
    return e;
  }

  /** Avanza un tick. Los eventos se acumulan hasta que la interfaz los vacía. */
  step(input: Input = IDLE) {
    const s = this.s, p = s.player;
    if (s.status !== 'playing' || this.choosing) return;
    s.ticks++;
    if (s.mode === 'waves') waves.step(this);
    p.boost = Math.max(0, (p.boost ?? 0) - DT);
    p.attackCd = Math.max(0, p.attackCd - DT);
    p.skillCd = Math.max(0, p.skillCd - DT);
    p.invuln = Math.max(0, p.invuln - DT);
    p.hazardCd = Math.max(0, p.hazardCd - DT);
    if (p.shieldTurns > 0) { p.shieldTurns = Math.max(0, p.shieldTurns - DT); if (!p.shieldTurns) p.shield = 0; }
    if (s.ticks % (TICK_RATE * 2) === 0 && p.cpu < p.maxCpu) p.cpu++;

    const move = unit(input.mx, input.my);
    this.dodge(!!input.dodge, move);
    if (!this.dashing && (move.x || move.y)) {
      // Levantar un golpe pesado frena.
      const w = this.weapon, heavy = w.kind === 'slam' && !!p.swing && p.swing.age < swingTime(w);
      const v = this.cls.speed * DT * (heavy ? 0.45 : 1) * ((this.s.throttle ?? 0) > 0 ? THROTTLE_SPEED : 1);
      this.slide(p, move.x * v, move.y * v, PLAYER_R);
      p.dirX = move.x; p.dirY = move.y;
    }
    this.track.push({ x: p.x, y: p.y });
    if (this.track.length > TRACK_MAX) this.track.shift();
    const aim = input.aim ? unit(input.aim.x, input.aim.y) : null;
    if (!this.dashing) {
      if (aim && (aim.x || aim.y)) { p.dirX = aim.x; p.dirY = aim.y; }
      if (input.attack || aim) this.attack(aim);
    }
    this.updateRoutes();
    legacyPush(this);
    this.updateSwing();
    if (s.ticks % MOMENT_TICKS === 0) {
      const history = (p.history ??= []);
      history.push(this.moment());
      history.splice(0, history.length - (REWIND_TIME * TICK_RATE) / MOMENT_TICKS);
    }
    this.updateWave();
    this.updatePulses();

    this.openChests();
    this.pickup();
    if (this.onStairs && s.ticks % 20 === 0) this.log(this.theme.text.stairsFound);
    if (this.nearShop && s.ticks % 20 === 0) this.log(this.theme.text.shopFound);

    this.updateProjectiles();
    for (const e of [...s.enemies]) this.updateEnemy(e);
    legacyPush(this);
    this.updateLobs();
    this.updateAlert();
    this.updateHeat();
    this.updateCables();
    updateCoverage(this);
    this.updateShove();
    updateBotnets(this);
    updateLanes(this);
    this.updateFirewall();
    if (s.ticks % (TICK_RATE * 3) === 0) this.spreadHazard();
    if (s.status === 'playing' && !this.dashing && s.hazard[this.idx(p)] && !p.hazardCd) {
      p.hazardCd = 0.8; this.hurt(HAZARD_DAMAGE, this.theme.words.hazard, true);
    }
    if (s.ticks % 6 === 0) reveal(s);
  }

  hurtRadius(e: Enemy) { const d = this.enemyDef(e); return d.behaviour === 'boss' ? d.legacy?.hurt ?? d.orch?.hurt ?? BOSS_HURT_R : d.size?.hurt ?? HURT_R * this.scale(e); }
  /** El cuerpo más grande que puede haber a tiro: para no dejar fuera a un jefe enorme al apuntar. */
  private get widest() { return this.s.enemies.reduce((w, e) => (e.boss ? Math.max(w, this.hurtRadius(e)) : w), BOSS_HURT_R); }

  /** ¿Se puede ir en línea recta de a hasta b sin cruzar una pared? Una esquina exacta exige las dos casillas libres. */
  clearPath(a: Pos, b: Pos): boolean {
    let x = Math.floor(a.x), y = Math.floor(a.y);
    const dx = b.x - a.x, dy = b.y - a.y, sx = Math.sign(dx), sy = Math.sign(dy);
    const stepX = Math.abs(1 / dx), stepY = Math.abs(1 / dy);
    let tx = dx ? (dx > 0 ? x + 1 - a.x : a.x - x) * stepX : Infinity;
    let ty = dy ? (dy > 0 ? y + 1 - a.y : a.y - y) * stepY : Infinity;
    while (Math.min(tx, ty) <= 1) {
      if (Math.abs(tx - ty) < 1e-9) {
        if (!this.isFloor(x + sx, y) || !this.isFloor(x, y + sy)) return false;
        x += sx; y += sy; tx += stepX; ty += stepY;
      } else if (tx < ty) { x += sx; tx += stepX; } else { y += sy; ty += stepY; }
      if (!this.isFloor(x, y)) return false;
    }
    return true;
  }

  /** Enemigos a tiro y sin paredes por medio, del más cercano al más lejano. */
  targets(range: number): Enemy[] {
    const p = this.s.player;
    return this.s.enemies.filter(e => !this.ghost(e) && dist(p, e) <= range && lineOfSight(this.s, p, e))
      .sort((a, b) => dist(p, a) - dist(p, b) || a.hp - b.hp);
  }

  private autoAim(range: number): Pos {
    const t = this.targets(range)[0], p = this.s.player;
    return t ? unit(t.x - p.x, t.y - p.y) : { x: p.dirX, y: p.dirY };
  }

  /** Impulso corto hacia donde te mueves (o hacia donde miras). Durante un momento nada te toca. */
  private dodge(pressed: boolean, move: Pos) {
    const p = this.s.player;
    p.dashCd = Math.max(0, (p.dashCd ?? 0) - DT);
    p.dashBuffer = pressed ? DODGE_BUFFER : Math.max(0, (p.dashBuffer ?? 0) - DT);
    if (p.dashBuffer && !p.dashCd && !this.dashing) {
      const dir = move.x || move.y ? move : unit(p.dirX, p.dirY);
      p.dash = { x: dir.x, y: dir.y, age: 0, from: { x: p.x, y: p.y }, hits: [] };
      p.dashCd = this.dodgeCooldown; p.dashBuffer = 0;
      if (this.patch('relay')) p.relay = true;
      p.dirX = dir.x; p.dirY = dir.y;
      // Un golpe pesado que aún no ha caído se cancela.
      const w = this.weapon;
      if (w.kind === 'slam' && p.swing && p.swing.age < w.windup) p.swing.age = SWING_DONE;
      this.events.push('dodge');
      this.show('dodge', p, { angle: Math.atan2(dir.y, dir.x) });
    }
    const d = p.dash;
    if (!d || d.age >= DODGE_SAFE) return;
    if (d.age < DODGE_TIME - 1e-9) {
      // El último tramo puede ser más corto: se recorre exactamente DODGE_DIST.
      const v = (DODGE_DIST / DODGE_TIME) * Math.min(DT, DODGE_TIME - d.age);
      const before = { x: p.x, y: p.y };
      this.slide(p, d.x * v, d.y * v, PLAYER_R);
      this.dashStrike(before);
    }
    d.age += DT;
  }

  /** Hiere lo que toca la estela de la esquiva, una vez por esquiva. */
  private dashStrike(before: Pos) {
    const level = this.effect('dashstrike'), p = this.s.player, d = p.dash!;
    if (level < 0) return;
    for (const e of [...this.s.enemies]) {
      if (d.hits?.includes(e.uid)) continue;
      const at = touchSegment(before, p, EFFECTS.dashstrike.width, e, this.hurtRadius(e));
      if (!at || !this.clearPath(p, at)) continue;
      (d.hits ??= []).push(e.uid);
      this.damage(e, Math.round(this.attackPower * EFFECTS.dashstrike.part[level]), false, { x: d.x, y: d.y }, 6, 0.12);
    }
  }

  /** Algo te habría dado y la esquiva lo ha evitado: se avisa una vez por esquiva. */
  private evaded() {
    const d = this.s.player.dash;
    if (!d || d.saved) return;
    d.saved = true;
    if (this.effect('failover') >= 0) this.s.player.boost = EFFECTS.failover.time;
    this.events.push('evade');
    this.show('evade', this.s.player);
  }

  /** Hasta dónde llega el arma cuerpo a cuerpo desde el jugador. */
  private reachOf(w: WeaponDef) { return w.kind === 'slam' ? w.offset + w.radius : w.kind === 'shot' ? w.range : w.reach; }

  /** Cuerpo a cuerpo: mira al cuerpo más cercano que se pueda alcanzar sin cruzar paredes. */
  private meleeAim(reach: number): Pos {
    const p = this.s.player, gap = (e: Enemy) => dist(p, e) - this.hurtRadius(e);
    const t = this.targets(reach + this.widest + 0.2).filter(e => this.clearPath(p, e)).sort((a, b) => gap(a) - gap(b) || a.hp - b.hp)[0];
    return t ? unit(t.x - p.x, t.y - p.y) : { x: p.dirX, y: p.dirY };
  }

  shoot(from: Pos, dir: Pos, speed: number, ttl: number, damage: number, friendly: boolean, source: string, pierce = false, extra: Partial<Projectile> = {}) {
    this.s.projectiles.push({ ...extra, uid: this.s.nextUid++, x: from.x, y: from.y, vx: dir.x * speed, vy: dir.y * speed, ttl, damage, friendly, source, pierce, hits: [] });
  }

  /** Con dirección ataca hacia ella; sin dirección apunta solo al enemigo más cercano. */
  private attack(aim: Pos | null) {
    const p = this.s.player, w = this.weapon;
    if (p.attackCd > 0) return;
    const dir = aim ?? (w.kind === 'shot' ? this.autoAim(w.range + 1) : this.meleeAim(this.reachOf(w)));
    p.dirX = dir.x; p.dirY = dir.y;
    p.attackCd = w.cooldown * ((this.s.throttle ?? 0) > 0 ? THROTTLE_ATTACK : 1);
    this.chargeArc();
    const angle = Math.atan2(dir.y, dir.x);
    if (w.kind === 'shot') {
      const damage = Math.max(1, Math.round(this.attackPower * w.power));
      for (let i = 0; i < w.pellets; i++) {
        const a = angle + (w.pellets > 1 ? (i / (w.pellets - 1) - 0.5) * w.spread : 0);
        this.shoot(p, { x: Math.cos(a), y: Math.sin(a) }, w.speed, w.range / w.speed + 0.05, damage, true, w.name, false,
          { r: w.size, knock: w.knock, stun: w.stun, armor: w.armor });
      }
      this.show('muzzle', p, { angle, id: w.id });
      this.events.push(w.pellets > 1 ? 'spread' : 'shoot');
      return;
    }
    const side = p.swing?.side === -1 ? 1 : -1;
    p.swing = { angle, side, age: 0, hits: [] };
    this.show('slash', p, { angle, value: side, id: w.id });
    this.events.push(w.kind === 'thrust' ? 'whip' : w.kind === 'slam' ? 'heavy' : 'swing');
  }

  /** Último punto sin pared en línea recta hacia `angle`, hasta `length` casillas. */
  reachClear(from: Pos, angle: number, length: number): number {
    const at = (d: number) => ({ x: from.x + Math.cos(angle) * d, y: from.y + Math.sin(angle) * d });
    if (this.clearPath(from, at(length))) return length;
    let lo = 0, hi = length;
    for (let i = 0; i < 10; i++) { const m = (lo + hi) / 2; if (this.clearPath(from, at(m))) lo = m; else hi = m; }
    return lo;
  }

  /** El golpe hiere mientras se ve: en cada tick, lo que toque su dibujo, una sola vez por ataque. */
  private updateSwing() {
    const p = this.s.player, sw = p.swing, w = this.weapon;
    if (!sw || w.kind === 'shot' || sw.age >= swingTime(w)) return;
    sw.age += DT;
    if (sw.age >= swingTime(w)) return;
    const push = { x: Math.cos(sw.angle), y: Math.sin(sw.angle) };
    let origin: Pos = p, touch: (e: Enemy) => Pos | null;
    if (w.kind === 'sweep') {
      const { from, to } = swingArc(sw.angle, sw.side, sw.age / w.time);
      touch = e => touchSector(p, from, to, w.reach, e, this.hurtRadius(e));
    } else if (w.kind === 'thrust') {
      const len = this.reachClear(p, sw.angle, thrustLength(w.reach, sw.age / w.time));
      const tip = { x: p.x + push.x * len, y: p.y + push.y * len };
      touch = e => touchSegment(p, tip, w.width, e, this.hurtRadius(e));
    } else {
      if (sw.age < w.windup) return;
      if (!sw.at) {
        // Cae delante de donde estés al terminar de levantarlo; nunca al otro lado de una pared.
        const d = this.reachClear(p, sw.angle, w.offset);
        sw.at = { x: p.x + push.x * d, y: p.y + push.y * d };
        this.events.push('blast');
        this.show('slam', sw.at, { value: w.radius, id: w.id });
      }
      const centre = sw.at, radius = slamRadius(w.radius, (sw.age - w.windup) / w.time);
      origin = centre;
      touch = e => touchCircle(centre, radius, e, this.hurtRadius(e));
    }
    for (const e of [...this.s.enemies]) {
      if (sw.hits.includes(e.uid)) continue;
      const at = touch(e);
      if (!at || !this.clearPath(origin, at)) continue;
      sw.hits.push(e.uid);
      const away = w.kind === 'slam' && dist(origin, e) > 0.05 ? unit(e.x - origin.x, e.y - origin.y) : push;
      this.strike(e, Math.round(this.attackPower * w.power), false, away, w.knock, w.stun);
      if (w.kind === 'slam') this.interrupt(e);
    }
  }

  /** Corta el ataque que un enemigo estaba preparando. Al jefe no se le puede. */
  private interrupt(e: Enemy) {
    const d = this.enemyDef(e);
    if (!e.act || this.anchored(e) || !this.s.enemies.includes(e)) return;
    e.act = null; e.cooldown = Math.max(e.cooldown, 0.5);
    this.show('interrupt', e);
  }

  /** Onda de área: crece desde donde se lanzó y hiere al llegar a cada cuerpo. */
  private updateWave() {
    const w = this.s.wave;
    if (!w) return;
    w.age += DT;
    const radius = waveRadius(Math.min(1, w.age / NOVA_TIME));
    for (const e of [...this.s.enemies]) {
      if (w.hits.includes(e.uid)) continue;
      const at = touchCircle(w, radius, e, this.hurtRadius(e));
      if (!at || !this.clearPath(w, at)) continue;
      w.hits.push(e.uid);
      this.strike(e, w.damage, false, unit(e.x - w.x, e.y - w.y));
    }
    if (w.age >= NOVA_TIME) this.s.wave = null;
  }

  /** Quien toca el anillo de llamas se quema, una y otra vez mientras siga ahí. No empuja ni aturde. */
  private updateFirewall() {
    const p = this.s.player;
    for (const e of [...this.s.enemies]) {
      if (e.burn) e.burn = Math.max(0, e.burn - DT);
      if (e.burn || e.born || !this.firewall || this.s.status !== 'playing') continue;
      const at = touchCircle(p, FIREWALL_R, e, this.hurtRadius(e));
      if (!at || !this.clearPath(p, at)) continue;
      e.burn = BURN_EVERY;
      this.damage(e, Math.max(1, Math.round(this.attackPower * BURN_PART)), true, undefined, 0, 0, 1, false, false, true);
    }
  }

  /** Estallidos de efectos: crecen como se dibujan y hieren al llegar a cada cuerpo, sin atravesar paredes. */
  private updatePulses() {
    for (const q of this.s.pulses!) {
      q.age += DT;
      const radius = slamRadius(q.radius, Math.min(1, q.age / q.time));
      for (const e of [...this.s.enemies]) {
        if (q.hits.includes(e.uid)) continue;
        const at = touchCircle(q, radius, e, this.hurtRadius(e));
        if (!at || !this.clearPath(q, at)) continue;
        q.hits.push(e.uid);
        this.damage(e, q.damage, false, unit(e.x - q.x, e.y - q.y));
      }
    }
    this.s.pulses = this.s.pulses!.filter(q => q.age < q.time);
  }

  private pulse(at: Pos, kind: Pulse['kind'], radius: number, time: number, damage: number, hits: number[] = []) {
    this.s.pulses!.push({ x: at.x, y: at.y, age: 0, time, radius, damage: Math.max(1, damage), kind, hits });
    this.show('burst', at, { value: radius, id: kind });
    if (kind === 'burst') this.events.push('burst');
  }

  /** Cada ataque o habilidad puede soltar una descarga en su primer impacto. */
  private chargeArc() {
    const p = this.s.player, level = this.effect('chain');
    p.arc = (level < 0 ? 0 : EFFECTS.chain.targets[level]) + (p.relay ? PATCHES.relay : 0);
    p.relay = false;
  }

  /** Golpe directo del jugador (arma, proyectil o habilidad): aplica críticos y descargas. */
  private strike(e: Enemy, raw: number, pierce = false, push?: Pos, knock?: number, stun?: number, armor = 1) {
    if (!this.s.enemies.includes(e) || this.ghost(e)) return;
    const p = this.s.player, boost = this.effect('failover');
    let power = raw;
    if (p.boost && boost >= 0) power = Math.round(power * EFFECTS.failover.power[boost]);
    const crits = this.patch('crit'), critical = crits > 0 && random(this.s) < PATCHES.crit * crits;
    if (critical) power = Math.round(power * PATCHES.critPower);
    const jumps = p.arc ?? 0, from = { x: e.x, y: e.y };
    p.arc = 0;
    const open = Math.max(0, 1 - PATCHES.pierce * this.patch('pierce'));
    this.damage(e, power, pierce, push, knock, stun, armor * open, true, critical);
    if (jumps) this.arcFrom(from, e.uid, jumps, Math.max(1, Math.round(power * EFFECTS.chain.part)));
  }

  /** La descarga salta de uno en uno al enemigo más cercano que no tenga una pared en medio. */
  private arcFrom(start: Pos, first: number, jumps: number, damage: number) {
    const done = [first], path: Pos[] = [];
    let from = start;
    for (let i = 0; i < jumps; i++) {
      const next = this.s.enemies.filter(e => !done.includes(e.uid) && !this.ghost(e) && dist(from, e) <= EFFECTS.chain.range && this.clearPath(from, e))
        .sort((a, b) => dist(from, a) - dist(from, b))[0];
      if (!next) break;
      done.push(next.uid);
      from = { x: next.x, y: next.y };
      path.push(from);
      this.damage(next, damage, true);
    }
    if (path.length) { this.show('chain', start, { targets: path }); this.events.push('chain'); }
  }

  private damage(e: Enemy, raw: number, pierce = false, push?: Pos, knock = 5, stun = 0.08, armor = 1, direct = false, critical = false, burnt = false) {
    if (!this.s.enemies.includes(e) || this.ghost(e)) return;
    const d = this.enemyDef(e);
    // A unos restos no les queda defensa.
    let dmg = Math.max(1, raw + int(this.s, -1, 1) - (pierce || e.down !== undefined ? 0 : Math.round(d.def * armor)));
    if (e.boss) dmg = legacyDamage(this, e, dmg);
    if (e.orch) {
      // Mientras queden copias no le entra nada: el golpe rebota y hay que ir a por ellas.
      dmg = orchDamage(this, e, dmg);
      if (!dmg) { this.events.push('guard'); this.show('ward', e, { angle: unitAngle(this.s.player, e) }); return; }
    }
    // El escudo del WAF para los golpes directos que llegan por delante; el resto (llamas, estallidos, descargas) pasa.
    if (direct && shielded(this, e, push ? { x: -push.x, y: -push.y } : unit(this.s.player.x - e.x, this.s.player.y - e.y))) {
      this.events.push('guard'); this.show('ward', e, { angle: e.face });
      return;
    }
    if (!e.awake) this.announce(e);
    e.awake = true; e.flash = 0.12;
    if (push && !this.anchored(e) && e.down === undefined) { e.kx = push.x * knock; e.ky = push.y * knock; e.stun = Math.max(e.stun, stun); }
    const angle = push ? Math.atan2(push.y, push.x) : undefined;
    if (e.guard) {
      // El escudo se lleva el golpe entero: lo que sobra al romperse no pasa.
      e.guard = Math.max(0, e.guard - dmg);
      this.show('damage', e, { value: dmg, id: 'guard' });
      this.show('guard', e, { angle });
      if (burnt) this.events.push('burn');
      this.events.push(e.guard ? 'guard' : 'shatter');
      if (!e.guard) this.show('shatter', e);
      return;
    }
    e.hp -= dmg;
    // Una quemadura tiene su propio sonido y no congela la imagen como un golpe.
    this.events.push(burnt ? 'burn' : 'hit');
    this.show('damage', e, { value: dmg, id: critical ? 'crit' : undefined });
    this.show(burnt ? 'burn' : 'impact', e, { id: d.id, angle });
    if (e.boss) legacyPhase(this, e);
    if (e.hp > 0) return;
    if (d.beacons && !e.risen && this.beaconsLeft()) {
      // Persistencia: con una baliza viva, vuelve una vez. Cortarlas antes es la única forma de acabar con él.
      e.risen = true; e.hp = Math.max(1, Math.round(e.maxHp * d.beacons.revive));
      if (e.boss) { e.boss.shift = 1.4; e.boss.move = null; e.boss.rest = 1.5; }
      this.s.projectiles = this.s.projectiles.filter(q => q.friendly);
      this.show('text', e, { text: 'PERSISTENCIA' }); this.log('El APT se levanta: alguna baliza sigue viva.'); this.events.push('phase');
      return;
    }
    if (d.revive && !e.risen && !e.copy && e.down === undefined) return this.collapse(e);
    this.unlink(e);
    this.show('die', e, { id: d.id });
    this.s.enemies = this.s.enemies.filter(o => o !== e);
    this.s.kills++;
    this.events.push('kill');
    this.log(this.theme.text.killed(this.enemyName(e)));
    if (d.beacon) this.show('text', e, { text: `Baliza cortada (${this.beaconsLeft()} más)` });
    // Las copias no dan experiencia ni botín: así no se pueden cultivar.
    const xp = e.copy ? 0 : d.xp * (e.elite ? ELITE_REWARD : 1);
    this.gainXp(xp);
    this.reward(e, xp);
    // Solo los golpes directos hacen estallar: así un estallido no encadena otro sin fin.
    const burst = this.effect('burst');
    if (direct && (burst >= 0 || (critical && this.patch('cascade')))) {
      const level = Math.max(0, burst);
      this.pulse(e, 'burst', EFFECTS.burst.radius[level], EFFECTS.burst.time, Math.round(this.attackPower * EFFECTS.burst.part), [e.uid]);
    }
    if (e.elite === 'replica') this.split(e);
    if (d.legacy || d.orch) { this.show('shutdown', e, { id: d.id, ...(d.orch ? { targets: orchNodes(e.boss!.area) } : {}) }); this.events.push('shutdown'); }
    if (d.orch) orchGone(this, e);
    if (d.behaviour === 'boss' && this.s.mode !== 'waves') { this.s.shards! += this.act?.bossShards ?? SHARDS_FOR_BOSS; this.s.status = 'won'; this.events.push('win'); }
  }

  /** Se desploma sin morir: quedan los restos, que hay que rematar antes de que se levante. */
  private collapse(e: Enemy) {
    const r = this.enemyDef(e).revive!;
    e.down = r.after; e.hp = Math.max(1, Math.round(e.maxHp * r.remains));
    e.act = null; e.stun = 0; e.kx = 0; e.ky = 0; e.flash = 0;
    this.show('down', e, { id: e.def });
    this.events.push('down');
  }

  /** Al caer uno de una pareja, el cable se suelta y el otro se acelera. */
  private unlink(e: Enemy) {
    const other = e.link === undefined ? undefined : this.s.enemies.find(o => o.uid === e.link);
    if (!other) return;
    delete other.link; delete other.wire; delete other.zapped;
    other.solo = true; other.awake = true;
    this.show('unlink', other, { targets: [{ x: e.x, y: e.y }] });
    this.events.push('unlink');
  }

  /** Los cables que hay tendidos ahora mismo. Las reglas y el dibujo salen de aquí. */
  cables(): Cable[] {
    const out: Cable[] = [];
    for (const a of this.s.enemies) {
      const b = a.link !== undefined && a.link > a.uid ? this.s.enemies.find(o => o.uid === a.link) : undefined;
      const def = this.enemyDef(a).link;
      if (!b || !def || !a.awake) continue;
      const t = (a.wire ?? 0) % (def.rest + def.warn + def.live);
      const [phase, k]: [WirePhase, number] = t < def.rest ? ['rest', t / def.rest]
        : t < def.rest + def.warn ? ['warn', (t - def.rest) / def.warn] : ['live', (t - def.rest - def.warn) / def.live];
      out.push({ a, b, phase, k, connected: this.clearPath(a, b), width: def.width });
    }
    return out;
  }

  private updateCables() {
    const s = this.s;
    for (const a of s.enemies) {
      const other = a.link !== undefined && a.link > a.uid ? s.enemies.find(o => o.uid === a.link) : undefined;
      if (!other) continue;
      // Si se entera uno, se enteran los dos.
      if (a.awake !== other.awake) { const late = a.awake ? other : a; late.awake = true; late.stun = 0.3; this.show('wake', late); }
    }
    for (const c of this.cables()) {
      const before = c.phase;
      c.a.wire = (c.a.wire ?? 0) + DT;
      const now = this.cables().find(o => o.a === c.a)!;
      const near = canSee(s, c.a) || canSee(s, c.b);
      if (now.phase !== before && near && now.connected) {
        if (now.phase === 'warn') this.events.push('warn');
        if (now.phase === 'live') this.events.push('zap');
      }
      if (now.phase !== 'live') { c.a.zapped = false; continue; }
      if (c.a.zapped || !now.connected || s.status !== 'playing' || !touchSegment(c.a, c.b, now.width, s.player, PLAYER_R)) continue;
      if (this.hit(this.enemyPower(this.enemyDef(c.a).atk), this.enemyName(c.a))) {
        c.a.zapped = true;
        this.show('zap', s.player);
      }
    }
  }

  private updateLobs() {
    const s = this.s, p = s.player;
    if (!s.lobs?.length) return;
    const flying: Lob[] = [];
    for (const l of s.lobs) {
      l.age += DT;
      if (l.age < l.time) { flying.push(l); continue; }
      const at = { x: l.tx, y: l.ty };
      this.show('land', at, { value: l.r });
      this.events.push('land');
      // Cae desde arriba: las llamas no lo paran.
      if (s.status === 'playing' && touchCircle(at, l.r, p, PLAYER_R) && this.clearPath(at, p)) { if (this.hit(l.damage, l.source) && l.heat) this.warm(l.heat); }
    }
    s.lobs = flying;
  }

  /** Un tamaño más: más vida, más golpe y un cuerpo más grande. */
  private swell(e: Enemy) {
    const g = this.enemyDef(e).grow!, size = e.size ?? 0;
    const extra = Math.round((e.maxHp / (1 + g.hp * size)) * g.hp);
    e.size = size + 1; e.maxHp += extra; e.hp += extra; e.growth = 0;
    // Al ensancharse junto a una pared se aparta de ella, para no quedarse enganchado.
    const r = this.radius(e);
    for (const axis of ['x', 'y'] as const) {
      const at = (v: number) => (axis === 'x' ? this.isFloor(v, e.y) : this.isFloor(e.x, v));
      if (!at(e[axis] - r)) e[axis] = Math.floor(e[axis]) + r;
      else if (!at(e[axis] + r)) e[axis] = Math.floor(e[axis]) + 1 - r - 1e-6;
    }
    this.show('grow', e, { value: e.size, id: e.def });
    this.events.push('grow');
  }

  /** Lo que ganas al eliminar a un enemigo. */
  private reward(e: Enemy, xp: number) {
    const s = this.s, p = s.player, coins = e.copy ? 0 : Math.max(1, Math.round(xp / 3));
    s.coins! += coins + (e.loot ?? 0);
    if (coins + (e.loot ?? 0)) this.show('coins', e, { value: coins + (e.loot ?? 0) });
    const leech = this.effect('leech'), siphon = this.effect('siphon');
    const heal = (leech < 0 ? 0 : EFFECTS.leech.heal[leech]) + PATCHES.vampire * this.patch('vampire');
    if (heal && p.hp > 0) p.hp = Math.min(p.maxHp, p.hp + heal);
    if (siphon >= 0) p.cpu = Math.min(p.maxCpu, p.cpu + EFFECTS.siphon.energy[siphon]);
    if (e.elite) {
      // Pieza rara o épica asegurada, y commits.
      s.loot!.push({ x: e.x, y: e.y, gear: rollGear(this.theme, s, this.cls, 12, undefined, 1) });
      s.shards! += ELITE_SHARDS;
      this.log(this.theme.text.eliteDown(this.enemyName(e), ELITE_SHARDS));
      this.show('spoils', e, { value: ELITE_SHARDS, id: e.elite });
    } else if (!e.copy && random(s) < DROP_CHANCE && this.isFloor(e.x, e.y)) s.loot!.push({ x: e.x, y: e.y, gear: rollGear(this.theme, s, this.cls) });
  }

  private openChests() {
    const s = this.s;
    for (const c of s.chests!) {
      if (c.open || dist(s.player, c) > CHEST_REACH) continue;
      c.open = true;
      if (s.mode === 'campaign') (s.tally ??= { chests: 0, stages: 0 }).chests++;
      const coins = int(s, 6, 10) + s.floor * 2;
      s.coins! += coins;
      s.loot!.push({ x: c.x, y: c.y, gear: rollGear(this.theme, s, this.cls, 12, undefined, c.rare ? 1 : 0) });
      this.log(this.theme.text.chest(coins));
      this.show('chest', c, { value: coins });
      this.events.push('chest');
      this.noise(ALERT_CHEST);
    }
  }

  private gainXp(n: number) {
    const p = this.s.player;
    p.xp += n;
    while (p.xp >= this.xpNeeded) {
      p.xp -= this.xpNeeded; p.level++;
      p.maxHp += 4; p.maxCpu += 1; p.atk += 1; if (p.level % 3 === 0) p.def += 1;
      p.hp = Math.min(p.maxHp, p.hp + 10);
      this.log(this.theme.text.levelUp(p.level));
      this.events.push('levelup');
      this.show('levelup', p);
    }
  }

  private pickup() {
    const p = this.s.player;
    for (let i = this.s.items.length - 1; i >= 0; i--) {
      if (dist(p, this.s.items[i]) > 0.6) continue;
      const d = this.itemDef(this.s.items[i].def);
      if (d.kind === 'armor' || d.kind === 'weapon') {
        // Piezas sueltas de partidas anteriores: pasan a ser equipo normal.
        const gear: Gear = d.kind === 'armor' ? { uid: this.s.nextUid, slot: 'armor', base: d.id, rarity: 0, bonus: 0 }
          : { uid: this.s.nextUid, slot: 'weapon', base: this.gear.weapon.base, rarity: 0, bonus: d.power };
        if (!this.collect(gear)) continue;
        this.s.nextUid++;
      } else {
        if (!hasRoom(p.inventory, d.id)) { this.log(this.theme.text.inventoryFull); continue; }
        this.stow(d.id);
        this.log(this.theme.text.picked(d.name));
        this.show('text', p, { text: d.name });
        this.events.push('pickup');
      }
      this.s.items.splice(i, 1);
    }
    for (let i = this.s.loot!.length - 1; i >= 0; i--) {
      const drop = this.s.loot![i];
      if (dist(p, drop) <= 0.6 && this.collect(drop.gear)) this.s.loot!.splice(i, 1);
    }
  }

  /** Mete un consumible junto a los iguales, para que las pilas no cambien de sitio. */
  private stow(id: string) {
    const inv = this.s.player.inventory, last = inv.lastIndexOf(id);
    inv.splice(last < 0 ? inv.length : last + 1, 0, id);
  }

  /**
   * Recoge una pieza: se pone sola si ese hueco está vacío; si no, va a la mochila. Nunca sustituye nada
   * por su cuenta. Si no cabe, se queda donde está.
   */
  private collect(g: Gear): boolean {
    const gear = this.gear, name = this.gearName(g);
    const free = g.slot === 'module' ? gear.modules.findIndex((m, i) => !m && i < MODULE_SLOTS) : g.slot === 'armor' && !gear.armor ? 0 : -1;
    // Dos módulos iguales no suman: el repetido va a la mochila.
    const repeated = g.slot === 'module' && gear.modules.some(m => m?.effect === g.effect);
    if (free >= 0 && !repeated) {
      if (g.slot === 'module') gear.modules[free] = g; else gear.armor = g;
      this.mirror();
      this.log(this.theme.text.wears(name));
    } else if (this.bag.length < BAG) {
      this.bag.push(g);
      this.log(this.theme.text.stored(name));
    } else { this.log(this.theme.text.bagFull); return false; }
    this.show('text', this.s.player, { text: name, value: g.rarity, id: 'gear' });
    this.events.push('pickup');
    return true;
  }

  /** Se pone una pieza de la mochila. La que llevabas pasa a ocupar su sitio. */
  equip(index: number, moduleSlot?: number): boolean {
    const g = this.bag[index], gear = this.gear;
    if (!g || this.s.status !== 'playing') return false;
    let old: Gear | null;
    if (g.slot === 'weapon') {
      old = gear.weapon; gear.weapon = g;
      // Cambiar de arma corta el golpe en curso y no sirve para saltarse la espera.
      if (this.s.player.swing) this.s.player.swing.age = SWING_DONE;
    } else if (g.slot === 'armor') { old = gear.armor; gear.armor = g; }
    else {
      const twin = gear.modules.findIndex(m => m?.effect === g.effect), empty = gear.modules.findIndex(m => !m);
      const at = twin >= 0 ? twin : moduleSlot ?? Math.max(0, empty);
      if (at < 0 || at >= MODULE_SLOTS) return false;
      old = gear.modules[at]; gear.modules[at] = g;
    }
    if (old) this.bag[index] = old; else this.bag.splice(index, 1);
    this.mirror();
    if (g.slot === 'weapon') this.s.player.attackCd = Math.max(this.s.player.attackCd, this.weapon.cooldown);
    this.log(this.theme.text.wears(this.gearName(g)));
    this.events.push('equip');
    return true;
  }

  /** Guarda en la mochila la armadura o un módulo. El arma siempre va puesta. */
  unequip(slot: 'armor' | number): boolean {
    const gear = this.gear, g = slot === 'armor' ? gear.armor : gear.modules[slot];
    if (!g || this.s.status !== 'playing') return false;
    if (this.bag.length >= BAG) return this.deny(this.theme.text.bagFull);
    this.bag.push(g);
    if (slot === 'armor') gear.armor = null; else gear.modules[slot] = null;
    this.mirror();
    this.events.push('equip');
    return true;
  }

  /** Cambia de sitio dos huecos del inventario: los primeros son los accesos rápidos 1, 2, 3… */
  moveStack(from: number, to: number): boolean {
    const stacks = this.stacks;
    if (!stacks[from] || !stacks[to] || from === to) return false;
    // Los huecos de un mismo objeto van juntos: se mueve el grupo entero.
    const order = [...new Set(stacks.map(k => k.id))], a = order.indexOf(stacks[from].id), b = order.indexOf(stacks[to].id);
    if (a === b) return false;
    order.splice(b, 0, ...order.splice(a, 1));
    const inv = this.s.player.inventory;
    this.s.player.inventory = order.flatMap(id => inv.filter(x => x === id));
    return true;
  }

  /** Ordena los consumibles: curación, CPU y antivirus. */
  sortInventory() {
    const rank = ['heal', 'energy', 'cleanse', 'armor', 'weapon'];
    const of = (id: string) => rank.indexOf(this.itemDef(id).kind);
    this.s.player.inventory.sort((a, b) => of(a) - of(b) || a.localeCompare(b));
  }

  private stockShop() {
    const s = this.s;
    const goods = this.theme.items.filter(i => i.kind === 'heal' || i.kind === 'energy' || i.kind === 'cleanse');
    const heal = goods.find(i => i.kind === 'heal')!;
    const stock = [heal, heal, pick(s, goods.filter(i => i !== heal))].map(i => ({ item: i.id, price: itemPrice(this.theme, i.id) }));
    const pieces = [rollGear(this.theme, s, this.cls, 8, 'weapon'), rollGear(this.theme, s, this.cls, 8, random(s) < 0.5 ? 'armor' : 'module')];
    return [...stock, ...pieces.map(gear => ({ gear, price: gearPrice(gear) }))];
  }

  buy(index: number): boolean {
    const s = this.s, entry = s.shop?.stock[index], t = this.theme.text;
    if (!entry || entry.sold || s.status !== 'playing' || this.choosing) return false;
    if (!this.nearShop) return this.deny(t.noShop);
    if (s.coins! < entry.price) return this.deny(t.noCoins);
    if (entry.item) {
      if (!hasRoom(s.player.inventory, entry.item)) return this.deny(t.inventoryFull);
      this.stow(entry.item);
    } else {
      if (this.bag.length >= BAG) return this.deny(t.bagFull);
      this.bag.push(entry.gear!);
    }
    s.coins! -= entry.price; entry.sold = true;
    this.log(t.bought(entry.item ? this.itemDef(entry.item).name : this.gearName(entry.gear!), entry.price));
    this.events.push('buy');
    return true;
  }

  /** Lo que te pagan por un hueco del inventario (una unidad) o por una pieza de la mochila. */
  sellValue(from: 'item' | 'gear', index: number): number {
    if (from === 'item') { const k = this.stacks[index]; return k ? sellPrice(itemPrice(this.theme, k.id)) : 0; }
    const g = this.bag[index];
    return g && !g.kept ? sellPrice(gearPrice(g)) : 0;
  }

  /** Solo en la tienda. La interfaz pide confirmación antes de llamar. */
  sell(from: 'item' | 'gear', index: number): boolean {
    const s = this.s, price = this.sellValue(from, index);
    if (from === 'gear' && this.bag[index]?.kept && s.status === 'playing') return this.deny(this.theme.text.noSellCopy);
    if (!price || s.status !== 'playing' || this.choosing) return false;
    if (!this.nearShop) return this.deny(this.theme.text.noShop);
    let name: string;
    if (from === 'item') {
      const id = this.stacks[index].id;
      s.player.inventory.splice(s.player.inventory.lastIndexOf(id), 1);
      name = this.itemDef(id).name;
    } else name = this.gearName(this.bag.splice(index, 1)[0]);
    s.coins! += price;
    this.log(this.theme.text.sold(name, price));
    this.events.push('sell');
    return true;
  }

  /** Elige uno de los parches ofrecidos y la partida continúa. */
  choose(index: number): boolean {
    const s = this.s, p = s.player, id = s.offer?.[index];
    if (!id || s.status !== 'playing') return false;
    const d = this.patchDef(id);
    p.patches!.push(id);
    if (d.kind === 'vigor') { p.maxHp += PATCHES.vigor; p.hp = Math.min(p.maxHp, p.hp + PATCHES.vigor); }
    if (d.kind === 'energy') { p.maxCpu += PATCHES.energy; p.cpu = p.maxCpu; }
    s.offer = null;
    if (s.picks) this.nextPick();
    // Que nada golpee justo al volver.
    p.invuln = Math.max(p.invuln, 1);
    this.log(this.theme.text.patched(d.name));
    this.events.push('patch');
    return true;
  }

  /** Siguiente de las elecciones de parche que quedan por hacer. */
  private nextPick() {
    const s = this.s, offer = offerPatches(this.theme, s);
    s.offer = offer.length ? offer : null;
    s.picks = offer.length ? s.picks! - 1 : 0;
    if (!s.picks) delete s.picks;
  }

  private deny(message: string) { this.log(message); this.events.push('deny'); return false; }

  descend(): boolean {
    const s = this.s, p = s.player;
    if (s.status !== 'playing' || this.choosing) return false;
    if (!this.onStairs) return this.deny(this.theme.text.noStairs);
    s.floor++;
    const floor = this.floorDef;
    s.shards! += floor ? floor.shards : s.floor - 1;
    p.hp = Math.min(p.maxHp, p.hp + Math.ceil(p.maxHp * 0.2));
    p.cpu = p.maxCpu;
    this.buildFloor();
    const offer = offerPatches(this.theme, s);
    s.offer = offer.length ? offer : null;
    this.log(floor ? this.theme.text.floorNamed(s.floor, floor.name) : s.floor === this.theme.floors ? this.theme.text.lastFloor : this.theme.text.floorDown(s.floor));
    this.events.push('stairs');
    return true;
  }

  skill(slot: 0 | 1, aim: Pos | null = null): boolean {
    const p = this.s.player, k = this.cls.skills[slot];
    if (this.s.status !== 'playing' || this.choosing || p.skillCd > 0) return false;
    const cost = this.skillCost(slot);
    if (p.cpu < cost) return this.deny(this.theme.text.noEnergy);
    let struck: Pos[] = [], angle: number | undefined, healed: number | undefined;
    switch (k.kind) {
      case 'strike': {
        // Alcance propio de 1,9; un cuerpo más grande se alcanza antes.
        const t = this.targets(STRIKE_REACH + this.widest - HURT_R)
          .find(e => dist(p, e) <= STRIKE_REACH + this.hurtRadius(e) - HURT_R && this.clearPath(p, e));
        if (!t) return this.deny(this.theme.text.noTargetReach);
        struck = [{ x: t.x, y: t.y }];
        angle = Math.atan2(t.y - p.y, t.x - p.x);
        this.chargeArc();
        this.strike(t, Math.round(this.attackPower * k.power), false, unit(t.x - p.x, t.y - p.y));
        break;
      }
      case 'pierce': {
        const dir = aim ? unit(aim.x, aim.y) : this.autoAim(8);
        angle = Math.atan2(dir.y, dir.x);
        this.chargeArc();
        this.shoot(p, dir, 14, 0.6, Math.round(this.attackPower * k.power), true, k.name, true);
        break;
      }
      case 'nova': {
        const reachable = this.s.enemies.some(e => { const at = touchCircle(p, NOVA_REACH, e, this.hurtRadius(e)); return !!at && this.clearPath(p, at); });
        if (!reachable) return this.deny(this.theme.text.noTargetNear);
        this.chargeArc();
        this.s.wave = { x: p.x, y: p.y, age: 0, damage: Math.round(this.attackPower * k.power), hits: [] };
        break;
      }
      case 'shield': p.shield = k.power; p.shieldTurns = 5; break;
      case 'reveal': {
        if (this.scanned && !this.dirty(k.power).length) return this.deny(this.theme.text.scanned);
        this.s.seen.fill(1); this.s.scanned = this.s.floor;
        struck = this.cleanse(k.power);
        break;
      }
      case 'rewind': ({ path: struck, healed } = this.rewind()); break;
    }
    p.cpu -= cost; p.skillCd = 0.5;
    this.log(this.theme.text.cast(k.name));
    this.show('skill', p, { id: k.kind, text: k.name, targets: struck, angle, value: healed });
    this.events.push('skill');
    this.noise(ALERT_SKILL);
    this.warm(HEAT_SKILL);
    if (k.kind === 'rewind') this.events.push('rewind');
    return true;
  }

  /**
   * Vuelve al sitio de hace REWIND_TIME segundos y recupera la integridad que tenías entonces (como poco,
   * REWIND_HEAL). Lo que ha pasado con los demás no se deshace. Corta el golpe y la esquiva en curso.
   */
  private rewind(): { path: Pos[]; healed: number } {
    const p = this.s.player, history = p.history ?? [], past = history[0], before = p.hp;
    // El camino de vuelta, empezando donde estás: lo usa la animación.
    const path = [this.moment(), ...[...history].reverse()].map(m => ({ x: m.x, y: m.y }));
    if (past && this.fits(past.x, past.y, PLAYER_R)) { p.x = past.x; p.y = past.y; }
    p.hp = Math.min(p.maxHp, Math.max(past?.hp ?? 0, p.hp + Math.ceil(p.maxHp * REWIND_HEAL)));
    p.invuln = Math.max(p.invuln, REWIND_SAFE); p.hazardCd = Math.max(p.hazardCd, REWIND_SAFE);
    p.dash = null;
    if (p.swing) p.swing.age = SWING_DONE;
    p.history = [this.moment()];
    reveal(this.s);
    return { path, healed: p.hp - before };
  }

  /** Casillas infectadas dentro del círculo de ese radio. */
  private dirty(radius: number): number[] {
    const p = this.s.player, w = this.s.w;
    return this.s.hazard.flatMap((v, i) => (v && dist(p, { x: (i % w) + 0.5, y: Math.floor(i / w) + 0.5 }) <= radius + 0.5 ? [i] : []));
  }

  /** Limpia la infección del círculo y devuelve dónde estaba. */
  private cleanse(radius: number): Pos[] {
    return this.dirty(radius).map(i => { this.s.hazard[i] = 0; return mid({ x: i % this.s.w, y: Math.floor(i / this.s.w) }); });
  }

  use(slot: number): boolean {
    const p = this.s.player, id = this.stacks[slot]?.id;
    if (!id || this.s.status !== 'playing' || this.choosing) return false;
    const d = this.itemDef(id);
    if (d.kind === 'heal') {
      if (p.hp >= p.maxHp) return this.deny(this.theme.text.maxed);
      p.hp = Math.min(p.maxHp, p.hp + d.power);
    } else if (d.kind === 'energy') {
      if (p.cpu >= p.maxCpu) return this.deny(this.theme.text.maxed);
      p.cpu = Math.min(p.maxCpu, p.cpu + d.power);
    } else if (d.kind === 'cleanse') {
      const p0 = this.s.player;
      const threats = this.s.enemies.filter(e => { if (this.ghost(e)) return false; const at = touchCircle(p0, d.power, e, this.hurtRadius(e)); return !!at && this.clearPath(p0, at); });
      const cleaned = this.cleanse(d.power).length;
      if (!cleaned && !threats.length) return this.deny(this.theme.text.nothingToClean);
      for (const t of threats) this.damage(t, 6, true);
    } else return false; // Armas y armaduras se equipan al recogerlas: no se consumen.
    this.show('item', p, { id: d.kind, value: d.power });
    p.inventory.splice(p.inventory.lastIndexOf(id), 1);
    this.log(this.theme.text.used(d.name));
    this.events.push('use');
    return true;
  }

  private hurt(raw: number, source: string, ignoreDefense = false) {
    if (this.s.status !== 'playing') return;
    const dmg = Math.max(1, raw - (ignoreDefense ? 0 : this.defense));
    this.s.player.hp -= dmg;
    this.events.push('hurt');
    this.show('hurt', this.s.player, { value: dmg });
    this.log(this.theme.text.hurtBy(source, dmg));
    if (this.s.player.hp <= 0) {
      this.s.player.hp = 0; this.s.status = 'dead'; this.s.cause = source; this.events.push('death');
      return;
    }
    const thorns = ignoreDefense ? -1 : this.effect('thorns');
    if (thorns >= 0) this.pulse(this.s.player, 'thorns', EFFECTS.thorns.radius[thorns], EFFECTS.thorns.time, Math.round(this.attackPower * EFFECTS.thorns.part[thorns]));
  }

  /** Golpe de un enemigo: tras recibirlo hay un instante de invulnerabilidad. */
  hit(raw: number, source: string): boolean {
    const p = this.s.player;
    if (this.evading) { this.evaded(); return false; }
    if (p.invuln > 0) return false;
    p.invuln = INVULN;
    this.hurt(raw, source);
    return true;
  }
  enemyPower(atk: number) { return atk + int(this.s, -1, 1) + Math.floor((this.s.floor - 1) * FLOOR_DAMAGE); }

  private updateProjectiles() {
    const s = this.s, keep: Projectile[] = [];
    for (const b of s.projectiles) {
      const from = { x: b.x, y: b.y };
      b.ttl -= DT; b.x += b.vx * DT; b.y += b.vy * DT;
      if (!this.clearPath(from, b)) { this.show('wall', from, { id: b.friendly ? 'friendly' : 'enemy' }); continue; }
      if (b.ttl <= 0) continue;
      if (b.friendly) {
        const e = s.enemies.find(o => !this.ghost(o) && !b.hits.includes(o.uid) && dist(o, b) < this.hurtRadius(o) + radiusOf(b) && this.clearPath(b, o));
        if (e) {
          b.hits.push(e.uid);
          this.strike(e, b.damage, b.pierce, unit(b.vx, b.vy), b.knock, b.stun, b.armor);
          if (!b.pierce) continue;
        }
      } else if (this.firewall && dist(s.player, b) <= FIREWALL_R + 0.12) {
        // El disparo se quema en las llamas.
        this.show('block', b, { angle: Math.atan2(b.y - s.player.y, b.x - s.player.x) });
        this.events.push('block');
        continue;
      } else if (dist(s.player, b) < PLAYER_R + 0.12) {
        // Esquivando, la bala pasa de largo.
        if (this.evading) this.evaded();
        else { this.hit(b.damage, b.source); continue; }
      }
      keep.push(b);
    }
    s.projectiles = keep;
  }

  private updateEnemy(e: Enemy) {
    const s = this.s, p = s.player, d = this.enemyDef(e), r = this.radius(e);
    if (s.status !== 'playing' || !s.enemies.includes(e)) return;
    e.flash = Math.max(0, e.flash - DT);
    // Una copia que aún está saliendo no hace nada.
    if (e.born) { e.born = Math.max(0, e.born - DT); return; }
    if (!e.awake) {
      // El emboscador se hace pasar por un objeto hasta que te acercas.
      const wakes = d.behaviour === 'ambush' ? dist(e, p) <= 2 && lineOfSight(s, e, p) : dist(e, p) <= 6.5 && canSee(s, e);
      if (wakes) { e.awake = true; e.stun = 0.3; this.show('wake', e); this.announce(e); }
      return;
    }
    if (e.down !== undefined) {
      e.down -= DT;
      if (e.down > 0) return;
      delete e.down;
      e.risen = true; e.hp = Math.max(1, Math.round(e.maxHp * d.revive!.hp));
      e.stun = 0.5; e.kx = 0; e.ky = 0; e.cooldown = 0.5;
      this.show('revive', e, { id: d.id });
      this.events.push('revive');
      return;
    }
    // Quien crece lo hace aunque esté aturdido, pero nunca a mitad de un aviso: el círculo dibujado no puede cambiar.
    if (d.grow && (e.size ?? 0) < d.grow.stages) {
      e.growth = (e.growth ?? 0) + DT;
      if (e.growth >= d.grow.every && !e.act) this.swell(e);
    }
    if (d.beacons) this.beaconTick(e, d.beacons);
    if (d.legacy) { updateLegacy(this, e); return; }
    if (d.orch) { updateOrch(this, e); return; }
    if (d.inert) return;
    if (d.shield) shieldTick(this, e);
    if (d.echo && echoTick(this, e, true)) return;
    if (e.stun > 0) {
      e.stun -= DT;
      this.slide(e, e.kx * DT, e.ky * DT, r);
      e.kx *= 0.85; e.ky *= 0.85;
      return;
    }
    e.cooldown = Math.max(0, e.cooldown - DT);
    if (d.echo && echoTick(this, e, false)) return;
    if (d.scaler) { scalerTick(this, e); return; }
    if (e.elite === 'persist') this.leaveTrail(e);
    const range = dist(e, p), sight = lineOfSight(s, e, p);
    const toPlayer = unit(p.x - e.x, p.y - e.y);

    if (e.flee !== undefined) { this.fleeStep(e, r, toPlayer); return; }
    if (d.behaviour === 'boss') {
      const before = e.special;
      e.special -= DT;
      if (before > BURST_WARN && e.special <= BURST_WARN) this.events.push('warn');
      if (e.special <= 0) {
        e.special = BURST_EVERY;
        // Ráfaga en todas direcciones y un proceso hijo.
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2 + random(s);
          this.shoot(e, { x: Math.cos(a), y: Math.sin(a) }, 4.5, 2, this.enemyPower(d.atk - 2), false, d.name);
        }
        if (s.enemies.length < 18) { this.spawn(this.theme.minionId, e); this.log(this.theme.text.summons(d.name)); }
        s.hazard[this.idx(e)] = 1;
        this.events.push('shoot');
        this.show('nova', e);
      }
    }

    if (e.act) { this.updateAct(e, e.act, r); return; }

    // Descanso tras atacar: la primera mitad se queda quieto. Es tu momento.
    const ranged = d.shot ?? d.lob;
    const recover = (ranged ?? d.melee).recover * this.rest(e);
    if (!ranged && e.cooldown > recover * 0.5) return;

    if (!e.cooldown && sight && !d.signal) {
      if (ranged && range <= ranged.range) { this.windUp(e, d.lob ? 'lob' : 'shot', toPlayer); if (d.alarm) this.sound(e, d.alarm); return; }
      if (!ranged && this.inReach(this.meleeOf(e), e, range)) { this.windUp(e, 'melee', toPlayer); return; }
    }

    let dir: Pos | null = null;
    const partner = e.link !== undefined && e.link < e.uid ? s.enemies.find(o => o.uid === e.link) : undefined;
    const flank = partner && this.flank(e, partner);
    if (d.signal && sight && range <= 4) {
      // El repetidor no pelea: se queda a distancia para que su zona te pille.
      if (range < 2.5) dir = { x: -toPlayer.x, y: -toPlayer.y };
    } else if (ranged && sight && range <= ranged.range) {
      if (range < 3) dir = { x: -toPlayer.x, y: -toPlayer.y };
    } else if (flank) {
      dir = flank;
    } else if (range > r + PLAYER_R + 0.08) {
      dir = this.pathTo(e, r);
    }
    if (!dir) return;
    const v = d.speed * (e.elite === 'turbo' ? TURBO_SPEED : 1) * (e.solo ? d.link!.haste : 1) * (this.s.act === 5 && covered(this, e) ? SIGNAL_SPEED : 1) * DT;
    this.slide(e, dir.x * v, dir.y * v, r);
    // Separación para que no se amontonen en el mismo punto.
    for (const o of s.enemies) {
      const gap = o === e ? 1 : dist(e, o);
      if (gap < 0.5 && gap > 0.001) this.slide(e, ((e.x - o.x) / gap) * v * 0.6, ((e.y - o.y) / gap) * v * 0.6, r);
    }
    if (d.behaviour === 'spreader' && random(s) < 0.12 * DT) s.hazard[this.idx(e)] = 1;
  }

  /** El segundo de una pareja busca el lado contrario al de su compañero, para dejarte en medio del cable. */
  private flank(e: Enemy, partner: Enemy): Pos | null {
    const p = this.s.player, goal = { x: p.x * 2 - partner.x, y: p.y * 2 - partner.y };
    if (dist(partner, p) > FLANK_REACH / 2 || dist(e, goal) < 0.6 || !this.fits(goal.x, goal.y, this.radius(e))) return null;
    if (!this.clearPath(p, goal) || !this.clearPath(e, goal)) return null;
    return unit(goal.x - e.x, goal.y - e.y);
  }

  private leaveTrail(e: Enemy) {
    e.trail = (e.trail ?? TRAIL_EVERY) - DT;
    if (e.trail > 0) return;
    e.trail = TRAIL_EVERY;
    const i = this.idx(e), hazard = this.s.hazard;
    if (hazard[i] || hazard.filter(Boolean).length >= HAZARD_CAP) return;
    hazard[i] = 1;
    this.show('ooze', mid({ x: Math.floor(e.x), y: Math.floor(e.y) }));
  }

  /** ¿Merece la pena empezar el ataque desde aquí? */
  private inReach(a: EnemyAttack, e: Enemy, range: number) {
    if (!this.clearPath(e, this.s.player)) return false;
    if (a.kind === 'slam') return range <= a.radius + PLAYER_R * 0.4;
    if (a.kind === 'bite') return range <= a.offset + a.radius + PLAYER_R * 0.4;
    // Embiste desde cierta distancia; pegado a ti también.
    return range <= a.reach;
  }

  private windUp(e: Enemy, kind: EnemyAct['kind'], dir: Pos) {
    e.act = { kind, phase: 'wind', age: 0, dx: dir.x, dy: dir.y };
    this.events.push('warn');
  }

  /** Aviso, golpe y descanso de un ataque en curso. */
  private updateAct(e: Enemy, act: EnemyAct, r: number) {
    const p = this.s.player, d = this.enemyDef(e);
    act.age += DT;
    if (act.kind === 'lob') {
      const lob = d.lob!;
      const to = unit(p.x - e.x, p.y - e.y); act.dx = to.x; act.dy = to.y;
      if (act.age < lob.windup) return;
      // El destino se fija al soltarlo; desde ese momento ya vuela solo y se marca en el suelo.
      (this.s.lobs ??= []).push({ x: e.x, y: e.y, tx: p.x, ty: p.y, age: 0, time: lob.flight, r: lob.radius, damage: this.enemyPower(d.atk), source: this.enemyName(e), heat: d.heats });
      this.events.push('lob');
      e.act = null; e.cooldown = lob.recover * this.rest(e);
      return;
    }
    if (act.kind === 'shot') {
      const shot = d.shot!;
      // Sigue apuntando hasta poco antes de disparar: después la línea queda fija y se puede salir de ella.
      if (act.age < shot.windup - 0.22) { const to = unit(p.x - e.x, p.y - e.y); act.dx = to.x; act.dy = to.y; }
      if (act.age < shot.windup) return;
      const dir = { x: act.dx, y: act.dy };
      this.shoot(e, dir, shot.speed, shotTravel(shot) / shot.speed, this.enemyPower(d.atk), false, this.enemyName(e), false, d.ads ? { look: 'ad' } : {});
      this.events.push('shoot'); this.show('enemyshot', e, { angle: Math.atan2(dir.y, dir.x) });
      e.act = null; e.cooldown = shot.recover * this.rest(e);
      return;
    }
    const a = this.meleeOf(e), dir = { x: act.dx, y: act.dy };
    if (act.phase === 'wind') {
      if (act.age < a.windup) return;
      if (a.kind === 'lunge') { act.phase = 'strike'; act.age = 0; this.events.push('lunge'); this.show('lunge', e, { angle: Math.atan2(dir.y, dir.x) }); return; }
      const zone = enemyZone(a, e, dir)!;
      const at = touchCircle(zone, zone.r, p, PLAYER_R);
      if (at && this.clearPath(e, at)) this.strikePlayer(e);
      this.events.push(a.kind === 'slam' ? 'quake' : 'bite');
      // La onda del altavoz: el anillo llega justo hasta el círculo avisado.
      if (d.push) this.show('wave', zone, { value: zone.r });
      this.show(a.kind === 'slam' ? 'quake' : 'bite', zone, { value: zone.r, angle: Math.atan2(dir.y, dir.x), id: d.id });
    } else {
      if (a.kind !== 'lunge') { e.act = null; return; }
      const before = { x: e.x, y: e.y }, v = a.speed * DT;
      if (d.bounce) {
        const way = bounceStep(this, e, dir, v, r, !!act.bounced);
        act.dx = dir.x = way.dir.x; act.dy = dir.y = way.dir.y; act.bounced = way.bounced;
      }
      this.slide(e, dir.x * v, dir.y * v, r);
      if (!act.hit && dist(e, p) < r + PLAYER_R + 0.1 && this.clearPath(e, p)) { act.hit = true; this.strikePlayer(e); }
      // Termina por tiempo o al estamparse.
      if (act.age < a.time - 1e-6 && (d.bounce || dist(before, e) > v * 0.3)) return;
    }
    e.act = null; e.cooldown = a.recover * this.rest(e);
  }

  /** El empujón del altavoz: te aparta poco a poco, sin atravesar paredes. */
  private updateShove() {
    const s = this.s, push = s.shove;
    if (!push) return;
    this.slide(s.player, push.x * DT, push.y * DT, PLAYER_R);
    push.t -= DT;
    if (push.t <= 1e-6) delete s.shove;
  }

  /** Las balizas C2 del APT: repartidas por la sala final, lejos de él y entre sí. */
  private placeBeacons(boss: Enemy, room: { x: number; y: number; w: number; h: number }, count: number) {
    const s = this.s, spots: Pos[] = [];
    for (let y = room.y + 1; y < room.y + room.h - 1; y++) for (let x = room.x + 1; x < room.x + room.w - 1; x++) {
      const at = { x: x + 0.5, y: y + 0.5 }, d = dist(at, boss);
      if (d >= 3.5 && d <= 6.5 && this.fits(at.x, at.y, ENEMY_R)) spots.push(at);
    }
    const chosen: Pos[] = [];
    while (chosen.length < count && spots.length) {
      const at = spots.splice(int(s, 0, spots.length - 1), 1)[0];
      if (chosen.every(o => dist(o, at) >= 3)) chosen.push(at);
    }
    for (const at of chosen) Object.assign(this.spawn('baliza', at), { awake: true });
  }

  /** Las balizas sin cortar del jefe. */
  beaconsLeft() { return this.s.enemies.filter(o => this.enemyDef(o).beacon).length; }

  /** Mientras haya balizas, el APT se cura. Al cortar la última, avisa. */
  private beaconTick(e: Enemy, def: NonNullable<EnemyDef['beacons']>) {
    const left = this.beaconsLeft();
    if (left && e.awake && e.hp < e.maxHp) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * def.heal * left * DT);
    if (!left && !e.cut) { e.cut = true; this.show('text', e, { text: 'Balizas cortadas' }); this.log('Las balizas C2 están cortadas: ya no se cura ni vuelve.'); }
  }

  /** Una cámara que te ve da la alarma: despierta a los dormidos cercanos (una vez por cámara y piso). */
  private sound(from: Enemy, radius: number) {
    if (from.alarmed) return;
    from.alarmed = true;
    let woke = 0;
    for (const o of this.s.enemies) if (!o.awake && o !== from && o.down === undefined && dist(o, from) <= radius) { o.awake = true; o.cooldown = Math.max(o.cooldown, 0.8); woke++; }
    this.show('text', from, { text: woke ? '¡ALARMA!' : '¡te ve!' });
    if (woke) this.log('Una cámara te ha visto y da la alarma.');
  }

  /** Acto 3: algo de ruido sube la alerta. */
  noise(n: number) { if (this.s.act === 3 && this.s.mode !== 'waves') this.s.alert = Math.min(ALERT_MAX, (this.s.alert ?? 0) + n); }

  /** Acto 4: el Calor sube. En throttling no sube ni baja hasta que se acaba el tiempo. */
  warm(n: number) { if (this.s.act === 4 && this.s.mode !== 'waves' && !(this.s.throttle ?? 0)) this.s.heat = Math.min(HEAT_MAX, (this.s.heat ?? 0) + n); }

  /** Acto 4: calentamiento por pelear, enfriamiento en calma y throttling al llegar al máximo. */
  private updateHeat() {
    const s = this.s;
    if (s.act !== 4 || s.mode === 'waves' || s.status !== 'playing' || this.floorDef?.finalRoom) return;
    if ((s.throttle ?? 0) > 0) {
      s.throttle = Math.max(0, s.throttle! - DT);
      if (!s.throttle) { s.heat = HEAT_RESET; this.log('El sistema se enfría y vuelve a su ritmo.'); }
      return;
    }
    const fighting = s.enemies.some(e => e.awake && !e.born && e.down === undefined && !this.enemyDef(e).inert && this.enemyDef(e).behaviour !== 'boss');
    s.heat = Math.max(0, Math.min(HEAT_MAX, (s.heat ?? 0) + (fighting ? HEAT_COMBAT : -HEAT_COOL) * DT));
    if (s.heat >= HEAT_MAX) {
      s.throttle = THROTTLE_TIME;
      this.show('text', s.player, { text: '¡THROTTLING!' });
      this.log('Sobrecalentamiento: el sistema se frena unos segundos. Un ventilador en una terminal baja el calor.');
      this.events.push('warn');
    }
  }

  /** Acto 3: la alerta sube mientras haya enemigos despiertos y, al llegar al máximo, entra un pelotón. */
  private updateAlert() {
    const s = this.s;
    if (s.act !== 3 || s.mode === 'waves' || s.status !== 'playing' || this.floorDef?.finalRoom) return;
    if (s.enemies.some(e => e.awake && !e.born && e.down === undefined && !this.enemyDef(e).inert && this.enemyDef(e).behaviour !== 'boss')) s.alert = Math.min(ALERT_MAX, (s.alert ?? 0) + ALERT_COMBAT * DT);
    if ((s.alert ?? 0) >= ALERT_MAX) this.escalate();
  }

  /** El Escalado: en el piso 1 llegan dos enemigos normales; después, uno de élite con su escolta. Avisan antes de poder golpear. */
  private escalate() {
    const s = this.s, p = s.player, soft = s.floor <= 1, count = soft ? 2 : 3, born: Pos[] = [];
    s.alert = ALERT_RESET;
    const pool = this.floorDef!.pool.filter(id => { const d = this.theme.enemies.find(x => x.id === id)!; return d.behaviour !== 'ambush' && !d.link && !d.botnet && !d.scaler; });
    const spots: Pos[] = [];
    for (let y = 1; y < s.h - 1; y++) for (let x = 1; x < s.w - 1; x++) {
      const at = { x: x + 0.5, y: y + 0.5 }, d = dist(at, p);
      if (d >= 5 && d <= 12 && this.fits(at.x, at.y, ENEMY_R)) spots.push(at);
    }
    for (let n = 0; n < count && spots.length;) {
      const at = spots.splice(int(s, 0, spots.length - 1), 1)[0];
      const e = this.spawn(pick(s, pool), at);
      Object.assign(e, { awake: true, born: INCIDENT_WARN });
      born.push(at);
      if (!n && !soft) {
        const def = this.enemyDef(e);
        this.promote(e, pick(s, this.theme.elites.map(x => x.id).filter(k => (k !== 'persist' || def.behaviour !== 'spreader') && (k !== 'replica' || !(def.revive || def.link)))));
        this.announce(e);
      }
      n++;
    }
    this.show('incident', p, { text: this.theme.ui.escalateShout ?? '¡ESCALADO!', targets: born });
    this.log(this.theme.ui.escalateLog ?? 'La alerta se escala: llega un pelotón.');
    this.events.push('incident');
  }

  /** Ladrón huyendo con tus créditos: se aleja y, si nadie lo alcanza a tiempo, se esfuma con ellos. */
  private fleeStep(e: Enemy, r: number, toPlayer: Pos) {
    const d = this.enemyDef(e);
    e.flee = (e.flee ?? 0) - DT;
    if (e.flee <= 0) {
      this.show('text', e, { text: 'se escapa' });
      this.s.enemies = this.s.enemies.filter(o => o !== e);
      return;
    }
    this.slide(e, -toPlayer.x * d.speed * 1.25 * DT, -toPlayer.y * d.speed * 1.25 * DT, r);
  }

  private strikePlayer(e: Enemy) {
    const d = this.enemyDef(e);
    const p = this.s.player;
    if (!this.hit(this.enemyPower(d.atk + (d.grow?.atk ?? 0) * (e.size ?? 0)), this.enemyName(e))) return;
    if (d.heats) this.warm(d.heats);
    if (d.push) {
      const to = unit(p.x - e.x, p.y - e.y);
      this.s.shove = { x: (to.x * d.push) / SHOVE_TIME, y: (to.y * d.push) / SHOVE_TIME, t: SHOVE_TIME };
    }
    if (d.thief && (this.s.coins ?? 0) > 0 && !e.loot) {
      const taken = Math.min(this.s.coins!, d.thief.steal + this.s.floor * 2);
      this.s.coins! -= taken; e.loot = taken;
      if (d.thief.flee) e.flee = d.thief.flee;
      this.show('text', p, { text: `-${taken} créditos` });
    }
    if (d.behaviour !== 'drainer') return;
    const taken = Math.min(DRAIN, p.cpu);
    if (taken) { p.cpu -= taken; this.show('drain', p, { value: taken }); }
  }

  /** Distancias en casillas hasta el jugador; se recalculan solo cuando cambia de casilla. */
  private flowField(): Int16Array {
    const s = this.s, start = tileOf(s.player), key = `${s.floor}:${start.x},${start.y}`;
    if (this.flow?.key === key) return this.flow.cost;
    const cost = new Int16Array(s.w * s.h).fill(-1), queue = [start.y * s.w + start.x];
    cost[queue[0]] = 0;
    for (let q = 0; q < queue.length; q++) {
      const i = queue[q];
      if (cost[i] >= 24) continue;
      for (const n of [i - 1, i + 1, i - s.w, i + s.w]) if (s.tiles[n] !== WALL && cost[n] < 0 && !isShut(s, n)) { cost[n] = cost[i] + 1; queue.push(n); }
    }
    this.flow = { key, cost };
    return cost;
  }

  private pathTo(e: Enemy, r: number): Pos | null {
    const s = this.s, p = s.player;
    // En línea recta si el cuerpo entero pasa sin chocar.
    const d = dist(e, p), steps = Math.ceil(d / 0.25);
    let clear = true;
    for (let i = 1; i < steps && clear; i++) clear = this.fits(e.x + ((p.x - e.x) * i) / steps, e.y + ((p.y - e.y) * i) / steps, r * 0.8);
    if (clear) return unit(p.x - e.x, p.y - e.y);
    const cost = this.flowField(), i = this.idx(e);
    if (cost[i] < 0) return null;
    let best = i;
    for (const n of [i - 1, i + 1, i - s.w, i + s.w]) if (cost[n] >= 0 && cost[n] < cost[best]) best = n;
    const goal = mid({ x: best % s.w, y: Math.floor(best / s.w) });
    // Primero se centra en el pasillo para no engancharse en las esquinas.
    const here = mid(tileOf(e));
    const horizontal = Math.abs((best % s.w) - Math.floor(e.x)) > 0;
    const off = horizontal ? Math.abs(e.y - here.y) : Math.abs(e.x - here.x);
    const target = off > 0.5 - r ? (horizontal ? { x: e.x, y: here.y } : { x: here.x, y: e.y }) : goal;
    return unit(target.x - e.x, target.y - e.y);
  }

  private spreadHazard() {
    const s = this.s;
    let count = s.hazard.reduce((a, b) => a + b, 0);
    const sources = s.hazard.flatMap((v, i) => (v ? [i] : []));
    for (const i of sources) {
      if (count >= HAZARD_CAP) return;
      if (random(s) > 0.2) continue;
      const n = pick(s, [i - 1, i + 1, i - s.w, i + s.w]);
      if (s.tiles[n] !== WALL && !s.hazard[n] && !isShut(s, n)) { s.hazard[n] = 1; count++; }
    }
  }
}
