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
