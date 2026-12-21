import { emptySave, waveRunOf, type SaveData } from '../../src/engine/save';
import { sysadmin } from '../../src/themes/sysadmin';
import { noSideScroll, wait, type Session } from './lib';

export const menuSave = (): SaveData => { const s = emptySave(); s.updatedAt = 1; s.profile.waves = { best: 12, runs: 3 }; return s; };

/** La tarjeta del menú, la partida y que se guarda aparte y se puede continuar. */
export async function run(s: Session) {
  const { page } = s;
  await page.waitForSelector('.waves');
  const card = await page.locator('.waves').innerText();
  s.check(card.includes('Guardia 24/7') && card.includes('12'), `la tarjeta no enseña la mejor marca (${card})`);
  await noSideScroll(s, 'menú con Guardia 24/7');
  await page.locator('.waves').scrollIntoViewIfNeeded();
  await s.shot('oleadas-menu');
  await page.locator('.waves .wavebtn').first().click();
  await page.waitForSelector('canvas');
  // Al empezar se ofrecen parches: se elige el primero.
  await page.waitForSelector('button.patch', { timeout: 5000 });
  await page.locator('button.patch').first().click();
  await wait(1200);
  await s.shot('oleadas-reposo');
  // Tras el reposo inicial empieza la oleada 1.
  await wait(5500);
  const body = await page.locator('body').innerText();
  s.check(/oleada\s*1/i.test(body), 'el HUD no dice la oleada');
  s.check(!/piso\s+\d+\s*\/\s*\d+/i.test(body), 'el HUD sigue hablando de pisos');
  s.check((await page.locator('.stairsbtn:visible, .stairs:visible').count()) === 0, 'sale el botón de bajar de piso');
  await s.shot('oleadas-combate');
  await noSideScroll(s, 'Guardia 24/7 en juego');
  // Se guarda en su propio hueco.
  await wait(1500);
  await page.keyboard.press('Escape');
  await wait(300);
  const saved = await s.saved();
  s.check(!!saved && !!waveRunOf(saved, sysadmin), 'la guardia no está en su hueco de guardado');
  s.check(!saved?.run, 'la guardia ha pisado la partida clásica');
}

/** Sin moverse, la guardia acaba: informe con la oleada, sin esquirlas y con botón para repetir. */
export async function death(s: Session) {
  const { page } = s;
  await page.locator('.waves .wavebtn').first().click();
  await page.waitForSelector('button.patch', { timeout: 5000 });
  await page.locator('button.patch').first().click();
  await page.waitForSelector('.overlay pre', { timeout: 120000 });
  const text = await page.locator('.overlay').innerText();
  s.check(/oleada/i.test(text), `el informe no nombra la oleada (${text})`);
  s.check(!/guardados: \+/.test(text), 'el informe de la guardia cuenta esquirlas');
  s.check(/Reiniciar/.test(text), 'falta repetir');
  await s.shot('oleadas-caida');
  const saved = await s.saved();
  s.check((saved?.profile.waves?.runs ?? 0) >= 4, 'no cuenta la partida terminada');
  s.check(!saved?.waveRun, 'queda guardado un intento muerto');
}
