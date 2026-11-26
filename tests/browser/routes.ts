/** Salas y rutas: los carteles, la puerta que se cierra y que, apagadas, no aparezcan. */
import { Game, IDLE } from '../../src/engine/game';
import { canSee, reveal } from '../../src/engine/fov';
import { FLOOR } from '../../src/engine/map';
import { campaignOf } from '../../src/engine/meta';
import { forksOf, inRoom } from '../../src/engine/routes';
import { emptySave, type SaveData } from '../../src/engine/save';
import type { Pos, RoomKind } from '../../src/engine/types';
import { sysadmin } from '../../src/themes/sysadmin';
import { inside, noSideScroll, wait, type Session } from './lib';
import { at } from './saves';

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
const roomOf = (g: Game, kind: RoomKind) => forksOf(g.s)[0].options.find(o => o.kind === kind)!.room;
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
  Object.assign(g.s.player, centre(g, 'shop'));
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
  s.check(/Máquina/.test(names) && /Caja/.test(names), `la leyenda no apunta lo que anuncian los carteles: ${names}`);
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
