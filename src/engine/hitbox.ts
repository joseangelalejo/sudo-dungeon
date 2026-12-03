/** Geometría de los ataques. La usan las reglas para herir y la interfaz para dibujar: así coinciden. */
import type { EnemyAttack, LegacyDef, LegacyMove, OrchBeam, OrchDef, OrchMove, Pos, Rect } from './types';

const TAU = Math.PI * 2;
/** Radio exterior de la media luna del golpe cuerpo a cuerpo, en casillas. */
export const MELEE_REACH = 1.41;
export const SWING_TIME = 0.26;
/** La media luna recorre 2,7 radianes (unos 155 grados) centrados en la dirección del ataque. */
const SWING_SPAN = 2.7;
export const NOVA_REACH = 2.6, NOVA_TIME = 0.55;
/** Lo que recorre un disparo enemigo: algo más que la distancia desde la que dispara. */
export const shotTravel = (shot: { range: number }) => shot.range + 2.4;
/** Radio del anillo de llamas del cortafuegos: ahí se paran los disparos y ahí quema. */
export const FIREWALL_R = 1.05;

export const ease = (t: number) => 1 - (1 - t) ** 3;
/** Extremos visibles de la media luna en el instante t (0..1): `from` es la cola y `to` la punta. */
export function swingArc(angle: number, side: 1 | -1, t: number) {
  const head = ease(Math.min(1, t * 1.7)) * SWING_SPAN, tail = ease(Math.max(0, t * 1.5 - 0.5)) * SWING_SPAN;
  const at = (v: number) => angle + side * (v - SWING_SPAN / 2);
  return { from: at(tail), to: at(head) };
}
export const waveRadius = (t: number) => ease(t) * NOVA_REACH;
/** Radio con el que se dibuja un proyectil propio (3,6 y 5 píxeles de arte; una casilla son 16). */
export const shotRadius = (pierce: boolean) => (pierce ? 5 : 3.6) / 16;
/** Radio de un proyectil concreto: el de su arma o, si no lo dice, el habitual. */
export const radiusOf = (b: { r?: number; pierce: boolean }) => b.r ?? shotRadius(b.pierce);

/** Punto de un círculo (cuerpo) tocado por una onda de radio `reach`, o null si no llega. */
export function touchCircle(origin: Pos, reach: number, body: Pos, r: number): Pos | null {
  const dx = body.x - origin.x, dy = body.y - origin.y, d = Math.hypot(dx, dy);
  if (d - r > reach) return null;
  const k = d ? Math.min(1, reach / d) : 0;
  return { x: origin.x + dx * k, y: origin.y + dy * k };
}

/** Punto del sector (vértice, ángulos a-b, radio) más cercano al cuerpo, o null si no lo toca. */
export function touchSector(apex: Pos, a: number, b: number, reach: number, body: Pos, r: number): Pos | null {
  const dx = body.x - apex.x, dy = body.y - apex.y, d = Math.hypot(dx, dy);
  const start = Math.min(a, b), width = Math.abs(b - a);
  if ((((Math.atan2(dy, dx) - start) % TAU) + TAU) % TAU <= width) return touchCircle(apex, reach, body, r);
  // Fuera del ángulo: solo puede tocar por uno de los dos bordes rectos (o por el vértice).
  let best: Pos | null = null, bestGap = r;
  for (const edge of [a, b]) {
    const ux = Math.cos(edge), uy = Math.sin(edge), k = Math.max(0, Math.min(reach, dx * ux + dy * uy));
    const q = { x: apex.x + ux * k, y: apex.y + uy * k }, gap = Math.hypot(body.x - q.x, body.y - q.y);
    if (gap <= bestGap) { best = q; bestGap = gap; }
  }
  return best;
}

/** Largo visible de una estocada en el instante t (0..1): sale deprisa, aguanta y se recoge. */
export const thrustLength = (reach: number, t: number) => reach * (t < 0.7 ? ease(Math.min(1, t / 0.4)) : 1 - (t - 0.7) / 0.3);
/** Radio visible del estallido de un golpe pesado en el instante t (0..1) desde que cae. */
export const slamRadius = (radius: number, t: number) => radius * (0.45 + 0.55 * ease(Math.min(1, t / 0.7)));

/** Punto de una barra de medio grosor `width` entre a y b que toca el cuerpo, o null. */
export function touchSegment(a: Pos, b: Pos, width: number, body: Pos, r: number): Pos | null {
  const ux = b.x - a.x, uy = b.y - a.y, len = ux * ux + uy * uy;
  const k = len ? Math.max(0, Math.min(1, ((body.x - a.x) * ux + (body.y - a.y) * uy) / len)) : 0;
  const q = { x: a.x + ux * k, y: a.y + uy * k };
  return Math.hypot(body.x - q.x, body.y - q.y) <= r + width ? q : null;
}

/** Círculo que va a golpear un enemigo cuya dirección fijada es `dir`. Se dibuja en el suelo tal cual. */
export function enemyZone(attack: EnemyAttack, at: Pos, dir: Pos): { x: number; y: number; r: number } | null {
  if (attack.kind === 'slam') return { x: at.x, y: at.y, r: attack.radius };
  if (attack.kind === 'bite') return { x: at.x + dir.x * attack.offset, y: at.y + dir.y * attack.offset, r: attack.radius };
  return null;
}

/** Largo de la bandeja de CD según el tiempo del ataque: 0 mientras apunta, sale, se queda fuera y vuelve. */
export function trayLength(def: LegacyDef, move: LegacyMove): number {
  const t = def.tray, full = move.length ?? t.length, age = move.age - t.aim;
  if (age <= 0) return 0;
  if (age < t.out) return full * (age / t.out);
  if (age < t.out + t.hold) return full;
  return full * Math.max(0, 1 - (age - t.out - t.hold) / t.back);
}
/** Las franjas del suelo, recortadas a la sala. Entre una y otra queda siempre hueco. */
export function stripBands(def: LegacyDef, area: Rect, move: LegacyMove): Rect[] {
  const { width, period } = def.strips, along = move.axis === 'y';
  const from = along ? area.y0 : area.x0, to = along ? area.y1 : area.x1, out: Rect[] = [];
  for (let a = from + (move.offset ?? 0) - period; a < to; a += period) {
    const lo = Math.max(from, a), hi = Math.min(to, a + width);
    if (hi > lo) out.push(along ? { x0: area.x0, x1: area.x1, y0: lo, y1: hi } : { x0: lo, x1: hi, y0: area.y0, y1: area.y1 });
  }
  return out;
}
/** ¿Toca el cuerpo la franja? Basta con que se meta un poco: media huella. */
export const touchRect = (q: Rect, body: Pos, r: number) => body.x > q.x0 - r && body.x < q.x1 + r && body.y > q.y0 - r && body.y < q.y1 + r;
/** Radio del anillo de la pantalla azul; 0 mientras carga. */
export const ringRadius = (def: LegacyDef, move: LegacyMove) => (move.age < def.ring.charge ? 0 : def.body + (move.age - def.ring.charge) * def.ring.speed);
/** ¿Cae ese ángulo dentro del hueco? */
export const inGap = (angle: number, centre: number, width: number) => Math.abs(Math.atan2(Math.sin(angle - centre), Math.cos(angle - centre))) <= width / 2;

/** Los cuatro nodos de El Orquestador: las esquinas de la sala final, algo metidas. Orden: arriba izq., arriba der., abajo der., abajo izq. */
export function orchNodes(area: Rect): Pos[] {
  const a = 2.5;
  return [{ x: area.x0 + a, y: area.y0 + a }, { x: area.x1 - a, y: area.y0 + a }, { x: area.x1 - a, y: area.y1 - a }, { x: area.x0 + a, y: area.y1 - a }];
}
/** El cuarto de la sala que cuelga de cada nodo (mismo orden). */
export function orchQuarter(area: Rect, i: number): Rect {
  const mx = (area.x0 + area.x1) / 2, my = (area.y0 + area.y1) / 2;
  return { x0: i === 1 || i === 2 ? mx : area.x0, x1: i === 1 || i === 2 ? area.x1 : mx, y0: i >= 2 ? my : area.y0, y1: i >= 2 ? area.y1 : my };
}
/** Ángulo de un haz: quieto mientras avisa y luego media vuelta en `sweep` s. */
export function beamAngle(def: OrchDef, beam: OrchBeam, move: OrchMove) {
  const k = Math.max(0, Math.min(1, (move.age - def.beam.warn) / def.beam.sweep));
  return beam.a0 + beam.dir * Math.PI * k;
}
/** ¿Está el haz barriendo? */
export const beamLive = (def: OrchDef, move: OrchMove) => move.age >= def.beam.warn && move.age < def.beam.warn + def.beam.sweep;
/** Radio de la onda en curso del reinicio en bucle (`move.age` cuenta desde su cuenta atrás); 0 mientras cuenta. */
export const loopRadius = (def: OrchDef, move: OrchMove, body: number) => (move.age < def.loop.count ? 0 : body + (move.age - def.loop.count) * def.loop.speed);
