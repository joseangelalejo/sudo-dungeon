/** Acto 4: la barra de Calor y el throttling a la vista. */
import { inside, noSideScroll, wait, type Session } from './lib';
import { at } from './saves';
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
