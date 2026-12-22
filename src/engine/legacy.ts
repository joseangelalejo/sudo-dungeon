/**
 * El jefe por fases (en esta ambientación, El Legacy): un cuerpo enorme que no se puede empujar ni cortar.
 * Cada ataque se avisa y usa la geometría de hitbox.ts, la misma que dibuja la interfaz.
 */
import { DT, PLAYER_R, COPY_BORN, type Game } from './game';
import { ringRadius, stripBands, touchCircle, touchRect, touchSegment, trayLength, inGap } from './hitbox';
import { int, random } from './rng';
import { orchPhase } from './orchestrator';
import type { BossBase, Enemy, LegacyDef, LegacyMove, LegacyMoveKind, LegacyState, Pos, Rect } from './types';

/** El orden de los ataques en cada fase. Si te pegas a él, el latigazo se cuela en su turno. */
const ROTATION: Record<LegacyState['phase'], LegacyMoveKind[]> = {
  1: ['tray', 'print', 'tray', 'print'],
  2: ['strips', 'print', 'summon', 'tray', 'strips', 'print'],
  3: ['ring', 'tray', 'ring', 'print'],
};
/** Lo que quita cada ataque respecto al ataque base del jefe. */
const POWER = { tray: 1, whip: 0, paper: -5, strips: -2, ring: 0 };
/** El Calor del jefe blindado, lleno. */
export const HEAT_FULL = 100;
/** Descanso antes del primer ataque. */
const OPENING = 1.2;
/** Hasta dónde ve. */
const SIGHT = 16;

export const legacyArea = (at: Pos): Rect => ({ x0: Math.floor(at.x) - 6, y0: Math.floor(at.y) - 4, x1: Math.floor(at.x) + 7, y1: Math.floor(at.y) + 5 });
export const newLegacy = (area: Rect): LegacyState => ({ phase: 1, shift: 0, rest: OPENING, move: null, next: 0, count: 0, area });

/**
 * ¿Te ve? Se mira desde el centro y desde su contorno: si algún punto de su cuerpo se puede golpear, él
 * también puede ver a quien lo golpea, así que no hay esquina desde la que pegarle sin que responda.
 */
export function legacySees(g: Game, e: Enemy): boolean {
  const p = g.s.player, r = g.hurtRadius(e);
  if (Math.hypot(p.x - e.x, p.y - e.y) > SIGHT) return false;
  if (g.clearPath(e, p)) return true;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2, q = { x: e.x + Math.cos(a) * r, y: e.y + Math.sin(a) * r };
    if (g.isFloor(q.x, q.y) && g.clearPath(q, p)) return true;
  }
  return false;
}

/** Colgado, los golpes le entran más. */
export function legacyDamage(g: Game, e: Enemy, dmg: number) {
  const b = e.boss!, d = g.enemyDef(e).legacy;
  if (b.move?.kind === 'hang') return Math.round(dmg * (1 + (d?.hang.bonus ?? 0.25)));
  if (!d?.overheat || b.shift) return dmg;
  // Blindado: pasa solo parte del golpe, y cada golpe que pasa lo calienta. Al llenarse el Calor se cuelga.
  const through = Math.max(1, Math.round(dmg * d.overheat.armor));
  b.heat = Math.min(HEAT_FULL, (b.heat ?? 0) + (through / (e.maxHp * d.overheat.per)) * HEAT_FULL);
  if (b.heat >= HEAT_FULL && g.s.status === 'playing') {
    b.heat = 0; b.move = { kind: 'hang', age: 0, dx: 0, dy: 0 };
    g.show('hang', e, { text: '¡Sobrecalentado!' }); g.events.push('hang');
  }
  return through;
}

/**
 * Al bajar de cada umbral cambia de fase. La vida se queda justo en la marca, para que un golpe enorme no
 * se salte una fase; durante el cambio es intocable y sus disparos desaparecen.
 */
export function legacyPhase(g: Game, e: Enemy) {
  const b = e.boss!, def = g.enemyDef(e), d: BossBase = def.legacy ?? def.orch!;
  if (b.phase === 3) return;
  const mark = Math.ceil(e.maxHp * d.at[b.phase - 1]);
  if (e.hp > mark) return;
  e.hp = mark;
  b.phase = (b.phase + 1) as 2 | 3;
  b.shift = d.shift; b.move = null; b.next = 0; b.count = 0; b.rest = d.rest[b.phase - 1]; b.last = undefined; b.heat = 0;
  g.s.projectiles = g.s.projectiles.filter(q => q.friendly);
  g.show('phase', e, { value: b.phase, text: d.names[b.phase - 1], id: e.def });
  g.events.push('phase');
  if (def.orch) orchPhase(g, e);
}

/** Su cuerpo ocupa sitio: no te puedes meter dentro. */
export function legacyPush(g: Game) {
  const p = g.s.player;
  for (const e of g.s.enemies) {
    if (!e.boss) continue;
    const min = g.radius(e) + PLAYER_R * 0.5, dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy);
    if (d >= min) continue;
    const k = d > 0.001 ? (min - d) / d : 0;
    g.slide(p, d > 0.001 ? dx * k : 0, d > 0.001 ? dy * k : min, PLAYER_R);
  }
}

const toward = (from: Pos, to: Pos): Pos => {
  const dx = to.x - from.x, dy = to.y - from.y, len = Math.hypot(dx, dy);
  return len > 0.001 ? { x: dx / len, y: dy / len } : { x: 0, y: 1 };
};
const hurt = (g: Game, e: Enemy, extra: number) => g.hit(g.enemyPower(g.enemyDef(e).atk + extra), g.enemyName(e));
const minions = (g: Game) => g.s.enemies.filter(o => o.heir).length;

/** Qué toca ahora. */
function choose(g: Game, e: Enemy, d: LegacyDef): LegacyMoveKind {
  const b = e.boss!, near = Math.hypot(g.s.player.x - e.x, g.s.player.y - e.y) <= d.whip.near;
  if (!d.overheat && b.phase === 2 && b.count >= d.hang.every) return 'hang';
  if (near && b.last !== 'whip') return 'whip';
  const list = ROTATION[b.phase], kind = list[b.next++ % list.length];
  return kind === 'summon' && minions(g) >= d.summon.max ? 'tray' : kind;
}

function start(g: Game, e: Enemy, d: LegacyDef, kind: LegacyMoveKind) {
  const b = e.boss!, dir = toward(e, g.s.player), move: LegacyMove = { kind, age: 0, dx: dir.x, dy: dir.y };
  b.move = move; b.last = kind;
  if (kind === 'hang') { b.count = 0; g.show('hang', e); g.events.push('hang'); return; }
  b.count++;
  if (kind === 'tray') move.length = d.tray.length;
  if (kind === 'print') move.burst = 0;
  if (kind === 'strips') {
    // Alterna tumbadas y de pie, y cada vez cambia dónde quedan los huecos.
    move.axis = b.next % 2 ? 'x' : 'y'; move.offset = random(g.s) * d.strips.period;
    g.events.push('strips'); return;
  }
  if (kind === 'ring') {
    // El hueco no sale donde estás: hay que ir a buscarlo, o atravesar el anillo esquivando.
    move.angle = Math.atan2(dir.y, dir.x) + (int(g.s, 0, 1) ? 1 : -1) * (0.8 + random(g.s) * 0.6);
  }
  if (kind === 'summon') { g.show('slots', e); g.events.push('slots'); return; }
  g.events.push('warn');
}

function finish(e: Enemy, d: LegacyDef) {
  const b = e.boss!;
  b.move = null; b.rest = d.rest[b.phase - 1];
}

/** Hace avanzar el ataque en curso. */
function advance(g: Game, e: Enemy, d: LegacyDef, m: LegacyMove) {
  const p = g.s.player, before = m.age;
  m.age += DT;
  const crossed = (t: number) => before < t && m.age >= t;
  if (m.kind === 'tray') {
    const t = d.tray;
    // Sigue apuntando hasta poco antes de salir; después la franja queda fija.
    if (m.age < t.aim - t.lock) { const dir = toward(e, p); m.dx = dir.x; m.dy = dir.y; }
    m.length = g.reachClear(e, Math.atan2(m.dy, m.dx), t.length);
    if (crossed(t.aim)) g.events.push('tray');
    // Hiere solo mientras sale; ya fuera, está quieta y es tu momento.
    if (!m.hit && m.age > t.aim && before < t.aim + t.out) {
      const len = trayLength(d, m), tip = { x: e.x + m.dx * len, y: e.y + m.dy * len }, at = touchSegment(e, tip, t.width / 2, p, PLAYER_R);
      if (at && g.clearPath(e, at) && hurt(g, e, POWER.tray)) m.hit = true;
    }
    if (m.age >= t.aim + t.out + t.hold + t.back) finish(e, d);
  } else if (m.kind === 'print') {
    const q = d.print, at = ((m.burst ?? 0) + 1) * q.warn;
    if (!crossed(at)) return;
    const base = Math.atan2(m.dy, m.dx), step = q.spread / (q.count - 1);
    for (let i = 0; i < q.count; i++) {
      const a = base - q.spread / 2 + i * step;
      g.shoot(e, { x: Math.cos(a), y: Math.sin(a) }, q.speed, q.range / q.speed, g.enemyPower(g.enemyDef(e).atk + POWER.paper), false, g.enemyName(e), false, { look: 'paper' });
    }
    g.events.push('print');
    m.burst = (m.burst ?? 0) + 1;
    if (m.burst >= q.bursts) { finish(e, d); return; }
    // La siguiente ráfaga se corre medio paso, para que el hueco bueno cambie.
    const dir = toward(e, p), a = Math.atan2(dir.y, dir.x) + (m.burst % 2 ? step / 2 : 0);
    m.dx = Math.cos(a); m.dy = Math.sin(a);
  } else if (m.kind === 'whip') {
    if (m.age < d.whip.windup) return;
    const at = touchCircle(e, d.whip.radius, p, PLAYER_R);
    if (at && g.clearPath(e, at)) hurt(g, e, POWER.whip);
    g.show('lash', e, { value: d.whip.radius });
    g.events.push('lash');
    finish(e, d);
  } else if (m.kind === 'strips') {
    const q = d.strips;
    if (m.age <= q.warn) return;
    if (before <= q.warn) { g.events.push('surge'); g.show('surge', e); }
    if (!m.hit && stripBands(d, e.boss!.area, m).some(band => touchRect(band, p, PLAYER_R * 0.5)) && g.isFloor(p.x, p.y) && hurt(g, e, POWER.strips)) m.hit = true;
    if (m.age >= q.warn + q.live) finish(e, d);
  } else if (m.kind === 'summon') {
    if (m.age < d.summon.open) return;
    for (let i = minions(g); i < d.summon.max; i++) {
      const side = i % 2 ? 1 : -1, spot = { x: e.x + side * (g.radius(e) + 0.7), y: e.y + 0.3 };
      const at = g.fits(spot.x, spot.y, 0.32) ? spot : { x: e.x, y: e.y + g.radius(e) + 0.6 };
      const z = g.spawn(d.summon.id, g.fits(at.x, at.y, 0.32) ? at : e);
      Object.assign(z, { awake: true, cooldown: 0.8, copy: true, heir: true, born: COPY_BORN });
    }
    finish(e, d);
  } else if (m.kind === 'ring') {
    const q = d.ring;
    if (crossed(q.charge)) g.events.push('ring');
    const radius = ringRadius(d, m);
    if (radius && !m.hit) {
      const dist = Math.hypot(p.x - e.x, p.y - e.y), angle = Math.atan2(p.y - e.y, p.x - e.x);
      if (Math.abs(dist - radius) <= q.width / 2 + PLAYER_R * 0.5 && !inGap(angle, m.angle!, q.gap) && g.clearPath(e, p)) {
        // Cada anillo cuenta una vez: lo esquives o te alcance.
        m.hit = true;
        hurt(g, e, POWER.ring);
      }
    }
    if (radius >= q.reach) finish(e, d);
  } else if (m.age >= d.hang.time) finish(e, d);
}

export function updateLegacy(g: Game, e: Enemy) {
  const d = g.enemyDef(e).legacy!, b = (e.boss ??= newLegacy(legacyArea(e)));
  if (b.shift) { b.shift = Math.max(0, b.shift - DT); return; }
  const sees = legacySees(g, e);
  // En la última fase se arrastra hacia ti, también mientras apunta; con un ataque ya lanzado se queda quieto.
  if (b.phase === 3 && !b.move && sees && Math.hypot(g.s.player.x - e.x, g.s.player.y - e.y) > g.radius(e) + 0.8) {
    const dir = toward(e, g.s.player);
    g.slide(e, dir.x * d.crawl * DT, dir.y * d.crawl * DT, g.radius(e));
  }
  if (b.move) { advance(g, e, d, b.move); return; }
  b.rest = Math.max(0, b.rest - DT);
  // Solo empieza a atacar cuando te ve; si te escondes, espera. No recupera vida.
  if (!b.rest && sees && g.s.status === 'playing') start(g, e, d, choose(g, e, d));
}

/** Al continuar una partida guardada no queda ningún ataque a medias: ya no tendría su aviso. */
export function legacyResume(e: Enemy) {
  if (!e.boss) return;
  // Colgado no hace daño y no tiene aviso que perder: sigue colgado hasta que se le acabe el tiempo.
  if (e.boss.move?.kind !== 'hang') e.boss.move = null;
  e.boss.rest = Math.max(e.boss.rest, OPENING);
}
