/** Acto 4: la barra de Calor y el throttling a la vista. */
import { inside, noSideScroll, wait, type Session } from './lib';
import { at, open } from './saves';
import { cloudGame, tough, wrap } from './cloud';

export const heatSave = (throttle: boolean) => () => {
  const g = cloudGame(1, 21, 4);
  tough(g); at(g, g.s.player.x, g.s.player.y);
  g.s.enemies.length = 0;
  g.s.heat = throttle ? 100 : 60;
  if (throttle) g.s.throttle = 30;
  return wrap(g);
};
export const heatRun = (throttle: boolean) => async (s: Session) => {
  await s.press('.menu > button.primary');
  await s.page.waitForSelector('.board');
  await wait(4200);
  const meter = s.page.locator('.meter.heat');
  if (await meter.count()) {
    // Escritorio: barra de Calor, roja con throttling.
    const hot = await meter.evaluate(el => el.classList.contains('hot'));
    s.check(hot === throttle, throttle ? 'en throttling la barra no está en rojo' : 'la barra está en rojo sin throttling');
    await inside(s, ['.meter.heat'], 'barra de Calor');
  } else {
    // Táctil: el Calor va en el rótulo del piso.
    const text = await s.page.locator('main.play').innerText();
    s.check(/🌡\d+%/.test(text), 'el HUD táctil no muestra el Calor');
  }
  await noSideScroll(s, 'calor');
  await s.shot(throttle ? 'borde-throttling' : 'borde-calor');
};

/** El Firmware en la sala final: `hung` lo deja sobrecalentado, colgado y con la barra de Calor llena. */
export const firmwareSave = (hung: boolean) => () => {
  const g = cloudGame(4, 21, 4);
  const fw = g.s.enemies.find(e => e.def === 'firmware')!;
  open(g); g.s.enemies = [Object.assign(fw, { awake: true, stun: 0, x: 16, y: 12 })]; delete g.s.routes; delete g.s.lanes; tough(g); at(g, 11, 12.5);
  fw.boss!.area = { x0: 9, y0: 7, x1: 23, y1: 17 };
  fw.boss!.heat = hung ? 0 : 55;
  if (hung) { fw.boss!.move = { kind: 'hang', age: 0, dx: 0, dy: 0 }; }
  return wrap(g);
};
export const firmwareRun = (hung: boolean) => async (s: Session) => {
  await s.press('.menu > button.primary');
  await s.page.waitForSelector('.board');
  await s.page.waitForSelector('.bossbar');
  await wait(hung ? 700 : 1200);
  s.check((await s.page.locator('.bossbar').innerText()).includes('Firmware'), 'la barra no nombra a El Firmware');
  s.check(await s.page.locator('.bossbar .heatbar').count() === 1, 'la barra del jefe no tiene su Calor');
  s.check(await s.page.locator('.bossbar').evaluate(el => el.classList.contains('hung')) === hung, hung ? 'colgado, la barra no lo marca' : 'la barra lo marca colgado sin estarlo');
  await inside(s, ['.bossbar'], 'barra del jefe');
  await noSideScroll(s, 'Firmware');
  await s.shot(hung ? 'borde-firmware-colgado' : 'borde-firmware');
};
