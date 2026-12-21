/**
 * Puente con el envoltorio de escritorio (desktop/preload.cjs). Solo existe dentro de Electron: guarda las
 * claves de partida en un archivo en vez de en el navegador. En la web no está y todo sigue en localStorage.
 */
export interface DesktopBridge {
  /** Contenido del archivo de partidas ya leído: clave → texto JSON. */
  files: Record<string, string>;
  write(key: string, value: string | null): void;
  /** Marca un logro en Steam (si Steam está disponible; si no, no hace nada). */
  unlock?(id: string): void;
}
declare global { interface Window { sdDesktop?: DesktopBridge } }

/** Claves que van al archivo de la partida; el resto (volumen…) se queda en localStorage. */
export const isSaveKey = (key: string) => key.startsWith('sd-save:') || key.startsWith('sd-backup:');

/** Copia local del archivo: lo que expone Electron llega como copia de solo lectura, no se puede escribir en ella. */
let cache: Record<string, string> | null = null;
const files = (d: DesktopBridge) => cache ??= { ...d.files };

export function rawGet(key: string): string | null {
  const d = window.sdDesktop;
  if (d && isSaveKey(key)) return files(d)[key] ?? null;
  return localStorage.getItem(key);
}
export function rawSet(key: string, value: string | null) {
  const d = window.sdDesktop;
  if (d && isSaveKey(key)) {
    if (value === null) delete files(d)[key]; else files(d)[key] = value;
    d.write(key, value);
    return;
  }
  if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, value);
}

/** Avisa a Steam de un logro. Nunca lanza: sin Steam o en la web no hace nada. */
export function steamUnlock(id: string) {
  try { window.sdDesktop?.unlock?.(id); } catch { /* sin Steam */ }
}
