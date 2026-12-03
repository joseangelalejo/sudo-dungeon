/**
 * El jefe del acto 2, El Orquestador: un núcleo que salta entre cuatro nodos en las esquinas de la sala final.
 * Cada ataque se avisa y usa la geometría de hitbox.ts, la misma que dibuja la interfaz.
 * La parte común con El Legacy (fases, intocable al cambiar, sala) vive en `e.boss`; lo propio, en `e.orch`.
 */
import { DT, PLAYER_R, COPY_BORN, type Game } from './game';
import { inGap, loopRadius, orchNodes, orchQuarter, beamAngle, beamLive, touchCircle, touchRect, touchSegment } from './hitbox';
import { legacySees } from './legacy';
import { int, random } from './rng';
import type { Enemy, OrchBeam, OrchDef, OrchKind, OrchMove, OrchState, Pos } from './types';

/** Lo que quita cada ataque respecto al ataque base del jefe. */
const POWER: Record<'deploy' | 'beam' | 'jump' | 'quarters' | 'loop', number> = { deploy: 0, beam: -2, jump: 0, quarters: -2, loop: -1 };
const ROTATION: Record<1 | 2 | 3, OrchKind[]> = {
  1: ['beam', 'deploy', 'jump', 'beam', 'jump'],
  2: ['beam', 'jump', 'deploy', 'jump'],
  3: ['quarters', 'loop', 'quarters', 'loop'],
};
/** Descanso antes del primer ataque y lo que sigue quieto tras caer en un nodo. */
const OPENING = 1.2, LANDED = 0.3, SETTLE = 0.35, PAUSE = 0.35;

export const newOrch = (): OrchState => ({ node: -1, rest: OPENING, move: null, next: 0, count: 0, split: false, loops: 0 });

const hurt = (g: Game, e: Enemy, extra: number) => g.hit(g.enemyPower(g.enemyDef(e).atk + extra), g.enemyName(e));
const angleTo = (from: Pos, to: Pos) => Math.atan2(to.y - from.y, to.x - from.x);
/** Las copias vivas de este jefe. */
export const copiesOf = (g: Game, e: Enemy) => g.s.enemies.filter(o => o.owner === e.uid && g.enemyDef(o).inert);
const pods = (g: Game, e: Enemy, id: string) => g.s.enemies.filter(o => o.owner === e.uid && o.def === id).length;
/** En qué cuarto de la sala está el cuerpo (el mismo orden que los nodos). */
export function quarterOf(g: Game, e: Enemy, at: Pos): number {
  const a = e.boss!.area, right = at.x >= (a.x0 + a.x1) / 2, low = at.y >= (a.y0 + a.y1) / 2;
  return low ? (right ? 2 : 3) : right ? 1 : 0;
}

/** Quién emite haces en este momento: el núcleo y las copias. */
function sources(g: Game, e: Enemy): Enemy[] { return [e, ...copiesOf(g, e)]; }

/** Los golpes no le entran mientras queden copias; parado (reconciliando o apagado) le entran más. */
export function orchDamage(g: Game, e: Enemy, dmg: number): number {
  const d = g.enemyDef(e).orch!, o = e.orch!;
  if (copiesOf(g, e).length) return 0;
  const kind = o.move?.kind;
  return kind === 'sync' || kind === 'off' ? Math.round(dmg * (1 + d.sync.bonus)) : dmg;
}

/** Al cambiar de fase no queda nada a medias: se van las copias y empieza la rotación nueva. */
export function orchPhase(g: Game, e: Enemy) {
  const d = g.enemyDef(e).orch!, o = (e.orch ??= newOrch());
  const gone = new Set(copiesOf(g, e));
  g.s.enemies = g.s.enemies.filter(x => !gone.has(x));
  o.move = null; o.next = 0; o.count = 0; o.split = false; o.rest = d.rest[e.boss!.phase - 1];
}

/** Al morir se van sus copias: no deben quedar flotando sin él. */
export function orchGone(g: Game, e: Enemy) {
  const gone = new Set(copiesOf(g, e));
  g.s.enemies = g.s.enemies.filter(x => !gone.has(x));
}

function choose(g: Game, e: Enemy, d: OrchDef): OrchKind {
  const b = e.boss!, o = e.orch!;
  if (b.phase === 2) {
    if (o.split) return 'beam';
    if (o.count >= d.split.every) return 'split';
  }
  const list = ROTATION[b.phase], kind = list[o.next++ % list.length];
  return kind === 'deploy' && pods(g, e, d.deploy.pod) >= d.deploy.max ? 'beam' : kind;
}

/** Un hueco del suelo donde cabe el cuerpo, o null. */
const floorAt = (g: Game, p: Pos, r: number): Pos | null => (g.fits(p.x, p.y, r) ? p : null);

/** Cuartos que se activan en una tanda: el tuyo casi siempre, para que haya que moverse; nunca más de `max`. */
function pickRooms(g: Game, e: Enemy, d: OrchDef, round: number): number[] {
  const mine = quarterOf(g, e, g.s.player), want = Math.min(d.quarters.max, round === 0 ? 1 : 2), out: number[] = [];
  if (random(g.s) < 0.8) out.push(mine);
  while (out.length < want) { const q = int(g.s, 0, 3); if (!out.includes(q)) out.push(q); }
  return out;
}

function waveAngle(g: Game, e: Enemy): number {
  // El hueco no sale donde estás: hay que ir a buscarlo, o atravesar la onda esquivando.
  return angleTo(e, g.s.player) + (int(g.s, 0, 1) ? 1 : -1) * (0.8 + random(g.s) * 0.6);
}

function begin(g: Game, e: Enemy, d: OrchDef, kind: OrchKind) {
  const o = e.orch!, b = e.boss!, p = g.s.player, move: OrchMove = { kind, age: 0 };
  o.move = move;
  if (kind !== 'split' && kind !== 'sync' && kind !== 'off') o.count++;
  if (kind === 'deploy') {
    // La primera cae sobre ti; las demás, repartidas a tu alrededor.
    const base = random(g.s) * Math.PI * 2, spots: Pos[] = [{ x: p.x, y: p.y }];
    for (let i = 1; i < d.deploy.count; i++) {
      const a = base + (i * Math.PI * 2) / d.deploy.count, spot = floorAt(g, { x: p.x + Math.cos(a) * 2.4, y: p.y + Math.sin(a) * 2.4 }, 0.3) ?? floorAt(g, { x: p.x + Math.cos(a) * 1.4, y: p.y + Math.sin(a) * 1.4 }, 0.3);
      if (spot) spots.push(spot);
    }
    move.spots = spots; g.events.push('slots');
  } else if (kind === 'beam') {
    // Cada haz arranca a un cuarto de vuelta de donde estás: si te quedas quieto, te alcanza a mitad de giro.
    move.beams = sources(g, e).map((s): OrchBeam => {
      const dir = int(g.s, 0, 1) ? 1 : -1;
      return { uid: s.uid, a0: angleTo(s, p) - dir * (Math.PI / 2 + (random(g.s) - 0.5) * 0.5), dir };
    });
    g.events.push('warn');
  } else if (kind === 'jump') {
    const from = o.node, free = [0, 1, 2, 3].filter(n => n !== from);
    move.to = free[int(g.s, 0, free.length - 1)];
    move.spots = [orchNodes(b.area)[move.to]];
    g.events.push('warn');
  } else if (kind === 'split') {
    const all = [0, 1, 2, 3];
    for (let i = all.length - 1; i > 0; i--) { const j = int(g.s, 0, i); [all[i], all[j]] = [all[j], all[i]]; }
    move.nodes = all.slice(0, 3);
    g.events.push('warn'); g.show('text', e, { text: g.theme.ui.orchSplit });
  } else if (kind === 'sync') {
    g.events.push('hang'); g.show('text', e, { text: g.theme.ui.orchSync });
  } else if (kind === 'quarters') {
    move.round = 0; move.rooms = pickRooms(g, e, d, 0); g.events.push('warn');
  } else if (kind === 'loop') {
    move.round = 0; move.angle = waveAngle(g, e); g.events.push('warn');
  }
}

function finish(e: Enemy, d: OrchDef, extra = 0) {
  const o = e.orch!;
  o.move = null; o.rest = d.rest[e.boss!.phase - 1] + extra;
}

/** Hace avanzar el ataque en curso. */
function advance(g: Game, e: Enemy, d: OrchDef, m: OrchMove) {
  const p = g.s.player, o = e.orch!, b = e.boss!, before = m.age;
  m.age += DT;
  const crossed = (t: number) => before < t && m.age >= t;
  if (m.kind === 'deploy') {
    const q = d.deploy;
    if (crossed(q.warn)) {
      for (const spot of m.spots!) {
        if (!m.hit && touchCircle(spot, q.radius, p, PLAYER_R) && hurt(g, e, POWER.deploy)) m.hit = true;
        g.show('land', spot, { value: q.radius });
        if (pods(g, e, q.pod) < q.max) {
          const pod = g.spawn(q.pod, g.fits(spot.x, spot.y, 0.32) ? spot : e);
          Object.assign(pod, { awake: true, cooldown: 0.8, copy: true, heir: true, born: COPY_BORN, owner: e.uid });
        }
      }
      g.events.push('land');
    }
    if (m.age >= q.warn + 0.4) finish(e, d);
  } else if (m.kind === 'beam') {
    const q = d.beam;
    if (crossed(q.warn)) g.events.push('tray');
    if (beamLive(d, m)) {
      for (const beam of m.beams!) {
        const src = beam.uid === e.uid ? e : g.s.enemies.find(x => x.uid === beam.uid);
        if (!src || beam.hit) continue;
        const a = beamAngle(d, beam, m), len = g.reachClear(src, a, q.length), tip = { x: src.x + Math.cos(a) * len, y: src.y + Math.sin(a) * len };
        const at = touchSegment(src, tip, q.width / 2, p, PLAYER_R);
        if (at && g.clearPath(src, at) && hurt(g, e, POWER.beam)) beam.hit = true;
      }
    }
    if (m.age >= q.warn + q.sweep + 0.25) finish(e, d);
  } else if (m.kind === 'jump') {
    const q = d.jump;
    if (crossed(q.warn)) {
      const to = m.spots![0];
      e.x = to.x; e.y = to.y; o.node = m.to!;
      if (touchCircle(to, q.radius, p, PLAYER_R)) hurt(g, e, POWER.jump);
      g.show('land', to, { value: q.radius }); g.events.push('land');
    }
    if (m.age >= q.warn + LANDED) finish(e, d);
  } else if (m.kind === 'split') {
    const q = d.split;
    if (crossed(q.warn)) {
      // Se reparte entre tres nodos al azar: el auténtico es el que tiene el LED verde fijo.
      const nodes = orchNodes(b.area), real = int(g.s, 0, 2);
      m.nodes!.forEach((n, i) => {
        const at = nodes[n];
        if (i === real) { e.x = at.x; e.y = at.y; o.node = n; return; }
        const copy = g.spawn(q.copy, at);
        copy.hp = copy.maxHp = Math.max(1, Math.round(e.maxHp * q.hp));
        Object.assign(copy, { awake: true, copy: true, heir: true, born: COPY_BORN, owner: e.uid });
      });
      o.split = true; o.count = 0;
      g.events.push('split');
    }
    if (m.age >= q.warn + SETTLE) finish(e, d);
  } else if (m.kind === 'sync') {
    if (m.age >= d.sync.time) finish(e, d);
  } else if (m.kind === 'quarters') {
    const q = d.quarters, live = m.age > q.warn && m.age <= q.warn + q.live;
    if (crossed(q.warn)) g.events.push('surge');
    if (live && !m.hit && g.isFloor(p.x, p.y) && m.rooms!.some(i => touchRect(orchQuarter(b.area, i), p, PLAYER_R * 0.5)) && hurt(g, e, POWER.quarters)) m.hit = true;
    if (m.age >= q.warn + q.live + PAUSE) {
      const round = (m.round ?? 0) + 1;
      if (round >= q.rounds) { finish(e, d); return; }
      m.round = round; m.age = 0; m.hit = false; m.rooms = pickRooms(g, e, d, round); g.events.push('warn');
    }
  } else if (m.kind === 'loop') {
    const q = d.loop;
    if (crossed(q.count)) g.events.push('ring');
    const radius = loopRadius(d, m, d.body);
    if (radius && !m.hit) {
      const dist = Math.hypot(p.x - e.x, p.y - e.y), angle = Math.atan2(p.y - e.y, p.x - e.x);
      if (Math.abs(dist - radius) <= q.width / 2 + PLAYER_R * 0.5 && !inGap(angle, m.angle!, q.gap) && g.clearPath(e, p)) {
        // Cada onda cuenta una vez: la esquives o te alcance.
        m.hit = true;
        hurt(g, e, POWER.loop);
      }
    }
    if (radius >= q.reach) {
      const wave = (m.round ?? 0) + 1;
      if (wave >= q.waves) {
        // Tres ondas y se apaga; cada reinicio dura más.
        const len = q.off[Math.min(o.loops, q.off.length - 1)];
        o.loops++;
        o.move = { kind: 'off', age: 0, time: len };
        g.events.push('shutdown'); g.show('text', e, { text: g.theme.ui.orchOff });
        return;
      }
      m.round = wave; m.age = 0; m.hit = false; m.angle = waveAngle(g, e); g.events.push('warn');
    }
  } else if (m.kind === 'off') {
    if (m.age >= m.time!) finish(e, d);
  }
}

export function updateOrch(g: Game, e: Enemy) {
  const d = g.enemyDef(e).orch!, b = (e.boss!), o = (e.orch ??= newOrch());
  if (b.shift) { b.shift = Math.max(0, b.shift - DT); return; }
  if (o.move) { advance(g, e, d, o.move); return; }
  o.rest = Math.max(0, o.rest - DT);
  if (g.s.status !== 'playing' || !legacySees(g, e)) return;
  // Cuando caen las últimas copias, se queda parado: es el momento de pegarle.
  if (o.split && !copiesOf(g, e).length) { o.split = false; begin(g, e, d, 'sync'); return; }
  if (!o.rest) begin(g, e, d, choose(g, e, d));
}

/** Al continuar una partida guardada no queda ningún ataque a medias: ya no tendría su aviso. */
export function orchResume(e: Enemy) {
  if (!e.orch) return;
  e.orch.move = null; e.orch.rest = Math.max(e.orch.rest, OPENING);
}
