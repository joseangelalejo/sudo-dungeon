/** Lo que ya funcionaba: menú, partida clásica, moverse, pantallas que paran el juego y la base. */
import { inside, noSideScroll, wait, type Session } from './lib';

const controls = (touch: boolean) => (touch ? ['.board', '.pausebtn', '.bagbtn', '.round.attack', '.round.dodge', '.round.skill0', '.round.skill1', '.quick', '.stickzone'] : ['.board', 'aside']);

export async function basics(s: Session) {
  const { page, device } = s;
  await noSideScroll(s, 'menú'); await s.shot('menu');
  await s.press('button.go');
  await page.waitForSelector('.board');
  await wait(500);
  await noSideScroll(s, 'partida');
  await inside(s, controls(device.touch), 'partida');
  await s.shot('partida');

  // Moverse: teclado en PC, arrastrando el joystick en táctil.
  await s.press(device.touch ? '.bagbtn' : '.gearbtn');
  await page.waitForSelector('.gearpanel');
  await noSideScroll(s, 'equipo'); await s.shot('equipo');
  const start = (await s.saved()).run!;
  await s.press('.modalhead .close');
  for (const key of ['d', 's', 'a', 'w']) {
    if (device.touch) {
      const zone = (await page.locator('.stickzone').boundingBox())!, cx = zone.x + zone.width / 2, cy = zone.y + zone.height / 2;
      const [dx, dy] = { d: [45, 0], s: [0, 45], a: [-45, 0], w: [0, -45] }[key]!;
      await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx + dx, cy + dy, { steps: 3 });
      await wait(250); await page.mouse.up();
    } else { await page.keyboard.down(key); await wait(250); await page.keyboard.up(key); }
    await s.press(device.touch ? '.bagbtn' : '.gearbtn');
    await page.waitForSelector('.gearpanel');
    const now = (await s.saved()).run!;
    await s.press('.modalhead .close');
    if (Math.hypot(now.player.x - start.player.x, now.player.y - start.player.y) > 0.3) break;
    s.check(key !== 'w', 'el personaje no se mueve en ninguna dirección');
  }

  await s.press(device.touch ? '.pausebtn' : 'aside .row button:has-text("Pausa")');
  await page.waitForSelector('.overlay.pause');
  await noSideScroll(s, 'pausa'); await s.shot('pausa');
  await s.press('.overlay.pause button:has-text("Volver al menú")');
  await page.waitForSelector('.menu');
  await s.press('.enterbase');
  await page.waitForSelector('.base');
  await wait(300);
  await noSideScroll(s, 'base'); await s.shot('base');
  await inside(s, ['.baseboard'], 'base');
}
