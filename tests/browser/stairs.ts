/**
 * La pista para bajar de piso. Los rótulos se pintan en el lienzo, así que se espía `fillText` desde
 * fuera, sin ganchos dentro del juego.
 */
import { Game } from '../../src/engine/game';
import { reveal } from '../../src/engine/fov';
import { FLOOR } from '../../src/engine/map';
import { campaignOf } from '../../src/engine/meta';
import { emptySave, type SaveData } from '../../src/engine/save';
import { sysadmin } from '../../src/themes/sysadmin';
import { sidePanelFits, wait, type Session } from './lib';
import { at } from './saves';

/** El primer piso, sin enemigos, con el jugador encima de la escalera o a unos pasos. */
function save(away: boolean): SaveData {
  const cls = sysadmin.classes[0];
  const g = Game.create(sysadmin, cls.id, 5, undefined, { ...campaignOf(sysadmin, cls, emptySave().profile), act: sysadmin.acts![0].id });
  g.s.enemies = [];
  const st = g.s.stairs!;
  at(g, st.x + 0.5, st.y + 0.5);
  reveal(g.s);
  if (away) {
    const spot = [[-2, 0], [2, 0], [0, 2], [0, -2]].find(([dx, dy]) => g.s.tiles[(st.y + dy) * g.s.w + st.x + dx] === FLOOR)!;
    at(g, st.x + 0.5 + spot[0], st.y + 0.5 + spot[1]);
  }
  return { ...emptySave(), updatedAt: 1, actRun: g.s };
}
export const onSave = () => save(false);
export const nearSave = () => save(true);

/**
 * El segundo piso, sin enemigos, con una sola cosa que mirar (la tienda, un cofre o un objeto) y el jugador
 * a la distancia pedida de ella.
 */
function thing(kind: 'shop' | 'chest' | 'item', far: number): SaveData {
  const cls = sysadmin.classes[0];
  const g = Game.create(sysadmin, cls.id, 5, undefined, { ...campaignOf(sysadmin, cls, emptySave().profile), act: sysadmin.acts![0].id });
  g.s.floor = 2; g.buildFloor();
  const s = g.s, target = { ...s.shop! };
  s.enemies = []; s.items = []; s.loot = [];
  if (kind === 'chest') s.chests = [{ x: target.x, y: target.y, open: false }];
  else s.chests = [];
  if (kind === 'item') s.items = [{ def: 'backup', x: target.x, y: target.y }];
  if (kind !== 'shop') s.shop = null;
  const spot = [[-1, 0], [1, 0], [0, 1], [0, -1]].map(([dx, dy]) => ({ x: target.x + dx * far, y: target.y + dy * far }))
    .find(p => s.tiles[Math.floor(p.y) * s.w + Math.floor(p.x)] === FLOOR)!;
  at(g, spot.x, spot.y);
  reveal(s);
  return { ...emptySave(), updatedAt: 1, actRun: s };
}
export const shopNearSave = () => thing('shop', 2);
export const shopSave = () => thing('shop', 1);
export const chestSave = () => thing('chest', 1.5);
export const itemSave = () => thing('item', 1.5);

const says = (name: string, expected: (touch: boolean) => string) => async (s: Session) => {
  await s.press('.menu > button.primary');
  await s.page.waitForSelector('.board');
  await s.page.waitForSelector('.floorcard', { state: 'detached' });
  const words = await written(s), text = expected(s.device.touch);
  s.check(words.includes(text), `no se lee «${text}»: ${words.join(' / ')}`);
  await s.shot(`pista-${name}`);
  if (name === 'tienda') await sidePanelFits(s, 'junto a la tienda');
};
export const shopNear = says('tienda-cerca', () => 'Tienda: acércate');
export const shop = says('tienda', touch => (touch ? 'Toca 🛒' : 'Enter · Tienda'));
export const chest = says('cofre', () => 'Acércate para abrir');
export const item = says('objeto', () => 'Pisa para coger');
/** En la base, junto a un puesto, un aviso pequeño dice cómo usarlo. */
export async function base(s: Session) {
  await s.press('.enterbase');
  await s.page.waitForSelector('.baseboard');
  await s.press('.basenav button:has-text("Terminal")');
  await s.page.waitForSelector('.overlay.modal');
  await s.page.keyboard.press('Escape');
  const words = await written(s), text = s.device.touch ? 'Toca abajo' : 'Enter';
  s.check(words.includes(text), `junto a un puesto no se lee «${text}»: ${words.join(' / ')}`);
  await s.shot('pista-base');
}

/** Lo que se ha escrito en el lienzo en el último medio segundo. */
export async function written(s: Session) {
  await s.page.evaluate(() => {
    const w = window as unknown as { words?: Set<string> };
    if (!w.words) {
      const paint = CanvasRenderingContext2D.prototype.fillText;
      CanvasRenderingContext2D.prototype.fillText = function (text: string, ...rest: [number, number, number?]) { w.words!.add(text); return paint.call(this, text, ...rest); };
    }
    w.words = new Set();
  });
  await wait(500);
  return s.page.evaluate(() => [...(window as unknown as { words: Set<string> }).words]);
}
async function resume(s: Session) {
  await s.press('.menu > button.primary');
  await s.page.waitForSelector('.board');
  await s.page.waitForSelector('.floorcard', { state: 'detached' });
}

export async function near(s: Session) {
  await resume(s);
  const words = await written(s);
  s.check(words.includes('Ponte encima'), `no se dice que hay que ponerse encima: ${words.join(' / ')}`);
  await s.shot('escalera-cerca');
}
export async function on(s: Session) {
  await resume(s);
  const words = await written(s);
  const how = s.device.touch ? 'Toca «Bajar de piso»' : 'Enter · Bajar';
  s.check(words.includes(how), `encima de la escalera no se dice cómo bajar: ${words.join(' / ')}`);
  const pulse = await s.page.locator(s.device.touch ? '.stairsbtn' : 'aside button.stairs').first().evaluate(el => getComputedStyle(el).animationName).catch(() => 'sin botón');
  s.check(pulse === 'beckon', `el botón de bajar no llama la atención (${pulse})`);
  await s.shot('escalera-encima');
  await sidePanelFits(s, 'encima de la escalera');
  if (s.device.touch) await s.press('.stairsbtn'); else await s.page.keyboard.press('Enter');
  await s.page.waitForFunction(() => !!document.querySelector('.floorcard'));
  s.check((await s.saved()).actRun!.floor === 2, 'no se ha bajado');
}
