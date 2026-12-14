/**
 * Las puertas de las bifurcaciones: el cartel que anuncia cada sala y la persiana de rack que se cierra.
 * Dónde están y cuáles están cerradas lo dice el motor; aquí solo se dibujan.
 */
import { canSee } from '../engine/fov';
import type { Game } from '../engine/game';
import { gatesOf, type GateView } from '../engine/routes';
import { FLOOR } from '../engine/map';
import type { Pos, RoomKind } from '../engine/types';
import { ART, disc, line, ring, sprite } from './art';

/** Lo que tarda en bajar la persiana. La puerta ya está cerrada para las reglas desde el primer instante. */
export const SHUTTER_TIME = 450;
/** Lo que se señala por encima de la niebla una puerta que se acaba de cerrar, para que se vea caer desde la otra sala. */
const NOTICE_TIME = 1800;
const INK = '#160d10';
/** Cada sala tiene su color y su dibujo en el cartel. Una de una versión más nueva sale con un cartel neutro. */
const SIGNS: Record<string, { color: string; icon: string } | undefined> = {
  stash: { color: '#f7922d', icon: 'chest' }, shop: { color: '#86f3e6', icon: 'vending' },
  incident: { color: '#ff5a3c', icon: '' }, coffee: { color: '#d9a066', icon: 'coffee' },
  event: { color: '#a8ec5a', icon: 'terminal' }, pipeline: { color: '#86c4ff', icon: 'terminal' },
} satisfies Record<RoomKind, { color: string; icon: string }>;
const sign = (kind: string) => SIGNS[kind] ?? { color: '#fff3da', icon: '' };

const closing = new Map<string, number>(), opening = new Map<string, number>();
const keyOf = (p: Pos) => `${Math.floor(p.x)},${Math.floor(p.y)}`;
export const slam = (targets: Pos[], now: number) => { for (const t of targets) { closing.set(keyOf(t), now); opening.delete(keyOf(t)); } };
/** La persiana vuelve a subir. */
export const lift = (targets: Pos[], now: number) => { for (const t of targets) { opening.set(keyOf(t), now); closing.delete(keyOf(t)); } };
export const resetDoors = () => { closing.clear(); opening.clear(); };

/** Mientras dura un incidente, la sala parpadea en rojo por el borde. */
export function alarm(g: CanvasRenderingContext2D, game: Game, cx: number, cy: number, now: number, still: boolean) {
  for (const fork of game.s.routes?.floor === game.s.floor ? game.s.routes.forks : []) {
    if (!fork.locked) continue;
    const r = fork.options[fork.chosen!].room, x = r.x * ART - cx, y = r.y * ART - cy, w = r.w * ART, tall = r.h * ART;
    const beat = still ? 0.5 : 0.5 + Math.sin(now / 220) * 0.5;
    g.fillStyle = `rgba(255,90,60,${0.03 + beat * 0.05})`; g.fillRect(x, y, w, tall);
    g.fillStyle = `rgba(255,90,60,${0.35 + beat * 0.45})`;
    const march = still ? 0 : Math.floor(now / 70) % 12;
    for (let k = march - 12; k < w; k += 12) { const from = Math.max(0, k), len = Math.min(w, k + 6) - from; if (len > 0) { g.fillRect(x + from, y, len, 2); g.fillRect(x + w - from - len, y + tall - 2, len, 2); } }
    for (let k = march - 12; k < tall; k += 12) { const from = Math.max(0, k), len = Math.min(tall, k + 6) - from; if (len > 0) { g.fillRect(x, y + tall - from - len, 2, len); g.fillRect(x + w - 2, y + from, 2, len); } }
  }
}

/** El umbral abierto: franja de aviso en el suelo, atravesada en el pasillo, y la caja de la persiana en los lados. */
function open(g: CanvasRenderingContext2D, x: number, y: number, along: boolean, color: string, now: number) {
  const blink = Math.floor(now / 500) % 2;
  for (let k = 0; k < ART; k += 4) {
    g.fillStyle = k % 8 ? INK : color;
    if (along) g.fillRect(x + ART / 2 - 2, y + k, 4, 4); else g.fillRect(x + k, y + ART / 2 - 2, 4, 4);
  }
  for (const end of [0, 1]) {
    const px = along ? x + ART / 2 - 3 : x + end * (ART - 4), py = along ? y + end * (ART - 4) - 2 : y + ART / 2 - 4;
    g.fillStyle = INK; g.fillRect(px - 1, py - 1, along ? 8 : 6, along ? 6 : 10);
    g.fillStyle = '#6d6a66'; g.fillRect(px, py, along ? 6 : 4, along ? 4 : 8);
    g.fillStyle = blink ? color : '#fff3da'; g.fillRect(px + 1, py + 1, 2, 2);
  }
}

/** La persiana: láminas que bajan desde arriba hasta tapar la casilla, con piloto rojo y candado. */
function shutter(g: CanvasRenderingContext2D, x: number, y: number, k: number, now: number) {
  const full = ART + 6, tall = Math.max(3, Math.round(full * k)), top = y - 6;
  g.fillStyle = INK; g.fillRect(x - 1, top - 4, ART + 2, 5);
  g.fillStyle = '#4a4744'; g.fillRect(x, top - 3, ART, 3);
  g.fillStyle = INK; g.fillRect(x, top, ART, tall);
  for (let j = 0; j + 2 < tall; j += 3) {
    g.fillStyle = j % 6 ? '#8d8880' : '#a9a294'; g.fillRect(x + 1, top + tall - j - 3, ART - 2, 2);
  }
  g.fillStyle = '#c4512a'; g.fillRect(x + 1, top + tall - 2, ART - 2, 1);
  if (k < 1) return;
  const cx = x + ART / 2;
  g.fillStyle = INK; g.fillRect(cx - 4, y + 3, 8, 7);
  g.fillStyle = '#fbd34a'; g.fillRect(cx - 3, y + 4, 6, 5);
  g.fillStyle = INK; g.fillRect(cx - 1, y + 5, 2, 3);
  g.fillStyle = INK; g.fillRect(cx - 3, y, 1, 4); g.fillRect(cx + 2, y, 1, 4); g.fillRect(cx - 2, y, 4, 1);
  disc(g, x + ART - 3, top - 2, 1.6, Math.floor(now / 350) % 2 ? '#ff5a3c' : '#8f2a24');
}

/** El cartel colgado sobre la entrada, con el dibujo de lo que hay al otro lado. */
function plate(g: CanvasRenderingContext2D, x: number, y: number, kind: string, now: number) {
  const { color, icon } = sign(kind), bob = Math.round(Math.sin(now / 420 + x) * 1), left = x - 1, top = y - 22 + bob;
  line(g, x + 3, top + 14, x + 3, y - 3, INK, 1); line(g, x + ART - 4, top + 14, x + ART - 4, y - 3, INK, 1);
  g.fillStyle = INK; g.fillRect(left - 1, top - 1, ART + 4, 17);
  g.fillStyle = color; g.fillRect(left, top, ART + 2, 15);
  g.fillStyle = '#2a1a1c'; g.fillRect(left + 1, top + 1, ART, 13);
  if (!icon) {
    // Sin dibujo propio: una exclamación (la del incidente parpadea).
    g.fillStyle = kind === 'incident' && Math.floor(now / 300) % 2 ? '#fff3da' : color;
    g.fillRect(x + 7, top + 3, 2, 6); g.fillRect(x + 7, top + 11, 2, 2); return;
  }
  const img = sprite(icon), k = Math.min(1, 14 / img.width, 13 / img.height), w = Math.round(img.width * k), h = Math.round(img.height * k);
  g.drawImage(img, Math.round(x + ART / 2 - w / 2), top + 1 + Math.floor((13 - h) / 2), w, h);
}

export interface DoorTag { x: number; y: number; text: string; color: string }
/**
 * Lo que hay que pintar de las puertas vistas: cada una con su altura para ordenarse con los personajes, y
 * los nombres de las salas que tienes a la vista y aún puedes elegir.
 */
export function doors(g: CanvasRenderingContext2D, game: Game, names: Record<RoomKind, string>, cx: number, cy: number, now: number) {
  const s = game.s, bodies: { y: number; draw: () => void }[] = [], tags: DoorTag[] = [];
  for (const gate of gatesOf(s)) {
    const i = gate.y * s.w + gate.x;
    if (!s.seen[i]) continue;
    const x = gate.x * ART - cx, y = gate.y * ART - cy;
    bodies.push({ y: y + (gate.shut ? ART - 2 : 2), draw: () => draw(g, gate, x, y, s.tiles[i - 1] === FLOOR && s.tiles[i + 1] === FLOOR, now) });
    if (gate.entry && s.routes!.forks[gate.fork].chosen === undefined && canSee(s, gate)) {
      const kind = gate.door.kind;
      tags.push({ x: x + ART / 2, y: y - 29, text: names[kind] ?? '?', color: sign(kind).color });
    }
  }
  return { bodies, tags };
}

/**
 * Lo que va por encima de la niebla. Mientras se está cerrando, la puerta de entrada de la otra sala se ve con
 * toda su luz; si queda fuera de la pantalla, una flecha en el borde señala dónde ha sido.
 */
export function overFog(g: CanvasRenderingContext2D, game: Game, cx: number, cy: number, now: number, width: number, height: number) {
  for (const gate of gatesOf(game.s)) {
    // El cartel de una puerta a la vista se lee entero, aunque asome sobre una zona sin explorar.
    if (!gate.shut && gate.entry && game.s.seen[gate.y * game.s.w + gate.x] && canSee(game.s, gate)) plate(g, gate.x * ART - cx, gate.y * ART - cy, gate.door.kind, now);
    const since = gate.shut && gate.entry ? closing.get(`${gate.x},${gate.y}`) : undefined;
    if (since === undefined || now - since >= NOTICE_TIME) continue;
    const age = now - since, fade = Math.min(1, (NOTICE_TIME - age) / 400), edge = 12;
    const x = (gate.x + 0.5) * ART - cx, y = (gate.y + 0.5) * ART - cy;
    g.globalAlpha = fade;
    if (x >= 0 && x <= width && y >= 0 && y <= height) {
      draw(g, gate, gate.x * ART - cx, gate.y * ART - cy, false, now);
      if (age > SHUTTER_TIME) ring(g, x, y, 12 + (Math.floor(now / 150) % 2) * 2, '#ff5a3c', 1);
    } else {
      const px = game.s.player.x * ART - cx, py = game.s.player.y * ART - cy, dx = x - px, dy = y - py;
      const t = Math.min(dx ? ((dx > 0 ? width - edge : edge) - px) / dx : Infinity, dy ? ((dy > 0 ? height - edge : edge) - py) / dy : Infinity);
      const ax = px + dx * t, ay = py + dy * t, a = Math.atan2(dy, dx), tip = { x: ax + Math.cos(a) * 11, y: ay + Math.sin(a) * 11 };
      disc(g, ax, ay, 8, 'rgba(22,13,16,.85)'); ring(g, ax, ay, 8, '#ff5a3c', 1);
      for (const turn of [-0.55, 0.55]) line(g, tip.x, tip.y, tip.x - Math.cos(a + turn) * 4, tip.y - Math.sin(a + turn) * 4, '#ff5a3c', 2);
      for (let j = 0; j < 4; j++) { g.fillStyle = j % 2 ? '#8d8880' : '#d9cfb4'; g.fillRect(Math.round(ax) - 4, Math.round(ay) - 4 + j * 2, 8, 2); }
    }
    g.globalAlpha = 1;
  }
}

function draw(g: CanvasRenderingContext2D, gate: GateView, x: number, y: number, along: boolean, now: number) {
  if (gate.shut) {
    const since = closing.get(`${gate.x},${gate.y}`);
    // Baja acelerando, como una persiana que se suelta.
    const t = since === undefined ? 1 : Math.min(1, (now - since) / SHUTTER_TIME);
    shutter(g, x, y, t * t, now);
    return;
  }
  open(g, x, y, along, sign(gate.door.kind).color, now);
  if (gate.entry) plate(g, x, y, gate.door.kind, now);
  const rose = opening.get(`${gate.x},${gate.y}`);
  if (rose !== undefined && now - rose < SHUTTER_TIME) { const t = (now - rose) / SHUTTER_TIME; shutter(g, x, y, 0.99 * (1 - t * t), now); }
}
