/**
 * Lo que añade el acto 2 al motor: botnets, escudo del WAF, réplicas con retardo, autoescaladores y carriles de tráfico.
 * Cada aviso que dibuja la interfaz sale de las funciones de aquí, las mismas que deciden quién recibe daño.
 */
import { lineOfSight } from './fov';
import { DT, ENEMY_R, PLAYER_R, COPY_BORN, type Game } from './game';
import { touchCircle } from './hitbox';
import { int, random } from './rng';
import type { EchoRun, Enemy, Lane, Pos, GameState } from './types';

/** Casillas por segundo con las que arrastra un carril, y cuánto antes de invertirse parpadea. */
export const LANE_SPEED = 1.6, LANE_BLINK = 1;
/** Cuántos ticks de tu camino se guardan para la Réplica. */
export const TRACK_MAX = 150;
const TRACK_STEP = 6;

const dist = (a: Pos, b: Pos) => Math.hypot(a.x - b.x, a.y - b.y);
const wrap = (a: number) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };

/** ---- Botnet ---- */
export interface Botnet { members: Enemy[]; /** Centro de la descarga: el miembro más cercano al centro del grupo. */ anchor: Enemy; at: Pos; radius: number; /** Cuánto lleva cargándose (0 a 1); 0 si aún no ha empezado. */ k: number; armed: boolean }

/** Los grupos de bots despiertos que están lo bastante juntos, sin pared en medio, como para descargar. */
export function botnets(g: Game): Botnet[] {
  const bots = g.s.enemies.filter(e => e.awake && !e.born && e.down === undefined && g.enemyDef(e).botnet);
  const seen = new Set<number>(), out: Botnet[] = [];
  for (const a of bots) {
    if (seen.has(a.uid)) continue;
    const def = g.enemyDef(a).botnet!, comp = [a];
    seen.add(a.uid);
    for (let i = 0; i < comp.length; i++) for (const b of bots) {
      if (seen.has(b.uid) || dist(comp[i], b) > def.gather || !g.clearPath(comp[i], b)) continue;
      seen.add(b.uid); comp.push(b);
    }
    if (comp.length < def.need) continue;
    const mean = { x: comp.reduce((t, m) => t + m.x, 0) / comp.length, y: comp.reduce((t, m) => t + m.y, 0) / comp.length };
    const at = [...comp].sort((m, n) => dist(m, mean) - dist(n, mean))[0];
    const charge = Math.max(...comp.map(m => m.charge ?? -def.rest));
    out.push({ members: comp, anchor: at, at: { x: at.x, y: at.y }, radius: def.radius, k: charge > 0 ? Math.min(1, charge / def.warn) : 0, armed: charge > 0 });
  }
  return out;
}

export function updateBotnets(g: Game) {
  const s = g.s, p = s.player;
  if (!s.enemies.some(e => g.enemyDef(e).botnet)) return;
  const grouped = new Set<number>();
  for (const net of botnets(g)) {
    const lead = net.members[0], def = g.enemyDef(lead).botnet!;
    let charge = Math.max(...net.members.map(m => m.charge ?? -def.rest)) + DT;
    for (const m of net.members) grouped.add(m.uid);
    if (charge > 0 && charge - DT <= 0) g.events.push('warn');
    if (charge >= def.warn) {
      const hit = touchCircle(net.at, net.radius, p, PLAYER_R);
      g.show('discharge', net.at, { value: net.radius, targets: net.members.map(m => ({ x: m.x, y: m.y })) });
      g.events.push('zap');
      if (hit && s.status === 'playing') g.hit(g.enemyPower(g.enemyDef(lead).atk), g.enemyName(lead));
      charge = -def.rest;
    }
    for (const m of net.members) m.charge = charge;
  }
  // Quien se queda solo (o se separa) pierde la carga y tiene que volver a juntarse.
  for (const e of s.enemies) {
    const def = g.enemyDef(e).botnet;
    if (def && !grouped.has(e.uid)) e.charge = -def.rest * 0.5;
  }
}

/** ---- WAF: escudo frontal ---- */
export function shieldTick(g: Game, e: Enemy) {
  const d = g.enemyDef(e).shield!, p = g.s.player;
  e.face ??= Math.atan2(p.y - e.y, p.x - e.x);
  if (e.lower) e.lower = Math.max(0, e.lower - DT);
  if (e.act) e.acting = true;
  else if (e.acting) { e.acting = false; e.lower = d.drop; }
  if (e.act) return;
  const step = d.turn * DT, diff = wrap(Math.atan2(p.y - e.y, p.x - e.x) - e.face);
  e.face = wrap(e.face + Math.max(-step, Math.min(step, diff)));
}

/** ¿Este golpe directo, que viene de `from` (hacia el atacante, desde el enemigo), lo para el escudo? */
export function shielded(g: Game, e: Enemy, from: Pos): boolean {
  const d = g.enemyDef(e).shield;
  if (!d || e.face === undefined || e.lower || e.down !== undefined || !e.awake) return false;
  return Math.abs(wrap(Math.atan2(from.y, from.x) - e.face)) <= d.arc;
}

/** ---- Réplica con retardo ---- */
/** Los últimos `seconds` s de tu camino, de más viejo a más nuevo. */
export function trailOf(g: Game, seconds: number): Pos[] {
  const n = Math.round(seconds * 60), track = g.track.slice(-n), out: Pos[] = [];
  for (let i = track.length - 1; i >= 0; i -= TRACK_STEP) out.push({ ...track[i] });
  if (out.length && out[out.length - 1] !== track[0]) out.push({ ...track[0] });
  return out.reverse();
}
export const pathLength = (path: Pos[]) => path.reduce((t, q, i) => (i ? t + dist(path[i - 1], q) : 0), 0);

/** Devuelve true si la réplica gasta el tick en su recorrido y no hace nada más. */
export function echoTick(g: Game, e: Enemy, beforeStun: boolean): boolean {
  const d = g.enemyDef(e).echo!, p = g.s.player;
  const run = e.echo;
  if (beforeStun) {
    // Un golpe durante el aviso lo corta; durante la carrera no hay quien la pare.
    if (run?.phase === 'warn' && e.stun > 0) { delete e.echo; e.cooldown = 1.2; return false; }
    return run?.phase === 'run' ? runEcho(g, e, run, d) : false;
  }
  if (run) {
    run.age += DT;
    if (run.age >= d.delay) { Object.assign(e, run.path[0]); run.phase = 'run'; run.age = 0; run.i = 0; g.show('land', e); g.events.push('lunge'); }
    return true;
  }
  if (e.cooldown > 0 || g.track.length < TRACK_MAX * 0.6 || dist(e, p) > d.range || !lineOfSight(g.s, e, p)) return false;
  const path = trailOf(g, d.trail);
  if (path.length < 3 || pathLength(path) < 1.5) return false;
  e.echo = { phase: 'warn', age: 0, path, i: 0 };
  g.events.push('warn');
  return true;
}

function runEcho(g: Game, e: Enemy, run: EchoRun, d: NonNullable<ReturnType<Game['enemyDef']>['echo']>): boolean {
  const p = g.s.player;
  let left = d.speed * DT;
  while (left > 0 && run.i < run.path.length - 1) {
    const to = run.path[run.i + 1], gap = dist(e, to);
    if (gap <= left) { Object.assign(e, to); left -= gap; run.i++; } else { e.x += ((to.x - e.x) / gap) * left; e.y += ((to.y - e.y) / gap) * left; left = 0; }
  }
  if (!run.hit && g.s.status === 'playing' && !g.dashing && dist(e, p) < d.width + PLAYER_R) { run.hit = true; g.hit(g.enemyPower(g.enemyDef(e).atk), g.enemyName(e)); }
  if (run.i >= run.path.length - 1) { delete e.echo; e.cooldown = d.rest; e.stun = 0; }
  return true;
}

/** ---- Autoescalador ---- */
export function scalerTick(g: Game, e: Enemy) {
  const d = g.enemyDef(e).scaler!, s = g.s, p = s.player;
  const b = e.build;
  if (b) {
    b.age += DT;
    if (b.age < d.warn) return;
    const z = g.spawn(d.pod, b.at);
    Object.assign(z, { awake: true, cooldown: 0.6, copy: true, heir: true, born: COPY_BORN, owner: e.uid });
    g.show('pod', b.at, { id: d.pod });
    g.events.push('split');
    delete e.build; e.cooldown = d.every;
    return;
  }
  const range = dist(e, p), alive = s.enemies.filter(o => o.owner === e.uid).length;
  // No pelea: si te acercas, se aparta despacio.
  if (range < 3.2) { const v = 1.1 * DT, away = { x: (e.x - p.x) / (range || 1), y: (e.y - p.y) / (range || 1) }; g.slide(e, away.x * v, away.y * v, g.radius(e)); }
  if (e.cooldown > 0 || alive >= d.max || range > 9 || !lineOfSight(s, e, p)) return;
  for (let i = 0; i < 14; i++) {
    const a = random(s) * Math.PI * 2, r = 1.5 + random(s) * 1.6, at = { x: e.x + Math.cos(a) * r, y: e.y + Math.sin(a) * r };
    if (!g.fits(at.x, at.y, ENEMY_R) || !g.clearPath(e, at) || dist(at, p) < 1.6) continue;
    e.build = { at, age: 0 };
    g.events.push('warn');
    return;
  }
  e.cooldown = 0.5;
}

/** ---- Carriles de tráfico ---- */
export interface LaneNow { lane: Lane; dx: number; dy: number; /** Va a invertirse dentro de poco. */ blink: boolean }

export function lanesNow(g: Game): LaneNow[] {
  return (g.s.lanes ?? []).map(lane => {
    const period = lane.flip * 60, phase = lane.flip ? g.s.ticks % period : 0;
    const sign = (lane.flip && Math.floor(g.s.ticks / period) % 2 ? -lane.sign : lane.sign) as 1 | -1;
    return { lane, dx: lane.axis === 'x' ? sign : 0, dy: lane.axis === 'y' ? sign : 0, blink: !!lane.flip && phase >= period - LANE_BLINK * 60 };
  });
}

/** Franjas a lo largo de salas normales (nunca la de entrada, la de la bajada ni las de elegir). */
export function makeLanes(s: GameState, rooms: { x: number; y: number; w: number; h: number }[], cfg: { count: number; flip: number }): Lane[] {
  const pool = rooms.slice(1, -1).filter(r => Math.max(r.w, r.h) >= 6 && Math.min(r.w, r.h) >= 3), out: Lane[] = [];
  for (let n = 0; n < cfg.count && pool.length; n++) {
    const r = pool.splice(int(s, 0, pool.length - 1), 1)[0], axis = r.w >= r.h ? 'x' : 'y', sign: 1 | -1 = random(s) < 0.5 ? 1 : -1;
    if (axis === 'x') { const y0 = int(s, r.y, r.y + r.h - 2); out.push({ x0: r.x, x1: r.x + r.w - 1, y0, y1: y0 + 1, axis, sign, flip: cfg.flip }); }
    else { const x0 = int(s, r.x, r.x + r.w - 2); out.push({ x0, x1: x0 + 1, y0: r.y, y1: r.y + r.h - 1, axis, sign, flip: cfg.flip }); }
  }
  return out;
}

export function updateLanes(g: Game) {
  const s = g.s;
  if (!s.lanes?.length) return;
  const now = lanesNow(g);
  const push = (o: Pos, r: number) => {
    const x = Math.floor(o.x), y = Math.floor(o.y), l = now.find(n => x >= n.lane.x0 && x <= n.lane.x1 && y >= n.lane.y0 && y <= n.lane.y1);
    if (l) g.slide(o, l.dx * LANE_SPEED * DT, l.dy * LANE_SPEED * DT, r);
  };
  if (s.status === 'playing' && !g.dashing) push(s.player, PLAYER_R);
  for (const e of s.enemies) if (!e.born && !e.boss && e.elite !== 'root' && e.echo?.phase !== 'run') push(e, g.radius(e));
}
