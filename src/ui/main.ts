import '@fontsource/pixelify-sans/latin-600.css';
import '@fontsource/pixelify-sans/latin-700.css';
import '@fontsource/courier-prime/latin-400.css';
import '@fontsource/courier-prime/latin-700.css';
import '@fontsource/gochi-hand/latin-400.css';
import './style.css';
import { DT, Game, INVENTORY, SWING_DONE, floorsOf } from '../engine/game';
import { bankRun, chosenAct, trackAct, trackWaves } from '../engine/save';
import { blockedAct, clearRun, keepRun, openRuns } from '../engine/slots';
import { ACT_ENABLED, ROUTES_ENABLED, DESKTOP } from './flags';
import { campaignOf, settleRun } from '../engine/meta';
import { memberByName, memberOf, markSeen, nextLine } from '../engine/dialogue';
import { evaluate } from '../engine/story';
import { baseScreen, classOf, type BaseScreen } from './base-screen';
import type { ClassDef, GameState, WeaponDef } from '../engine/types';
import { look, music, theme } from '../themes/active';
import * as audio from './audio';
import { chat, clearChat } from './chat';
import { pollGamepad } from './gamepad';
import { clearTrail, draw, snapshot, sprite, TILE, type View } from './render';
import { fitView, setViewSize, viewSize, WIDE } from './view';
import { hitStop } from './feel';
import { h, icon, kbd } from './dom';
import { achievementsPanel, announce } from './achievements';
import { touchHud, type TouchHud } from './touch-hud';
import * as controls from './controls';
import { itemSlot } from './input-rules';
import * as fx from './fx';
import * as store from './store';
import { AROUND, covers, mapPanel, paintMap } from './minimap';
import { coffeePanel, gearPanel, itemText, patchPanel, shopPanel, shopState, terminalPanel, type PanelActions } from './panels';
import { inject } from '@vercel/analytics';

// Estadísticas de visitas de Vercel: solo en la web alojada en Vercel (ni en itch.io ni en el escritorio) y sin datos personales.
if (!DESKTOP && (location.hostname === 'sudodungeon.miniserver.online' || location.hostname === 'sudodungeon.joseangelinfra.dev' || location.hostname.endsWith('.vercel.app'))) inject();

const button = (label: string, onclick: () => void, className = '', title = '') =>
  h('button', { type: 'button', className, title, onclick: (e: Event) => { (e.currentTarget as HTMLElement).blur(); audio.unlock(); onclick(); } }, label);
const app = document.getElementById('app')!;
let game: Game | null = null;
let screen: 'menu' | 'base' | 'game' = 'menu';
let base: BaseScreen | null = null;
let busy = false;
let paused = false;
/** Pantalla abierta encima de la partida: mientras tanto, el tiempo está parado. */
let panel: 'gear' | 'shop' | 'coffee' | 'terminal' | 'map' | null = null;
let panelNote = '', patchReadyAt = 0, patchTimer = 0;

const muteButton = (after: () => void = () => render()) => button(audio.isMuted() ? '🔇 Sonido' : '🔊 Sonido', () => { audio.toggleMute(); after(); });

/** Volumen de la música y de los efectos por separado. El de los efectos suena al soltarlo, para elegirlo de oído. */
function volumes() {
  const row = (channel: audio.Channel, label: string) => {
    const value = h('b', {}), show = (v: number) => { value.textContent = `${v} %`; };
    const input = h('input', { type: 'range', min: '0', max: '100', step: '10' });
    input.value = String(Math.round(audio.getVolume(channel) * 100));
    show(Number(input.value));
    input.oninput = () => { audio.unlock(); audio.setVolume(channel, Number(input.value) / 100); show(Number(input.value)); };
    input.onchange = () => { if (channel === 'sfx') audio.sfx('pickup'); };
    // Con el ratón o el dedo, las teclas del juego vuelven a funcionar al soltar.
    input.onpointerup = () => input.blur();
    return h('label', {}, h('span', {}, label), input, value);
  };
  return h('div', { className: 'volumes' }, row('music', 'Música'), row('sfx', 'Efectos'));
}

const savedRuns = () => openRuns(store.data, theme, ACT_ENABLED);
/** Piso y total del intento, con el nombre del acto si lo es. */
const floorCount = () => floorsOf(theme, game!.s);
/** Los temas del acto en curso: el 1 usa los de siempre; el resto, los suyos si los tiene. */
const actSongs = () => music.acts?.[game!.s.act ?? 1] ?? { floors: music.floors, boss: music.boss };
/** La música del piso: la clásica se acelera en el último; el acto tiene un tema por piso y otro para su jefe. */
function floorSong() {
  if (game!.s.status !== 'playing') return;
  if (game!.s.act !== undefined) { const { floors } = actSongs(); audio.setSong(floors[(game!.s.floor - 1) % floors.length]); }
  else audio.setSong(music.classic, game!.s.arena ? 1 : game!.s.floor === floorCount() ? 1.2 : 1);
}
/** La capa de combate entra en cuanto un enemigo despierto está cerca y aguanta un poco después. */
const DANGER_RANGE = 9, DANGER_HOLD = 3000;
let dangerAt = -Infinity;
function battle(now: number) {
  const s = game!.s;
  if (s.status !== 'playing') return;
  const boss = s.enemies.find(e => e.boss && e.awake && e.hp > 0);
  if (boss) {
    // El jefe manda: su tema, con más capas desde la segunda fase y más deprisa en la última.
    audio.setSong(actSongs().boss, boss.boss!.phase === 3 ? 1.14 : 1);
    audio.setCombat(boss.boss!.phase > 1);
    return;
  }
  if (s.enemies.some(e => e.awake && e.hp > 0 && Math.hypot(e.x - s.player.x, e.y - s.player.y) < DANGER_RANGE)) dangerAt = now;
  audio.setCombat(now - dangerAt < DANGER_HOLD);
}
/** La barra del jefe, arriba, con las marcas donde cambia de fase. */
let bossBar: { root: HTMLElement; name: HTMLElement; fill: HTMLElement; heat?: HTMLElement; key: string } | null = null;
function paintBoss() {
  const e = game?.s.status === 'playing' ? game.s.enemies.find(o => o.boss && o.awake) : undefined;
  if (!e) { bossBar?.root.remove(); bossBar = null; return; }
  const def = game!.enemyDef(e), d = def.legacy ?? def.orch!, phase = e.boss!.phase;
  if (!bossBar || !bossBar.root.isConnected) {
    const name = h('span', {}), fill = h('i', {});
    const marks = d.at.map(at => { const m = h('b', {}); m.style.left = `${at * 100}%`; return m; });
    // El Firmware enseña además su Calor: al llenarse se cuelga y es el momento de golpearlo.
    const heat = 'overheat' in d && d.overheat ? h('i', {}) : undefined;
    const root = h('div', { className: 'bossbar' }, name, h('div', {}, fill, ...marks), ...(heat ? [h('div', { className: 'heatbar' }, heat)] : []));
    canvas.parentElement!.append(root); bossBar = { root, name, fill, heat, key: '' };
    // Con el jefe despierto, el cartel del piso estorba.
    card?.remove(); card = null;
  }
  const hung = e.boss!.move?.kind === 'hang', key = `${e.hp}:${phase}:${Math.floor(e.boss!.heat ?? 0)}:${hung}`;
  if (bossBar.key === key) return;
  bossBar.key = key;
  bossBar.name.replaceChildren(h('strong', {}, def.name), ` ${d.names[phase - 1]}`);
  bossBar.fill.style.width = `${Math.max(0, (e.hp / e.maxHp) * 100)}%`;
  if (bossBar.heat) { bossBar.heat.style.width = `${hung ? 100 : Math.floor(e.boss!.heat ?? 0)}%`; bossBar.root.classList.toggle('hung', hung); }
  bossBar.root.setAttribute('aria-label', `${def.name}: ${Math.round((e.hp / e.maxHp) * 100)} %, fase ${phase}`);
}
/** Si ya habías llegado antes a este piso, el cartel cuenta lo mismo en corto. */
let seenFloor = false;
const reached = (run: GameState) => run.act !== undefined && (store.data.profile.acts?.[run.act]?.deepest ?? 0) >= run.floor;
/** Al entrar en un piso del acto, un cartel dice dónde estás y qué encuentras. No tapa el centro ni recoge toques. */
let card: HTMLElement | null = null, cardTimer = 0;
function floorCard() {
  card?.remove(); card = null; clearTimeout(cardTimer);
  if (!game || game.s.act === undefined || game.s.status !== 'playing' || !game.floorDef) return;
  const floor = game.floorDef, time = seenFloor ? 4200 : 7000;
  const el = h('div', { className: 'floorcard' }, h('small', {}, `Acto ${game.s.act}, piso ${game.s.floor} de ${floorCount()}`), h('strong', {}, floor.name),
    h('p', {}, seenFloor ? floor.again : floor.line), h('span', { className: 'note' }, floor.note));
  el.style.animationDuration = `${time}ms`;
  el.setAttribute('role', 'status');
  canvas.parentElement!.append(el); card = el;
  cardTimer = window.setTimeout(() => el.remove(), time);
}
/** Chat de guardia al entrar en un piso: una línea corta por piso, una sola vez. */
function floorChat() {
  const s = game?.s;
  if (!s || !theme.story || s.mode !== 'campaign' || s.act === undefined || s.status !== 'playing') return;
  const p = store.data.profile, line = nextLine(theme, p, 'floor', { act: s.act, floor: s.floor }), who = line && memberOf(theme, line.who);
  if (!line || !who) return;
  markSeen(p, line.id);
  // El cartel del piso sale primero (4,2 s, o 7 s la primera vez); el chat llega cuando se ha ido.
  window.setTimeout(() => { if (game?.s === s && game.s.status === 'playing' && game.s.floor === line.floor) chat(canvas.parentElement!, who, line); }, seenFloor ? 4500 : 7300);
}
function enter(next: Game) {
  clearChat();
  bossBar?.root.remove(); bossBar = null;
  game = next; screen = 'game'; paused = false; panel = null; shopState.confirm = null; accumulator = 0; freeze = 0; lastSave = 0; lastKills = next.s.kills; lastFloor = next.s.floor;
  dangerAt = -Infinity;
  floorSong();
  controls.reset(); fx.clear(); clearTrail(); render(); floorCard();
}
const newSeed = () => crypto.getRandomValues(new Int32Array(1))[0];
/** Cierra los intentos a medias: lo conseguido no se pierde y, si eran de campaña, queda el rescate pendiente. */
function abandon() {
  const runs = savedRuns();
  if (!runs.length) return;
  for (const run of runs) {
    if (run.mode === 'waves') trackWaves(store.data.profile, run, true);
    else bankRun(store.data, run);
    trackAct(store.data.profile, run);
    if (run.mode === 'campaign') { settleRun(store.data.profile, run); store.data.profile.last = 'dead'; }
    clearRun(store.data, run);
  }
  game = null;
  store.persist(true);
}
function launch(next: Game) {
  seenFloor = reached(next.s);
  store.data.meta.runs++;
  keepRun(store.data, next.s);
  trackAct(store.data.profile, next.s);
  store.persist(true);
  enter(next);
}
/** Partida clásica: sin mejoras ni almacén. */
function start(cls: string) {
  const runs = savedRuns();
  if (runs.length > 1 && !confirm('Tienes dos intentos a medias. Si empiezas una partida clásica, se cierran los dos (los de campaña cuentan como caer). ¿Seguir?')) return;
  if (runs.length === 1 && !confirm(runs[0].mode === 'campaign' ? 'Tienes un intento de campaña a medias. Si empiezas una partida clásica, cuenta como caer. ¿Seguir?' : 'Tienes una partida en curso. ¿Empezar otra y perderla?')) return;
  abandon();
  launch(Game.create(theme, cls, newSeed(), store.data.profile.loadout[cls]));
}
/** Guardia 24/7: oleadas sin fin. No usa la base, las mejoras ni el almacén: cuenta lo que aguantas. */
function startWaves(cls: string) {
  const runs = savedRuns();
  if (runs.length && !confirm(runs.length > 1 ? 'Tienes intentos a medias. Si empiezas una Guardia 24/7, se cierran (los de campaña cuentan como caer). ¿Seguir?' : runs[0].mode === 'waves' ? 'Tienes una Guardia 24/7 en curso. ¿Empezar otra y cerrarla?' : runs[0].mode === 'campaign' ? 'Tienes un intento de campaña a medias. Si empiezas una Guardia 24/7, cuenta como caer. ¿Seguir?' : 'Tienes una partida en curso. ¿Empezar otra y perderla?')) return;
  abandon();
  launch(Game.create(theme, cls, newSeed(), store.data.profile.loadout[cls], undefined, true));
}
/** Baja al servidor desde la base. La base ya ha pedido confirmación si había otra partida a medias. */
function startCampaign(wanted?: number) {
  // Encima de un intento del acto que no se entiende no se empieza otro: la base ofrece descartarlo.
  if (blockedAct(store.data, theme, ACT_ENABLED)) return;
  abandon();
  const { profile } = store.data;
  // Un rescate sin resolver se atiende antes.
  if (profile.pending) { base = null; enterBase(); return; }
  const cls = classOf(store.data);
  profile.cls = cls.id; profile.nights = (profile.nights ?? 0) + 1;
  const campaign = campaignOf(theme, cls, profile), act = ACT_ENABLED ? chosenAct(theme, profile, wanted) : undefined;
  launch(Game.create(theme, cls.id, newSeed(), profile.loadout[cls.id], act ? { ...campaign, act: act.id, routes: ROUTES_ENABLED } : campaign));
}
function enterBase() {
  if (screen === 'game' && game?.s.status === 'playing') saveProgress(true);
  screen = 'base'; paused = false; panel = null; controls.reset(); fx.clear(); audio.setSong(music.menu); render();
}
const makeBase = () => baseScreen({
  data: () => store.data, persist: () => store.persist(true), button: (label, onclick, className, title) => button(label, onclick, className, title),
  muteButton: after => muteButton(after), runs: savedRuns, start: startCampaign, resume: run => resume(run), abandon,
  blockedAct: () => blockedAct(store.data, theme, ACT_ENABLED), discardAct: () => { store.data.actRun = null; store.persist(true); },
  menu: () => toMenu(), syncStatus: () => store.syncStatus,
});
function resume(run: GameState) {
  // Un golpe a medias ya no tiene animación: tampoco debe seguir hiriendo.
  if (run.player.swing) run.player.swing.age = SWING_DONE;
  run.wave = null; run.player.dash = null; run.player.dashBuffer = 0;
  if (run.lobs) run.lobs = [];
  if (run.pulses) run.pulses = [];
  seenFloor = true;
  const next = new Game(theme, run);
  next.routes = ROUTES_ENABLED;
  enter(next);
}

let lastSave = 0, lastKills = 0, lastFloor = 1, hudKey = '', hudAt = 0;
function saveProgress(now: boolean) {
  if (!game) return;
  const meta = store.data.meta;
  meta.kills += game.s.kills - lastKills; lastKills = game.s.kills;
  if (game.s.mode === 'waves') trackWaves(store.data.profile, game.s);
  else meta.bestFloor = Math.max(meta.bestFloor, game.s.floor);
  keepRun(store.data, game.s);
  lastSave = game.s.ticks;
  store.persist(now);
}
/** Sonido, estadísticas y guardado a partir de lo ocurrido en el motor. */
function drain() {
  if (!game) return;
  try { fx.push(game, game.fx.splice(0)); } catch (error) { console.error(error); }
  const events = new Set(game.events); game.events = [];
  events.forEach(e => audio.sfx(e));
  const over = events.has('death') || events.has('win');
  // Al jefe del acto se le oye apagarse antes del remate.
  if (over) audio.jingle(events.has('win') ? music.win : music.lose, events.has('win') && game.s.act !== undefined ? 2.4 : 1.2);
  if (events.has('win')) { store.data.meta.wins++; trackAct(store.data.profile, game.s, true); }
  if (over && game.s.mode === 'waves') trackWaves(store.data.profile, game.s, true);
  else if (over) {
    bankRun(store.data, game.s);
    if (game.s.mode === 'campaign') { settleRun(store.data.profile, game.s); store.data.profile.last = events.has('win') ? 'won' : 'dead'; }
  }
  if (game.s.mode === 'campaign' && theme.story && (['kill', 'chest', 'resolved', 'stairs', 'win', 'death', 'hack'] as const).some(e => events.has(e))) {
    const solved = evaluate(theme, store.data.profile, game.s);
    for (const t of solved) game.log(`Ticket ${t.id} resuelto: +${t.reward} commits. ${t.done}`);
    const last = solved[solved.length - 1], who = last && memberByName(theme, last.from);
    if (who) chat(canvas.parentElement!, who, { text: `${last.id} resuelto: +${last.reward} commits. ${last.done}` }, 4500);
    if (solved.length) { events.add('patch'); audio.sfx('patch'); }
  }
  const now = (['stairs', 'buy', 'sell', 'patch', 'seal', 'incident', 'resolved', 'rest', 'hack', 'hackbad'] as const).some(e => events.has(e));
  const soon = (['use', 'pickup', 'equip', 'chest'] as const).some(e => events.has(e));
  if (over || now) saveProgress(true);
  else if (soon || game.s.ticks - lastSave >= 300) saveProgress(false);
  if (game.s.floor !== lastFloor) { lastFloor = game.s.floor; seenFloor = reached(game.s); trackAct(store.data.profile, game.s); dangerAt = -Infinity; floorSong(); floorCard(); floorChat(); }
}
const playing = () => screen === 'game' && !paused && !panel && game?.s.status === 'playing' && !game.choosing;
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
function openPanel(which: 'gear' | 'shop' | 'coffee' | 'terminal' | 'map') {
  if (screen !== 'game' || !game || game.s.status !== 'playing' || game.choosing) return;
  if (which === 'shop' && !game.nearShop) return;
  if (which === 'coffee' && !game.nearCoffee) return;
  if (which === 'terminal' && !game.nearTerminal) return;
  panel = which; panelNote = ''; shopState.confirm = null; controls.reset(); saveProgress(false); update(true);
}
const toggleMap = () => { if (panel === 'map') closePanel(); else openPanel('map'); };
function closePanel() { panel = null; shopState.confirm = null; controls.reset(); update(true); }
function redrawPanel() { overlay.dataset.mode = ''; updateOverlay(); }
const panelActions: PanelActions = {
  act: fn => {
    if (!game || game.s.status !== 'playing') return;
    const lines = game.s.log.length, last = game.s.log[lines - 1];
    fn(game);
    // Lo que diga el motor (no cabe, no hay dinero…) se enseña en la propia pantalla.
    panelNote = game.s.log.length !== lines || game.s.log[game.s.log.length - 1] !== last ? game.s.log[game.s.log.length - 1] : '';
    drain();
    if (game.s.status !== 'playing') panel = null; else saveProgress(false);
    update(true); redrawPanel();
  },
  close: () => closePanel(),
  choose: i => choosePatch(i),
  button: (label, onclick, className, title) => button(label, onclick, className, title),
  redraw: () => redrawPanel(),
};
function choosePatch(i: number) {
  if (!game?.choosing || paused || performance.now() < patchReadyAt) return;
  if (!game.choose(i)) return;
  controls.reset(); drain(); update(true);
}

function accountPanel(): HTMLElement {
  if (DESKTOP) return h('section', { className: 'card' }, h('h2', {}, 'Tu partida'), h('small', {}, 'Se guarda sola en este equipo y Steam la sincroniza con tu cuenta de Steam.'));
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
  [['Q', 'E'], 'Habilidades'], [['1', '8'], 'Usar objeto'], [['I'], 'Equipo y mochila'], [['Tab'], 'Mapa (para el tiempo)'], [['Enter'], 'Bajar de piso o abrir la máquina'], [['P', 'Esc'], 'Pausa'], [['M'], 'Sonido'],
  [['Mando'], 'Palanca izquierda mueve, derecha apunta; RT ataca, B esquiva, X e Y habilidades, A interactúa'],
];
const TOUCH_HELP: [string[], string][] = [
  [['Joystick'], 'Moverte: apoya el pulgar a la izquierda'], [['⚔'], 'Mantén para atacar al más cercano'], [['Tablero'], 'Tócalo para atacar hacia ahí'],
  [['Esquivar'], 'Un instante intocable, hacia donde te mueves'], [['Objetos'], 'Toca uno para usarlo'], [['🎒'], 'Equipo, mochila y qué hace cada cosa'], [['Mapa'], 'Toca el de la esquina para verlo grande'],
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
/** Guardia 24/7: tarjeta del menú con la mejor marca y un botón por clase. */
function wavesCard() {
  const w = theme.waves!, rec = store.data.profile.waves;
  return h('section', { className: 'card waves' }, h('h2', { className: 'dymo' }, w.name), h('p', {}, w.hint),
    rec?.best ? h('p', {}, h('b', {}, w.best(rec.best))) : null,
    h('div', { className: 'row' }, ...theme.classes.map(c => button(`${c.name}`, () => startWaves(c.id), 'wavebtn'))));
}
function menu() {
  const m = store.data.meta, runs = savedRuns();
  return h('main', { className: 'menu' },
    h('header', { className: 'title' }, h('h1', {}, look.logo(sprite)),
      h('p', { className: 'tag' }, theme.ui.tagline)),
    store.locked && h('p', { className: 'stats' }, store.LOCKED_MESSAGE),
    ...runs.map(run => button(run.arena ? `▶ Continuar la Guardia 24/7 (oleada ${Math.max(1, run.arena.n)}, nivel ${run.player.level})` : `▶ Continuar ${run.mode === 'campaign' ? 'la guardia' : 'la partida'} (${run.act !== undefined ? `acto ${run.act}, ` : ''}piso ${run.floor}, nivel ${run.player.level})`, () => resume(run), 'primary')),
    runs.length > 1 && h('p', { className: 'stats' }, 'Tienes dos intentos a medias, seguramente por haber jugado con una versión anterior. Se guardan los dos hasta que decidas.'),
    h('section', { className: 'card campaign' }, button(theme.ui.base.campaign, enterBase, runs.length ? 'enterbase' : 'primary enterbase'), h('p', {}, theme.ui.base.campaignHint)),
    h('header', { className: 'classic' }, h('h2', { className: 'dymo' }, theme.ui.base.classic), h('p', {}, theme.ui.base.classicHint)),
    h('div', { className: 'classes' }, ...theme.classes.map(classCard)),
    theme.waves ? wavesCard() : null,
    h('p', { className: 'stats' }, `Partidas: ${m.runs}   Victorias: ${m.wins}   Eliminados: ${m.kills}   Mejor piso: ${m.bestFloor}   ${theme.ui.shards}: ${store.data.profile.shards ?? 0}`),
    accountPanel(),
    achievementsPanel(theme.achievements ?? [], store.data.profile),
    h('section', { className: 'card help' }, h('h2', {}, 'Cómo se juega'),
      h('ul', { className: 'keys' }, ...(touchQuery.matches ? TOUCH_HELP : KEYS).map(([keys, text]) => h('li', {}, ...keys.map(kbd), h('span', {}, text)))),
      h('p', {}, theme.ui.helpNote)),
    h('div', { className: 'sound' }, muteButton(), volumes()));
}

let canvas: HTMLCanvasElement, hud: HTMLElement, overlay: HTMLElement, touch: TouchHud | null = null;
let miniMap: HTMLButtonElement, miniCanvas: HTMLCanvasElement, bigMap: HTMLCanvasElement | null = null, mapAt = 0;
/** El minimapa de la esquina. En PC no recoge el ratón; con el dedo se toca para ampliarlo. */
function corner() {
  miniCanvas = h('canvas', {});
  miniMap = h('button', { type: 'button', className: 'minimap', tabIndex: -1 }, miniCanvas);
  miniMap.setAttribute('aria-label', 'Ampliar el mapa');
  // Se abre al levantar el dedo, como la mochila, y no llega a atacar: no es el tablero.
  miniMap.onclick = () => { audio.unlock(); openPanel('map'); };
  mapAt = 0;
  return miniMap;
}
function paintMaps(now: number) {
  if (!game) return;
  if (bigMap) paintMap(bigMap, game, now);
  if (now - mapAt < 100) return;
  mapAt = now;
  paintMap(miniCanvas, game, now, AROUND);
  // Si tapa algo que necesitas ver, se vuelve casi transparente.
  const board = canvas.getBoundingClientRect(), box = miniMap.getBoundingClientRect();
  if (board.width) miniMap.classList.toggle('under', covers(game, view, (board.right - box.left) / board.width, (box.bottom - board.top) / board.height));
}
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
      gear: () => openPanel('gear'), shop: () => openPanel('shop'), coffee: () => openPanel('coffee'), terminal: () => openPanel('terminal'),
    });
    overlay = t.overlay;
    t.stage.append(corner());
    fitter = new ResizeObserver(() => fit(t)); fitter.observe(t.field);
    return t.root;
  }
  touch = null; setViewSize(WIDE);
  hud = h('aside', {}); overlay = h('div', { className: 'overlay', hidden: true });
  return h('main', { className: 'game' }, h('div', { className: 'stage' }, canvas, corner(), overlay), hud);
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
const summary = () => `Ataque ${game!.attackPower}, defensa ${game!.defense}. ${theme.ui.coins}: ${game!.s.coins}.`;
const loadoutText = () => {
  const g = game!.gear;
  return [g.weapon, g.armor, ...g.modules].filter(x => !!x).map(x => game!.gearName(x)).join(', ');
};
function dodgeButton() {
  const b = button('', () => { if (playing()) controls.dodge(); }, 'dodgebar cooldown', 'Impulso corto: un instante intocable');
  b.append(h('span', {}, 'Esquivar'), kbd('Shift'));
  paintCooldown(b);
  return b;
}
/** La barra de la esquiva se rellena a medida que vuelve a estar lista. */
function paintCooldown(el: HTMLElement | null = document.querySelector<HTMLElement>('.cooldown')) {
  if (el && game) el.style.setProperty('--ready', String(Math.max(0, 1 - (game.s.player.dashCd ?? 0) / game.dodgeCooldown)));
}
/** Solo rehace el panel cuando cambia algo: si no, los botones no se podrían pulsar. */
function update(force = false) {
  if (!game || screen !== 'game') return;
  const s = game.s, p = s.player;
  if (touch) { touch.update(game); updateOverlay(); return; }
  const key = JSON.stringify([p.hp, p.maxHp, p.cpu, p.maxCpu, p.xp, p.level, p.gear, p.bag?.length, p.patches?.length, p.inventory, s.coins, game.attackPower, game.defense, s.floor, s.status, s.arena?.n, s.arena?.phase, s.act === 3 ? Math.floor(s.alert ?? 0) : -1, s.act === 4 ? Math.floor(s.heat ?? 0) + (s.throttle ? 1000 : 0) : -1, s.arena ? s.arena.todo + s.enemies.length : 0, s.log.slice(-6), game.onStairs, game.nearShop, game.nearCoffee, game.nearTerminal, paused]);
  if (!force && key === hudKey) { updateOverlay(); return; }
  hudKey = key;
  const stacks = game.stacks;
  const gearButton = button('', () => openPanel('gear'), 'gearbtn', loadoutText());
  gearButton.append(h('span', {}, `🎒 Equipo${game.bag.length ? ` (${game.bag.length} en mochila)` : ''}`), kbd('I'));
  hud.replaceChildren(
    h('h2', { className: 'dymo' }, s.arena ? `${game.cls.name}, nivel ${p.level}, ${theme.waves!.bar(Math.max(1, s.arena.n), s.arena.todo + s.enemies.length)}` : `${game.cls.name}, nivel ${p.level}, piso ${s.floor}/${floorCount()}`),
    h('div', { className: 'meters' }, meter(theme.words.hp, p.hp, p.maxHp, 'hp'), meter(theme.words.energy, p.cpu, p.maxCpu, 'cpu'), meter('Experiencia', p.xp, game.xpNeeded, 'xp'), ...(s.act === 3 && !s.arena ? [meter('Alerta', Math.floor(s.alert ?? 0), 100, `alert${(s.alert ?? 0) >= 75 ? ' hot' : ''}`)] : []),
      ...(s.act === 4 && !s.arena ? [meter('Calor', Math.floor(s.heat ?? 0), 100, `heat${(s.heat ?? 0) >= 75 || (s.throttle ?? 0) > 0 ? ' hot' : ''}`)] : [])),
    h('p', { className: 'gear' }, summary()),
    explain(gearButton, loadoutText()),
    h('div', { className: 'skills' }, ...game.cls.skills.map((k, i) => {
      const cost = game!.skillCost(i as 0 | 1);
      const b = button('', () => command(g => g.skill(i as 0 | 1)), `sticky${p.cpu < cost ? ' off' : ''}`);
      b.append(k.name, h('span', {}, kbd(i ? 'E' : 'Q'), `${cost} ${theme.words.energy}`));
      return explain(b, `${k.name}: ${k.desc}`);
    })),
    dodgeButton(),
    game.nearShop && button(`⏎ ${theme.ui.shop}`, () => openPanel('shop'), 'primary hatch shophatch') || '',
    game.nearCoffee && button(`⏎ ${theme.ui.coffee.title}`, () => openPanel('coffee'), 'primary hatch coffeehatch') || '',
    game.nearTerminal && button('⏎ Usar terminal', () => openPanel('terminal'), 'primary hatch terminalhatch') || '',
    game.onStairs && !s.arena && button('⏎ Bajar al siguiente piso', () => command(g => g.descend()), 'primary hatch stairs') || '',
    h('div', { className: 'inventory' }, ...Array.from({ length: INVENTORY }, (_, i) => {
      const k = stacks[i];
      const b = button('', () => command(g => g.use(i)), `bay${k ? '' : ' off'}`);
      b.setAttribute('aria-label', `${i + 1}: ${k ? `${game!.itemDef(k.id).name}, ${k.count}` : 'vacío'}`);
      b.append(h('span', {}, String(i + 1)));
      if (k) b.append(icon(game!.itemDef(k.id).sprite));
      if (k && k.count > 1) b.append(h('em', {}, `×${k.count}`));
      // El clic derecho (o dejar el dedo puesto) no hace nada.
      b.oncontextmenu = ev => ev.preventDefault();
      return explain(b, k ? itemText(game!, k.id) : `Hueco ${i + 1} vacío.`);
    })),
    h('p', { className: 'hint' }, hint),
    h('ul', { className: 'log' }, ...s.log.slice(-6).reverse().map(l => h('li', { title: l }, l))),
    h('p', { className: 'sync' }, store.syncStatus),
    h('div', { className: 'row' }, button('🗺 Mapa', () => openPanel('map'), '', 'Tab'), button('⏸ Pausa', () => setPaused(!paused)), button('☰ Menú', toMenu), muteButton(() => update(true))));
  updateOverlay();
}
function updateOverlay() {
  const s = game!.s, p = s.player;
  const mode = s.status !== 'playing' ? s.status : panel ?? (paused ? 'paused' : game!.choosing ? 'patch' : '');
  overlay.hidden = !mode;
  if (overlay.dataset.mode === mode) return;
  const same = overlay.dataset.shown === mode, scrolled = overlay.scrollTop;
  overlay.dataset.mode = mode; overlay.dataset.shown = mode;
  const modal = mode === 'gear' || mode === 'shop' || mode === 'coffee' || mode === 'terminal' || mode === 'patch' || mode === 'map';
  overlay.className = `overlay ${modal ? 'modal' : mode === 'won' ? 'won' : mode === 'dead' ? 'panic' : 'pause'}`;
  overlay.replaceChildren();
  // El cartel del piso va por encima de la pantalla de juego: no puede tapar la pausa ni los paneles.
  if (card) card.hidden = !!mode;
  bigMap = null;
  if (mode === 'map') {
    const header = h('header', { className: 'modalhead' }, h('h2', { className: 'dymo' }, s.arena ? 'Mapa, la sala' : `Mapa, piso ${s.floor}/${floorCount()}`), button('✕ Cerrar', closePanel, 'close'));
    const map = mapPanel(game!, header);
    bigMap = map.canvas;
    // Con el dedo se cierra tocando en cualquier parte.
    map.root.onclick = () => { if (touch) closePanel(); };
    overlay.append(map.root);
  } else if (mode === 'gear' || mode === 'shop' || mode === 'coffee' || mode === 'terminal') {
    overlay.append(({ gear: gearPanel, shop: shopPanel, coffee: coffeePanel, terminal: terminalPanel })[mode](game!, panelActions));
    const note = h('p', { className: 'panelnote', hidden: !panelNote }, panelNote);
    note.setAttribute('aria-live', 'polite');
    overlay.append(note);
    if (same) overlay.scrollTop = scrolled; else overlay.scrollTop = 0;
  } else if (mode === 'patch') {
    // Medio segundo sin responder: quien venía atacando no elige sin querer.
    if (!same) {
      controls.reset(); patchReadyAt = performance.now() + 500; clearTimeout(patchTimer);
      patchTimer = window.setTimeout(() => { if (game?.choosing && overlay.dataset.mode === 'patch') redrawPanel(); }, 520);
    }
    overlay.append(patchPanel(game!, panelActions, performance.now() >= patchReadyAt));
  } else if (mode === 'paused') {
    overlay.append(h('h2', {}, 'Pausa'), button('▶ Seguir', () => setPaused(false), 'primary'));
    if (game!.s.mode === 'campaign') overlay.append(button('Ir a la base', enterBase));
    if (!game!.choosing) overlay.append(button('🎒 Equipo y mochila', () => openPanel('gear')));
    overlay.append(button('Volver al menú', toMenu));
    if (!touch) overlay.append(volumes());
    if (touch) {
      // En táctil no hay panel lateral: la pausa enseña un resumen y el registro.
      const full = document.fullscreenEnabled ? button('⛶ Pantalla completa', () => void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {})) : null;
      overlay.append(h('div', { className: 'row' }, muteButton(() => { overlay.dataset.mode = ''; updateOverlay(); }), full), volumes(),
        h('div', { className: 'sheet' }, h('p', {}, `${game!.cls.name}. ${summary()} Llevas: ${loadoutText()}.`),
          h('ul', { className: 'log' }, ...s.log.slice(-5).reverse().map(l => h('li', {}, l))),
          h('p', { className: 'sync' }, store.syncStatus)));
    }
  } else if (mode) {
    const data = { className: game!.cls.name, floor: s.floor, level: p.level, seconds: game!.seconds, kills: s.kills, cause: s.cause, seed: s.seed };
    const report = s.arena ? theme.waves!.report(Math.max(1, s.arena.n), s.kills, store.data.profile.waves?.best ?? 0, s.arena.cleared >= (store.data.profile.waves?.best ?? 0) && s.arena.cleared > 0) : mode === 'won' ? (s.act !== undefined ? (game!.act?.winReport ?? theme.ui.actWinReport)(data) : theme.ui.winReport(data)) : theme.ui.deathReport(data);
    // Al jefe del acto se le ve apagarse antes de que salga el informe.
    if (mode === 'won' && s.act !== undefined) overlay.classList.add('late');
    overlay.append(h('pre', {}, report), s.arena ? '' : h('p', { className: 'earned' }, `${theme.ui.shards} guardados: +${s.shards ?? 0} (tienes ${store.data.profile.shards ?? 0}).`));
    if (s.mode === 'campaign') {
      overlay.append(h('div', { className: 'kept' }, h('p', {}, theme.ui.base.keeps), h('p', {}, theme.ui.base.loses)),
        button(`[ R ] ${store.data.profile.pending ? theme.ui.base.toRescue : theme.ui.base.backToBase}`, enterBase, 'primary'));
    } else overlay.append(button('[ R ] Reiniciar', () => s.arena ? startWaves(p.cls) : start(p.cls)));
    overlay.append(button('Volver al menú', toMenu));
  }
}
function toMenu() {
  if (screen === 'game' && game?.s.status === 'playing') saveProgress(true);
  screen = 'menu'; controls.reset(); audio.setSong(music.menu); render();
}
function render() {
  document.body.classList.toggle('playing', screen === 'game' && touchQuery.matches);
  if (screen !== 'base') base = null;
  if (screen !== 'game') { fitter?.disconnect(); fitter = null; touch = null; }
  if (screen === 'menu') app.replaceChildren(menu());
  else if (screen === 'base') { base ??= makeBase(); app.replaceChildren(base.root); window.scrollTo(0, 0); }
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
  if (k === 'm') { audio.toggleMute(); if (screen === 'menu') render(); else if (screen === 'base') base?.refresh(); else update(true); return; }
  if (screen === 'base') return base?.key(k, ev);
  if (screen !== 'game' || !game) return;
  // Tab es el mapa solo mientras juegas; en las demás pantallas sigue moviendo el foco.
  if (k === 'tab' && (panel === 'map' || playing())) { ev.preventDefault(); return toggleMap(); }
  if (panel) {
    if (k === 'escape' || (k === 'i' && panel === 'gear')) closePanel();
    else if (panel === 'coffee' || panel === 'terminal') { const n = itemSlot(ev.code, ev.shiftKey); if (n === 0 || n === 1) overlay.querySelectorAll<HTMLButtonElement>('button.patch')[n]?.click(); }
    return;
  }
  if (k === 'p' || k === 'escape') return setPaused(!paused);
  if (k === 'r' && game.s.status !== 'playing') return game.s.mode === 'campaign' ? enterBase() : game.s.arena ? startWaves(game.s.player.cls) : start(game.s.player.cls);
  if (k === 'i') return openPanel('gear');
  const slot = itemSlot(ev.code, ev.shiftKey);
  if (game.choosing) { if (slot !== null && slot < 3) choosePatch(slot); return; }
  if (k === 'q' || k === 'e') command(g => g.skill(k === 'q' ? 0 : 1, controls.aim(g, view)));
  else if (k === 'enter') { if (game.nearShop) openPanel('shop'); else if (game.nearCoffee) openPanel('coffee'); else if (game.nearTerminal) openPanel('terminal'); else command(g => g.descend()); }
  else if (slot !== null) command(g => g.use(slot));
});
window.addEventListener('pointerdown', () => audio.unlock(), { once: true });
// Si la ventana pierde el foco, pausa: nadie quiere morir mirando otra pestaña.
window.addEventListener('blur', () => { if (playing()) setPaused(true); else controls.reset(); });
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'hidden') return;
  if (playing()) setPaused(true);
  if (store.hasPending()) void store.flush(true);
});
store.onSync(() => { const el = document.querySelector('.sync'); if (el) el.textContent = store.syncStatus; });

let view: View = { camX: 0, camY: 0 }, last = 0, accumulator = 0, freeze = 0;
/** Simulación a paso fijo, independiente de los hercios de la pantalla. */
function loop(now: number) {
  // Un fallo al dibujar un efecto no puede dejar el juego parado: se anota y el siguiente fotograma sigue.
  try { frame(now); } catch (error) { console.error(error); }
  requestAnimationFrame(loop);
}
function frame(now: number) {
  const elapsed = Math.min(0.1, (now - last) / 1000); last = now;
  pollGamepad(now);
  if (screen === 'base') base?.frame(now, elapsed);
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
      if (game.s.status !== 'playing' || game.choosing) update(true);
      paintCooldown();
    }
    // Los efectos se congelan en pausa y en la parada de impacto, pero la muerte y la victoria terminan de animarse.
    if (!paused && !panel && (!frozen || game.s.status !== 'playing')) fx.update(elapsed);
    view = draw(canvas, game, now, playing() && !frozen && freeze <= 0 ? accumulator / DT : 1, !!(input.mx || input.my) && !paused && !panel && !game.choosing, !!touch);
    paintMaps(now);
    paintBoss();
    battle(now);
  }
}
app.textContent = 'Cargando…';
store.onAchievement(announce);
void store.load().finally(() => { audio.setSong(music.menu); render(); requestAnimationFrame(loop); });
