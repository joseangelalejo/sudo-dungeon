/** Única puerta de la interfaz a la ambientación: para otra versión del juego se cambia aquí. */
import { ACT2_ENABLED, STORY_ENABLED } from '../ui/flags';
import { sysadmin } from './sysadmin';
const acts = ACT2_ENABLED ? sysadmin.acts : sysadmin.acts?.filter(a => a.id === 1);
const story = !STORY_ENABLED || !sysadmin.story ? undefined
  : { ...sysadmin.story, tickets: sysadmin.story.tickets.filter(t => ACT2_ENABLED || t.act !== 2),
      lines: sysadmin.story.lines.filter(l => ACT2_ENABLED || (l.act !== 2 && l.open !== 2)) };
const achievements = sysadmin.achievements?.filter(a => (ACT2_ENABLED || !a.act2) && (STORY_ENABLED || !a.story));
export const theme: typeof sysadmin = { ...sysadmin, acts, story, achievements };
export { look } from './sysadmin/look';
export type { Part, Song, Soundtrack } from './music';
export { MUSIC as music } from './sysadmin/music';
