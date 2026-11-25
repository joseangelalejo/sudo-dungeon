export interface Pos { x: number; y: number }
export type ClassId = string;
export type SkillKind = 'strike' | 'shield' | 'pierce' | 'reveal' | 'heal' | 'nova';
export interface SkillDef { id: string; name: string; desc: string; cost: number; kind: SkillKind; power: number }
/**
 * Un arma define el ataque básico: forma, ritmo y daño. Distancias en casillas y tiempos en segundos.
 * `power` multiplica el ataque; `knock` es el empujón y `stun` lo que aturde.
 */
export type WeaponDef = {
  id: string; name: string; desc: string; /** Sprite del arma en la mano. */ held: string;
  power: number; cooldown: number; knock: number; stun: number;
} & (
  /** Media luna que barre por delante. */
  | { kind: 'sweep'; reach: number; time: number }
  /** Estocada larga y estrecha. `width` es medio grosor. */
  | { kind: 'thrust'; reach: number; width: number; time: number }
  /** Golpe pesado: tras `windup` cae delante y estalla en un círculo. Corta los ataques enemigos. */
  | { kind: 'slam'; offset: number; radius: number; windup: number; time: number }
  /** Disparo. Con varios `pellets` se abren en abanico; `armor` es la parte de la defensa que resta a cada uno. */
  | { kind: 'shot'; speed: number; range: number; pellets: number; spread: number; armor: number; size: number }
);
export type WeaponKind = WeaponDef['kind'];

export interface ClassDef {
  id: ClassId; name: string; desc: string; sprite: string;
  hp: number; cpu: number; atk: number; def: number; range: number;
  /** Casillas por segundo. */
  speed: number;
  skills: [SkillDef, SkillDef];
  /** La primera es la de serie (y la de las partidas guardadas sin arma elegida). */
  weapons: [WeaponDef, ...WeaponDef[]];
}
/**
 * Ataque cuerpo a cuerpo de un enemigo. Primero avisa (`windup`), después golpea y luego descansa (`recover`).
 * bite: círculo delante. slam: círculo a su alrededor. lunge: embestida en línea recta.
 */
export type EnemyAttack = { windup: number; recover: number } & (
  | { kind: 'bite'; offset: number; radius: number }
  | { kind: 'slam'; radius: number }
  | { kind: 'lunge'; reach: number; speed: number; time: number }
);
export type Behaviour = 'chase' | 'spreader' | 'ambush' | 'shooter' | 'drainer' | 'boss';
export interface EnemyDef {
  id: string; name: string; sprite: string; behaviour: Behaviour;
  hp: number; atk: number; def: number; xp: number; minFloor: number; speed: number;
  /** Emboscadores: sprite con el que se disfrazan mientras no despiertan. */
  disguise?: string;
  melee: EnemyAttack;
  /** Tiradores: aviso previo, espera entre disparos y alcance. */
  shot?: { windup: number; recover: number; range: number; speed: number };
}
export type ItemKind = 'heal' | 'energy' | 'cleanse' | 'armor' | 'weapon';
export interface ItemDef { id: string; name: string; sprite: string; kind: ItemKind; power: number; minFloor: number }
/** Textos del motor que dependen de la ambientación. */
export interface ThemeText {
  start: string; stairsFound: string; noStairs: string; lastFloor: string; floorDown: (floor: number) => string;
  killed: (name: string) => string; levelUp: (level: number) => string; summons: (name: string) => string;
  picked: (name: string) => string; used: (name: string) => string; cast: (name: string) => string;
  equipped: (name: string, power: number, kind: 'armor' | 'weapon') => string; notBetter: (name: string) => string;
  inventoryFull: string; maxed: string; noEnergy: string; noTargetReach: string; noTargetNear: string; nothingToClean: string;
  hurtBy: (source: string, damage: number) => string;
}
export interface RunReport { className: string; floor: number; level: number; seconds: number; kills: number; cause: string; seed: number }
/** Textos de la interfaz propios de la ambientación. */
export interface ThemeUi {
  tagline: string; helpNote: string; levelUpShout: string; evadeShout: string; interruptShout: string;
  deathReport: (r: RunReport) => string; winReport: (r: RunReport) => string;
}
export interface Theme {
  id: string; text: ThemeText; ui: ThemeUi;
  title: string; floors: number; bossId: string; minionId: string;
  classes: ClassDef[]; enemies: EnemyDef[]; items: ItemDef[];
  words: { hp: string; energy: string; hazard: string; stairs: string };
}
/** Posiciones en casillas, con decimales. El centro de la casilla (3,4) es (3.5,4.5). */
export interface Enemy extends Pos {
  uid: number; def: string; hp: number; maxHp: number; awake: boolean;
  cooldown: number; special: number; stun: number; flash: number; kx: number; ky: number;
  /** Ataque en curso. Opcional: las partidas guardadas antes no lo tienen. */
  act?: EnemyAct | null;
}
export interface EnemyAct { kind: 'melee' | 'shot'; phase: 'wind' | 'strike'; age: number; dx: number; dy: number; hit?: boolean }
export interface Projectile extends Pos {
  uid: number; vx: number; vy: number; ttl: number; damage: number;
  friendly: boolean; pierce: boolean; source: string; hits: number[];
  /** Opcionales (según el arma): radio de impacto, empujón, aturdimiento y parte de la defensa que resta. */
  r?: number; knock?: number; stun?: number; armor?: number;
}
/** Golpe cuerpo a cuerpo en curso. `at` es donde ha caído un golpe pesado. */
export interface Swing { angle: number; side: 1 | -1; age: number; hits: number[]; at?: Pos | null }
/** Esquiva en curso (o la última, ya terminada). `saved` indica que ya ha evitado algo. */
export interface Dash { x: number; y: number; age: number; saved?: boolean }
/** Onda de área en curso. */
export interface Wave extends Pos { age: number; damage: number; hits: number[] }
export interface Input { mx: number; my: number; aim: Pos | null; attack: boolean; /** Se ha pulsado esquivar. */ dodge?: boolean }
export interface GroundItem extends Pos { def: string }
export interface Player extends Pos {
  cls: ClassId; hp: number; maxHp: number; cpu: number; maxCpu: number; atk: number; def: number;
  level: number; xp: number; shield: number; shieldTurns: number;
  armor: string | null; weapon: string | null; inventory: string[];
  dirX: number; dirY: number; attackCd: number; skillCd: number; invuln: number; hazardCd: number;
  /** Opcional: las partidas guardadas antes no lo tienen. */
  swing?: Swing | null;
  /** Arma elegida al empezar el intento. */
  arm?: string;
  dash?: Dash | null; dashCd?: number; dashBuffer?: number;
}
export type GameEvent = 'shoot' | 'swing' | 'hit' | 'hurt' | 'kill' | 'pickup' | 'use' | 'skill' | 'stairs' | 'levelup' | 'death' | 'win' | 'deny'
  | 'whip' | 'heavy' | 'blast' | 'spread' | 'dodge' | 'evade' | 'warn' | 'bite' | 'quake' | 'lunge';
export interface GameState {
  version: 2; seed: number; rng: number; floor: number; ticks: number; kills: number; nextUid: number;
  w: number; h: number; tiles: number[]; seen: number[]; hazard: number[];
  stairs: Pos | null; player: Player; enemies: Enemy[]; items: GroundItem[]; projectiles: Projectile[];
  /** Opcional: las partidas guardadas antes no lo tienen. */
  wave?: Wave | null;
  log: string[]; status: 'playing' | 'dead' | 'won'; cause: string;
}
