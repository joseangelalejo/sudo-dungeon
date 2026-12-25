/** Acto 5: la Cobertura, sus regletas y los avisos de sus enemigos. */
import { wait, noSideScroll, type Session } from './lib';
import { at, open } from './saves';
import { cloudGame, tough, wrap } from './cloud';

/** Una sala abierta con dos zonas (una apagada), un repetidor y los tres que atacan preparando su golpe. */
export const coverageSave = () => {
  const g = cloudGame(1, 21, 5);
  open(g); delete g.s.routes; delete g.s.lanes;
  g.s.zones = [{ x: 9, y: 11, r: 2.4, strip: { x: 9, y: 13 }, off: 0 }, { x: 16, y: 11, r: 2.4, strip: { x: 16, y: 13 }, off: 600 }];
  tough(g); at(g, 12.5, 12);
  const put = (id: string, x: number, y: number) => Object.assign(g.spawn(id, { x, y }), { x, y, awake: true, born: 0, stun: 600, cooldown: 600 });
  put('repetidor', 12.5, 7.5);
  const speaker = put('altavoz', 11.2, 12), cleaner = put('aspirador', 9, 9), tablet = put('tablet', 17, 10);
  // Quedan a medio aviso: `stun` los congela para la captura.
  speaker.act = { kind: 'melee', phase: 'wind', age: 0.5, dx: 1, dy: 0 };
  cleaner.act = { kind: 'melee', phase: 'wind', age: 0.4, dx: -0.9, dy: 0.44 };
  tablet.act = { kind: 'shot', phase: 'wind', age: 0.6, dx: -0.92, dy: 0.39 };
  g.s.projectiles.push({ uid: g.s.nextUid++, x: 15, y: 12, vx: -0.001, vy: 0, ttl: 600, damage: 0, friendly: false, pierce: false, source: '', hits: [], look: 'ad' });
  return wrap(g);
};
export const coverageRun = async (s: Session) => {
  await s.press('.menu > button.primary');
  await s.page.waitForSelector('.board');
  await wait(4200);
  await noSideScroll(s, 'cobertura');
  await s.shot('casa-cobertura');
};
