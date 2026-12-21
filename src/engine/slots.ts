/**
 * Dónde se guarda cada intento a medias. Los de los cinco pisos van en `run`, como siempre; los de un acto,
 * en `actRun`. Normalmente solo hay uno, pero una versión anterior puede crear otro sin ver el del acto: en
 * ese caso se enseñan los dos y ninguno se borra sin que el jugador lo diga.
 */
import { actRunOf, unknownActRun, waveRunOf, type SaveData } from './save';
import type { GameState, Theme } from './types';

export type Slot = 'run' | 'actRun' | 'waveRun';
export const slotOf = (s: GameState): Slot => (s.mode === 'waves' ? 'waveRun' : s.act !== undefined ? 'actRun' : 'run');

/** Los intentos que se pueden continuar. Sin `acts` (acto desactivado) el del acto ni se mira. */
export function openRuns(save: SaveData, theme: Theme, acts: boolean): GameState[] {
  // Las partidas por turnos (versión 1) no se pueden continuar en tiempo real.
  const old = save.run?.version === 2 ? save.run : null, act = acts ? actRunOf(save, theme) : null;
  return [waveRunOf(save, theme), act, old].filter((r): r is GameState => !!r);
}
/** Hay un intento de acto que esta versión no entiende: no se puede empezar otro encima sin descartarlo. */
export const blockedAct = (save: SaveData, theme: Theme, acts: boolean) => acts && unknownActRun(save, theme);

/** Guarda el intento en su hueco, o lo vacía si ha terminado. No toca el otro. */
export function keepRun(save: SaveData, s: GameState) {
  save[slotOf(s)] = s.status === 'playing' ? s : null;
}
export function clearRun(save: SaveData, s: GameState) { save[slotOf(s)] = null; }
