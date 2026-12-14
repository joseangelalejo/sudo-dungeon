/** Salas y rutas: los carteles, la puerta que se cierra y que, apagadas, no aparezcan. */
import { Game, IDLE, SCRIPT_RISK } from '../../src/engine/game';
import { random } from '../../src/engine/rng';
import { canSee, reveal } from '../../src/engine/fov';
import { FLOOR } from '../../src/engine/map';
import { campaignOf } from '../../src/engine/meta';
import { forksOf, inRoom } from '../../src/engine/routes';
import { emptySave, type SaveData } from '../../src/engine/save';
import type { EventKind, Pos, RoomKind } from '../../src/engine/types';
import { sysadmin } from '../../src/themes/sysadmin';
import { inside, noSideScroll, sidePanelFits, wait, type Session } from './lib';
import { at } from './saves';
import { written } from './stairs';

const cls = sysadmin.classes[0];
const wrap = (g: Game): SaveData => ({ ...emptySave(), updatedAt: 1, actRun: g.s });
/** El segundo piso del acto, con las bifurcaciones pedidas y sin enemigos. */
function fork(plan = 'stash+coffee shop+incident') {
  // Las salas cambian de un intento a otro: se busca la primera semilla que traiga justo estas.
  for (let seed = 5; seed < 500; seed++) {
    const g = Game.create(sysadmin, cls.id, seed, undefined, { ...campaignOf(sysadmin, cls, emptySave().profile), act: sysadmin.acts![0].id, routes: true });
    g.s.floor = 2; delete g.s.events; g.buildFloor();
    const got = forksOf(g.s).map(f => f.options.map(o => o.kind).sort().join('+')).join(' ');
    if (got !== plan.split(' ').map(p => p.split('+').sort().join('+')).join(' ')) continue;
    g.s.enemies = [];
    return g;
  }
  throw new Error(`ninguna semilla trae ${plan}`);
}
/** La casilla de la sala común desde la que se ven las dos entradas, lo más centrada posible. */
function lookout(g: Game): Pos {
  const s = g.s, f = forksOf(s)[0], gates = f.options.map(o => ({ x: o.gates[0] % s.w, y: Math.floor(o.gates[0] / s.w) }));
  const home = { ...s.player };
  const spots: [Pos, number][] = [];
  for (let i = 0; i < s.tiles.length; i++) {
    if (s.tiles[i] !== FLOOR) continue;
    const p = { x: (i % s.w) + 0.5, y: Math.floor(i / s.w) + 0.5 };
    if (f.options.some(o => inRoom(o.room, p) || o.gates.includes(i))) continue;
    Object.assign(s.player, p);
    if (gates.every(gate => canSee(s, gate))) spots.push([p, Math.max(...gates.map(gate => Math.hypot(gate.x + 0.5 - p.x, gate.y + 0.5 - p.y)))]);
  }
  Object.assign(s.player, home);
  return spots.sort((a, b) => a[1] - b[1])[0][0];
}
const roomOf = (g: Game, kind: RoomKind) => forksOf(g.s).flatMap(f => f.options).find(o => o.kind === kind)!.room;
const centre = (g: Game, kind: RoomKind) => { const r = roomOf(g, kind); return { x: r.x + (r.w >> 1) + 0.5, y: r.y + (r.h >> 1) + 0.5 }; };

export const signsSave = () => { const g = fork(), p = lookout(g); at(g, p.x, p.y); return wrap(g); };
/** Dentro de una sala, a falta del primer paso del juego: la otra se cierra nada más continuar. */
export const closingSave = () => {
  const g = fork(), p = lookout(g);
  at(g, p.x, p.y);
  const c = centre(g, 'stash');
  Object.assign(g.s.player, { x: c.x, y: c.y + 1 });
  reveal(g.s);
  return wrap(g);
};
/** Vuelta a la sala común con la elección ya hecha. */
export const shutSave = () => {
  const g = fork(), p = lookout(g);
  at(g, p.x, p.y);
  Object.assign(g.s.player, centre(g, 'coffee'));
  g.step(IDLE);
  Object.assign(g.s.player, p, { history: [] });
  reveal(g.s);
  return wrap(g);
};
export const shopSave = () => {
  const g = fork();
  at(g, 1.5, 1.5);
  Object.assign(g.s.player, centre(g, 'shop'));
  g.s.coins = 200; g.s.player.x += 0.9;
  reveal(g.s);
  return wrap(g);
};
/** En la salida del primer piso: al bajar, el segundo trae salas solo si la compilación las tiene activadas. */
export const stairsSave = () => {
  const g = Game.create(sysadmin, cls.id, 5, undefined, { ...campaignOf(sysadmin, cls, emptySave().profile), act: sysadmin.acts![0].id });
  g.s.enemies = [];
  at(g, g.s.stairs!.x + 0.5, g.s.stairs!.y + 0.5);
  return wrap(g);
};

async function resume(s: Session) {
  await s.press('.menu > button.primary');
  await s.page.waitForSelector('.board');
}
const openMap = async (s: Session) => {
  if (s.device.touch) await s.press('.minimap'); else await s.page.keyboard.press('Tab');
  await s.page.waitForSelector('.mappanel');
};
const legend = (s: Session) => s.page.locator('.maplegend').innerText();

export async function signs(s: Session) {
  await resume(s);
  // El cartel del piso se quita solo: la captura espera a que no tape las puertas.
  await s.page.waitForSelector('.floorcard', { state: 'detached', timeout: 9000 });
  await wait(300);
  await s.shot('rutas-carteles');
  await openMap(s);
  const names = await legend(s);
  s.check(/Café/.test(names) && /Caja/.test(names), `la leyenda no apunta lo que anuncian los carteles: ${names}`);
  s.check(!/Puerta cerrada/.test(names), 'hay una puerta cerrada antes de elegir');
  await noSideScroll(s, 'mapa'); await inside(s, ['.bigmap', '.maplegend'], 'mapa');
  await s.shot('rutas-carteles-mapa');
}

export async function closing(s: Session) {
  await resume(s);
  for (const [i, ms] of [60, 200, 700].entries()) { await wait(ms); await s.shot(`rutas-cerrando-${i}`); }
  const run = (await s.saved()).actRun!;
  s.check(run.routes?.forks[0].chosen !== undefined, 'al entrar en una sala no se ha guardado la elección');
  s.check(run.log.some(l => l.startsWith('Puerto cerrado')), 'no se avisa de la puerta que se cierra');
}

export async function shut(s: Session) {
  await resume(s);
  await s.page.waitForSelector('.floorcard', { state: 'detached', timeout: 9000 });
  await wait(300);
  await s.shot('rutas-cerrada');
  await openMap(s);
  s.check(/Puerta cerrada/.test(await legend(s)), 'el mapa no marca la puerta cerrada');
  await s.shot('rutas-cerrada-mapa');
}

export async function shopRoom(s: Session) {
  await resume(s);
  await wait(900);
  await s.shot('rutas-tienda');
  if (s.device.touch) await s.press('button:has-text("Máquina")'); else await s.page.keyboard.press('Enter');
  await s.page.waitForSelector('.overlay .panel', { timeout: 4000 });
  await wait(300);
  await noSideScroll(s, 'tienda');
  await s.shot('rutas-tienda-abierta');
}

export async function descend(s: Session) {
  const enabled = process.env.VITE_ROUTES !== '0';
  await resume(s);
  await wait(500);
  if (s.device.touch) await s.press('button:has-text("Bajar")'); else await s.page.keyboard.press('Enter');
  await s.page.waitForFunction(() => !!document.querySelector('.floorcard'));
  await wait(600);
  const run = (await s.saved()).actRun!;
  if (await s.page.locator('.overlay.modal button.patch').count()) { await wait(500); await s.press('.overlay.modal button.patch'); await wait(300); }
  s.check(await s.page.locator('.floorcard').isVisible(), 'al bajar no se ve el cartel del piso nuevo');
  s.check(run.floor === 2, `no se ha bajado (piso ${run.floor})`);
  s.check(enabled ? run.routes?.floor === 2 : run.routes === undefined, enabled ? 'activadas, el piso nuevo no tiene salas' : 'apagadas, el piso nuevo tiene salas');
}

/** Dentro de la sala del incidente, a falta del primer paso del juego: al continuar se cierra y aparecen. */
export const incidentSave = () => {
  const g = fork(), r = roomOf(g, 'incident');
  at(g, 1.5, 1.5);
  Object.assign(g.s.player, { x: r.x + 1.5, y: r.y + (r.h >> 1) + 0.5, invuln: 60, history: [] });
  g.s.hazard = g.s.hazard.map(() => 0);
  reveal(g.s);
  return wrap(g);
};
/** Un incidente en el que ya no queda nadie: las persianas se levantan al primer paso. */
export const resolvedSave = () => {
  const g = fork();
  Object.assign(g.s.player, centre(g, 'incident'), { history: [] });
  g.step(IDLE);
  g.s.enemies = [];
  reveal(g.s);
  return wrap(g);
};
/** En la sala del café, al lado de la cafetera (o a un par de pasos) y con la integridad a medias. */
const coffee = (far: number) => () => {
  const g = fork();
  at(g, 1.5, 1.5);
  const c = centre(g, 'coffee');
  Object.assign(g.s.player, c);
  g.step(IDLE);
  Object.assign(g.s.player, { x: c.x + far, y: c.y, hp: 20, history: [] });
  reveal(g.s);
  return wrap(g);
};
export const coffeeSave = coffee(1);
export const coffeeNearSave = coffee(2);

export async function incident(s: Session) {
  await resume(s);
  for (const [i, ms] of [120, 500, 900].entries()) { await wait(ms); await s.shot(`salas-incidente-${i}`); }
  const run = (await s.saved()).actRun!;
  s.check(run.routes!.forks.some(f => f.locked), 'la sala del incidente no se ha cerrado');
  s.check(run.enemies.filter(e => e.incident).length >= 3, 'no ha aparecido el incidente');
  s.check(run.log.some(l => l.startsWith('Incidente abierto')), 'no se avisa del incidente');
  await openMap(s);
  await s.shot('salas-incidente-mapa');
}

export async function resolved(s: Session) {
  await resume(s);
  for (const [i, ms] of [80, 220, 900].entries()) { await wait(ms); await s.shot(`salas-resuelto-${i}`); }
  const run = (await s.saved()).actRun!;
  s.check(!run.routes!.forks.some(f => f.locked), 'la sala no se ha reabierto');
  s.check(run.log.some(l => l.startsWith('Incidente cerrado')), 'no se avisa de que se ha cerrado el incidente');
}

export async function coffeeNear(s: Session) {
  await resume(s);
  await s.page.waitForSelector('.floorcard', { state: 'detached', timeout: 9000 });
  const words = await written(s);
  s.check(words.includes('Cafetera: acércate'), `no se anuncia la cafetera: ${words.join(' / ')}`);
  await s.shot('salas-cafe-cerca');
}

const breakRoom = (pick: 0 | 1) => async (s: Session) => {
  await resume(s);
  await s.page.waitForSelector('.floorcard', { state: 'detached', timeout: 9000 });
  const words = await written(s), how = s.device.touch ? 'Toca «Sala del café»' : 'Enter · Descanso';
  s.check(words.includes(how), `junto a la cafetera no se dice cómo usarla: ${words.join(' / ')}`);
  await s.shot('salas-cafe');
  await sidePanelFits(s, 'junto a la cafetera');
  if (s.device.touch) await s.press('.coffeebtn'); else await s.page.keyboard.press('Enter');
  await s.page.waitForSelector('.coffeepanel', { timeout: 4000 });
  await wait(300);
  await noSideScroll(s, 'descanso'); await inside(s, ['.coffeepanel .patches', '.coffeepanel .close'], 'descanso');
  await s.shot('salas-cafe-panel');
  if (pick === 0) {
    if (s.device.touch) await s.press('.coffeepanel button.patch'); else await s.page.keyboard.press('1');
    await wait(350);
    await s.shot('salas-cafe-tomado');
    const run = (await s.saved()).actRun!;
    s.check(run.player.hp > 20, `el café no ha curado (${run.player.hp})`);
    s.check(await s.page.locator('.coffeepanel').count() === 0, 'el panel no se cierra al elegir');
    const after = await written(s);
    s.check(!after.includes(how), 'la cafetera sigue ofreciéndose después de usarla');
  } else {
    await s.page.locator('.coffeepanel button.patch').nth(1).click();
    await s.page.waitForFunction(() => document.querySelectorAll('.patchpanel:not(.coffeepanel) button.patch:enabled').length === 3, null, { timeout: 4000 });
    await s.shot('salas-cafe-parches');
    await s.press('.patchpanel button.patch');
    await wait(300);
    const run = (await s.saved()).actRun!;
    s.check(run.player.patches!.length === 1, `no se ha añadido el parche (${run.player.patches?.length})`);
    s.check(run.player.hp === 20 || run.player.hp === 30, `leer no debería curar como el café (${run.player.hp})`);
  }
};
export const coffeeDrink = breakRoom(0);
export const coffeeRead = breakRoom(1);

/** En la sala de la terminal, al lado (o a un par de pasos), con la integridad a medias y el suceso pedido. */
const terminal = (id: EventKind, far = 1) => () => {
  const g = fork('event+incident shop+coffee');
  at(g, 1.5, 1.5);
  const c = centre(g, 'event');
  Object.assign(g.s.player, c);
  g.step(IDLE);
  Object.assign(g.s.player, { x: c.x + far, y: c.y, hp: 20, invuln: 60, history: [] });
  g.terminal!.door.event = id;
  g.s.coins = 35; g.s.hazard = g.s.hazard.map(() => 0);
  reveal(g.s);
  return wrap(g);
};
export const terminalNearSave = terminal('script', 2);
export const terminalSaves = Object.fromEntries(sysadmin.events.filter(e => e.act === undefined).map(e => [e.id, terminal(e.id)])) as Record<EventKind, () => SaveData>;

export async function terminalNear(s: Session) {
  await resume(s);
  await s.page.waitForSelector('.floorcard', { state: 'detached', timeout: 9000 });
  const words = await written(s);
  s.check(words.includes('Terminal: acércate'), `no se anuncia la terminal: ${words.join(' / ')}`);
  await s.shot('salas-terminal-cerca');
}

/** Abre la ventana, la deja sin tocar nada, vuelve y ejecuta. */
export const terminalRun = (id: EventKind) => async (s: Session) => {
  await resume(s);
  await s.page.waitForSelector('.floorcard', { state: 'detached', timeout: 9000 });
  const how = s.device.touch ? 'Toca «Usar terminal»' : 'Enter · Usar', words = await written(s);
  s.check(words.includes(how), `junto a la terminal no se dice cómo usarla: ${words.join(' / ')}`);
  if (id === 'script') await s.shot('salas-terminal');
  await sidePanelFits(s, 'junto a la terminal');
  const open = async () => {
    if (s.device.touch) await s.press('.termbtn'); else await s.page.keyboard.press('Enter');
    await s.page.waitForSelector('.terminalpanel', { timeout: 4000 });
    await wait(300);
  };
  await open();
  const text = await s.page.locator('.terminalpanel').innerText();
  s.check(/Puedes ganar/.test(text) && /Puedes perder/.test(text), `no se ve lo que se puede ganar y perder: ${text}`);
  await noSideScroll(s, `terminal ${id}`); await inside(s, ['.terminalpanel .patches', '.terminalpanel .close'], `terminal ${id}`);
  await s.shot(`salas-terminal-${id}`);
  // No tocar nada no gasta la terminal.
  if (s.device.touch) await s.page.locator('.terminalpanel button.patch').nth(1).click(); else await s.page.keyboard.press('2');
  await wait(300);
  s.check(await s.page.locator('.terminalpanel').count() === 0, 'dejarla no cierra la ventana');
  await open();
  if (s.device.touch) await s.page.locator('.terminalpanel button.patch').first().click(); else await s.page.keyboard.press('1');
  await wait(180);
  await s.shot(`salas-terminal-${id}-hecho`);
  await wait(500);
  if (id === 'script' || id === 'usb') await s.shot(`salas-terminal-${id}-despues`);
  const run = (await s.saved()).actRun!;
  s.check(run.routes!.forks.flatMap(f => f.options).some(o => o.kind === 'event' && o.done), 'la terminal no queda usada');
  s.check(await s.page.locator('.terminalpanel').count() === 0, 'la ventana no se cierra al ejecutar');
  if (id === 'backup') s.check(run.player.hp === run.player.maxHp && run.coins === 0, `el backup no ha hecho lo suyo (${run.player.hp}, ${run.coins})`);
  if (id === 'port') s.check(run.player.hp === 14 && await s.page.locator('.patchpanel button.patch').count() === 3, `el puerto no ha hecho lo suyo (${run.player.hp})`);
  if (id === 'disk') s.check(run.extraElites === 1, 'el disco no deja la élite pendiente');
  if (id !== 'port') s.check(!(await written(s)).includes(how), 'la terminal sigue ofreciéndose después de usarla');
};

/** El script a punto de salir mal: se mueve el azar de la partida hasta que la siguiente tirada lo sea. */
export const terminalBadSave = () => {
  const save = terminalSaves.script(), run = save.actRun!;
  while (random({ rng: run.rng }) >= SCRIPT_RISK) run.rng++;
  return save;
};
export async function terminalBad(s: Session) {
  await resume(s);
  await s.page.waitForSelector('.floorcard', { state: 'detached', timeout: 9000 });
  if (s.device.touch) await s.press('.termbtn'); else await s.page.keyboard.press('Enter');
  await s.page.waitForSelector('.terminalpanel', { timeout: 4000 });
  await wait(300);
  if (s.device.touch) await s.page.locator('.terminalpanel button.patch').first().click(); else await s.page.keyboard.press('1');
  for (const [i, ms] of [150, 350, 900].entries()) { await wait(ms); await s.shot(`salas-terminal-mala-${i}`); }
  const run = (await s.saved()).actRun!;
  s.check(run.enemies.filter(e => e.def === 'zombie').length === 2, `el script no ha arrancado los zombis (${run.enemies.length})`);
  s.check(!run.routes!.forks.some(f => f.locked), 'la terminal no debe cerrar la sala');
}
