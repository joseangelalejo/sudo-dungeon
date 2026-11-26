/**
 * El acto 1 está sin terminar (falta su jefe) y en lo publicado va desactivado. Para probarlo en local:
 *   VITE_ACT1=1 npm run dev
 * Desactivado, el juego no mira ni escribe `actRun`: si el guardado lo trae, lo conserva tal cual.
 */
export const ACT_ENABLED = import.meta.env.VITE_ACT1 === '1';
