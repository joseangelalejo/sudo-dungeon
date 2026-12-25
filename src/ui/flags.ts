/**
 * El acto 1 es la campaña. Con `VITE_ACT1=0` se compila sin él (la campaña vuelve a los cinco pisos): el juego
 * no mira ni escribe `actRun` y, si el guardado lo trae, lo conserva tal cual.
 */
export const ACT_ENABLED = import.meta.env.VITE_ACT1 !== '0';
/**
 * El acto 2 («La nube») se desbloquea al vencer una vez a El Legacy. Con `VITE_ACT2=0` se compila sin él: el
 * juego no lo conoce y un intento suyo guardado se conserva sin tocarlo.
 */
export const ACT2_ENABLED = import.meta.env.VITE_ACT2 !== '0';
/** El acto 3 («El SOC») se abre al vencer a El Orquestador. Con `VITE_ACT3=0` (o sin el acto 2) no existe. */
export const ACT3_ENABLED = ACT2_ENABLED && import.meta.env.VITE_ACT3 !== '0';
/** El acto 4 («El borde») se abre al vencer a El APT. Con `VITE_ACT4=0` (o sin el acto 3) no existe. */
export const ACT4_ENABLED = ACT3_ENABLED && import.meta.env.VITE_ACT4 !== '0';
/** El acto 5 («Shadow IT») se abre al vencer a El Firmware. Con `VITE_ACT5=0` (o sin el acto 4) no existe. */
export const ACT5_ENABLED = ACT4_ENABLED && import.meta.env.VITE_ACT5 !== '0';
/**
 * Salas y rutas del acto (entrega 3): los pisos nuevos se crean con bifurcaciones. Con `VITE_ROUTES=0` se
 * compila sin ellas. Las puertas de un intento guardado que ya las tenga funcionan siempre.
 */
export const ROUTES_ENABLED = import.meta.env.VITE_ROUTES !== '0';

/** Los tickets de la historia. `VITE_STORY=0` compila sin ellos; el progreso guardado se conserva sin tocarlo. */
export const STORY_ENABLED = import.meta.env.VITE_STORY !== '0';

/**
 * Versión de escritorio (Electron, Steam). `VITE_DESKTOP=1` oculta las cuentas y guarda la partida como un
 * archivo en la carpeta del usuario, que Steam Auto-Cloud puede sincronizar. La web no cambia.
 */
export const DESKTOP = import.meta.env.VITE_DESKTOP === '1';
