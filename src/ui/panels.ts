/**
 * Pantallas que detienen la partida: equipo y mochila, tienda y elección de parche.
 * Solo leen la partida y llaman a sus acciones; las reglas están en el motor.
 */
import { BAG, INVENTORY, STACK, type Game } from '../engine/game';
import { MODULE_SLOTS, armorPower } from '../engine/gear';
import type { Gear } from '../engine/types';
import { theme } from '../themes/active';
import { h, icon } from './dom';
import { gearSprite, RARITY_COLOR } from './render';

export interface PanelActions {
  /** Ejecuta una acción de la partida y vuelve a pintar el panel. */
  act: (fn: (g: Game) => unknown) => void;
  close: () => void;
  choose: (index: number) => void;
  /** Botón normal de la interfaz (con sonido y sin quedarse con el foco). */
  button: (label: string, onclick: () => void, className?: string, title?: string) => HTMLButtonElement;
  redraw: () => void;
}
/** Lo que está pendiente de confirmar en la tienda. */
export const shopState: { confirm: string | null } = { confirm: null };

export function itemText(game: Game, id: string) {
  const d = game.itemDef(id);
  const effect = { heal: `recupera ${d.power} de ${theme.words.hp.toLowerCase()}`, energy: `recupera ${d.power} de ${theme.words.energy}`, cleanse: 'limpia la infección y daña alrededor', armor: `+${d.power} de defensa`, weapon: `+${d.power} de ataque` }[d.kind];
  return `${d.name}: ${effect}.`;
}

const effectText = (game: Game, g: Gear) => (g.effect ? game.effectDef(g.effect).desc[g.rarity === 2 ? 1 : 0] : '');
const effectName = (game: Game, g: Gear) => (g.effect ? game.effectDef(g.effect).name : '');

/** Líneas que describen una pieza por sí sola. */
function gearLines(game: Game, g: Gear): HTMLElement[] {
  const out: HTMLElement[] = [];
  if (g.slot === 'weapon') {
    const style = game.cls.weapons.find(w => w.id === g.base)!;
    out.push(h('p', {}, `${g.bonus ? `+${g.bonus} de ataque. ` : ''}${style.desc}`));
  }
  if (g.slot === 'armor') out.push(h('p', {}, `+${armorPower(theme, g)} de defensa.`));
  if (g.effect) out.push(h('p', { className: 'effect' }, g.slot === 'module' ? effectText(game, g) : h('b', {}, `${effectName(game, g)}: `), g.slot === 'module' ? null : effectText(game, g)));
  return out;
}

function pieceCard(game: Game, g: Gear, tag: string, ...extra: (Node | null | false)[]) {
  const head = h('div', { className: 'piecehead' }, icon(gearSprite(game, g), 18, true),
    h('div', {}, h('strong', {}, game.gearName(g)), h('small', {}, `${tag} · ${theme.ui.rarities[g.rarity]}`)));
  const card = h('div', { className: `piece rarity${g.rarity}` }, head, ...gearLines(game, g), ...extra);
  card.style.setProperty('--rarity', RARITY_COLOR[g.rarity]);
  return card;
}

const signed = (n: number) => (n > 0 ? `+${n}` : `${n}`);
/** Qué cambia si te pones esta pieza de la mochila. */
function compare(game: Game, g: Gear): HTMLElement {
  const gear = game.gear, parts: { text: string; tone: 'up' | 'down' | 'same' }[] = [];
  const number = (label: string, same: string, diff: number) => parts.push({ text: diff ? `${signed(diff)} de ${label}` : `${same} ${label}`, tone: diff > 0 ? 'up' : diff < 0 ? 'down' : 'same' });
  const lose = (old: Gear | null) => { if (old?.effect && old.effect !== g.effect) parts.push({ text: `pierdes ${effectName(game, old)}`, tone: 'down' }); };
  if (g.slot === 'weapon') {
    number('ataque', 'mismo', g.bonus - gear.weapon.bonus);
    if (g.base !== gear.weapon.base) parts.push({ text: `cambia tu forma de atacar`, tone: 'same' });
    lose(gear.weapon);
  } else if (g.slot === 'armor') {
    number('defensa', 'misma', armorPower(theme, g) - armorPower(theme, gear.armor));
    lose(gear.armor);
  } else {
    const twin = gear.modules.find(m => m?.effect === g.effect);
    if (twin) parts.push({ text: twin.rarity === g.rarity ? 'ya lo llevas puesto' : g.rarity > twin.rarity ? 'mejora el que llevas' : 'peor que el que llevas', tone: g.rarity > twin.rarity ? 'up' : g.rarity < twin.rarity ? 'down' : 'same' });
    else if (game.effect(game.effectDef(g.effect!).kind) >= 0) parts.push({ text: 'ya tienes ese efecto: no se suma', tone: 'same' });
  }
  const p = h('p', { className: 'compare' }, 'Frente a lo puesto: ');
  if (!parts.length) parts.push({ text: 'efecto nuevo', tone: 'up' });
  parts.forEach((x, i) => p.append(i ? ', ' : '', h('span', { className: x.tone }, x.text)));
  return p;
}

const header = (title: string, a: PanelActions, ...extra: HTMLElement[]) =>
  h('header', { className: 'modalhead' }, h('h2', { className: 'dymo' }, title), ...extra, a.button('✕ Cerrar', a.close, 'close'));
const purse = (game: Game) => h('p', { className: 'purse' }, `${theme.ui.coins}: `, h('b', {}, String(game.s.coins)));

function bagActions(game: Game, g: Gear, index: number, a: PanelActions) {
  const row = h('div', { className: 'row' });
  const twin = g.slot === 'module' && game.gear.modules.some(m => m?.effect === g.effect);
  if (g.slot === 'module' && !twin && game.gear.modules.every(Boolean))
    for (let slot = 0; slot < MODULE_SLOTS; slot++)
      row.append(a.button(`Cambiar por ${game.gearName(game.gear.modules[slot]!)}`, () => a.act(x => x.equip(index, slot)), 'primary'));
  else row.append(a.button('Equipar', () => a.act(x => x.equip(index)), 'primary'));
  return row;
}

export function gearPanel(game: Game, a: PanelActions): HTMLElement {
  const s = game.s, p = s.player, gear = game.gear;
  const worn = h('section', { className: 'col' }, h('h3', {}, 'Puesto'),
    h('p', { className: 'summary' }, `Ataque ${game.attackPower}, defensa ${game.defense}.`),
    pieceCard(game, gear.weapon, theme.ui.slots.weapon),
    gear.armor ? pieceCard(game, gear.armor, theme.ui.slots.armor, a.button('Guardar en la mochila', () => a.act(x => x.unequip('armor'))))
      : h('p', { className: 'empty' }, `${theme.ui.slots.armor}: nada puesto.`),
    ...gear.modules.map((m, i) => (m ? pieceCard(game, m, `${theme.ui.slots.module} ${i + 1}`, a.button('Guardar en la mochila', () => a.act(x => x.unequip(i))))
      : h('p', { className: 'empty' }, `${theme.ui.slots.module} ${i + 1}: libre.`))));

  const bag = h('section', { className: 'col' }, h('h3', {}, `Mochila (${game.bag.length}/${BAG})`),
    ...game.bag.map((g, i) => pieceCard(game, g, theme.ui.slots[g.slot], compare(game, g), bagActions(game, g, i, a))),
    !game.bag.length && h('p', { className: 'empty' }, 'Vacía. Las piezas salen de las cajas, de la tienda y de algunos enemigos.'));

  const stacks = game.stacks;
  const items = h('section', { className: 'col' }, h('h3', {}, `Consumibles (${stacks.length}/${INVENTORY} huecos, pilas de ${STACK})`),
    ...stacks.map((k, i) => {
      const left = a.button('▲', () => a.act(x => x.moveStack(i, i - 1)), 'mini', 'Subir: los primeros son los accesos rápidos');
      const right = a.button('▼', () => a.act(x => x.moveStack(i, i + 1)), 'mini', 'Bajar');
      left.disabled = i === 0; right.disabled = i === stacks.length - 1;
      left.setAttribute('aria-label', `Subir ${game.itemDef(k.id).name}`); right.setAttribute('aria-label', `Bajar ${game.itemDef(k.id).name}`);
      return h('div', { className: 'stackrow' }, h('kbd', {}, String(i + 1)), icon(game.itemDef(k.id).sprite),
        h('p', {}, h('b', {}, `×${k.count} `), itemText(game, k.id)),
        h('div', { className: 'stackbtns' }, a.button('Usar', () => a.act(x => x.use(i)), 'use'), left, right));
    }),
    stacks.length > 1 && a.button('Ordenar', () => a.act(x => x.sortInventory())),
    !stacks.length && h('p', { className: 'empty' }, 'No llevas consumibles.'));

  const counts = new Map<string, number>();
  for (const id of p.patches ?? []) counts.set(id, (counts.get(id) ?? 0) + 1);
  items.append(h('h3', {}, 'Parches de este intento'),
    counts.size ? h('ul', { className: 'patchlist' }, ...[...counts].map(([id, n]) => h('li', {}, h('b', {}, `${game.patchDef(id).name}${n > 1 ? ` ×${n}` : ''}`), ` ${game.patchDef(id).desc}`)))
      : h('p', { className: 'empty' }, 'Ninguno todavía. Eliges uno cada vez que bajas de piso.'),
    h('h3', {}, 'Habilidades'),
    h('ul', { className: 'patchlist' }, ...game.cls.skills.map((k, i) => h('li', {}, h('b', {}, k.name), ` ${k.desc} (${game.skillCost(i as 0 | 1)} ${theme.words.energy})`))),
    h('h3', {}, 'Registro'),
    h('ul', { className: 'patchlist log' }, ...s.log.slice(-5).reverse().map(l => h('li', {}, l))));

  return h('div', { className: 'panel gearpanel' },
    header('Equipo', a, purse(game), h('p', { className: 'purse' }, `${theme.ui.shards}: `, h('b', {}, `+${s.shards}`))),
    h('div', { className: 'cols' }, worn, bag, items));
}

export function shopPanel(game: Game, a: PanelActions): HTMLElement {
  const s = game.s, shop = s.shop!;
  const price = (n: number) => `${n} ${theme.ui.coins.toLowerCase()}`;
  const buyButton = (index: number) => {
    const entry = shop.stock[index];
    const b = a.button(entry.sold ? 'Vendido' : `Comprar: ${price(entry.price)}`, () => a.act(x => x.buy(index)), 'primary buy');
    b.disabled = !!entry.sold || s.coins! < entry.price;
    return b;
  };
  const buy = h('section', { className: 'col' }, h('h3', {}, 'Comprar'),
    ...shop.stock.map((entry, i) => {
      if (entry.item) return h('div', { className: `stackrow${entry.sold ? ' sold' : ''}` }, icon(game.itemDef(entry.item).sprite), h('p', {}, itemText(game, entry.item)), buyButton(i));
      const card = pieceCard(game, entry.gear!, theme.ui.slots[entry.gear!.slot], entry.sold ? null : compare(game, entry.gear!), buyButton(i));
      if (entry.sold) card.classList.add('sold');
      return card;
    }));

  /** Vender pide confirmación: es la única forma de que algo salga sin usarse. */
  const sellRow = (key: string, name: string, value: number, run: () => void) => {
    if (shopState.confirm !== key) return a.button(`Vender: ${price(value)}`, () => { shopState.confirm = key; a.redraw(); }, 'sellbtn');
    return h('div', { className: 'confirm' }, h('span', {}, `¿Vender ${name} por ${price(value)}? No se puede deshacer.`),
      a.button('Sí, vender', () => { shopState.confirm = null; run(); }, 'danger yes'),
      a.button('No', () => { shopState.confirm = null; a.redraw(); }, 'no'));
  };
  const sell = h('section', { className: 'col' }, h('h3', {}, 'Vender'),
    ...game.stacks.map((k, i) => {
      const name = game.itemDef(k.id).name;
      return h('div', { className: 'stackrow' }, icon(game.itemDef(k.id).sprite), h('p', {}, h('b', {}, `×${k.count} `), name),
        // La clave incluye lo que hay: si la lista cambia, la confirmación no pasa a otro objeto.
        sellRow(`item:${i}:${k.id}:${k.count}`, `1 ${name}`, game.sellValue('item', i), () => a.act(x => x.sell('item', i))));
    }),
    ...game.bag.map((g, i) => pieceCard(game, g, theme.ui.slots[g.slot], sellRow(`gear:${g.uid}`, game.gearName(g), game.sellValue('gear', i), () => a.act(x => x.sell('gear', i))))),
    !game.stacks.length && !game.bag.length && h('p', { className: 'empty' }, 'No tienes nada que vender.'),
    h('p', { className: 'empty' }, 'Lo que llevas puesto no se puede vender.'));

  return h('div', { className: 'panel shoppanel' }, header(theme.ui.shop, a, purse(game)),
    h('p', { className: 'greeting' }, theme.ui.shopGreeting), h('div', { className: 'cols two' }, buy, sell));
}

export function patchPanel(game: Game, a: PanelActions, ready: boolean): HTMLElement {
  const have = (id: string) => (game.s.player.patches ?? []).filter(x => x === id).length;
  return h('div', { className: 'panel patchpanel' },
    h('h2', { className: 'dymo' }, theme.ui.patchTitle), h('p', { className: 'greeting' }, theme.ui.patchHint),
    h('div', { className: 'patches' }, ...(game.s.offer ?? []).map((id, i) => {
      const d = game.patchDef(id), n = have(id);
      const b = a.button('', () => a.choose(i), 'patch');
      b.append(h('kbd', {}, String(i + 1)), h('strong', {}, d.name), h('span', {}, d.desc), h('small', {}, n ? `Ya llevas ${n} de ${d.max}` : d.requires ? 'Combina con lo que llevas' : 'Nuevo'));
      b.disabled = !ready;
      return b;
    })));
}

/** La sala del café: dos opciones y solo se puede coger una. Se puede cerrar y volver más tarde. */
export function coffeePanel(game: Game, a: PanelActions): HTMLElement {
  const p = game.s.player, text = theme.ui.coffee;
  const option = (key: string, choice: 'drink' | 'read', name: string, desc: string, off?: string) => {
    const b = a.button('', () => {
      let done = false;
      a.act(x => { done = x.takeBreak(choice); });
      if (done) a.close();
    }, 'patch');
    b.append(h('kbd', {}, key), h('strong', {}, name), h('span', {}, desc), h('small', {}, off ?? 'Una sola vez'));
    b.disabled = !!off;
    return b;
  };
  return h('div', { className: 'panel patchpanel coffeepanel' }, header(text.title, a), h('p', { className: 'greeting' }, text.hint),
    h('div', { className: 'patches' },
      option('1', 'drink', text.drink, text.drinkHint(game.coffeeHeal), p.hp >= p.maxHp ? text.full : undefined),
      option('2', 'read', text.read, text.readHint)));
}

/** La terminal: lo que se puede ganar y perder, a la vista, y la opción de no tocar nada. */
export function terminalPanel(game: Game, a: PanelActions): HTMLElement {
  const found = game.terminal!, def = found.def, text = theme.ui.terminal;
  const terms = game.eventTerms(def.id), why = game.eventBlocked(def.id), pipe = def.id === 'pipeline';
  const run = a.button('', () => {
    let done = false;
    a.act(x => { done = x.useTerminal(); });
    if (done) a.close();
  }, 'patch');
  run.append(h('kbd', {}, '1'), h('strong', {}, pipe ? text.launch : text.accept),
    h('span', { className: 'gain' }, h('b', {}, `${text.gain}. `), def.gain(terms)),
    h('span', { className: 'loss' }, h('b', {}, `${text.loss}. `), def.loss(terms)),
    h('small', {}, why ?? (pipe ? text.stage(terms.stage) : 'Una sola vez')));
  run.disabled = !!why;
  const leave = a.button('', () => a.close(), 'patch');
  leave.append(h('kbd', {}, '2'), h('strong', {}, pipe && terms.stage > 1 ? text.keep : text.leave), h('span', {}, text.leaveHint));
  return h('div', { className: 'panel patchpanel terminalpanel' }, header(pipe ? def.name : text.title, a),
    h('p', { className: 'greeting' }, `${def.name}. ${def.line}`), h('p', { className: 'termhint' }, text.hint),
    h('div', { className: 'patches' }, run, leave));
}
