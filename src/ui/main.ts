import './style.css';
import { Game, INVENTORY, type Action } from '../engine/game';
import type { GameState } from '../engine/types';
import { sysadmin as theme } from '../themes/sysadmin';
import * as audio from './audio';
import { draw, sprite, TILE, VIEW_H, VIEW_W } from './render';
import * as store from './store';

type Child = Node | string | null | false;
/** Solo textContent: nada que venga del usuario o del guardado se interpreta como HTML. */
function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...children: Child[]) {
  const el = document.createElement(tag) as HTMLElementTagNameMap[K];
  Object.assign(el as HTMLElement, props);
  el.append(...children.filter((c): c is Node | string => !!c));
  return el;
}
const button = (label: string, onclick: () => void, className = '', title = '') =>
  h('button', { type: 'button', className, title, onclick: (e: Event) => { (e.currentTarget as HTMLElement).blur(); audio.unlock(); onclick(); } }, label);
const app = document.getElementById('app')!;
let game: Game | null = null;
let screen: 'menu' | 'game' = 'menu';
let busy = false;

const muteButton = () => button(audio.isMuted() ? '🔇 Sonido' : '🔊 Sonido', () => { audio.toggleMute(); render(); }, 'ghost');
const icon = (name: string) => { const c = h('canvas', { width: 48, height: 48, className: 'icon' }); const g = c.getContext('2d')!; g.imageSmoothingEnabled = false; g.drawImage(sprite(name), 0, 0, 48, 48); return c; };

function start(cls: string) {
  if (store.data.run && !confirm('Tienes una partida en curso. ¿Empezar otra y perderla?')) return;
  game = Game.create(theme, cls, crypto.getRandomValues(new Int32Array(1))[0]);
  store.data.meta.runs++;
  store.data.run = game.s;
  screen = 'game';
  store.persist(true);
  render();
}
function resume() {
  const run = store.data.run as GameState | null;
  if (!run || run.version !== 1) return;
  game = new Game(theme, run);
  screen = 'game';
  render();
}

function act(a: Action) {
  if (!game || screen !== 'game' || game.s.status !== 'playing') return;
  const floor = game.s.floor, kills = game.s.kills;
  const spent = game.act(a);
  game.events.forEach((e, i) => { if (game!.events.indexOf(e) === i) audio.sfx(e); });
  if (spent || a.type === 'drop') {
    const meta = store.data.meta;
    meta.kills += game.s.kills - kills;
    meta.bestFloor = Math.max(meta.bestFloor, game.s.floor);
    const status = game.s.status as GameState['status'];
    const over = status !== 'playing';
    if (status === 'won') meta.wins++;
    store.data.run = over ? null : game.s;
    store.persist(over || game.s.floor !== floor);
  }
  audio.setTense(game.s.floor === theme.floors);
  update();
}

function accountPanel(): HTMLElement {
  if (store.session) {
    return h('section', { className: 'card' }, h('h2', {}, `Sesión: ${store.session.username}`),
      h('div', { className: 'row' },
        button('Cerrar sesión', () => void store.signOut().then(() => { game = null; render(); })),
        button('Borrar cuenta', () => {
          if (confirm('Se borrarán tu cuenta y tu progreso. No se puede deshacer.'))
            void store.deleteAccount().then(() => { game = null; render(); }).catch(e => alert(e.message));
        }, 'danger')));
  }
  const user = h('input', { name: 'username', placeholder: 'Usuario', autocomplete: 'username', required: true, minLength: 3, maxLength: 20 });
  const pass = h('input', { name: 'password', type: 'password', placeholder: 'Contraseña (mín. 8)', autocomplete: 'current-password', required: true, minLength: 8, maxLength: 128 });
  const error = h('p', { className: 'error' });
  const form = h('form', { className: 'card' }, h('h2', {}, 'Guarda tu progreso en la nube'), user, pass,
    h('div', { className: 'row' }, h('button', { type: 'submit', value: 'login' }, 'Entrar'), h('button', { type: 'submit', value: 'register' }, 'Crear cuenta')),
    error, h('small', {}, 'Solo guardamos usuario, contraseña cifrada (hash) y partida. No pedimos email, así que no hay recuperación de contraseña. También puedes jugar sin cuenta.'));
  form.onsubmit = async ev => {
    ev.preventDefault();
    if (busy) return;
    busy = true; error.textContent = 'Conectando…';
    const action = ((ev as SubmitEvent).submitter as HTMLButtonElement | null)?.value === 'register' ? 'register' : 'login';
    try { await store.signIn(action, user.value, pass.value); game = null; render(); }
    catch (e) { error.textContent = (e as Error).message; }
    finally { busy = false; }
  };
  return form;
}

function menu() {
  const m = store.data.meta, run = store.data.run;
  return h('main', { className: 'menu' },
    h('h1', {}, '> sudo Dungeon', h('span', { className: 'cursor' }, '_')),
    h('p', { className: 'tag' }, 'Un servidor infectado. Cinco niveles. Sin backups de tu vida.'),
    run && button(`▶ Continuar (piso ${run.floor}, nivel ${run.player.level})`, resume, 'primary'),
    h('div', { className: 'classes' }, ...theme.classes.map(c => {
      const b = button('', () => start(c.id), 'class');
      b.append(icon(c.sprite), h('strong', {}, c.name), h('span', {}, c.desc),
        h('em', {}, `${theme.words.hp} ${c.hp} · CPU ${c.cpu} · Ataque ${c.atk}`),
        ...c.skills.map(k => h('small', {}, `${k.name}: ${k.desc}`)));
      return b;
    })),
    h('p', { className: 'stats' }, `Partidas ${m.runs} · Victorias ${m.wins} · Eliminados ${m.kills} · Mejor piso ${m.bestFloor}`),
    accountPanel(),
    h('section', { className: 'card help' }, h('h2', {}, 'Cómo se juega'),
      h('p', {}, 'WASD o flechas: moverte y atacar · F: ataque básico · Q / E: habilidades · 1-8: usar objeto (Mayús + número: tirarlo) · Espacio: esperar · Enter: bajar · M: sonido · Esc: menú'),
      h('p', {}, 'Es por turnos: los enemigos solo se mueven cuando tú actúas. La infección morada hace daño y se propaga. Ojo con los backups sospechosos.')),
    muteButton());
}

let canvas: HTMLCanvasElement, hud: HTMLElement, overlay: HTMLElement;
function gameScreen() {
  canvas = h('canvas', { width: VIEW_W * TILE, height: VIEW_H * TILE, className: 'board' });
  hud = h('aside', {}); overlay = h('div', { className: 'overlay', hidden: true });
  const pad = (label: string, dx: number, dy: number, cls: string) => button(label, () => act({ type: 'move', dx, dy }), cls);
  return h('main', { className: 'game' },
    h('div', { className: 'stage' }, canvas, overlay),
    hud,
    h('div', { className: 'touch' }, pad('▲', 0, -1, 'up'), pad('◀', -1, 0, 'left'), pad('▶', 1, 0, 'right'), pad('▼', 0, 1, 'down'),
      button('⏳', () => act({ type: 'wait' }), 'mid', 'Esperar')));
}
const bar = (label: string, value: number, max: number, cls: string) => {
  const fill = h('i'); fill.style.width = `${(value / max) * 100}%`;
  return h('div', { className: `bar ${cls}` }, fill, h('span', {}, `${label} ${value}/${max}`));
};
function update() {
  if (!game || screen !== 'game') return;
  const s = game.s, p = s.player, name = (id: string | null) => (id ? game!.itemDef(id).name : '—');
  const log = h('ul', { className: 'log' }, ...s.log.slice(-6).reverse().map(l => h('li', {}, l)));
  hud.replaceChildren(
    h('h2', {}, `${game.cls.name} · Nv ${p.level} · Piso ${s.floor}/${theme.floors}`),
    bar(theme.words.hp, p.hp, p.maxHp, 'hp'), bar(theme.words.energy, p.cpu, p.maxCpu, 'cpu'), bar('XP', p.xp, game.xpNeeded, 'xp'),
    h('p', {}, `Ataque ${game.attackPower} · Defensa ${game.defense}`),
    h('p', { className: 'gear' }, `Arma: ${name(p.weapon)} · Armadura: ${name(p.armor)}`),
    h('div', { className: 'row' }, button('F · Atacar', () => act({ type: 'attack' })),
      ...game.cls.skills.map((k, i) => button(`${i ? 'E' : 'Q'} · ${k.name} (${k.cost})`, () => act({ type: 'skill', slot: i as 0 | 1 }), p.cpu < k.cost ? 'off' : '', k.desc)),
      button('⏎ Bajar', () => act({ type: 'descend' }), s.stairs && s.stairs.x === p.x && s.stairs.y === p.y ? 'primary' : 'off')),
    h('div', { className: 'inventory' }, ...Array.from({ length: INVENTORY }, (_, i) => {
      const id = p.inventory[i];
      const b = button(`${i + 1} ${id ? game!.itemDef(id).name : ''}`, () => act({ type: 'use', slot: i }), id ? '' : 'off');
      b.oncontextmenu = ev => { ev.preventDefault(); act({ type: 'drop', slot: i }); };
      return b;
    })),
    log,
    h('p', { className: 'sync' }, store.syncStatus),
    h('div', { className: 'row' }, button('☰ Menú', toMenu, 'ghost'), muteButton()));
  overlay.hidden = s.status === 'playing';
  if (s.status !== 'playing' && !overlay.childElementCount) {
    const won = s.status === 'won';
    overlay.className = `overlay ${won ? 'won' : 'panic'}`;
    const report = won
      ? `[  OK  ] Ransomware eliminado\n[  OK  ] Discos descifrados\n[  OK  ] Sistema restaurado\n\n  clase:    ${game.cls.name}\n  uptime:   ${s.turn} turnos\n  bichos eliminados: ${s.kills}`
      : `KERNEL PANIC - not syncing: ${game.cls.name.toLowerCase()} terminated\n\n  causa:    ${s.cause}\n  piso:     ${s.floor}\n  nivel:    ${p.level}\n  uptime:   ${s.turn} turnos\n  bichos eliminados: ${s.kills}\n  seed:     0x${(s.seed >>> 0).toString(16)}\n\n---[ end Kernel panic ]---`;
    overlay.append(h('pre', {}, report), button('[ R ] Reiniciar', () => { start(p.cls); }), button('Volver al menú', toMenu));
  }
}
function toMenu() { screen = 'menu'; if (store.hasPending()) void store.flush(); render(); }
function render() {
  if (screen === 'menu') app.replaceChildren(menu());
  else { app.replaceChildren(gameScreen()); update(); }
}

const MOVES: Record<string, [number, number]> = {
  arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0],
};
window.addEventListener('keydown', ev => {
  if (ev.target instanceof HTMLInputElement || ev.ctrlKey || ev.metaKey || ev.altKey) return;
  audio.unlock();
  const k = ev.key.toLowerCase();
  if (k === 'm') { audio.toggleMute(); render(); return; }
  if (screen !== 'game' || !game) return;
  if (k === 'escape') return toMenu();
  if (k === 'r' && game.s.status !== 'playing') return start(game.s.player.cls);
  const digit = ev.code.match(/^(?:Digit|Numpad)([1-8])$/);
  let a: Action | null = null;
  if (MOVES[k]) a = { type: 'move', dx: MOVES[k][0], dy: MOVES[k][1] };
  else if (k === ' ') a = { type: 'wait' };
  else if (k === 'f') a = { type: 'attack' };
  else if (k === 'q' || k === 'e') a = { type: 'skill', slot: k === 'q' ? 0 : 1 };
  else if (k === 'enter') a = { type: 'descend' };
  else if (digit) a = { type: ev.shiftKey ? 'drop' : 'use', slot: Number(digit[1]) - 1 };
  if (a) { ev.preventDefault(); act(a); }
});
window.addEventListener('pointerdown', () => audio.unlock(), { once: true });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && store.hasPending()) void store.flush(true); });
store.onSync(() => { const el = document.querySelector('.sync'); if (el) el.textContent = store.syncStatus; });

function loop(now: number) { if (screen === 'game' && game) draw(canvas, game, now); requestAnimationFrame(loop); }
app.textContent = 'Cargando…';
void store.load().finally(() => { render(); requestAnimationFrame(loop); });
