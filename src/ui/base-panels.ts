/** Pantallas de los puestos de la base. Solo leen el perfil y llaman a las reglas del motor. */
import type { StationId } from '../engine/base';
import { armorPower, gearTitle } from '../engine/gear';
import {
  CARRY_ARMOR, CARRY_BONUS, RECYCLE_VALUE, RESCUE_LOSS, RESCUE_WIN, UPGRADE_COSTS, UPGRADE_KINDS, buyUpgrade, carried, carryCopy, carryLimit,
  recycle, rescue, stashOf, stashSize, toggleCarry, upgradeCost, upgradeLevel, usable,
} from '../engine/meta';
import { MAX_ACCEPTED, accept, acceptedOf, available, dailyOf, drop, evaluate, progress, storyOf, type TicketDef } from '../engine/story';
import { actOpen, chosenAct, type Profile, type SaveData } from '../engine/save';
import type { ClassDef, GameState, Gear } from '../engine/types';
import { theme } from '../themes/active';
import { floorsOf } from '../engine/game';
import { classOf } from './base-screen';
import { h, icon } from './dom';
import { RARITY_COLOR } from './render';
import { ACT_ENABLED } from './flags';

export type BasePanel = StationId | 'rescue';
export interface BasePanelHost {
  data: () => SaveData;
  runs: () => GameState[];
  blockedAct: () => boolean;
  discardAct: () => void;
  button: (label: string, onclick: () => void, className?: string, title?: string) => HTMLButtonElement;
  open: (panel: BasePanel) => void;
  close: () => void;
  changed: () => void;
  redraw: () => void;
  start: (act?: number) => void;
  resume: (run: GameState) => void;
  abandon: () => void;
}

/** El acto marcado en el servidor; si no se ha tocado, el último abierto. */
let wantedAct: number | undefined;
/** Con más de un acto, se elige a cuál bajar. Los cerrados dicen qué falta. */
function actPicker(a: BasePanelHost, chosen: number): HTMLElement {
  const profile = a.data().profile;
  const row = h('div', { className: 'row actpick' }, ...theme.acts!.map(act => {
    const open = actOpen(theme, profile, act.id), on = act.id === chosen;
    const b = a.button(`${on ? '✓ ' : open ? '' : '🔒 '}Acto ${act.id}: ${act.name}`, () => { wantedAct = act.id; confirming = null; a.redraw(); }, `act${on ? ' primary' : ''}`);
    b.setAttribute('aria-pressed', String(on));
    b.disabled = !open;
    return b;
  }));
  row.setAttribute('role', 'group'); row.setAttribute('aria-label', 'Acto');
  const shut = theme.acts!.find(act => !actOpen(theme, profile, act.id));
  return h('div', { className: 'acts' }, row, shut?.locked ? h('p', {}, shut.locked) : null);
}

/** Lo que está pendiente de confirmar. */
let confirming: string | null = null;
/** Lo marcado en el rescate antes de guardarlo (posiciones). */
export const rescueDraft = { chosen: new Set<number>(), reset() { this.chosen.clear(); confirming = null; } };

/** La clase a la que pertenece un arma. */
const ownerOf = (g: Gear): ClassDef | undefined => theme.classes.find(c => c.weapons.some(w => w.id === g.base));
const titleOf = (g: Gear) => gearTitle(theme, ownerOf(g) ?? theme.classes[0], g);
function spriteOf(g: Gear) {
  if (g.slot === 'module') return 'module';
  if (g.slot === 'armor') return theme.items.find(i => i.id === g.base)?.sprite ?? 'armor';
  return ownerOf(g)?.weapons.find(w => w.id === g.base)?.held ?? 'module';
}

function storedCard(g: Gear, ...extra: (Node | null | false)[]) {
  const effect = theme.effects.find(e => e.id === g.effect);
  const lines: (HTMLElement | null)[] = [];
  if (g.slot === 'weapon') lines.push(h('p', {}, `${g.bonus ? `+${g.bonus} de ataque. ` : ''}${ownerOf(g)?.weapons.find(w => w.id === g.base)?.desc ?? ''}`));
  if (g.slot === 'armor') lines.push(h('p', {}, `+${armorPower(theme, g)} de defensa.`));
  if (effect) lines.push(h('p', { className: 'effect' }, g.slot === 'module' ? null : h('b', {}, `${effect.name}: `), effect.desc[g.rarity === 2 ? 1 : 0]));
  const kind = g.slot === 'weapon' && ownerOf(g) ? `${theme.ui.slots.weapon} de ${ownerOf(g)!.name}` : theme.ui.slots[g.slot];
  const card = h('div', { className: `piece rarity${g.rarity}` },
    h('div', { className: 'piecehead' }, icon(spriteOf(g), 18, true), h('div', {}, h('strong', {}, titleOf(g)), h('small', {}, `${kind} · ${theme.ui.rarities[g.rarity]}`))),
    ...lines.filter((x): x is HTMLElement => !!x), ...extra);
  card.style.setProperty('--rarity', RARITY_COLOR[g.rarity]);
  return card;
}

/** Cómo entra en el servidor una pieza guardada, si cambia. */
function carryNote(g: Gear): HTMLElement | null {
  const copy = carryCopy(theme, g);
  if (copy.bonus !== g.bonus) return h('p', { className: 'compare' }, `En el servidor entra con +${CARRY_BONUS} de ataque como mucho.`);
  if (copy.base !== g.base) return h('p', { className: 'compare' }, `En el servidor entra como ${titleOf(copy)} (+${CARRY_ARMOR} de defensa).`);
  return null;
}

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const shards = (n: number) => `${n} ${theme.ui.shards.toLowerCase()}`;

function frame(title: string, a: BasePanelHost, ...body: (Node | null | false)[]) {
  return h('div', { className: 'panel basepanel' },
    h('header', { className: 'modalhead' }, h('h2', { className: 'dymo' }, title),
      h('p', { className: 'purse' }, `${theme.ui.shards}: `, h('b', {}, String(a.data().profile.shards ?? 0))), a.button('✕ Cerrar', a.close, 'close')),
    ...body.filter((x): x is Node => !!x));
}

/** Botón que pide confirmación antes de hacer algo que no se puede deshacer. */
function confirmed(a: BasePanelHost, key: string, label: string, question: string, yes: string, run: () => void, className = ''): HTMLElement {
  if (confirming !== key) return a.button(label, () => { confirming = key; a.redraw(); }, className);
  return h('div', { className: 'confirm' }, h('span', {}, question),
    a.button(yes, () => { confirming = null; run(); }, 'danger yes'), a.button('No', () => { confirming = null; a.redraw(); }, 'no'));
}

const recycleButton = (a: BasePanelHost, g: Gear) => confirmed(a, `recycle:${g.uid}`, `Reciclar: +${shards(RECYCLE_VALUE[g.rarity])}`,
  `¿Reciclar ${titleOf(g)}? La pieza se pierde para siempre.`, 'Sí, reciclar', () => { rescueDraft.chosen.clear(); recycle(a.data().profile, g.uid); a.changed(); });

let solvedNote = '';
const ticketLine = (t: TicketDef, p: Profile) => {
  const x = progress(t, p);
  return t.goal.type === 'run' ? 'En un solo intento' : `${x.have}/${x.need}`;
};
function tickets(a: BasePanelHost) {
  const p = a.data().profile;
  if (!theme.story) return null;
  const solved = evaluate(theme, p);
  if (solved.length) { solvedNote = solved.map(t => `${t.id} resuelto: +${t.reward} commits. ${t.done}`).join(' '); a.changed(); }
  const accepted = acceptedOf(theme, p), open = available(theme, p), day = dailyOf(theme, p), s = storyOf(p);
  const card = (t: TicketDef, state: 'open' | 'on' | 'day') => h('li', { className: `ticket ${state}` },
    h('div', {}, h('b', {}, `${t.id} · ${t.title}`), h('small', {}, `Pide ${t.from} · ${t.reward} commits`)),
    h('p', {}, t.text),
    state === 'on' ? h('small', { className: 'progress' }, ticketLine(t, p)) : null,
    state === 'open' ? (() => { const b = a.button('Aceptar', () => { if (accept(theme, p, t.id)) a.changed(); }, 'primary'); b.disabled = accepted.length >= MAX_ACCEPTED; return b; })()
      : state === 'on' ? a.button('Dejar', () => { if (drop(p, t.id)) a.changed(); }, 'no') : null);
  return h('section', { className: 'col tickets' }, h('h3', {}, 'Tickets'),
    day ? h('ul', { className: 'ticketlist' }, h('li', { className: 'ticket day' },
      h('div', {}, h('b', {}, `${day.title} · del día`), h('small', {}, `Pide ${day.from} · ${day.reward} commits`)), h('p', {}, day.text),
      h('small', { className: 'progress' }, s.day?.night === (p.nights ?? 0) && s.day.done ? 'Resuelto en esta bajada' : 'En un solo intento'))) : null,
    solvedNote ? h('p', { className: 'note' }, solvedNote) : null,
    h('p', { className: 'greeting' }, `Aceptados: ${accepted.length}/${MAX_ACCEPTED}`),
    accepted.length ? h('ul', { className: 'ticketlist' }, ...accepted.map(t => card(t, 'on'))) : h('p', {}, 'Ninguno aceptado.'),
    open.length ? h('h3', {}, 'Sin asignar') : null,
    open.length ? h('ul', { className: 'ticketlist' }, ...open.map(t => card(t, 'open'))) : null,
    s.done.length ? h('p', { className: 'greeting' }, `Resueltos: ${s.done.length}`) : null);
}

function desk(a: BasePanelHost) {
  const { meta, profile } = a.data();
  const stat = (label: string, value: number) => h('li', {}, h('b', {}, String(value)), ` ${label}`);
  return frame(theme.ui.base.stations.desk.name, a,
    h('section', { className: 'col' }, h('h3', {}, 'La guardia'),
      h('ul', { className: 'patchlist' }, stat('bajadas al servidor en la campaña', profile.nights ?? 0), stat('intentos en total', meta.runs), stat('victorias', meta.wins),
        stat('enemigos eliminados', meta.kills), stat('mejor piso', meta.bestFloor)),
      h('h3', {}, 'Si caes'),
      h('p', {}, theme.ui.base.keeps), h('p', {}, theme.ui.base.loses),
      h('p', {}, `Rescatas ${count(RESCUE_LOSS + upgradeLevel(profile, 'rescue'), 'pieza', 'piezas')} al caer y ${RESCUE_WIN + upgradeLevel(profile, 'rescue')} si ganas.`),
      h('h3', {}, 'En el servidor'), h('p', {}, theme.ui.helpNote)),
    tickets(a));
}

function upgrades(a: BasePanelHost) {
  const p = a.data().profile;
  return frame(theme.ui.base.stations.upgrades.name, a,
    h('div', { className: 'upgrades' }, ...UPGRADE_KINDS.map(kind => {
      const text = theme.ui.base.upgrades[kind], level = upgradeLevel(p, kind), max = UPGRADE_COSTS[kind].length, cost = upgradeCost(p, kind);
      const buy = a.button(cost === null ? 'Al máximo' : `Comprar: ${shards(cost)}`, () => { if (buyUpgrade(p, kind)) a.changed(); }, 'primary buy');
      buy.disabled = cost === null || (p.shards ?? 0) < cost;
      const pips = h('span', { className: 'pips' }, ...Array.from({ length: max }, (_, i) => h('i', { className: i < level ? 'on' : '' })));
      pips.setAttribute('aria-label', `Nivel ${level} de ${max}`);
      return h('section', { className: 'col upgrade' }, h('h3', {}, text.name), pips, h('p', {}, text.desc), buy);
    })),
    h('p', { className: 'greeting' }, 'Las mejoras son para siempre y solo cuentan en la campaña.'));
}

function lockers(a: BasePanelHost) {
  const data = a.data(), p = data.profile, cls = classOf(data);
  const kept = carried(theme, cls, p).find(g => g.slot === 'weapon');
  return frame(theme.ui.base.stations.lockers.name, a,
    h('div', { className: 'cols' }, ...theme.classes.map(c => {
      const chosen = c.id === cls.id;
      const weapon = c.weapons.find(w => w.id === p.loadout[c.id]) ?? c.weapons[0];
      const pick = a.button(chosen ? '✓ Elegida' : `Elegir ${c.name}`, () => { p.cls = c.id; a.changed(); }, `pick${chosen ? ' primary' : ''}`);
      pick.setAttribute('aria-pressed', String(chosen));
      const arms = h('div', { className: 'arms' }, ...c.weapons.map(w => {
        const b = a.button('', () => { p.cls = c.id; p.loadout[c.id] = w.id; a.changed(); }, `arm${w === weapon ? ' chosen' : ''}`);
        b.append(icon(w.held, 14, true), h('span', {}, w.name));
        b.setAttribute('aria-pressed', String(w === weapon));
        return b;
      }));
      arms.setAttribute('role', 'group'); arms.setAttribute('aria-label', `Arma de ${c.name}`);
      return h('section', { className: `col locker${chosen ? ' chosen' : ''}` },
        h('div', { className: 'piecehead' }, icon(c.sprite), h('div', {}, h('strong', {}, c.name), h('small', {}, c.desc))),
        h('p', {}, `${theme.words.hp} ${c.hp}, ${theme.words.energy} ${c.cpu}, ataque ${c.atk}`),
        h('ul', { className: 'patchlist' }, ...c.skills.map(k => h('li', {}, h('b', {}, k.name), ` ${k.desc}`))),
        arms, h('p', {}, weapon.desc), pick);
    })),
    kept ? h('p', { className: 'greeting' }, `Ojo: entrarás con ${titleOf(kept)} del almacén en lugar del arma de serie.`) : null);
}

function stashList(a: BasePanelHost, withCarry: boolean) {
  const data = a.data(), p = data.profile, cls = classOf(data), going = carried(theme, cls, p);
  return stashOf(p).map(g => {
    const on = going.some(x => x.uid === g.uid);
    let take: HTMLElement | null = null;
    if (withCarry) {
      if (usable(theme, cls, g)) {
        const b = a.button(on ? '✓ La llevas (quitar)' : 'Llevar', () => { toggleCarry(theme, cls, p, g.uid); a.changed(); }, `take${on ? ' primary' : ''}`);
        b.setAttribute('aria-pressed', String(on)); take = b;
      } else take = h('p', { className: 'empty' }, ownerOf(g) ? `Solo para ${ownerOf(g)!.name}.` : 'No se puede usar aquí.');
    }
    const card = storedCard(g, withCarry ? carryNote(g) : null, h('div', { className: 'row' }, take, recycleButton(a, g)));
    if (on && withCarry) card.classList.add('going');
    return card;
  });
}

function stash(a: BasePanelHost) {
  const data = a.data(), p = data.profile, cls = classOf(data), n = stashOf(p).length;
  return frame(theme.ui.base.stations.stash.name, a,
    h('p', { className: 'greeting' }, `${n}/${stashSize(p)} huecos. En cada bajada sacas ${carryLimit(p) === 1 ? 'una copia' : 'dos copias'}: el original no se pierde nunca.`),
    h('p', { className: 'summary light' }, `Marcado para ${cls.name}: ${carried(theme, cls, p).map(titleOf).join(', ') || 'nada'}.`),
    p.pending ? a.button('Resolver el rescate pendiente', () => { rescueDraft.reset(); a.open('rescue'); }, 'primary') : null,
    n ? h('div', { className: 'pieces' }, ...stashList(a, true)) : h('p', { className: 'col empty' }, 'Vacío. Al acabar un intento de campaña eliges qué equipo guardas aquí.'));
}

function rescuePanel(a: BasePanelHost) {
  const p: Profile = a.data().profile, pending = p.pending;
  if (!pending) return stash(a);
  const chosen = rescueDraft.chosen, free = stashSize(p) - stashOf(p).length;
  const fits = chosen.size <= free;
  const finish = () => { if (rescue(p, [...chosen])) { chosen.clear(); a.changed(); a.close(); } };
  const keep = a.button(chosen.size ? `Guardar ${count(chosen.size, 'pieza', 'piezas')}` : 'Elige qué guardas', finish, 'primary keep');
  keep.disabled = !chosen.size || !fits;
  return frame(theme.ui.base.rescueTitle(pending.won), a,
    h('p', { className: 'greeting' }, theme.ui.base.rescueHint(pending.picks)),
    h('p', { className: 'summary light' }, `Elegidas ${chosen.size} de ${pending.picks}. Huecos libres en el almacén: ${free}.`),
    h('div', { className: 'pieces' }, ...pending.pieces.map((g, i) => {
      const on = chosen.has(i);
      const b = a.button(on ? '✓ Elegida (quitar)' : 'Elegir', () => {
        // Con una sola elección, tocar otra pieza cambia la marcada.
        if (on) chosen.delete(i); else { if (pending.picks === 1) chosen.clear(); chosen.add(i); }
        confirming = null; a.redraw();
      }, `take${on ? ' primary' : ''}`);
      b.disabled = !on && pending.picks > 1 && chosen.size >= pending.picks;
      b.setAttribute('aria-pressed', String(on));
      const card = storedCard(g, b);
      if (on) card.classList.add('going');
      return card;
    })),
    !fits ? h('section', { className: 'col' }, h('h3', {}, 'No hay sitio: recicla algo del almacén o elige menos'), h('div', { className: 'pieces' }, ...stashList(a, false))) : null,
    h('div', { className: 'row rescuebar' }, keep,
      confirmed(a, 'skip', 'No llevarme nada', '¿Seguro? Todas estas piezas se pierden.', 'Sí, descartarlas', () => { chosen.clear(); rescue(p, []); a.changed(); a.close(); }, 'skip')));
}

function server(a: BasePanelHost) {
  const data = a.data(), p = data.profile, cls = classOf(data), runs = a.runs();
  const weapon = cls.weapons.find(w => w.id === p.loadout[cls.id]) ?? cls.weapons[0];
  const going = carried(theme, cls, p);
  const bought = UPGRADE_KINDS.filter(k => upgradeLevel(p, k));
  const ongoing = runs.filter(r => r.mode === 'campaign');
  const classic = runs.some(r => r.mode !== 'campaign');
  const blocked = a.blockedAct();
  const act = ACT_ENABLED ? chosenAct(theme, p, wantedAct) : undefined, enter = act?.enter ?? theme.ui.base.enter;
  const go = () => a.start(act?.id);
  const where = (r: GameState) => `${theme.classes.find(c => c.id === r.player.cls)?.name ?? r.player.cls}, ${r.act !== undefined ? `acto ${r.act}, ` : ''}piso ${r.floor} de ${floorsOf(theme, r)}, nivel ${r.player.level}.`;
  const ready = h('section', { className: 'col' },
    h('h3', {}, ongoing.length > 1 ? 'Hay dos intentos a medias' : ongoing.length ? 'Hay un intento a medias' : blocked ? 'Hay un intento que no se puede abrir' : 'Antes de bajar'),
    ...(ongoing.length ? [
      ...ongoing.flatMap(r => [h('p', {}, where(r)), a.button(ongoing.length > 1 ? `▶ Continuar este (${r.act !== undefined ? `acto ${r.act}` : 'versión anterior'})` : '▶ Continuar el intento', () => a.resume(r), 'primary')]),
      ...(ongoing.length > 1 ? [h('p', {}, 'Seguramente uno lo creó una versión anterior del juego. Se guardan los dos hasta que decidas.')] : []),
      confirmed(a, 'abandon', ongoing.length > 1 || classic ? 'Abandonar todo' : 'Abandonar el intento',
        ongoing.length > 1 ? '¿Abandonar los dos? Cuenta como caer: pierdes ambos y podrás rescatar equipo.' : '¿Abandonar? Cuenta como caer: pierdes el intento y podrás rescatar equipo.', 'Sí, abandonar', a.abandon),
    ] : blocked ? [
      h('p', {}, 'Tu partida guarda un intento de una versión más nueva del juego. Se conserva tal cual: actualiza el juego para seguirlo.'),
      confirmed(a, 'discard', 'Descartar ese intento', '¿Descartarlo? Se borra para siempre y no podrás recuperarlo.', 'Sí, descartarlo', a.discardAct),
    ] : [
      act && theme.acts!.length > 1 ? actPicker(a, act.id) : null,
      h('p', {}, h('b', {}, cls.name), ` con ${going.find(g => g.slot === 'weapon') ? titleOf(going.find(g => g.slot === 'weapon')!) : weapon.name}.`),
      h('p', {}, `Del almacén: ${going.map(titleOf).join(', ') || 'nada'}.`),
      h('p', {}, `Mejoras: ${bought.map(k => `${theme.ui.base.upgrades[k].name} (${upgradeLevel(p, k)})`).join(', ') || 'ninguna todavía'}.`),
      h('div', { className: 'row' }, a.button('Cambiar clase o arma', () => a.open('lockers')), a.button('Almacén', () => a.open('stash'))),
      classic ? confirmed(a, 'enter', enter, 'Tienes una partida clásica a medias. Si bajas ahora, se pierde.', 'Bajar igualmente', go, 'primary enter')
        : a.button(enter, go, 'primary enter'),
    ]));
  return frame(theme.ui.base.stations.server.name, a, ready);
}

const PANELS: Record<BasePanel, (a: BasePanelHost) => HTMLElement> = { desk, upgrades, lockers, stash, server, rescue: rescuePanel };
let last: BasePanel | null = null;
export function basePanel(which: BasePanel, a: BasePanelHost) {
  // Una confirmación no pasa de una pantalla a otra.
  if (which !== last) { confirming = null; last = which; }
  return PANELS[which](a);
}
