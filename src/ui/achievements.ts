import { achievedOf, type AchievementDef } from '../engine/achievements';
import type { Profile } from '../engine/save';
import { h } from './dom';

let queue: AchievementDef[] = [], showing = false;
/** Cartel de «Logro conseguido»: sale de uno en uno, arriba a la derecha, y no recoge clics ni foco. */
export function announce(defs: AchievementDef[]) {
  queue.push(...defs);
  if (!showing) next();
}
function next() {
  const def = queue.shift();
  if (!def) { showing = false; return; }
  showing = true;
  const el = h('div', { className: 'medal', role: 'status' }, h('b', {}, '🏆 Logro conseguido'), h('span', {}, def.name), h('small', {}, def.secret ? '¡Era secreto!' : def.desc));
  document.body.append(el);
  window.setTimeout(() => { el.classList.add('out'); window.setTimeout(() => { el.remove(); next(); }, 400); }, 3800);
}

/** Lista para el menú. Los secretos sin conseguir no enseñan ni nombre ni descripción. */
export function achievementsPanel(defs: AchievementDef[], profile: Profile): HTMLElement | null {
  if (!defs.length) return null;
  const have = new Set(achievedOf(profile));
  const done = defs.filter(d => have.has(d.id)).length;
  return h('section', { className: 'card medals' }, h('h2', {}, `Logros ${done}/${defs.length}`),
    h('ul', {}, ...defs.map(d => {
      const got = have.has(d.id), hidden = d.secret && !got;
      return h('li', { className: got ? 'got' : '' }, h('b', {}, `${got ? '✓' : '·'} ${hidden ? '???' : d.name}`), h('small', {}, hidden ? 'Logro secreto.' : d.desc));
    })));
}
