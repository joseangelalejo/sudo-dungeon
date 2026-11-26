/**
 * Música y volumen. El juego no tiene ganchos para las pruebas: se espía WebAudio desde fuera. Cada
 * tema crea un eco propio cuyo retardo es una corchea con puntillo, así que de él sale el tempo (y el
 * tema); la capa de combate se reconoce por la rampa con la que entra.
 */
import { inside, noSideScroll, wait, type Session } from './lib';

/** Negras por minuto de cada tema que se comprueba. */
const TEMPO = { menu: 84, floor1: 112, boss: 138, win: 112 };
const spy = () => {
  const w = window as unknown as { echoes: DelayNode[]; combats: number };
  w.echoes = []; w.combats = 0;
  const delay = BaseAudioContext.prototype.createDelay, ramp = AudioParam.prototype.setTargetAtTime;
  BaseAudioContext.prototype.createDelay = function (max?: number) { const node = delay.call(this, max); w.echoes.push(node); return node; };
  AudioParam.prototype.setTargetAtTime = function (target: number, at: number, tc: number) { if (target === 1 && tc === 0.12) w.combats++; return ramp.call(this, target, at, tc); };
};
async function listen(s: Session) {
  await s.page.addInitScript(spy);
  await s.page.reload();
  await s.page.waitForSelector('.menu');
}
const songs = (s: Session) => s.page.evaluate(() => (window as unknown as { echoes: DelayNode[] }).echoes.map(e => Math.round(45 / e.delayTime.value)));
const combats = (s: Session) => s.page.evaluate(() => (window as unknown as { combats: number }).combats);
async function slider(s: Session, name: string, screen: string) {
  const row = s.page.locator('.volumes label', { hasText: name });
  await row.scrollIntoViewIfNeeded();
  await inside(s, [`.volumes label:has-text("${name}")`], screen);
  return row;
}

export async function menu(s: Session) {
  const { page } = s;
  await listen(s);
  s.check((await songs(s)).length === 0, 'suena algo antes de que toques nada');
  await s.press('.title');
  await wait(600);
  s.check((await songs(s)).join() === String(TEMPO.menu), `en el menú no suena su tema: ${await songs(s)}`);
  const music = await slider(s, 'Música', 'volumen del menú');
  await music.locator('input').fill('40');
  await (await slider(s, 'Efectos', 'volumen del menú')).locator('input').fill('70');
  s.check((await music.locator('b').innerText()) === '40 %', 'no se ve el volumen elegido');
  await noSideScroll(s, 'menú con volumen'); await s.shot('musica-menu');
  await page.reload();
  await page.waitForSelector('.volumes');
  s.check((await page.locator('.volumes input').evaluateAll(list => list.map(i => (i as HTMLInputElement).value).join())) === '40,70', 'el volumen no se recuerda');
}
export async function combat(s: Session) {
  await listen(s);
  await s.press('.menu > button.primary');
  await s.page.waitForSelector('.board');
  await wait(1500);
  s.check((await songs(s)).at(-1) === TEMPO.floor1, `en el piso 1 no suena su tema: ${await songs(s)}`);
  s.check((await combats(s)) > 0, 'con enemigos encima no entra la capa de combate');
  const before = (await songs(s)).length;
  await s.press(s.device.touch ? '.pausebtn' : 'aside .row button:has-text("Pausa")');
  // El cartel del piso recién empezado no puede quedarse encima de la pausa.
  s.check(!(await s.page.locator('.floorcard').isVisible()), 'el cartel del piso tapa la pausa');
  await slider(s, 'Música', 'volumen en pausa');
  const sfx = await slider(s, 'Efectos', 'volumen en pausa');
  await sfx.locator('input').fill('50');
  await noSideScroll(s, 'pausa con volumen'); await s.shot('musica-pausa');
  s.check((await songs(s)).length === before, 'al pausar se reinicia el tema');
}
/** El jefe tiene su tema, y desde la segunda fase entra con la capa de combate. */
export async function boss(s: Session) {
  await listen(s);
  await s.press('.menu > button.primary');
  await s.page.waitForSelector('.board');
  await wait(1500);
  s.check((await songs(s)).at(-1) === TEMPO.boss, `con el jefe despierto no suena su tema: ${await songs(s)}`);
  s.check((await combats(s)) > 0, 'en la segunda fase no entra la capa de combate');
}
/** Al ganar suena el remate una vez y, de vuelta al menú, el tema del menú. */
export async function ending(s: Session) {
  await listen(s);
  await s.press('.menu > button.primary');
  await s.page.waitForSelector('.board');
  await wait(4500);
  s.check((await songs(s)).at(-1) === TEMPO.win, `al ganar no suena el remate: ${await songs(s)}`);
  await s.press('.overlay button:has-text("Volver al menú")');
  await wait(600);
  s.check((await songs(s)).at(-1) === TEMPO.menu, `al volver no suena el menú: ${await songs(s)}`);
}
