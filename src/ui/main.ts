import '@fontsource/pixelify-sans/latin-600.css';
import '@fontsource/pixelify-sans/latin-700.css';
import '@fontsource/courier-prime/latin-400.css';
import '@fontsource/courier-prime/latin-700.css';
import '@fontsource/gochi-hand/latin-400.css';
import './style.css';
import { DODGE_COOLDOWN, DT, Game, INVENTORY, SWING_DONE } from '../engine/game';
import type { ClassDef, GameState, WeaponDef } from '../engine/types';
import { look, theme } from '../themes/active';
import * as audio from './audio';
import { clearTrail, draw, snapshot, sprite, TILE, type View } from './render';
import { fitView, setViewSize, viewSize, WIDE } from './view';
import { hitStop } from './feel';
import { h, icon } from './dom';
import { touchHud, type TouchHud } from './touch-hud';
import * as controls from './controls';
import { itemSlot } from './input-rules';
import * as fx from './fx';
import * as store from './store';

const button = (label: string, onclick: () => void, className = '', title = '') =>
  h('button', { type: 'button', className, title, onclick: (e: Event) => { (e.currentTarget as HTMLElement).blur(); audio.unlock(); onclick(); } }, label);
const app = document.getElementById('app')!;
let game: Game | null = null;
let screen: 'menu' | 'game' = 'menu';
let busy = false;
let paused = false;

const muteButton = (after: () => void = () => render()) => button(audio.isMuted() ? '🔇 Sonido' : '🔊 Sonido', () => { audio.toggleMute(); after(); });

/** Las partidas por turnos (versión 1) no se pueden continuar en tiempo real. */
const savedRun = () => (store.data.run?.version === 2 ? (store.data.run as GameState) : null);
function enter(next: Game) {
  game = next; screen = 'game'; paused = false; accumulator = 0; freeze = 0; lastSave = 0; lastKills = next.s.kills;
  controls.reset(); fx.clear(); clearTrail(); render();
}
function start(cls: string) {
  if (savedRun() && game?.s.status !== 'dead' && !confirm('Tienes una partida en curso. ¿Empezar otra y perderla?')) return;
  const next = Game.create(theme, cls, crypto.getRandomValues(new Int32Array(1))[0], store.data.profile.loadout[cls]);
  store.data.meta.runs++;
  store.data.run = next.s;
  store.persist(true);
  enter(next);
}
function resume() {
  const run = savedRun();
  if (!run) return;
  // Un golpe a medias ya no tiene animación: tampoco debe seguir hiriendo.
  if (run.player.swing) run.player.swing.age = SWING_DONE;
  run.wave = null; run.player.dash = null; run.player.dashBuffer = 0;
  enter(new Game(theme, run));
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
  fx.push(game, game.fx.splice(0));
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
  const seen = game!.events.length;
  fn(game!);
  freeze = Math.max(freeze, hitStop(game!.events.slice(seen), game!.weapon.kind));
  drain(); update(true);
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

const KEYS: [string[], string][] = [
  [['W', 'A', 'S', 'D'], 'Moverte'], [['← ↑ ↓ →'], 'Atacar hacia ese lado (dos: diagonal)'], [['Ratón'], 'Apuntar y atacar'], [['Espacio'], 'Atacar al más cercano'],
  [['Shift', 'Clic dcho.'], 'Esquivar: un instante intocable'],
  [['Q', 'E'], 'Habilidades'], [['1', '8'], 'Usar objeto'], [['Enter'], 'Bajar de piso'], [['P', 'Esc'], 'Pausa'], [['M'], 'Sonido'],
];
const TOUCH_HELP: [string[], string][] = [
  [['Joystick'], 'Moverte: apoya el pulgar a la izquierda'], [['⚔'], 'Mantén para atacar al más cercano'], [['Tablero'], 'Tócalo para atacar hacia ahí'],
  [['Esquivar'], 'Un instante intocable, hacia donde te mueves'], [['Objetos'], 'Toca uno para usarlo; en pausa ves qué hace'],
];
/** Dedos o pantalla estrecha: se usa la disposición táctil. */
const touchQuery = matchMedia('(pointer: coarse), (max-width: 700px)');

const weaponOf = (c: ClassDef): WeaponDef => c.weapons.find(w => w.id === store.data.profile.loadout[c.id]) ?? c.weapons[0];
/** Tarjeta de clase: la de empleado empieza la partida; debajo se elige el arma. */
function classCard(c: ClassDef) {
  const start_ = button('', () => start(c.id), 'badge');
  start_.append(h('span', { className: 'photo' }, icon(c.sprite)), h('strong', {}, c.name), h('span', { className: 'role' }, c.desc),
    h('span', { className: 'specs' }, `${theme.words.hp} ${c.hp}, ${theme.words.energy} ${c.cpu}, ataque ${c.atk}`),
    ...c.skills.map(k => h('small', {}, h('b', {}, k.name), ` ${k.desc}`)));
  const about = h('p', { className: 'armdesc' });
  const options = c.weapons.map(w => {
    const b = button('', () => { store.data.profile.loadout[c.id] = w.id; store.persist(); mark(); }, 'arm');
    b.append(icon(w.held, 14, true), h('span', {}, w.name));
    return { w, b };
  });
  const mark = () => {
    const chosen = weaponOf(c);
    for (const o of options) { o.b.classList.toggle('chosen', o.w === chosen); o.b.setAttribute('aria-pressed', String(o.w === chosen)); }
    about.textContent = chosen.desc;
  };
  mark();
  const group = h('div', { className: 'arms' }, ...options.map(o => o.b));
  group.setAttribute('role', 'group'); group.setAttribute('aria-label', `Arma de ${c.name}`);
  const go = button('▶ Empezar', () => start(c.id), 'primary go');
  go.setAttribute('aria-label', `Empezar con ${c.name}`);
  return h('div', { className: 'class' }, start_, group, about, go);
}
function menu() {
  const m = store.data.meta, run = savedRun();
  return h('main', { className: 'menu' },
    h('header', { className: 'title' }, h('h1', {}, look.logo(sprite)),
      h('p', { className: 'tag' }, theme.ui.tagline)),
    store.locked && h('p', { className: 'stats' }, store.LOCKED_MESSAGE),
    run && button(`▶ Continuar (piso ${run.floor}, nivel ${run.player.level})`, resume, 'primary'),
    h('div', { className: 'classes' }, ...theme.classes.map(classCard)),
    h('p', { className: 'stats' }, `Partidas: ${m.runs}   Victorias: ${m.wins}   Eliminados: ${m.kills}   Mejor piso: ${m.bestFloor}`),
    accountPanel(),
    h('section', { className: 'card help' }, h('h2', {}, 'Cómo se juega'),
      h('ul', { className: 'keys' }, ...(touchQuery.matches ? TOUCH_HELP : KEYS).map(([keys, text]) => h('li', {}, ...keys.map(k => h('kbd', {}, k)), h('span', {}, text)))),
      h('p', {}, theme.ui.helpNote)),
    muteButton());
}

let canvas: HTMLCanvasElement, hud: HTMLElement, overlay: HTMLElement, touch: TouchHud | null = null;
let fitter: ResizeObserver | null = null;
/** En táctil el tablero ocupa todo el hueco libre, y en vertical se recorta a lo ancho para verlo más grande. */
function fit(t: TouchHud) {
  const r = t.field.getBoundingClientRect();
  if (!r.width || !r.height) return;
  setViewSize(fitView(r.width, r.height));
  const view_ = viewSize(), width = Math.floor(Math.min(r.width, (r.height * view_.w) / view_.h));
  t.stage.style.width = `${width}px`; t.stage.style.height = `${Math.floor((width * view_.h) / view_.w)}px`;
}
function gameScreen() {
  canvas = h('canvas', { width: WIDE.w * TILE, height: WIDE.h * TILE, className: 'board' });
  controls.bindMouse(canvas);
  hudKey = '';
  fitter?.disconnect(); fitter = null;
  if (touchQuery.matches) {
    const t = touch = touchHud(canvas, {
      skill: i => command(g => g.skill(i, controls.aim(g, view))), use: i => command(g => g.use(i)),
      descend: () => command(g => g.descend()), pause: () => setPaused(!paused),
    });
    overlay = t.overlay;
    fitter = new ResizeObserver(() => fit(t)); fitter.observe(t.field);
    return t.root;
  }
  touch = null; setViewSize(WIDE);
  hud = h('aside', {}); overlay = h('div', { className: 'overlay', hidden: true });
  return h('main', { className: 'game' }, h('div', { className: 'stage' }, canvas, overlay), hud);
}
const meter = (label: string, value: number, max: number, cls: string) => {
  const fill = h('i'); fill.style.width = `${(value / max) * 100}%`;
  return h('div', { className: `meter ${cls}` }, h('span', {}, label), h('span', { className: 'cells' }, fill), h('b', {}, `${value}/${max}`));
};
let hint = '';
/** Texto de ayuda al pasar por encima de un objeto o habilidad. */
function explain<T extends HTMLElement>(el: T, text: string): T {
  const show = (value: string) => { hint = value; const out = document.querySelector('.hint'); if (out) out.textContent = value; };
  el.addEventListener('pointerenter', () => show(text)); el.addEventListener('pointerleave', () => show(''));
  el.addEventListener('focus', () => show(text));
  return el;
}
function itemText(id: string) {
  const d = game!.itemDef(id);
  const effect = { heal: `recupera ${d.power} de ${theme.words.hp.toLowerCase()}`, energy: `recupera ${d.power} de ${theme.words.energy}`, cleanse: 'limpia la infección y daña alrededor', armor: `+${d.power} de defensa`, weapon: `+${d.power} de ataque` }[d.kind];
  return `${d.name}: ${effect}.`;
}
const gearText = () => {
  const p = game!.s.player, name = (id: string | null) => (id ? game!.itemDef(id).name : 'ninguna');
  return `Ataque ${game!.attackPower}, defensa ${game!.defense}. Arma: ${game!.weapon.name}. Mejora: ${name(p.weapon)}. Armadura: ${name(p.armor)}.`;
};
function dodgeButton() {
  const b = button('', () => { if (playing()) controls.dodge(); }, 'dodgebar cooldown', 'Impulso corto: un instante intocable');
  b.append(h('span', {}, 'Esquivar'), h('kbd', {}, 'Shift'));
  paintCooldown(b);
  return b;
}
/** La barra de la esquiva se rellena a medida que vuelve a estar lista. */
function paintCooldown(el: HTMLElement | null = document.querySelector<HTMLElement>('.cooldown')) {
  if (el && game) el.style.setProperty('--ready', String(1 - (game.s.player.dashCd ?? 0) / DODGE_COOLDOWN));
}
/** Solo rehace el panel cuando cambia algo: si no, los botones no se podrían pulsar. */
function update(force = false) {
  if (!game || screen !== 'game') return;
  const s = game.s, p = s.player;
  if (touch) { touch.update(game); updateOverlay(); return; }
  const key = JSON.stringify([p.hp, p.maxHp, p.cpu, p.maxCpu, p.xp, p.level, p.weapon, p.armor, p.inventory, game.attackPower, game.defense, s.floor, s.status, s.log.slice(-6), game.onStairs, paused]);
  if (!force && key === hudKey) return;
  hudKey = key;
  hud.replaceChildren(
    h('h2', { className: 'dymo' }, `${game.cls.name}, nivel ${p.level}, piso ${s.floor}/${theme.floors}`),
    h('div', { className: 'meters' }, meter(theme.words.hp, p.hp, p.maxHp, 'hp'), meter(theme.words.energy, p.cpu, p.maxCpu, 'cpu'), meter('Experiencia', p.xp, game.xpNeeded, 'xp')),
    h('p', { className: 'gear' }, gearText()),
    h('div', { className: 'skills' }, ...game.cls.skills.map((k, i) => {
      const b = button('', () => command(g => g.skill(i as 0 | 1)), `sticky${p.cpu < k.cost ? ' off' : ''}`);
      b.append(k.name, h('span', {}, h('kbd', {}, i ? 'E' : 'Q'), `${k.cost} ${theme.words.energy}`));
      return explain(b, `${k.name}: ${k.desc}`);
    })),
    dodgeButton(),
    game.onStairs && button('⏎ Bajar al siguiente piso', () => command(g => g.descend()), 'primary hatch') || '',
    h('div', { className: 'inventory' }, ...Array.from({ length: INVENTORY }, (_, i) => {
      const id = p.inventory[i];
      const b = button('', () => command(g => g.use(i)), `bay${id ? '' : ' off'}`);
      b.setAttribute('aria-label', `${i + 1}: ${id ? game!.itemDef(id).name : 'vacío'}`);
      b.append(h('span', {}, String(i + 1)));
      if (id) b.append(icon(game!.itemDef(id).sprite));
      // El clic derecho (o dejar el dedo puesto) no hace nada.
      b.oncontextmenu = ev => ev.preventDefault();
      return explain(b, id ? itemText(id) : `Hueco ${i + 1} vacío.`);
    })),
    h('p', { className: 'hint' }, hint),
    h('ul', { className: 'log' }, ...s.log.slice(-6).reverse().map(l => h('li', { title: l }, l))),
    h('p', { className: 'sync' }, store.syncStatus),
    h('div', { className: 'row' }, button('⏸ Pausa', () => setPaused(!paused)), button('☰ Menú', toMenu), muteButton(() => update(true))));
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
  if (mode === 'paused') {
    overlay.append(h('h2', {}, 'Pausa'), button('▶ Seguir', () => setPaused(false), 'primary'), button('Volver al menú', toMenu));
    if (touch) {
      // En táctil no hay panel lateral: la pausa enseña el equipo, qué hace cada cosa y el registro.
      const full = document.fullscreenEnabled ? button('⛶ Pantalla completa', () => void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {})) : null;
      overlay.append(h('div', { className: 'row' }, muteButton(() => { overlay.dataset.mode = ''; updateOverlay(); }), full),
        h('div', { className: 'sheet' }, h('p', {}, `${game!.cls.name}. ${gearText()}`),
          h('ul', {}, ...game!.cls.skills.map(k => h('li', {}, h('b', {}, k.name), ` ${k.desc}`)),
            ...p.inventory.map((id, i) => h('li', {}, `${i + 1}. ${itemText(id)}`))),
          h('ul', { className: 'log' }, ...s.log.slice(-5).reverse().map(l => h('li', {}, l))),
          h('p', { className: 'sync' }, store.syncStatus)));
    }
  }
  else if (mode) {
    const data = { className: game!.cls.name, floor: s.floor, level: p.level, seconds: game!.seconds, kills: s.kills, cause: s.cause, seed: s.seed };
    const report = mode === 'won' ? theme.ui.winReport(data) : theme.ui.deathReport(data);
    overlay.append(h('pre', {}, report), button('[ R ] Reiniciar', () => start(p.cls)), button('Volver al menú', toMenu));
  }
}
function toMenu() {
  if (screen === 'game' && game?.s.status === 'playing') saveProgress(true);
  screen = 'menu'; controls.reset(); render();
}
function render() {
  document.body.classList.toggle('playing', screen === 'game' && touchQuery.matches);
  if (screen === 'menu') { fitter?.disconnect(); fitter = null; touch = null; app.replaceChildren(menu()); }
  else {
    app.replaceChildren(gameScreen());
    if (touch) fit(touch);
    if (overlay) overlay.dataset.mode = '';
    update(true);
  }
}
// Al pasar de ratón a táctil (o al estrechar la ventana) se cambia de disposición sin perder la partida.
touchQuery.addEventListener('change', () => { if (screen === 'game') { if (playing()) setPaused(true); controls.reset(); } render(); });

controls.onKey((k, ev) => {
  audio.unlock();
  if (k === 'm') { audio.toggleMute(); if (screen === 'menu') render(); else update(true); return; }
  if (screen !== 'game' || !game) return;
  if (k === 'p' || k === 'escape') return setPaused(!paused);
  if (k === 'r' && game.s.status !== 'playing') return start(game.s.player.cls);
  const slot = itemSlot(ev.code, ev.shiftKey);
  if (k === 'q' || k === 'e') command(g => g.skill(k === 'q' ? 0 : 1, controls.aim(g, view)));
  else if (k === 'enter') command(g => g.descend());
  else if (slot !== null) command(g => g.use(slot));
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

let view: View = { camX: 0, camY: 0 }, last = 0, accumulator = 0, freeze = 0;
/** Simulación a paso fijo, independiente de los hercios de la pantalla. */
function loop(now: number) {
  const elapsed = Math.min(0.1, (now - last) / 1000); last = now;
  if (screen === 'game' && game) {
    let input = controls.read(game, view);
    // Parada de impacto: la imagen se queda quieta un instante; las pulsaciones se guardan para después.
    const frozen = freeze > 0;
    if (frozen && !paused) freeze -= elapsed;
    if (playing() && !frozen) {
      accumulator += elapsed;
      while (accumulator >= DT && game.s.status === 'playing') {
        const seen = game.events.length;
        snapshot(game); game.step(input); controls.consume(); accumulator -= DT;
        input = controls.read(game, view);
        const stop = hitStop(game.events.slice(seen), game.weapon.kind);
        if (stop) { freeze = stop; accumulator = 0; break; }
      }
      drain();
      if (now - hudAt > 100) { hudAt = now; update(); }
      if (game.s.status !== 'playing') update(true);
      paintCooldown();
    }
    // Los efectos se congelan en pausa y en la parada de impacto, pero la muerte y la victoria terminan de animarse.
    if (!paused && (!frozen || game.s.status !== 'playing')) fx.update(elapsed);
    view = draw(canvas, game, now, playing() && !frozen && freeze <= 0 ? accumulator / DT : 1, !!(input.mx || input.my) && !paused);
  }
  requestAnimationFrame(loop);
}
app.textContent = 'Cargando…';
void store.load().finally(() => { render(); requestAnimationFrame(loop); });
