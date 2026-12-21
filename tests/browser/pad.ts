import { emptySave, type SaveData } from '../../src/engine/save';
import { wait, type Session } from './lib';
import * as routes from './routes';

/** Un mando falso: el juego lee `navigator.getGamepads()` en cada fotograma. */
async function plug(s: Session) {
  await s.page.evaluate(() => {
    const pad = { connected: true, id: 'mando de prueba', index: 0, buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), axes: [0, 0, 0, 0] };
    (window as any).__pad = pad;
    navigator.getGamepads = (() => [pad]) as never;
  });
}
const hold = (s: Session, buttons: number[], axes: number[] = [0, 0, 0, 0]) => s.page.evaluate(([b, a]) => {
  const pad = (window as any).__pad;
  pad.buttons.forEach((x: any, i: number) => { x.pressed = (b as number[]).includes(i); x.value = x.pressed ? 1 : 0; });
  pad.axes = a;
}, [buttons, axes] as const);
const tap = async (s: Session, ...buttons: number[]) => { await hold(s, buttons); await wait(160); await hold(s, []); await wait(160); };
const A = 0, B = 1, X = 2, START = 9, DOWN = 13;

export const menuSave = (): SaveData => ({ ...emptySave(), updatedAt: 1 });

/** Menú, base y panel solo con el mando. */
export async function menu(s: Session) {
  const { page } = s;
  await plug(s);
  s.check(await page.evaluate(() => !document.body.classList.contains('pad')), 'el foco del mando se ve sin usarlo');
  await tap(s, DOWN);
  const focused = await page.evaluate(() => document.activeElement?.tagName);
  s.check(focused === 'BUTTON', `la cruceta no enfoca un botón del menú (${focused})`);
  s.check(await page.evaluate(() => document.body.classList.contains('pad')), 'no se muestra el foco al usar el mando');
  await s.shot('mando-menu');
  await tap(s, A);
  await page.waitForSelector('.base, .board', { timeout: 5000 });
  s.check(!!(await page.locator('.base').count()), 'A en el menú no lleva a la base');
  // La viñeta de la historia se cierra con A; luego, hacia la mesa (arriba a la izquierda) y A para abrirla.
  await page.waitForSelector('.vignette');
  await tap(s, A);
  s.check((await page.locator('.vignette').count()) === 0, 'A no cierra la viñeta de la historia');
  await hold(s, [], [-1, -0.58, 0, 0]); await wait(950); await hold(s, []);
  await s.shot('mando-base-andando');
  await tap(s, A);
  await page.waitForSelector('.basepanel', { timeout: 4000 });
  await s.shot('mando-mesa');
  await tap(s, DOWN); await tap(s, DOWN);
  s.check(await page.evaluate(() => !!document.activeElement?.closest('.basepanel')), 'el foco no se mueve dentro del panel');
  await tap(s, B);
  await wait(200);
  s.check((await page.locator('.basepanel').count()) === 0, 'B no cierra el panel');
}

/** Jugando: mover, pausa con Start y cerrar con B. */
export async function play(s: Session) {
  const { page } = s;
  await plug(s);
  await tap(s, DOWN); await tap(s, A);
  await page.waitForSelector('.board:not(.baseboard)', { timeout: 6000 });
  await wait(500);
  await tap(s, X);
  const glyphs = await page.evaluate(() => [...document.querySelectorAll('.board ~ * kbd[data-pad], kbd[data-pad]')].filter(el => el.getClientRects().length)
    .map(el => `${el.getAttribute('data-pad')}:${getComputedStyle(el, '::after').content}`));
  s.check(!glyphs.length || (glyphs.includes('B:"B"') && glyphs.includes('X:"X"')), `con mando, las teclas del panel no enseñan sus botones (${glyphs.join(' ')})`);
  await s.shot('mando-botones');
  await tap(s, START);
  await page.waitForSelector('.overlay:not([hidden])', { timeout: 3000 });
  const before = (await s.saved()).actRun!.player;
  await tap(s, B);
  await page.waitForFunction(() => !document.querySelector('.overlay:not([hidden])'), undefined, { timeout: 3000 });
  await hold(s, [], [1, 0, 0, 0]); await wait(900); await hold(s, []);
  await tap(s, START);
  await page.waitForSelector('.overlay:not([hidden])', { timeout: 3000 });
  await wait(300);
  const after = (await s.saved()).actRun!.player;
  s.check(Math.hypot(after.x - before.x, after.y - before.y) > 0.4, `la palanca izquierda no mueve al personaje (${before.x},${before.y} → ${after.x},${after.y})`);
  await s.shot('mando-pausa');
  // Un botón de la pausa se enfoca y se pulsa con A.
  await tap(s, DOWN);
  s.check(await page.evaluate(() => !!document.activeElement?.closest('.overlay')), 'en la pausa el foco no está en el panel');
}
export const playSave = routes.stairsSave;

/** En la pausa, izquierda y derecha cambian el volumen cuando el foco está en un deslizador. */
export async function sliders(s: Session) {
  const { page } = s;
  await plug(s);
  await tap(s, DOWN); await tap(s, A);
  await page.waitForSelector('.board:not(.baseboard)', { timeout: 6000 });
  await wait(300);
  await tap(s, START);
  await page.waitForSelector('.overlay:not([hidden]) input[type=range]', { timeout: 3000 });
  await page.locator('.overlay:not([hidden]) input[type=range]').first().focus();
  const value = () => page.locator('.overlay:not([hidden]) input[type=range]').first().inputValue();
  const before = Number(await value());
  await tap(s, 14); // izquierda
  const after = Number(await value());
  s.check(after < before, `izquierda no baja el volumen (${before} → ${after})`);
  await tap(s, 15); await tap(s, 15);
  s.check(Number(await value()) > after, 'derecha no sube el volumen');
}
