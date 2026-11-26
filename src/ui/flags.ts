/**
 * El acto 1 es la campaña. Con `VITE_ACT1=0` se compila sin él (la campaña vuelve a los cinco pisos): el juego
 * no mira ni escribe `actRun` y, si el guardado lo trae, lo conserva tal cual.
 */
export const ACT_ENABLED = import.meta.env.VITE_ACT1 !== '0';
