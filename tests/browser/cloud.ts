/** El acto 2 (solo con `VITE_ACT2=1`): sus pisos, los avisos de sus enemigos y los carriles de tráfico. */
import { Game } from '../../src/engine/game';
import { campaignOf } from '../../src/engine/meta';
import { emptySave, type SaveData } from '../../src/engine/save';
import type { Enemy } from '../../src/engine/types';
import { sysadmin } from '../../src/themes/sysadmin';
import { inside, noSideScroll, wait, type Session } from './lib';
import { at, open } from './saves';

const cls = sysadmin.classes[0];
function cloudGame(floor = 1, seed = 21) {
  const g = Game.create(sysadmin, cls.id, seed, undefined, { ...campaignOf(sysadmin, cls, emptySave().profile), act: 2, routes: true });
  g.s.offer = null; delete g.s.picks;
  for (let f = 2; f <= floor; f++) { g.s.floor = f; g.buildFloor(); }
  return g;
}
const wrap = (g: Game): SaveData => ({ ...emptySave(), updatedAt: 1, actRun: g.s });
const tough = (g: Game) => Object.assign(g.s.player, { hp: 999, maxHp: 999 });

/** Un piso de verdad, con el jugador junto a quien lo presenta. */
export const floorSave = (floor: number) => () => {
  const g = cloudGame(floor), s = g.s, id = sysadmin.acts![1].floors[floor - 1].signature.id;
  const who = s.enemies.find(e => e.def === id)!;
  const spot = [[-2.5, 0], [2.5, 0], [0, 2.5], [0, -2.5], [-1.5, 0], [1.5, 0], [0, 1.5], [0, -1.5], [0, 0]].map(([x, y]) => ({ x: who.x + x, y: who.y + y })).find(p => g.fits(p.x, p.y, 0.3))!;
  tough(g); at(g, spot.x, spot.y);
  return wrap(g);
};
export const floorRun = (floor: number) => async (s: Session) => {
  await s.press('.menu > button.primary');
  await s.page.waitForSelector('.board');
  await wait(900);
  await inside(s, ['.floorcard'], 'cartel del piso');
  await s.shot(`nube-piso${floor}-cartel`);
  await wait(3800);
  await noSideScroll(s, `piso ${floor} del acto 2`);
  await s.shot(`nube-piso${floor}`);
  const save = await s.saved();
  s.check(save.actRun?.act === 2 && save.actRun.floor === floor && !save.run, 'el intento del acto 2 no sigue en su hueco');
};

/** Una sala abierta con lo que se pida. */
const stage = (floor: number, set: (g: Game, put: (id: string, x: number, y: number, more?: Partial<Enemy>) => Enemy) => void) => () => {
  const g = cloudGame(floor);
  open(g); delete g.s.routes; delete g.s.lanes; tough(g); at(g, 14.5, 12.5);
  set(g, (id, x, y, more = {}) => {
    g.spawn(id, { x, y });
    const e = g.s.enemies[g.s.enemies.length - 1];
    Object.assign(e, { awake: true, stun: 0, cooldown: 99 }, more);
    return e;
  });
  return wrap(g);
};
export const botsSave = stage(1, (_, put) => { put('bot', 16.5, 12.5, { charge: -0.1, stun: 999 }); put('bot', 17.5, 11, { charge: -0.1, stun: 999 }); put('bot', 17.5, 14, { charge: -0.1, stun: 999 }); });
export const wafSave = stage(2, (_, put) => { const w = put('waf', 18.5, 12.5); w.face = Math.PI; put('waf', 11, 9.5, { face: 0 }); });
/** La réplica espera quieta mientras el jugador recorre un trozo de sala: así hay rastro que repetir. */
export const echoSave = stage(3, (g, put) => { g.s.player.x = 10.5; put('echo', 19, 9, { cooldown: 0, stun: 6.4 }); });
export const walkThen = (name: string, shots: number, every: number) => async (s: Session) => {
  await s.press('.menu > button.primary');
  await s.page.waitForSelector('.board');
  await wait(4500);
  await s.page.keyboard.down('d'); await wait(1700); await s.page.keyboard.up('d');
  for (let i = 0; i < shots; i++) { await wait(every); await s.shot(`nube-${name}-${i}`); }
};
export const scalerSave = stage(4, (_, put) => { put('scaler', 19, 12.5, { cooldown: 0 }); });
export const lanesSave = (floor: number) => stage(floor, g => {
  g.s.lanes = [{ x0: 8, x1: 22, y0: 11, y1: 12, axis: 'x', sign: 1, flip: floor === 4 ? 6 : 0 }, { x0: 10, x1: 11, y0: 4, y1: 9, axis: 'y', sign: -1, flip: floor === 4 ? 6 : 0 }];
});
export const showcase = (name: string, shots: number, every: number) => async (s: Session) => {
  await s.press('.menu > button.primary');
  await s.page.waitForSelector('.board');
  for (let i = 0; i < shots; i++) { await wait(every); await s.shot(`nube-${name}-${i}`); }
  const save = await s.saved();
  s.check(save.actRun?.act === 2, 'el intento del acto 2 se ha perdido');
};

/** El Orquestador en una sala abierta, con el jugador a la izquierda. `set` lo deja a punto de hacer lo que se quiera ver; al continuar tarda 1,2 s en atacar. */
const orchStage = (set: (g: Game, e: Enemy) => void) => stage(4, (g, put) => {
  const e = put('orchestrator', 16, 12, { stun: 0 });
  e.boss!.area = { x0: 9, y0: 7, x1: 23, y1: 17 };
  Object.assign(g.s.player, { x: 11, y: 12.5 });
  set(g, e);
});
/** Qué dejar preparado para que lo primero que haga sea cada ataque (la rotación empieza en 0 de cada fase). */
export const ORCH_MOVES = {
  haz: orchStage(() => {}),
  despliegue: orchStage((_, e) => { e.orch!.next = 1; }),
  salto: orchStage((_, e) => { e.orch!.next = 2; }),
  triple: orchStage((_, e) => { Object.assign(e.boss!, { phase: 2 }); e.orch!.count = 3; e.hp = Math.round(e.maxHp * 0.5); }),
  cuartos: orchStage((_, e) => { e.boss!.phase = 3; e.hp = Math.round(e.maxHp * 0.2); }),
  bucle: orchStage((_, e) => { e.boss!.phase = 3; e.orch!.next = 1; e.hp = Math.round(e.maxHp * 0.2); }),
};
const burning = (g: Game) => Object.assign(g.s.player, { shield: 4, shieldTurns: 5 });
export const orchPhaseSave = orchStage((g, e) => { burning(g); Object.assign(e, { x: 12.8, y: 12.5 }); e.hp = Math.round(e.maxHp * 0.65) + 1; });
export const orchEndSave = orchStage((g, e) => { burning(g); Object.assign(e, { x: 12.8, y: 12.5 }); e.boss!.phase = 3; e.hp = 1; });
export const orchMove = (name: string, shots = 8, every = 300) => async (s: Session) => {
  await s.press('.menu > button.primary');
  await s.page.waitForSelector('.board');
  await s.page.waitForSelector('.bossbar');
  await inside(s, ['.bossbar'], 'barra del jefe');
  s.check((await s.page.locator('.bossbar').innerText()).includes('El Orquestador'), 'la barra no nombra al Orquestador');
  s.check(!(await s.page.locator('.floorcard').count()), 'el cartel tapa la pelea');
  await noSideScroll(s, `Orquestador ${name}`);
  for (let i = 0; i < shots; i++) { await wait(every); await s.shot(`nube-orq-${name}-${i}`); }
  const save = await s.saved();
  s.check(save.actRun?.act === 2, 'el intento del acto 2 se ha perdido');
};
export async function orchEnd(s: Session) {
  await s.press('.menu > button.primary');
  await s.page.waitForSelector('.board');
  for (let i = 0; i < 5; i++) { await wait(420); await s.shot(`nube-orq-apagado-${i}`); }
  await wait(2600);
  const report = await s.page.locator('.overlay pre').innerText();
  s.check(report.includes('repetir 03:00'), 'el informe no es el del acto 2');
  s.check(!(await s.page.locator('.bossbar').count()), 'la barra sigue tras ganar');
  await noSideScroll(s, 'victoria del acto 2'); await s.shot('nube-orq-informe');
}
