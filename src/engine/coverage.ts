/**
 * Acto 5: la Cobertura. Zonas de WiFi dibujadas en el suelo: dentro, los enemigos van más rápido y tú
 * recuperas CPU. Las fijas se apagan un rato pisando su regleta; la del Repetidor va con él y muere con él.
 * El dibujo usa `zonesOf`, las mismas zonas que deciden a quién afectan.
 */
import { DT, ENEMY_R, type Game } from './game';
import { int, pick } from './rng';
import type { Enemy, Pos } from './types';

export const ZONE_R = 2.4, STRIP_R = 0.55, STRIP_OFF = 8, SIGNAL_SPEED = 1.35, SIGNAL_CPU = 1;

const dist = (a: Pos, b: Pos) => Math.hypot(a.x - b.x, a.y - b.y);
type Room = { x: number; y: number; w: number; h: number };

/** Hasta tres zonas, cada una en el centro de una sala (nunca la de entrada) y con su regleta dentro de la sala. */
export function makeZones(g: Game, rooms: Room[], count: number) {
  const s = g.s, left = rooms.slice(1).filter(r => r.w >= 4 && r.h >= 4), zones = [];
  while (zones.length < count && left.length) {
    const room = left.splice(int(s, 0, left.length - 1), 1)[0];
    const x = room.x + room.w / 2, y = room.y + room.h / 2, spots: Pos[] = [];
    for (let j = room.y; j < room.y + room.h; j++) for (let i = room.x; i < room.x + room.w; i++) {
      const at = { x: i + 0.5, y: j + 0.5 }, d = dist(at, { x, y });
      if (d >= 1.5 && g.fits(at.x, at.y, ENEMY_R)) spots.push(at);
    }
    if (!spots.length) continue;
    zones.push({ x, y, r: ZONE_R, strip: pick(s, spots), off: 0 });
  }
  return zones;
}

/** Las zonas que dan señal ahora: las fijas encendidas y las de los repetidores despiertos. */
export function zonesOf(g: Game): { x: number; y: number; r: number; from?: Enemy }[] {
  const out: { x: number; y: number; r: number; from?: Enemy }[] = (g.s.zones ?? []).filter(z => z.off <= 0).map(z => ({ x: z.x, y: z.y, r: z.r }));
  for (const e of g.s.enemies) {
    const signal = g.enemyDef(e).signal;
    if (signal && e.awake && !e.born) out.push({ x: e.x, y: e.y, r: signal.radius, from: e });
  }
  return out;
}

export const covered = (g: Game, at: Pos) => zonesOf(g).some(z => dist(z, at) <= z.r);

export function updateCoverage(g: Game) {
  const s = g.s, p = s.player;
  if (s.act !== 5 || s.status !== 'playing') return;
  for (const z of s.zones ?? []) {
    const on = dist(z.strip, p) <= STRIP_R;
    if (z.off > 0) z.off = Math.max(0, z.off - DT);
    // Hay que volver a pisarla: quedarse encima no la mantiene apagada.
    else if (on && !z.pressed) {
      z.off = STRIP_OFF;
      g.show('text', z.strip, { text: 'Zona apagada' });
      g.events.push('use');
    }
    z.pressed = on;
  }
  if (p.cpu < p.maxCpu && covered(g, p)) {
    s.signal = (s.signal ?? 0) + SIGNAL_CPU * DT;
    if (s.signal >= 1) { s.signal -= 1; p.cpu = Math.min(p.maxCpu, p.cpu + 1); }
  }
}
