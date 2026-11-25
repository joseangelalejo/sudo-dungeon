/** Sensación del golpe: cuánto se congela la imagen un instante al conectar. Solo presentación. */
import type { GameEvent, WeaponKind } from '../engine/types';

const ranged = (kind: WeaponKind) => kind === 'shot';
/** Segundos de parada de impacto para lo ocurrido en un tick. 0 = ninguna. */
export function hitStop(events: readonly GameEvent[], weapon: WeaponKind): number {
  const has = (e: GameEvent) => events.includes(e);
  if (has('death') || has('win')) return 0.18;
  if (has('hurt') && !has('use')) return 0.07;
  if (has('hit') && has('skill')) return 0.1;
  if (has('kill')) return ranged(weapon) ? 0.035 : 0.07;
  if (has('hit') && !ranged(weapon)) return weapon === 'slam' ? 0.08 : 0.045;
  return 0;
}
