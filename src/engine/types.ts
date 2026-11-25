export interface Pos { x: number; y: number }
export type ClassId = string;
export type SkillKind = 'strike' | 'shield' | 'pierce' | 'reveal' | 'heal' | 'nova';
export interface SkillDef { id: string; name: string; desc: string; cost: number; kind: SkillKind; power: number }
export interface ClassDef {
  id: ClassId; name: string; desc: string; sprite: string;
  hp: number; cpu: number; atk: number; def: number; range: number;
  skills: [SkillDef, SkillDef];
}
export type Behaviour = 'chase' | 'spreader' | 'ambush' | 'shooter' | 'drainer' | 'boss';
export interface EnemyDef {
  id: string; name: string; sprite: string; behaviour: Behaviour;
  hp: number; atk: number; def: number; xp: number; minFloor: number; speed: number;
}
export type ItemKind = 'heal' | 'energy' | 'cleanse' | 'armor' | 'weapon';
export interface ItemDef { id: string; name: string; sprite: string; kind: ItemKind; power: number; minFloor: number }
export interface Theme {
  title: string; floors: number; bossId: string; minionId: string;
  classes: ClassDef[]; enemies: EnemyDef[]; items: ItemDef[];
  words: { hp: string; energy: string; hazard: string; stairs: string };
}
/** Posiciones en casillas, con decimales. El centro de la casilla (3,4) es (3.5,4.5). */
export interface Enemy extends Pos {
  uid: number; def: string; hp: number; maxHp: number; awake: boolean;
  cooldown: number; special: number; stun: number; flash: number; kx: number; ky: number;
}
export interface Projectile extends Pos {
  uid: number; vx: number; vy: number; ttl: number; damage: number;
  friendly: boolean; pierce: boolean; source: string; hits: number[];
}
/** Golpe cuerpo a cuerpo en curso. */
export interface Swing { angle: number; side: 1 | -1; age: number; hits: number[] }
/** Onda de área en curso. */
export interface Wave extends Pos { age: number; damage: number; hits: number[] }
export interface Input { mx: number; my: number; aim: Pos | null; attack: boolean }
export interface GroundItem extends Pos { def: string }
export interface Player extends Pos {
  cls: ClassId; hp: number; maxHp: number; cpu: number; maxCpu: number; atk: number; def: number;
  level: number; xp: number; shield: number; shieldTurns: number;
  armor: string | null; weapon: string | null; inventory: string[];
  dirX: number; dirY: number; attackCd: number; skillCd: number; invuln: number; hazardCd: number;
  /** Opcional: las partidas guardadas antes no lo tienen. */
  swing?: Swing | null;
}
export type GameEvent = 'shoot' | 'swing' | 'hit' | 'hurt' | 'kill' | 'pickup' | 'use' | 'skill' | 'stairs' | 'levelup' | 'death' | 'win' | 'deny';
export interface GameState {
  version: 2; seed: number; rng: number; floor: number; ticks: number; kills: number; nextUid: number;
  w: number; h: number; tiles: number[]; seen: number[]; hazard: number[];
  stairs: Pos | null; player: Player; enemies: Enemy[]; items: GroundItem[]; projectiles: Projectile[];
  /** Opcional: las partidas guardadas antes no lo tienen. */
  wave?: Wave | null;
  log: string[]; status: 'playing' | 'dead' | 'won'; cause: string;
}
