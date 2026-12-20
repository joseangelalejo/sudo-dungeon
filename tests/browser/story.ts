import { emptySave, type SaveData } from '../../src/engine/save';
import { sysadmin } from '../../src/themes/sysadmin';
import { noSideScroll, type Session } from './lib';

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
