import './style.css';
import { DT, Game, INVENTORY } from '../engine/game';
import type { GameState, Pos } from '../engine/types';
import { sysadmin as theme } from '../themes/sysadmin';
import * as audio from './audio';
import { draw, snapshot, sprite, TILE, VIEW_H, VIEW_W, type View } from './render';
import * as controls from './controls';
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
let paused = false;

const muteButton = () => button(audio.isMuted() ? '🔇 Sonido' : '🔊 Sonido', () => { audio.toggleMute(); render(); }, 'ghost');
const icon = (name: string) => { const c = h('canvas', { width: 48, height: 48, className: 'icon' }); const g = c.getContext('2d')!; g.imageSmoothingEnabled = false; g.drawImage(sprite(name), 0, 0, 48, 48); return c; };

/** Las partidas por turnos (versión 1) no se pueden continuar en tiempo real. */
const savedRun = () => (store.data.run?.version === 2 ? (store.data.run as GameState) : null);
function enter(next: Game) {
  game = next; screen = 'game'; paused = false; accumulator = 0; lastSave = 0; lastKills = next.s.kills;
  controls.reset(); render();
}
function start(cls: string) {
  if (savedRun() && game?.s.status !== 'dead' && !confirm('Tienes una partida en curso. ¿Empezar otra y perderla?')) return;
  const next = Game.create(theme, cls, crypto.getRandomValues(new Int32Array(1))[0]);
  store.data.meta.runs++;
  store.data.run = next.s;
  store.persist(true);
  enter(next);
}
function resume() {
  const run = savedRun();
  if (run) enter(new Game(theme, run));
}

let lastSave = 0, lastKills = 0, lastFloor = 1, hudKey = '', hudAt = 0;
function saveProgress(now: boolean) {
  if (!game) return;
  const meta = store.data.meta;
  meta.kills += game.s.kills - lastKills; lastKills = game.s.kills;
  meta.bestFloor = Math.max(meta.bestFloor, game.s.floor);
  store.data.run = game.s.status === 'playing' ? game.s : null;
  lastSave = game.s.ticks;
  store.persist(now);
}
/** Sonido, estadísticas y guardado a partir de lo ocurrido en el motor. */
function drain() {
  if (!game) return;
  const events = new Set(game.events); game.events = [];
  events.forEach(e => audio.sfx(e));
  const over = events.has('death') || events.has('win');
  if (events.has('win')) store.data.meta.wins++;
  if (over || events.has('stairs')) saveProgress(true);
  else if (events.has('use') || events.has('pickup') || game.s.ticks - lastSave >= 300) saveProgress(false);
  if (game.s.floor !== lastFloor) { lastFloor = game.s.floor; audio.setTense(lastFloor === theme.floors); }
}
const playing = () => screen === 'game' && !paused && game?.s.status === 'playing';
function command(fn: (g: Game) => void) {
  if (!playing()) return;
  fn(game!); drain(); update(true);
}
function setPaused(value: boolean) {
  if (screen !== 'game' || game?.s.status !== 'playing') return;
  paused = value; controls.reset();
  if (value) saveProgress(true);
  update(true);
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
  const m = store.data.meta, run = savedRun();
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
      h('p', {}, 'WASD: moverte · Flechas: atacar o disparar hacia ese lado · Ratón: apuntar y atacar · Espacio: atacar al enemigo más cercano · Q / E: habilidades · 1-8: usar objeto (Mayús + número: tirarlo) · Enter: bajar · P o Esc: pausa · M: sonido'),
      h('p', {}, 'Acción en tiempo real. La infección morada hace daño y se propaga. Ojo con los backups sospechosos.')),
    muteButton());
}

let canvas: HTMLCanvasElement, hud: HTMLElement, overlay: HTMLElement;
function gameScreen() {
  canvas = h('canvas', { width: VIEW_W * TILE, height: VIEW_H * TILE, className: 'board' });
  hud = h('aside', {}); overlay = h('div', { className: 'overlay', hidden: true });
  controls.bindMouse(canvas);
  hudKey = '';
  const hold = (label: string, key: string, cls: string) => controls.holdButton(h('button', { type: 'button', className: cls }, label), key);
  return h('main', { className: 'game' },
    h('div', { className: 'stage' }, canvas, overlay),
    hud,
    h('div', { className: 'touch' }, hold('▲', 'w', 'up'), hold('◀', 'a', 'left'), hold('▶', 'd', 'right'), hold('▼', 's', 'down'), hold('⚔', ' ', 'mid')));
}
const bar = (label: string, value: number, max: number, cls: string) => {
  const fill = h('i'); fill.style.width = `${(value / max) * 100}%`;
  return h('div', { className: `bar ${cls}` }, fill, h('span', {}, `${label} ${value}/${max}`));
};
/** Solo rehace el panel cuando cambia algo: si no, los botones no se podrían pulsar. */
function update(force = false) {
  if (!game || screen !== 'game') return;
  const s = game.s, p = s.player, name = (id: string | null) => (id ? game!.itemDef(id).name : '—');
  const key = JSON.stringify([p.hp, p.maxHp, p.cpu, p.maxCpu, p.xp, p.level, p.weapon, p.armor, p.inventory, game.attackPower, game.defense, s.floor, s.status, s.log.slice(-6), game.onStairs, paused]);
  if (!force && key === hudKey) return;
  hudKey = key;
  const log = h('ul', { className: 'log' }, ...s.log.slice(-6).reverse().map(l => h('li', {}, l)));
  hud.replaceChildren(
    h('h2', {}, `${game.cls.name} · Nv ${p.level} · Piso ${s.floor}/${theme.floors}`),
    bar(theme.words.hp, p.hp, p.maxHp, 'hp'), bar(theme.words.energy, p.cpu, p.maxCpu, 'cpu'), bar('XP', p.xp, game.xpNeeded, 'xp'),
    h('p', {}, `Ataque ${game.attackPower} · Defensa ${game.defense}`),
    h('p', { className: 'gear' }, `Arma: ${name(p.weapon)} · Armadura: ${name(p.armor)}`),
    h('div', { className: 'row' },
      ...game.cls.skills.map((k, i) => button(`${i ? 'E' : 'Q'} · ${k.name} (${k.cost})`, () => command(g => g.skill(i as 0 | 1)), p.cpu < k.cost ? 'off' : '', k.desc)),
      button('⏎ Bajar', () => command(g => g.descend()), game.onStairs ? 'primary' : 'off')),
    h('div', { className: 'inventory' }, ...Array.from({ length: INVENTORY }, (_, i) => {
      const id = p.inventory[i];
      const b = button(`${i + 1} ${id ? game!.itemDef(id).name : ''}`, () => command(g => g.use(i)), id ? '' : 'off');
      b.oncontextmenu = ev => { ev.preventDefault(); command(g => g.drop(i)); };
      return b;
    })),
    log,
    h('p', { className: 'sync' }, store.syncStatus),
    h('div', { className: 'row' }, button('⏸ Pausa', () => setPaused(!paused), 'ghost'), button('☰ Menú', toMenu, 'ghost'), muteButton()));
  updateOverlay();
}
function updateOverlay() {
  const s = game!.s, p = s.player;
  const mode = s.status !== 'playing' ? s.status : paused ? 'paused' : '';
  overlay.hidden = !mode;
  if (overlay.dataset.mode === mode) return;
  overlay.dataset.mode = mode;
  overlay.className = `overlay ${mode === 'won' ? 'won' : mode === 'dead' ? 'panic' : 'pause'}`;
  overlay.replaceChildren();
  if (mode === 'paused') overlay.append(h('h2', {}, 'PAUSA'), button('▶ Seguir', () => setPaused(false), 'primary'), button('Volver al menú', toMenu));
  else if (mode) {
    const stats = `  uptime:   ${game!.seconds} s\n  bichos eliminados: ${s.kills}`;
    const report = mode === 'won'
      ? `[  OK  ] Ransomware eliminado\n[  OK  ] Discos descifrados\n[  OK  ] Sistema restaurado\n\n  clase:    ${game!.cls.name}\n${stats}`
      : `KERNEL PANIC - not syncing: ${game!.cls.name.toLowerCase()} terminated\n\n  causa:    ${s.cause}\n  piso:     ${s.floor}\n  nivel:    ${p.level}\n${stats}\n  seed:     0x${(s.seed >>> 0).toString(16)}\n\n---[ end Kernel panic ]---`;
    overlay.append(h('pre', {}, report), button('[ R ] Reiniciar', () => start(p.cls)), button('Volver al menú', toMenu));
  }
}
function toMenu() {
  if (screen === 'game' && game?.s.status === 'playing') saveProgress(true);
  screen = 'menu'; controls.reset(); render();
}
function render() {
  if (screen === 'menu') app.replaceChildren(menu());
  else { app.replaceChildren(gameScreen()); update(true); }
}

controls.onKey((k, ev) => {
  audio.unlock();
  if (k === 'm') { audio.toggleMute(); if (screen === 'menu') render(); else update(true); return; }
  if (screen !== 'game' || !game) return;
  if (k === 'p' || k === 'escape') return setPaused(!paused);
  if (k === 'r' && game.s.status !== 'playing') return start(game.s.player.cls);
  const digit = ev.code.match(/^(?:Digit|Numpad)([1-8])$/);
  if (k === 'q' || k === 'e') command(g => g.skill(k === 'q' ? 0 : 1, controls.aim(g, view)));
  else if (k === 'enter') command(g => g.descend());
  else if (digit) command(g => (ev.shiftKey ? g.drop(Number(digit[1]) - 1) : g.use(Number(digit[1]) - 1)));
});
window.addEventListener('pointerdown', () => audio.unlock(), { once: true });
// Si la ventana pierde el foco, pausa: nadie quiere morir mirando otra pestaña.
window.addEventListener('blur', () => { if (playing()) setPaused(true); });
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'hidden') return;
  if (playing()) setPaused(true);
  if (store.hasPending()) void store.flush(true);
});
store.onSync(() => { const el = document.querySelector('.sync'); if (el) el.textContent = store.syncStatus; });

let view: View = { camX: 0, camY: 0 }, last = 0, accumulator = 0;
/** Simulación a paso fijo, independiente de los hercios de la pantalla. */
function loop(now: number) {
  const elapsed = Math.min(0.1, (now - last) / 1000); last = now;
  if (screen === 'game' && game) {
    let input = controls.read(game, view);
    if (playing()) {
      accumulator += elapsed;
      while (accumulator >= DT && game.s.status === 'playing') {
        snapshot(game); game.step(input); accumulator -= DT;
        input = controls.read(game, view);
      }
      drain();
      if (now - hudAt > 100) { hudAt = now; update(); }
      if (game.s.status !== 'playing') update(true);
    }
    view = draw(canvas, game, now, playing() ? accumulator / DT : 1, !!(input.mx || input.my) && !paused);
  }
  requestAnimationFrame(loop);
}
app.textContent = 'Cargando…';
void store.load().finally(() => { render(); requestAnimationFrame(loop); });
