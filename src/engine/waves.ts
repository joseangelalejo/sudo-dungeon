/**
 * Guardia 24/7: oleadas sin fin en una sola sala. Todo es determinista (usa el azar de la partida) y sin DOM.
 * `s.floor` hace de «nivel de dificultad»: el motor ya escala vida, daño y tipos de enemigo con él, así que
 * cada dos oleadas sube uno. La sala no cambia; lo que cambia es lo que entra.
 */
import { FLOOR, WALL } from './map';
import { int, pick, random } from './rng';
import type { Game } from './game';
import type { Enemy, GameState, Pos, Theme } from './types';

export const ARENA_W = 30, ARENA_H = 18;
/** Segundos de descanso entre oleadas (el primero es algo más largo) y cada cuántas hay jefe. */
export const REST_TIME = 12, FIRST_REST = 4, BOSS_EVERY = 5;
/** Cuánto tarda en entrar el siguiente enemigo de la oleada. */
const SPAWN_EVERY = 0.45, BORN = 0.9, SPAWN_GAP = 6.5;
/** Cuánta vida de más gana cada jefe nuevo respecto al anterior. */
const BOSS_GROWTH = 0.4;
/** Curación al terminar una oleada (parte de la integridad máxima). */
const HEAL_PART = 0.25;
/** Si la oleada no acaba porque quedan enemigos que no llegan hasta ti, a los LULL s se les trae junto a ti. */
export const LULL = 20;

export interface Arena {
  /** Oleada en curso (o la siguiente, en el descanso: empieza en 0). */
  n: number;
  phase: 'rest' | 'fight';
  /** Segundos que faltan para que acabe el descanso o para que entre el siguiente enemigo. */
  t: number;
  /** Cuántos faltan por entrar y cuántos de ellos serán élites. */
  todo: number; elites: number;
  boss: boolean;
  /** Oleadas superadas. */
  cleared: number;
  /** Segundos que llevan sin entrar enemigos nuevos y sin acabarse la oleada. */
  lull?: number;
}

export const waveSize = (n: number) => 4 + 2 * n;
export const tierOf = (n: number) => (n <= 20 ? 1 + Math.floor((n - 1) / 2) : n - 10);
export const aliveCap = (n: number) => Math.min(18, 6 + Math.floor(n / 2));
export const isBossWave = (n: number) => n > 0 && n % BOSS_EVERY === 0;
export const eliteCount = (n: number) => (n < 3 ? 0 : Math.min(4, 1 + Math.floor((n - 3) / 4)));

/** Quién puede entrar en una oleada. Se desbloquean con el nivel de dificultad. */
const UNLOCK: Record<string, number> = { bug: 1, worm: 1, spyware: 2, zombie: 2, dependency: 2, miner: 3, leak: 3, tape: 3, waf: 4 };
export function poolOf(theme: Theme, tier: number): string[] {
  return theme.enemies.filter(d => (UNLOCK[d.id] ?? Infinity) <= tier && d.behaviour !== 'boss').map(d => d.id);
}

/** La sala: un rectángulo con unos pilares para esconderse y rodear, centrado en el mapa. */
export function arenaTiles(s: GameState): { tiles: number[]; x0: number; y0: number } {
  const tiles = new Array<number>(s.w * s.h).fill(WALL);
  const x0 = (s.w - ARENA_W) >> 1, y0 = (s.h - ARENA_H) >> 1;
  for (let y = y0; y < y0 + ARENA_H; y++) for (let x = x0; x < x0 + ARENA_W; x++) tiles[y * s.w + x] = FLOOR;
  const pillar = (px: number, py: number) => { for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) tiles[(py + dy) * s.w + px + dx] = WALL; };
  for (const [ax, ay] of [[6, 4], [22, 4], [6, 12], [22, 12], [14, 2], [14, 14]]) pillar(x0 + ax + int(s, -1, 1), y0 + ay + (ay === 2 || ay === 14 ? 0 : int(s, -1, 1)));
  return { tiles, x0, y0 };
}

/** Un hueco de la sala lejos de ti y de los demás, o null. */
function spot(g: Game, minGap: number): Pos | null {
  const s = g.s;
  for (let i = 0; i < 80; i++) {
    const p = { x: int(s, 0, s.w - 1) + 0.5, y: int(s, 0, s.h - 1) + 0.5 };
    if (!g.fits(p.x, p.y, 0.4)) continue;
    if (Math.hypot(p.x - s.player.x, p.y - s.player.y) < minGap) continue;
    if (s.enemies.some(e => Math.hypot(e.x - p.x, e.y - p.y) < 1.1)) continue;
    return p;
  }
  return null;
}

/** Empieza la oleada que toca. */
export function begin(g: Game) {
  const s = g.s, a = s.arena!;
  a.n++; a.phase = 'fight'; a.boss = isBossWave(a.n); a.t = 0;
  s.floor = s.built = tierOf(a.n);
  a.elites = a.boss ? 0 : eliteCount(a.n);
  a.todo = a.boss ? 4 + a.n : waveSize(a.n);
  s.player.invuln = Math.max(s.player.invuln, 0.5);
  if (a.boss) {
    const at = spot(g, 8) ?? { x: s.player.x + 6, y: s.player.y };
    const boss = g.spawn(g.theme.bossId, at);
    const grown = Math.round(boss.maxHp * (1 + BOSS_GROWTH * (a.n / BOSS_EVERY - 1)));
    Object.assign(boss, { hp: grown, maxHp: grown, awake: true, born: BORN * 1.6 });
    g.show('incident', at, { text: g.theme.waves!.bossShout, targets: [at] });
  }
  g.show('text', s.player, { text: g.theme.waves!.start(a.n) });
  g.log(a.boss ? g.theme.waves!.bossLog(a.n) : g.theme.waves!.startLog(a.n));
  g.events.push('incident');
}

/** Terminar la oleada: se cura algo, se elige un parche y empieza el descanso. */
function finish(g: Game) {
  const s = g.s, a = s.arena!, p = s.player;
  a.cleared = a.n; a.phase = 'rest'; a.t = REST_TIME;
  const before = p.hp;
  p.hp = Math.min(p.maxHp, p.hp + Math.ceil(p.maxHp * HEAL_PART));
  p.cpu = p.maxCpu;
  s.projectiles = []; s.lobs = [];
  // Una cura suelta cada dos oleadas, en el centro de la sala.
  if (a.n % 2 === 0) {
    const heal = g.theme.items.find(i => i.kind === 'heal')!;
    const c = { x: (s.w >> 1) + 0.5, y: (s.h >> 1) + 0.5 };
    if (g.fits(c.x, c.y, 0.3)) s.items.push({ ...c, def: heal.id });
  }
  g.offerPick();
  g.log(g.theme.waves!.cleared(a.n));
  // El efecto «rest» dibuja un hilo hasta `targets[0]` y el número `value`: sin ellos la interfaz falla y se para el juego.
  g.show('rest', p, { text: g.theme.waves!.cleared(a.n), value: p.hp - before, targets: [{ x: p.x, y: p.y }] });
  g.events.push('resolved');
}

/** Un tick del director de oleadas. */
export function step(g: Game) {
  const s = g.s, a = s.arena!;
  if (a.phase === 'rest') {
    a.t -= 1 / 60;
    if (a.t <= 0) begin(g);
    return;
  }
  a.t -= 1 / 60;
  const alive = s.enemies.length;
  if (a.todo > 0 && a.t <= 0 && alive < aliveCap(a.n)) {
    const d = poolOf(g.theme, s.floor);
    const at = spot(g, SPAWN_GAP);
    if (at && d.length) {
      const e = g.spawn(pick(s, d), at);
      Object.assign(e, { awake: true, born: BORN } as Partial<Enemy>);
      // Los élites se reparten a lo largo de la oleada, no todos juntos.
      if (a.elites > 0 && a.todo <= a.elites * Math.ceil(waveSize(a.n) / (a.elites + 1)) && random(s) < 0.5) { g.promote(e, pick(s, g.theme.elites.map(x => x.id))); a.elites--; }
      a.todo--;
    }
    a.t = SPAWN_EVERY;
  }
  if (a.todo === 0 && !s.enemies.length) finish(g);
  else if (a.todo === 0) {
    a.lull = (a.lull ?? 0) + 1 / 60;
    if (a.lull >= LULL) { a.lull = 0; gather(g); }
  } else a.lull = 0;
}

/** Los que quedan y no vienen (atascados, tras un pilar, fuera de alcance) reaparecen cerca, con su aviso: la oleada siempre puede acabar. */
function gather(g: Game) {
  const s = g.s, p = s.player;
  const spots: Pos[] = [];
  for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
    const at = { x: x + 0.5, y: y + 0.5 }, d = Math.hypot(at.x - p.x, at.y - p.y);
    if (d >= 4.5 && d <= 8 && g.fits(at.x, at.y, 0.4)) spots.push(at);
  }
  for (const e of s.enemies) {
    if (e.boss || !spots.length || Math.hypot(e.x - p.x, e.y - p.y) <= 8) continue;
    const at = spots.splice(int(s, 0, spots.length - 1), 1)[0];
    Object.assign(e, { x: at.x, y: at.y, awake: true, born: BORN, act: null, kx: 0, ky: 0, stun: 0 });
    g.show('text', at, { text: 'refuerzo' });
  }
}

export const newArena = (): Arena => ({ n: 0, phase: 'rest', t: FIRST_REST, todo: 0, elites: 0, boss: false, cleared: 0 });
