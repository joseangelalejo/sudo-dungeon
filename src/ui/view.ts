/** Cuántas casillas se ven. En un móvil en vertical se ven menos de ancho para que todo sea más grande. */
export interface View { camX: number; camY: number }
export interface ViewSize { w: number; h: number }

export const WIDE: ViewSize = { w: 15, h: 11 };
/**
 * Casillas visibles para un hueco de `width` × `height` píxeles CSS.
 * La vista panorámica de siempre, salvo que el hueco sea estrecho y alto: entonces se recorta a lo ancho
 * (nunca por debajo de 11, para ver venir a los tiradores) y se gana alto.
 */
export function fitView(width: number, height: number): ViewSize {
  if (width >= 600 || height <= 0 || width / height >= WIDE.w / WIDE.h) return WIDE;
  const w = 11, h = Math.max(9, Math.min(14, Math.floor((height / width) * w)));
  return { w, h };
}

let current = WIDE;
export const viewSize = () => current;
export function setViewSize(size: ViewSize) { current = size; }
