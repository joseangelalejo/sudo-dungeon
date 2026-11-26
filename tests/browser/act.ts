/** El acto 1: sus pisos, los avisos de sus enemigos, el guardado aparte y, desactivado, que no asome. */
import { Game } from '../../src/engine/game';
import { campaignOf } from '../../src/engine/meta';
import { emptySave, type SaveData } from '../../src/engine/save';
import type { Enemy } from '../../src/engine/types';
import { sysadmin } from '../../src/themes/sysadmin';
import { DEVICES, inside, noSideScroll, wait, type Session } from './lib';
import { at, open, saveWith } from './saves';

const cls = sysadmin.classes[0];
/** El botón que lleva andando al servidor. */
const SERVER = `.basenav button:has-text("${sysadmin.ui.base.stations.server.name}")`;
function actGame(floor = 1, seed = 21) {
  const g = Game.create(sysadmin, cls.id, seed, undefined, { ...campaignOf(sysadmin, cls, emptySave().profile), act: sysadmin.act!.id });
  if (floor > 1) { g.s.floor = floor; g.buildFloor(); }
  return g;
}
const wrap = (g: Game, extra: Partial<SaveData> = {}): SaveData => ({ ...emptySave(), updatedAt: 1, actRun: g.s, ...extra });
const tough = (g: Game) => Object.assign(g.s.player, { hp: 999, maxHp: 999 });

/** Un piso de verdad, con el jugador junto a los enemigos que lo presentan. */
export const floorSave = (floor: number) => () => {
  const g = actGame(floor), s = g.s, id = sysadmin.act!.floors[floor - 1].signature.id;
  const who = s.enemies.find(e => e.def === id)!;
  const spot = [[-2.5, 0], [2.5, 0], [0, 2.5], [0, -2.5], [-1.5, 0], [1.5, 0], [0, 1.5], [0, -1.5], [0, 0]].map(([x, y]) => ({ x: who.x + x, y: who.y + y })).find(p => g.fits(p.x, p.y, 0.3))!;
  tough(g); at(g, spot.x, spot.y);
  return wrap(g);
};

/** Una sala abierta del acto con un enemigo preparado. */
const stage = (floor: number, set: (g: Game, put: (id: string, x: number, y: number, more?: Partial<Enemy>) => Enemy) => void) => () => {
  const g = actGame(floor);
  open(g); tough(g); at(g, 14.5, 12.5);
  set(g, (id, x, y, more = {}) => {
    g.spawn(id, { x, y });
    const e = g.s.enemies[g.s.enemies.length - 1];
    Object.assign(e, { awake: true, stun: 0, cooldown: 99 }, more);
    return e;
  });
  return wrap(g);
};
export const zombieSave = stage(1, (_, put) => { const z = put('zombie', 17, 12.5); z.down = 2.2; z.hp = 3; put('zombie', 11.5, 11); });
export const tapeSave = stage(2, (_, put) => { put('tape', 19, 11.5, { cooldown: 0.8 }); });
export const leakSave = stage(3, (_, put) => {
  const big = put('leak', 17.5, 12.5, { size: 2, growth: 0, cooldown: 0.6 });
  big.hp = big.maxHp = 80;
  put('leak', 11, 10.5, { growth: 4, stun: 99 });
});
export const cableSave = stage(4, (_, put) => {
  const a = put('dependency', 11.5, 12.5, { stun: 99 }), b = put('dependency', 17.5, 12.5, { stun: 99 });
  a.link = b.uid; b.link = a.uid; a.wire = 0.8;
});
export const bothSave = () => {
  const old = saveWith(g => { g.s.mode = 'campaign'; });
  return { ...old, actRun: actGame(2).s };
};
export const unknownSave = (): SaveData => ({ ...emptySave(), updatedAt: 1, actRun: { ...actGame().s, act: 2 } });
export const disabledSave = () => wrap(actGame(3));

async function resume(s: Session) {
  await s.press('.menu > button.primary');
  await s.page.waitForSelector('.board');
}
/** Fotos seguidas para revisar la animación. */
async function burst(s: Session, name: string, shots: number, every: number) {
  for (let i = 0; i < shots; i++) { await wait(every); await s.shot(`${name}-${i}`); }
}

export async function newRun(s: Session) {
  const { page } = s;
  await s.press('.enterbase');
  await page.waitForSelector('.base');
  await s.press(SERVER);
  await page.waitForSelector('.basepanel');
  await s.press('.basepanel .enter');
  await page.waitForSelector('.floorcard');
  await wait(500);
  await inside(s, ['.floorcard'], 'cartel del piso'); await noSideScroll(s, 'acto');
  s.check((await page.locator('.floorcard').innerText()).includes('Cuarto de cableado'), 'el cartel no nombra el piso');
  await s.shot('acto-cartel');
  const save = await s.saved();
  s.check(save.actRun?.act === 1 && !save.run, 'el intento no se ha guardado en actRun');
  s.check(save.profile.acts?.['1']?.deepest === 1, 'no se ha apuntado el avance del acto');
  await wait(2800);
  s.check(!(await page.locator('.floorcard').count()), 'el cartel no se quita');
  s.check(/1\/4/.test(await page.locator(s.device.touch ? '.play' : 'aside').innerText()), 'el marcador no dice piso 1/4');
}
export const floorRun = (floor: number) => async (s: Session) => {
  await resume(s);
  await wait(3200);
  await noSideScroll(s, `piso ${floor}`);
  await s.shot(`acto-piso${floor}`);
  const save = await s.saved();
  s.check(save.actRun?.floor === floor && !save.run, 'el intento del acto no sigue en su hueco');
};
export const showcase = (name: string, shots: number, every: number) => async (s: Session) => {
  await resume(s);
  await burst(s, `acto-${name}`, shots, every);
};

export async function both(s: Session) {
  const { page } = s;
  s.check((await page.locator('.menu > button.primary').count()) === 2, 'no salen los dos intentos en el menú');
  await noSideScroll(s, 'menú con dos intentos'); await s.shot('acto-dos-menu');
  await s.press('.enterbase');
  await page.waitForSelector('.base');
  await s.press(SERVER);
  await page.waitForSelector('.basepanel');
  await noSideScroll(s, 'servidor con dos intentos'); await s.shot('acto-dos-base');
  const text = await page.locator('.basepanel').innerText();
  s.check(text.includes('dos intentos') && text.includes('acto 1'), 'el servidor no enseña los dos');
  await s.press('.basepanel button:has-text("Continuar este (acto 1)")');
  await page.waitForSelector('.board');
  await s.press(s.device.touch ? '.pausebtn' : 'aside .row button:has-text("Pausa")');
  const save = await s.saved();
  s.check(!!save.run && !!save.actRun, 'al continuar uno se ha borrado el otro');
}
export async function unknown(s: Session) {
  const { page } = s;
  s.check(!(await page.locator('.menu > button.primary').count()), 'ofrece continuar un intento que no entiende');
  await s.press('.enterbase');
  await page.waitForSelector('.base');
  await s.press(SERVER);
  await page.waitForSelector('.basepanel');
  s.check(!(await page.locator('.basepanel .enter').count()), 'deja empezar otro encima');
  await noSideScroll(s, 'intento desconocido'); await s.shot('acto-desconocido');
  await s.press('.basepanel button:has-text("Descartar ese intento")');
  s.check((await s.saved()).actRun?.act === 2, 'se ha borrado sin confirmar');
  await s.press('.basepanel .yes');
  await page.waitForSelector('.basepanel .enter');
  s.check((await s.saved()).actRun === null, 'no se ha descartado');
}
/** Con el acto desactivado, como en lo publicado. */
export async function disabled(s: Session) {
  const { page } = s;
  s.check(!(await page.locator('.menu > button.primary:has-text("Continuar")').count()), 'el intento del acto asoma estando desactivado');
  await s.shot('sin-acto-menu');
  await s.press('.enterbase');
  await page.waitForSelector('.base');
  await s.press(SERVER);
  await page.waitForSelector('.basepanel');
  await s.press('.basepanel .enter');
  await page.waitForSelector('.board');
  await wait(500);
  s.check(!(await page.locator('.floorcard').count()), 'sale el cartel del acto');
  s.check(/1\/5/.test(await page.locator(s.device.touch ? '.play' : 'aside').innerText()), 'la campaña no tiene cinco pisos');
  const save = await s.saved();
  s.check(!!save.run && save.run.act === undefined, 'el intento no es el de siempre');
  s.check(save.actRun?.act === 1 && save.actRun.floor === 3, 'no se ha conservado el intento del acto');
}
/**
 * Con cuenta: en este navegador se juega con una versión anterior, cuya copia local no sabe del intento del
 * acto. Al volver, no debe perderse ni en el navegador ni en la nube.
 */
export async function cloud(s: Session) {
  const { page } = s;
  const KEY = 'sd-save:viajero_' + s.device.id.replace(/[^a-z0-9]/g, '');
  // Cada aparato simulado llega desde su dirección: si no, el freno de registros de la API corta la tanda.
  await page.setExtraHTTPHeaders({ 'x-forwarded-for': `10.0.0.${DEVICES.findIndex(d => d.id === s.device.id) + 1}` });
  await page.fill('input[name=username]', KEY.slice('sd-save:'.length));
  await page.fill('input[name=password]', 'clave-de-prueba');
  await s.press('button[value=register]');
  await page.waitForSelector('button:has-text("Cerrar sesión")');
  await s.press('.enterbase');
  await page.waitForSelector('.base');
  await s.press(SERVER);
  await s.press('.basepanel .enter');
  await page.waitForSelector('.board');
  const sent = page.waitForResponse(r => r.url().includes('/api/save') && r.request().method() === 'PUT');
  await s.press(s.device.touch ? '.pausebtn' : 'aside .row button:has-text("Pausa")');
  await sent;
  await wait(500);
  // La versión anterior guarda después: más reciente y sin el campo.
  await page.evaluate(key => {
    const data = JSON.parse(localStorage.getItem(key)!);
    delete data.actRun;
    localStorage.setItem(key, JSON.stringify({ ...data, updatedAt: Date.now() + 60_000 }));
  }, KEY);
  const uploaded = page.waitForResponse(r => r.url().includes('/api/save') && r.request().method() === 'PUT');
  await page.reload();
  await uploaded;
  await page.waitForSelector('.menu');
  const local = await page.evaluate(key => JSON.parse(localStorage.getItem(key)!), KEY);
  s.check(local.actRun?.act === 1, 'el navegador no recupera el intento del acto de la nube');
  s.check((await page.locator('.menu > button.primary:has-text("acto 1")').count()) === 1, 'no ofrece continuar el intento recuperado');
}
