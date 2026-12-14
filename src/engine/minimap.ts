/**
 * Qué enseña el minimapa. Solo lee la partida (no gasta azar ni cambia nada).
 * Regla: nada que el jugador no haya visto o escaneado, y nunca enemigos normales ni élites.
 */
import { canSee } from './fov';
import type { Game } from './game';
import { forksOf, gatesOf, inRoom, isShut } from './routes';
import { WALL } from './map';
import type { Door, GameState, Mark, Pos } from './types';

export type MapMark = Pos & { kind: Mark['kind'] | 'boss' | 'shut' | 'incident' | 'coffee' | 'event' | 'pipeline' };
/** 0 sin explorar, 1 pared, 2 suelo recordado, 3 suelo a la vista, 4 infección a la vista, 5 compuerta cerrada. */
export type MapCell = 0 | 1 | 2 | 3 | 4 | 5;

export function mapCell(s: GameState, x: number, y: number): MapCell {
  const i = y * s.w + x;
  if (!s.seen[i]) return 0;
  if (s.tiles[i] === WALL) return 1;
  if (isShut(s, i)) return 5;
  // Fuera de la vista no se sabe cómo está: la infección puede haber crecido.
  if (!canSee(s, { x, y })) return 2;
  return s.hazard[i] ? 4 : 3;
}

/** Con qué marca se apunta lo que anunciaba cada cartel. */
const ROOM_MARK: Record<string, MapMark['kind'] | undefined> = { stash: 'chest', shop: 'shop', incident: 'incident', coffee: 'coffee', event: 'event', pipeline: 'pipeline' };
/** La sala del café ya elegida: antes de elegir, la marca la pone su cartel. */
const entered = (s: GameState, door: Door) => forksOf(s).some(f => f.chosen !== undefined && f.options.includes(door));

export function mapMarks(game: Game): MapMark[] {
  const s = game.s;
  const known = (p: Pos) => !!s.seen[Math.floor(p.y) * s.w + Math.floor(p.x)];
  // Con el piso escaneado manda el escáner: añade lo suelto, y un emboscador dormido sale como lo que aparenta.
  const marks: MapMark[] = game.scanned ? game.scan() : [
    ...(s.loot ?? []).filter(known).map(l => ({ x: l.x, y: l.y, kind: 'gear' as const })),
    ...(s.chests ?? []).filter(c => !c.open && known(c)).map(c => ({ x: c.x, y: c.y, kind: 'chest' as const })),
    ...(s.shop && known(s.shop) ? [{ x: s.shop.x, y: s.shop.y, kind: 'shop' as const }] : []),
    ...(s.stairs && known(s.stairs) ? [{ x: s.stairs.x + 0.5, y: s.stairs.y + 0.5, kind: 'stairs' as const }] : []),
  ];
  // De una bifurcación se recuerda lo que decían los carteles y qué puerta se ha cerrado.
  for (const gate of gatesOf(s)) {
    if (!s.seen[gate.y * s.w + gate.x]) continue;
    if (gate.shut) marks.push({ x: gate.x + 0.5, y: gate.y + 0.5, kind: 'shut' });
  }
  const coffee = game.coffee;
  if (coffee && !coffee.door.done && entered(s, coffee.door) && known(coffee)) marks.push({ x: coffee.x, y: coffee.y, kind: 'coffee' });
  const terminal = game.terminal;
  if (terminal && !terminal.door.done && entered(s, terminal.door) && known(terminal)) marks.push({ x: terminal.x, y: terminal.y, kind: 'event' });
  for (const fork of forksOf(s)) {
    if (fork.chosen !== undefined) continue;
    for (const { kind, room, gates } of fork.options) {
      // Visto el cartel, se apunta qué hay en la sala mientras no esté ya marcado de otra forma.
      const centre = { x: room.x + room.w / 2, y: room.y + room.h / 2 };
      if (s.seen[gates[0]] && !marks.some(m => inRoom(room, m))) marks.push({ ...centre, kind: ROOM_MARK[kind] ?? 'chest' });
    }
  }
  // El jefe aparece cuando ya te ha visto o lo tienes delante.
  for (const e of s.enemies) if (game.enemyDef(e).behaviour === 'boss' && (e.awake || canSee(s, e))) marks.push({ x: e.x, y: e.y, kind: 'boss' });
  return marks;
}
