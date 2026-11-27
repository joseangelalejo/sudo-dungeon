/** Única puerta de la interfaz a la ambientación: para otra versión del juego se cambia aquí. */
import { ACT2_ENABLED } from '../ui/flags';
import { sysadmin } from './sysadmin';
export const theme: typeof sysadmin = ACT2_ENABLED ? sysadmin : { ...sysadmin, acts: sysadmin.acts?.filter(a => a.id === 1) };
export { look } from './sysadmin/look';
export type { Part, Song, Soundtrack } from './music';
export { MUSIC as music } from './sysadmin/music';
