/**
 * Pantalla de juego para dedos (móvil y tablet). Todo cabe sin desplazar la página.
 * Los controles se crean una sola vez y solo se actualiza su contenido: si se recrearan mientras
 * un dedo mantiene pulsado uno, el navegador soltaría ese dedo.
 */
import { INVENTORY, type Game } from '../engine/game';
import { theme } from '../themes/active';
import * as controls from './controls';
import { h, icon } from './dom';

export interface HudActions {
  skill: (slot: 0 | 1) => void; use: (slot: number) => void; descend: () => void; pause: () => void;
  gear: () => void; shop: () => void; coffee: () => void; terminal: () => void;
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
  // Se abre al levantar el dedo: si fuera al apoyarlo, ese mismo toque pulsaría algo de la pantalla nueva.
  const bag = h('button', { type: 'button', className: 'bagbtn' }, '🎒');
  bag.onclick = () => actions.gear();
  bag.setAttribute('aria-label', 'Equipo y mochila');
  const top = h('header', { className: 'hudbar' }, h('div', { className: 'bars' }, hp.el, cpu.el, h('div', { className: 'xpline' }, xp)), where, bag, pause);

  const overlay = h('div', { className: 'overlay', hidden: true });
  const toast = h('p', { className: 'toast' });
  toast.setAttribute('aria-live', 'polite');
  const stairs = controls.tapButton(h('button', { type: 'button', className: 'stairsbtn primary', hidden: true }, '⏬ Bajar de piso'), actions.descend);
  const shop = h('button', { type: 'button', className: 'shopbtn primary', hidden: true }, `🛒 ${theme.ui.shop}`);
  shop.onclick = () => actions.shop();
  const coffee = h('button', { type: 'button', className: 'coffeebtn primary', hidden: true }, `☕ ${theme.ui.coffee.title}`);
  coffee.onclick = () => actions.coffee();
  const terminal = h('button', { type: 'button', className: 'termbtn primary', hidden: true }, '⌨ Usar terminal');
  terminal.onclick = () => actions.terminal();
  const stage = h('div', { className: 'stage' }, canvas);
  const field = h('div', { className: 'field' }, stage, toast, h('div', { className: 'fieldbtns' }, shop, coffee, terminal, stairs));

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
      const wave = s.arena ? `Oleada ${Math.max(1, s.arena.n)}` : `Piso ${s.floor}/${game.floors}`;
      const place = `${wave}${s.act === 3 && !s.arena ? ` ⚠${Math.floor((s.alert ?? 0) / 5) * 5}%` : ''}${s.act === 4 && !s.arena ? ` 🌡${Math.floor((s.heat ?? 0) / 5) * 5}%` : ''}|Nivel ${p.level}|◈ ${s.coins}`;
      if (where.dataset.text !== place) { where.dataset.text = place; where.replaceChildren(...place.split('|').map(t => h('span', {}, t))); }
      where.setAttribute('aria-label', `${s.arena ? wave : `Piso ${s.floor}`}, nivel ${p.level}, ${s.coins} ${theme.ui.coins.toLowerCase()}`);
      stairs.hidden = !(game.onStairs && !s.arena && s.status === 'playing');
      shop.hidden = !(game.nearShop && s.status === 'playing');
      coffee.hidden = !(game.nearCoffee && s.status === 'playing');
      terminal.hidden = !(game.nearTerminal && s.status === 'playing');
      bag.classList.toggle('news', game.bag.length > 0);
      const stacks = game.stacks;
      skills.forEach((b, i) => {
        const k = game.cls.skills[i];
        const price = game.skillCost(i as 0 | 1);
        b.name.textContent = k.name; b.cost.textContent = `${price} ${theme.words.energy}`;
        b.el.classList.toggle('off', p.cpu < price);
      });
      dodge.style.setProperty('--ready', String(Math.max(0, 1 - (p.dashCd ?? 0) / game.dodgeCooldown)));
      slots.forEach((slot, i) => {
        const id = stacks[i]?.id ?? '', count = stacks[i]?.count ?? 0, shown = `${id}×${count}`;
        if (shown === slot.shown) return;
        slot.shown = shown;
        slot.el.replaceChildren(...(id ? [icon(game.itemDef(id).sprite)] : []), ...(count > 1 ? [h('em', {}, `×${count}`)] : []));
        slot.el.classList.toggle('off', !id);
        slot.el.setAttribute('aria-label', `${i + 1}: ${id ? `${game.itemDef(id).name}, ${count}` : 'vacío'}`);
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
