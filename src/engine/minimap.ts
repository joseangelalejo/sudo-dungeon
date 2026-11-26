/**
 * Qué enseña el minimapa. Solo lee la partida (no gasta azar ni cambia nada).
 * Regla: nada que el jugador no haya visto o escaneado, y nunca enemigos normales ni élites.
 */
import { canSee } from './fov';
import type { Game } from './game';
import { WALL } from './map';
import type { GameState, Mark, Pos } from './types';

export type MapMark = Pos & { kind: Mark['kind'] | 'boss' };
/** 0 sin explorar, 1 pared, 2 suelo recordado, 3 suelo a la vista, 4 infección a la vista. */
export type MapCell = 0 | 1 | 2 | 3 | 4;

export function mapCell(s: GameState, x: number, y: number): MapCell {
  const i = y * s.w + x;
  if (!s.seen[i]) return 0;
  if (s.tiles[i] === WALL) return 1;
  // Fuera de la vista no se sabe cómo está: la infección puede haber crecido.
  if (!canSee(s, { x, y })) return 2;
  return s.hazard[i] ? 4 : 3;
}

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
  // El jefe aparece cuando ya te ha visto o lo tienes delante.
  for (const e of s.enemies) if (game.enemyDef(e).behaviour === 'boss' && (e.awake || canSee(s, e))) marks.push({ x: e.x, y: e.y, kind: 'boss' });
  return marks;
}
