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
export const SERVER = `.basenav button:has-text("${sysadmin.ui.base.stations.server.name}")`;
function actGame(floor = 1, seed = 21) {
  const g = Game.create(sysadmin, cls.id, seed, undefined, { ...campaignOf(sysadmin, cls, emptySave().profile), act: sysadmin.acts![0].id });
  if (floor > 1) { g.s.floor = floor; g.buildFloor(); }
  return g;
}
const wrap = (g: Game, extra: Partial<SaveData> = {}): SaveData => ({ ...emptySave(), updatedAt: 1, actRun: g.s, ...extra });
const tough = (g: Game) => Object.assign(g.s.player, { hp: 999, maxHp: 999 });

/** Un piso de verdad, con el jugador junto a los enemigos que lo presentan. */
export const floorSave = (floor: number) => () => {
  const g = actGame(floor), s = g.s, id = sysadmin.acts![0].floors[floor - 1].signature.id;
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
/** El Legacy en una fase concreta, a `dist` casillas del jugador. Al continuar tarda 1,2 s en atacar. */
const bossStage = (dist: number, set: (g: Game, e: Enemy) => void) => stage(4, (g, put) => {
  const e = put('legacy', 14.5 + dist, 12.5);
  e.boss!.area = { x0: 9, y0: 8, x1: 24, y1: 17 };
  set(g, e);
});
/** Qué hay que preparar para que lo primero que haga sea cada ataque. */
export const BOSS_MOVES = {
  bandeja: bossStage(4.5, () => {}),
  impresora: bossStage(4.5, (_, e) => { e.boss!.next = 1; }),
  latigazo: bossStage(2, () => {}),
  franjas: bossStage(4.5, (_, e) => { e.boss!.phase = 2; e.hp = Math.round(e.maxHp * 0.5); }),
  zombis: bossStage(4.5, (_, e) => { Object.assign(e.boss!, { phase: 2, next: 2 }); e.hp = Math.round(e.maxHp * 0.5); }),
  cuelgue: bossStage(4.5, (_, e) => { Object.assign(e.boss!, { phase: 2, count: 3 }); e.hp = Math.round(e.maxHp * 0.5); }),
  anillo: bossStage(4.5, (_, e) => { e.boss!.phase = 3; e.hp = Math.round(e.maxHp * 0.2); }),
};
/** El cortafuegos del jugador lo remata sin pulsar nada: así se ven el cambio de fase y el apagado. */
const burning = (g: Game) => Object.assign(g.s.player, { shield: 4, shieldTurns: 5 });
export const phaseSave = bossStage(2, (g, e) => { burning(g); e.hp = Math.round(e.maxHp * 0.65) + 1; });
export const endSave = bossStage(2, (g, e) => { burning(g); e.boss!.phase = 3; e.hp = 1; });

/** El mensaje del momento no tapa lo que hay arriba. */
async function apart(s: Session, selector: string, what: string) {
  const free = await s.page.evaluate(sel => {
    const toast = document.querySelector('.toast'), other = document.querySelector(sel)!.getBoundingClientRect();
    if (!toast) return true;
    const t = toast.getBoundingClientRect();
    return t.top >= other.bottom || t.bottom <= other.top || !toast.classList.contains('show');
  }, selector);
  s.check(free, `el mensaje tapa ${what}`);
}

export const bossMove = (name: string) => async (s: Session) => {
  await resume(s);
  await s.page.waitForSelector('.bossbar');
  await inside(s, ['.bossbar'], 'barra del jefe'); await noSideScroll(s, `jefe ${name}`);
  const clear = await s.page.evaluate(() => {
    const a = document.querySelector('.bossbar')!.getBoundingClientRect(), b = document.querySelector('.minimap')!.getBoundingClientRect();
    return a.right <= b.left + 1 || a.top >= b.bottom || a.bottom <= b.top;
  });
  s.check(clear, 'la barra del jefe pisa el minimapa');
  if (s.device.touch) await apart(s, '.bossbar', 'la barra del jefe');
  s.check((await s.page.locator('.bossbar').innerText()).includes('El Legacy'), 'la barra no nombra al jefe');
  s.check(!(await s.page.locator('.floorcard').count()), 'el cartel tapa la pelea');
  await wait(700);
  await burst(s, `jefe-${name}`, 8, 300);
};
export async function bossPhase(s: Session) {
  await resume(s);
  await burst(s, 'jefe-fase', 4, 220);
  s.check((await s.page.locator('.bossbar').innerText()).includes('Parche en caliente'), 'no ha cambiado de fase');
}
export async function bossEnd(s: Session) {
  const { page } = s;
  await resume(s);
  await burst(s, 'jefe-apagado', 5, 420);
  await wait(2200);
  const report = await page.locator('.overlay pre').innerText();
  s.check(report.includes('pedido por: host desconocido') && report.includes('Despiertas a las 3:00'), 'el informe no es el del acto');
  s.check(!(await page.locator('.bossbar').count()), 'la barra sigue tras ganar');
  await noSideScroll(s, 'victoria del acto'); await s.shot('jefe-informe');
  const save = await s.saved();
  s.check(!save.actRun && save.profile.acts?.['1']?.wins === 1, 'la victoria no se ha apuntado');
}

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
  const card = await page.locator('.floorcard').innerText();
  s.check(card.toLowerCase().includes('cuarto de cableado') && card.includes('no está en el esquema') && card.includes('Si parpadea'), 'al cartel le falta el nombre, la frase o la nota');
  await s.shot('acto-cartel');
  const save = await s.saved();
  s.check(save.actRun?.act === 1 && !save.run, 'el intento no se ha guardado en actRun');
  s.check(save.profile.acts?.['1']?.deepest === 1, 'no se ha apuntado el avance del acto');
  await wait(7000);
  s.check(!(await page.locator('.floorcard').count()), 'el cartel no se quita');
  s.check(/1\/4/.test(await page.locator(s.device.touch ? '.play' : 'aside').innerText()), 'el marcador no dice piso 1/4');
}
export const floorRun = (floor: number) => async (s: Session) => {
  await resume(s);
  await wait(900);
  await inside(s, ['.floorcard'], 'cartel del piso');
  if (s.device.touch) await apart(s, '.floorcard', 'el cartel del piso');
  await s.shot(`acto-piso${floor}-cartel`);
  await wait(3800);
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
