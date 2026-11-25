/**
 * Pantalla de juego para dedos (móvil y tablet). Todo cabe sin desplazar la página.
 * Los controles se crean una sola vez y solo se actualiza su contenido: si se recrearan mientras
 * un dedo mantiene pulsado uno, el navegador soltaría ese dedo.
 */
import { DODGE_COOLDOWN, INVENTORY, type Game } from '../engine/game';
import { theme } from '../themes/active';
import * as controls from './controls';
import { h, icon } from './dom';

export interface HudActions {
  skill: (slot: 0 | 1) => void; use: (slot: number) => void; descend: () => void; pause: () => void;
}
export interface TouchHud {
  root: HTMLElement; field: HTMLElement; stage: HTMLElement; canvas: HTMLCanvasElement; overlay: HTMLElement;
  update: (game: Game) => void;
}

const bar = (cls: string, label: string) => {
  const fill = h('i'), value = h('b');
  const el = h('div', { className: `bar ${cls}` }, fill, h('span', {}, label), value);
  return { el, set(v: number, max: number) { fill.style.width = `${Math.max(0, Math.min(1, v / max)) * 100}%`; value.textContent = `${v}/${max}`; } };
};
const round = (cls: string, label: string, aria: string) => {
  const b = h('button', { type: 'button', className: `round ${cls}` }, h('span', {}, label));
  b.setAttribute('aria-label', aria);
  return b;
};

export function touchHud(canvas: HTMLCanvasElement, actions: HudActions): TouchHud {
  const hp = bar('hp', theme.words.hp), cpu = bar('cpu', theme.words.energy);
  const xp = h('i'), where = h('span', { className: 'where' });
  const pause = controls.tapButton(h('button', { type: 'button', className: 'pausebtn' }, '❚❚'), actions.pause);
  pause.setAttribute('aria-label', 'Pausa');
  const top = h('header', { className: 'hudbar' }, h('div', { className: 'bars' }, hp.el, cpu.el, h('div', { className: 'xpline' }, xp)), where, pause);

  const overlay = h('div', { className: 'overlay', hidden: true });
  const toast = h('p', { className: 'toast' });
  toast.setAttribute('aria-live', 'polite');
  const stairs = controls.tapButton(h('button', { type: 'button', className: 'stairsbtn primary', hidden: true }, '⏬ Bajar de piso'), actions.descend);
  const stage = h('div', { className: 'stage' }, canvas);
  const field = h('div', { className: 'field' }, stage, toast, stairs);

  const base = h('div', { className: 'stickbase' }), knob = h('div', { className: 'knob' });
  base.append(knob);
  const stick = h('div', { className: 'stickzone' }, base);
  stick.setAttribute('aria-label', 'Joystick de movimiento');
  controls.joystick(stick, base, knob);

  const attack = controls.holdButton(round('attack', '⚔', 'Atacar'), ' ');
  const dodge = controls.tapButton(round('dodge cooldown', 'Esquivar', 'Esquivar'), controls.dodge);
  const skills = [0, 1].map(i => {
    const name = h('span'), cost = h('small');
    const b = h('button', { type: 'button', className: `round skill skill${i}` }, name, cost);
    controls.tapButton(b, () => actions.skill(i as 0 | 1));
    return { el: b, name, cost };
  });
  const pad = h('div', { className: 'actions' }, attack, dodge, skills[0].el, skills[1].el);

  const slots = Array.from({ length: INVENTORY }, (_, i) => {
    const b = h('button', { type: 'button', className: 'bay off' });
    // Se usa al levantar el dedo sobre el mismo hueco: rozarlo al arrastrar no gasta nada.
    b.onclick = () => actions.use(i);
    b.oncontextmenu = ev => ev.preventDefault();
    return { el: b, shown: '?' };
  });
  const quick = h('div', { className: 'quick' }, ...slots.map(s => s.el));

  const root = h('main', { className: 'play' }, top, field, quick, stick, pad, overlay);
  let lastLog = '', toastTimer = 0;
  return {
    root, field, stage, canvas, overlay,
    update(game) {
      const s = game.s, p = s.player;
      hp.set(p.hp, p.maxHp); cpu.set(p.cpu, p.maxCpu);
      xp.style.width = `${(p.xp / game.xpNeeded) * 100}%`;
      const place = `Piso ${s.floor}/${theme.floors}|Nivel ${p.level}`;
      if (where.dataset.text !== place) { where.dataset.text = place; where.replaceChildren(...place.split('|').map(t => h('span', {}, t))); }
      stairs.hidden = !(game.onStairs && s.status === 'playing');
      skills.forEach((b, i) => {
        const k = game.cls.skills[i];
        b.name.textContent = k.name; b.cost.textContent = `${k.cost} ${theme.words.energy}`;
        b.el.classList.toggle('off', p.cpu < k.cost);
      });
      dodge.style.setProperty('--ready', String(1 - (p.dashCd ?? 0) / DODGE_COOLDOWN));
      slots.forEach((slot, i) => {
        const id = p.inventory[i] ?? '';
        if (id === slot.shown) return;
        slot.shown = id;
        slot.el.replaceChildren(...(id ? [icon(game.itemDef(id).sprite)] : []));
        slot.el.classList.toggle('off', !id);
        slot.el.setAttribute('aria-label', `${i + 1}: ${id ? game.itemDef(id).name : 'vacío'}`);
      });
      // El registro no cabe: se enseña el último mensaje unos segundos.
      const line = s.log[s.log.length - 1] ?? '';
      if (line !== lastLog) {
        lastLog = line; toast.textContent = line; toast.classList.add('show');
        window.clearTimeout(toastTimer); toastTimer = window.setTimeout(() => toast.classList.remove('show'), 2600);
      }
    },
  };
}
