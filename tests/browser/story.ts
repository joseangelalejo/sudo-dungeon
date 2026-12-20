import { emptySave, type SaveData } from '../../src/engine/save';
import { sysadmin } from '../../src/themes/sysadmin';
import { noSideScroll, wait, type Session } from './lib';
import * as routes from './routes';

const DESK = `.basenav button:has-text("${sysadmin.ui.base.stations.desk.name}")`;

/** Un perfil con la primera victoria del acto 1 ya hecha: hay varios tickets abiertos. */
export function deskSave(): SaveData {
  const s = emptySave();
  s.profile.acts = { 1: { deepest: 4, wins: 1 } } as never;
  s.profile.nights = 2;
  s.updatedAt = 1;
  return s;
}

export async function desk(s: Session) {
  const { page } = s;
  await s.press('.enterbase');
  await page.waitForSelector('.base');
  await s.press(DESK);
  await page.waitForSelector('.basepanel .tickets');
  await noSideScroll(s, 'mesa con tickets');
  await s.shot('tickets-mesa');
  const panel = () => page.locator('.basepanel .tickets');
  s.check((await panel().locator('.ticket').count()) >= 4, 'la mesa no enseña tickets');
  s.check((await panel().locator('.ticket.day').count()) === 1, 'falta el ticket del día');
  // El retroactivo: llegar al piso 2 y ganar el acto 1 ya cuenta, así que 0001 y 0002 salen resueltos al aceptarlos.
  const accept = page.locator('.basepanel .tickets button:has-text("Aceptar")');
  const n = await accept.count();
  s.check(n >= 3, 'no hay botones de aceptar');
  for (let i = 0; i < Math.min(n, 4); i++) {
    const b = page.locator('.basepanel .tickets button:has-text("Aceptar"):not([disabled])').first();
    if (!(await b.count())) break;
    await b.click(); await page.waitForTimeout(120);
  }
  const saved = await s.saved();
  const story = (saved.profile as any).story;
  s.check(!!story, 'no se guarda profile.story');
  s.check((story?.accepted?.length ?? 0) <= 3, 'más de 3 aceptados');
  await noSideScroll(s, 'mesa con tickets aceptados'); await s.shot('tickets-aceptados');
  const drop = page.locator('.basepanel .tickets button:has-text("Dejar")').first();
  if (await drop.count()) { const before = (await s.saved()).profile as any; await drop.click(); await page.waitForTimeout(150);
    const after = ((await s.saved()).profile as any).story;
    s.check((after?.accepted?.length ?? 0) <= (before.story?.accepted?.length ?? 0), 'dejar un ticket no lo quita'); }
}

// --- Líneas de la historia ---
const seenOf = async (s: Session) => ((await s.saved()).profile as any).story?.seen ?? [];

/** Perfil nuevo: la primera viñeta es Marga y «Vale» la cierra y la da por vista. */
export const introSave = (): SaveData => ({ ...emptySave(), updatedAt: 1 });
export async function intro(s: Session) {
  const { page } = s;
  await s.press('.enterbase');
  await page.waitForSelector('.base .vignette');
  await noSideScroll(s, 'viñeta de la base'); await s.shot('charla-base');
  const text = await page.locator('.base .vignette').innerText();
  s.check(text.includes('Marga') && text.includes('alerta'), `la primera viñeta no es la de Marga: ${text}`);
  const box = await page.locator('.base .vignette').boundingBox(), view = page.viewportSize()!;
  s.check(!!box && box.x >= 0 && box.x + box.width <= view.width, 'la viñeta se sale de la pantalla');
  await s.press('.base .vignette button');
  s.check((await page.locator('.base .vignette').count()) === 0, 'la viñeta no se cierra');
  await wait(200);
  s.check((await seenOf(s)).includes('a-marga-1'), 'no se guarda la viñeta como vista');
}

/** Tras un KERNEL PANIC la base abre con la línea de las 3:00, una sola vez por muerte. */
export const wakeSave = (): SaveData => {
  const s = emptySave();
  s.profile.last = 'dead'; s.profile.nights = 1;
  (s.profile as any).story = { accepted: [], done: [], seen: ['a-marga-1'] };
  s.updatedAt = 1; return s;
};
export async function wake(s: Session) {
  const { page } = s;
  await s.press('.enterbase');
  await page.waitForSelector('.base .vignette');
  await s.shot('charla-despertar');
  await s.press('.base .vignette button');
  await wait(200);
  const story = ((await s.saved()).profile as any).story;
  s.check(story?.wake === 1, `no se anota el despertar: ${JSON.stringify(story)}`);
  await s.press('.base .basehead button:has-text("Menú")');
  await page.waitForSelector('.enterbase');
  await s.press('.enterbase');
  await page.waitForSelector('.base');
  s.check((await page.locator('.base .vignette').count()) === 0, 'la línea de las 3:00 sale dos veces en la misma muerte');
}

/** Al bajar al piso 2 del acto 1, Marga avisa en un chat corto que se quita solo y no tapa el juego. */
export async function floorChat(s: Session) {
  const { page } = s;
  await routes.descend(s);
  await page.waitForSelector('.guardchat', { timeout: 12000 });
  s.check(!(await page.locator('.floorcard').count()), 'el chat sale encima del cartel del piso');
  await wait(500); await s.shot('charla-piso');
  const text = await page.locator('.guardchat').innerText();
  s.check(text.includes('Marga') && text.includes('ventiladores'), `el chat del piso 2 no es el de Marga: ${text}`);
  const box = await page.locator('.guardchat').boundingBox(), view = page.viewportSize()!;
  s.check(!!box && box.x >= 0 && box.x + box.width <= view.width && box.y + box.height <= view.height, 'el chat se sale de la pantalla');
  s.check((await seenOf(s)).includes('f-marga-1-2'), 'no se anota el chat como visto');
  await page.waitForFunction(() => !document.querySelector('.guardchat'), undefined, { timeout: 6000 });
}

/** Con el Orquestador vencido, la base cuenta la revelación y la mesa deja cerrar el INC-0000. */
export const endSave = (): SaveData => {
  const s = emptySave();
  s.profile.acts = { 1: { deepest: 4, wins: 1 }, 2: { deepest: 4, wins: 1 } } as never;
  s.profile.nights = 9;
  const lines = ['a-marga-1', 'a-nacho-1', 'a-aurelio-1', 'a-marga-2', 'a-pablo-1', 'a-alerta-1', 'a-aurelio-3', 'a-aurelio-2', 'a-marga-3'];
  (s.profile as any).story = { accepted: [], done: ['INC-0001', 'INC-0002', 'INC-0003', 'INC-0030', 'INC-0032', 'INC-0031'], seen: lines };
  s.updatedAt = 1; return s;
};
export async function end(s: Session) {
  const { page } = s;
  await s.press('.enterbase');
  await page.waitForSelector('.base .vignette');
  await noSideScroll(s, 'revelación'); await s.shot('charla-revelacion');
  const text = await page.locator('.base .vignette').innerText();
  s.check(text.includes('INC-0000') && text.includes('La alerta'), `la primera línea de la revelación no es la de La alerta: ${text}`);
  await s.press('.base .vignette button');
  await s.press(DESK);
  await page.waitForSelector('.basepanel .tickets');
  const closeBtn = page.locator('.basepanel .tickets .ticket:has-text("INC-0000") button:has-text("Aceptar")');
  s.check((await closeBtn.count()) === 1, 'el INC-0000 no aparece en la mesa');
  await closeBtn.click(); await page.waitForTimeout(250);
  await page.locator('.basepanel .tickets').scrollIntoViewIfNeeded();
  const story = ((await s.saved()).profile as any).story;
  s.check(story.accepted.includes('INC-0000') || story.done.includes('INC-0000'), 'no se acepta el INC-0000');
}
