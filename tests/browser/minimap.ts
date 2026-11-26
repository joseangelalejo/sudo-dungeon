/** El minimapa: dónde está, que ampliarlo pare el tiempo sin atacar, y que no tape lo que importa. */
import { inside, noSideScroll, wait, type Session } from './lib';
import { at, open, saveWith } from './saves';

export const minimapSave = () => saveWith(g => { g.s.player.hp = g.s.player.maxHp = 999; });

async function resume(s: Session) {
  await s.press('.menu > button.primary');
  await s.page.waitForSelector('.board');
  await wait(600);
}
const opacity = (s: Session) => s.page.locator('.minimap').evaluate(el => Number(getComputedStyle(el).opacity));

export async function minimap(s: Session) {
  const { page, device } = s;
  await resume(s);
  const board = (await page.locator('.board').boundingBox())!, mini = (await page.locator('.minimap').boundingBox())!;
  s.check(mini.x >= board.x && mini.y >= board.y - 1 && mini.x + mini.width <= board.x + board.width + 1 && mini.y + mini.height <= board.y + board.height, 'el minimapa se sale del tablero');
  s.check(mini.width / board.width < 0.3 && mini.height / board.height < 0.3, `el minimapa ocupa demasiado (${Math.round((mini.width / board.width) * 100)} % del ancho)`);
  if (device.touch) s.check(mini.width >= 44 && mini.height >= 44, `muy pequeño para el dedo (${Math.round(mini.width)}×${Math.round(mini.height)})`);
  else s.check(await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.classList.contains('board') ?? false, [mini.x + mini.width / 2, mini.y + mini.height / 2]), 'en PC el minimapa recoge el ratón');
  const painted = await page.locator('.minimap canvas').evaluate((c: HTMLCanvasElement) => c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data.filter((v, i) => i % 4 === 3 && v > 0).length);
  s.check(painted > 500, 'el minimapa está vacío');
  await s.shot('minimapa');

  // Ampliar: el tiempo se para y no se ataca.
  const open_ = () => (device.touch ? s.press('.minimap') : page.keyboard.press('Tab'));
  await open_();
  await page.waitForSelector('.mappanel');
  const before = (await s.saved()).run!;
  s.check(!before.player.swing && !(before.player.attackCd > 0), 'abrir el mapa ha lanzado un ataque');
  await wait(1500);
  await noSideScroll(s, 'mapa grande'); await inside(s, ['.bigmap', '.maplegend', '.mappanel .close'], 'mapa grande');
  await s.shot('mapa-grande');
  if (device.touch) await s.press('.bigmap'); else await page.keyboard.press('Tab');
  await page.waitForSelector('.mappanel', { state: 'detached' });
  await open_();
  await page.waitForSelector('.mappanel');
  const after = (await s.saved()).run!;
  const ran = after.ticks - before.ticks;
  s.check(ran < 30, `el tiempo ha corrido con el mapa abierto (${ran} pasos)`);
  s.check(!after.player.swing && !(after.player.attackCd > 0), 'cerrar el mapa ha lanzado un ataque');
  await s.press('.mappanel .close');
  await page.waitForSelector('.mappanel', { state: 'detached' });
  await wait(1000);
  await open_();
  s.check((await s.saved()).run!.ticks - after.ticks > 30, 'al cerrar el mapa el tiempo no vuelve a correr');
  if (!device.touch) {
    await page.keyboard.press('Escape');
    await page.waitForSelector('.mappanel', { state: 'detached' });
    await s.press('aside .row button:has-text("Mapa")');
    await page.waitForSelector('.mappanel');
    await page.keyboard.press('Escape');
    // En pausa, Tab sigue sirviendo para moverse por los botones.
    await page.keyboard.press('p');
    await page.waitForSelector('.overlay.pause');
    await page.keyboard.press('Tab');
    s.check(await page.evaluate(() => document.activeElement?.tagName === 'BUTTON') && !(await page.locator('.mappanel').count()), 'en pausa Tab no mueve el foco');
  }
}

/** Con el personaje en la esquina de arriba a la derecha, el minimapa se aparta de la vista. */
export const cornerSave = () => saveWith(g => { open(g); at(g, g.s.w - 1.5, 1.5); });
export async function corner(s: Session) {
  await resume(s);
  const faded = await opacity(s);
  s.check(faded < 0.5, `tapa al personaje (opacidad ${faded})`);
  await s.shot('minimapa-esquina');
}
export const middleSave = () => saveWith(g => { open(g); at(g, 10.5, 15.5); });
export async function middle(s: Session) {
  await resume(s);
  s.check((await opacity(s)) > 0.9, 'se desvanece sin tapar nada');
}

/** Un último piso escaneado: todas las marcas a la vez, para revisar el dibujo. */
export const fullSave = () => saveWith(g => {
  g.s.player.hp = g.s.player.maxHp = 999;
  g.s.seen.fill(1); g.s.scanned = g.s.floor;
  for (const e of g.s.enemies) if (g.enemyDef(e).behaviour === 'boss') e.awake = true;
  g.s.loot = [{ x: g.s.chests![0].x + 1, y: g.s.chests![0].y, gear: g.gear.weapon }];
}, 5);
export async function full(s: Session) {
  await resume(s);
  if (s.device.touch) await s.press('.minimap'); else await s.page.keyboard.press('Tab');
  await s.page.waitForSelector('.mappanel');
  await wait(200);
  await s.shot('mapa-completo');
}
