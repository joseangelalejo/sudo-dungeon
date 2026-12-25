/** Única puerta de la interfaz a la ambientación: para otra versión del juego se cambia aquí. */
import { ACT2_ENABLED, ACT3_ENABLED, ACT4_ENABLED, ACT5_ENABLED, STORY_ENABLED } from '../ui/flags';
import { sysadmin } from './sysadmin';
const acts = sysadmin.acts?.filter(a => a.id === 1 || (a.id === 2 && ACT2_ENABLED) || (a.id === 3 && ACT3_ENABLED) || (a.id === 4 && ACT4_ENABLED) || (a.id === 5 && ACT5_ENABLED));
const story = !STORY_ENABLED || !sysadmin.story ? undefined
  : { ...sysadmin.story, tickets: sysadmin.story.tickets.filter(t => (ACT2_ENABLED || t.act !== 2) && (ACT3_ENABLED || t.act !== 3) && (ACT4_ENABLED || t.act !== 4)),
      lines: sysadmin.story.lines.filter(l => (ACT2_ENABLED || (l.act !== 2 && l.open !== 2)) && (ACT3_ENABLED || (l.act !== 3 && l.open !== 3)) && (ACT4_ENABLED || (l.act !== 4 && l.open !== 4))) };
const achievements = sysadmin.achievements?.filter(a => (ACT2_ENABLED || !a.act2) && (ACT3_ENABLED || !a.act3) && (ACT4_ENABLED || !a.act4) && (STORY_ENABLED || !a.story));
export const theme: typeof sysadmin = { ...sysadmin, acts, story, achievements };
export { look } from './sysadmin/look';
export type { Part, Song, Soundtrack } from './music';
export { MUSIC as music } from './sysadmin/music';
