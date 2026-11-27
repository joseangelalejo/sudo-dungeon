/**
 * El acto 1 es la campaña. Con `VITE_ACT1=0` se compila sin él (la campaña vuelve a los cinco pisos): el juego
 * no mira ni escribe `actRun` y, si el guardado lo trae, lo conserva tal cual.
 */
export const ACT_ENABLED = import.meta.env.VITE_ACT1 !== '0';
/**
 * El acto 2 está en construcción: solo existe al compilar con `VITE_ACT2=1`. Sin él, el juego no lo conoce y
 * un intento suyo guardado se conserva sin tocarlo.
 */
export const ACT2_ENABLED = import.meta.env.VITE_ACT2 === '1';
/**
 * Salas y rutas del acto (entrega 3): los pisos nuevos se crean con bifurcaciones. Con `VITE_ROUTES=0` se
 * compila sin ellas. Las puertas de un intento guardado que ya las tenga funcionan siempre.
 */
export const ROUTES_ENABLED = import.meta.env.VITE_ROUTES !== '0';
