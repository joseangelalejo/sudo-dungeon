/** Salas y rutas: los carteles, la puerta que se cierra y que, apagadas, no aparezcan. */
import { Game, IDLE } from '../../src/engine/game';
import { canSee, reveal } from '../../src/engine/fov';
import { FLOOR } from '../../src/engine/map';
import { campaignOf } from '../../src/engine/meta';
import { forksOf, inRoom } from '../../src/engine/routes';
import { emptySave, type SaveData } from '../../src/engine/save';
import type { Pos, RoomKind } from '../../src/engine/types';
import { sysadmin } from '../../src/themes/sysadmin';
import { inside, noSideScroll, sidePanelFits, wait, type Session } from './lib';
import { at } from './saves';
import { written } from './stairs';

const cls = sysadmin.classes[0];
const wrap = (g: Game): SaveData => ({ ...emptySave(), updatedAt: 1, actRun: g.s });
/** El segundo piso del acto, con su bifurcación y sin enemigos. */
function fork(routes = true) {
  const g = Game.create(sysadmin, cls.id, 5, undefined, { ...campaignOf(sysadmin, cls, emptySave().profile), act: sysadmin.act!.id, routes });
  g.s.floor = 2; g.buildFloor();
  g.s.enemies = [];
  return g;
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
  const g = Game.create(sysadmin, cls.id, 5, undefined, { ...campaignOf(sysadmin, cls, emptySave().profile), act: sysadmin.act!.id });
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
  const enabled = process.env.VITE_ROUTES === '1';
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
