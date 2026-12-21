/** El APT y sus balizas C2 en la sala final del acto 3. */
import type { Enemy } from '../../src/engine/types';
import { inside, noSideScroll, wait, type Session } from './lib';
import { at, open } from './saves';
import { cloudGame, tough, wrap } from './cloud';

/** Sala abierta con el jugador a la izquierda del APT; `late` lo deja a media vida y con una baliza cortada. */
const aptStage = (late: boolean) => () => {
  const g = cloudGame(4, 21, 3);
  const keep = g.s.enemies.filter(e => e.def === 'apt' || e.def === 'baliza');
  open(g); g.s.enemies = keep.map(e => Object.assign(e, { awake: true, stun: 0 })); delete g.s.routes; delete g.s.lanes; tough(g); at(g, 11, 12.5);
  const apt = g.s.enemies.find(e => e.def === 'apt') as Enemy;
  Object.assign(apt, { x: 16, y: 12 }); apt.boss!.area = { x0: 9, y0: 7, x1: 23, y1: 17 };
  [[13, 8.5], [19.5, 9], [19, 16]].forEach(([x, y], n) => Object.assign(g.s.enemies.filter(e => e.def === 'baliza')[n] ?? {}, { x, y }));
  if (late) {
    apt.hp = Math.round(apt.maxHp * 0.5);
    g.s.enemies.find(e => e.def === 'baliza')!.hp = 0;
    g.s.enemies = g.s.enemies.filter(e => e.hp > 0);
  }
  return wrap(g);
};
export const aptSave = aptStage(false);
export const aptLateSave = aptStage(true);
export const aptRun = (name: string, shots = 8, every = 400) => async (s: Session) => {
  await s.press('.menu > button.primary');
  await s.page.waitForSelector('.board');
  await s.page.waitForSelector('.bossbar');
  await inside(s, ['.bossbar'], 'barra del jefe');
  s.check((await s.page.locator('.bossbar').innerText()).includes('APT'), 'la barra no nombra al APT');
  await noSideScroll(s, `APT ${name}`);
  for (let i = 0; i < shots; i++) { await wait(every); await s.shot(`soc-apt-${name}-${i}`); }
  const save = await s.saved();
  s.check(save.actRun?.act === 3, 'el intento del acto 3 se ha perdido');
};
