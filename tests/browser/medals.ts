import { emptySave, type SaveData } from '../../src/engine/save';
import { achievedOf } from '../../src/engine/achievements';
import { type Session } from './lib';

/** Un perfil con 100 bichos eliminados (y nada más): el panel del menú los cuenta y el resto sigue pendiente. */
export const panelSave = (): SaveData => { const s = emptySave(); s.updatedAt = 1; s.meta.kills = 120; s.meta.runs = 2; s.profile.achievements = ['kills_100']; return s; };

export async function panel(s: Session) {
  const { page } = s;
  await page.waitForSelector('.medals');
  const head = await page.locator('.medals h2').innerText();
  s.check(/^Logros 1\/\d+/.test(head), `el panel no cuenta uno (${head})`);
  s.check((await page.locator('.medals li.got').count()) === 1, 'no marca el logro conseguido');
  const text = await page.locator('.medals').innerText();
  s.check(text.includes('Limpieza de logs'), 'falta el logro conseguido');
  s.check(!text.includes('El Legacy no se apaga solo') && text.includes('???'), 'el logro secreto se ve antes de tiempo');
  await page.locator('.medals').scrollIntoViewIfNeeded();
  await s.shot('logros-panel');
}

/** Empezar la primera partida da «Turno de noche»: sale el cartel y queda guardado. */
export async function toast(s: Session) {
  const { page } = s;
  await page.locator('.badge').first().click();
  await page.waitForSelector('.medal', { timeout: 6000 });
  const text = await page.locator('.medal').innerText();
  s.check(text.includes('Turno de noche'), `el cartel no nombra el logro (${text})`);
  await new Promise(r => setTimeout(r, 600));
  await s.shot('logros-cartel');
  const box = await page.locator('.medal').boundingBox();
  s.check(!!box && box.x >= 0 && box.x + box.width <= s.device.width, 'el cartel se sale de la pantalla');
  const saved = await s.saved();
  s.check(achievedOf(saved.profile).includes('primera_guardia'), 'el logro no se guardó');
  await page.waitForSelector('.medal', { state: 'detached', timeout: 6000 });
}
