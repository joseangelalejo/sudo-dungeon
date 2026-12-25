/** Elegir acto en la base. Hay dos actos; con `VITE_ACT2=0` no debe verse nada del acto 2. */
import { emptySave, type SaveData } from '../../src/engine/save';
import { SERVER } from './act';
import { inside, noSideScroll, wait, type Session } from './lib';

/** Una guardia nueva, con el acto 1 ya vencido o sin vencer. */
const save = (wins: number) => (): SaveData => ({ ...emptySave(), updatedAt: 1, profile: { loadout: {}, acts: { '1': { deepest: 4, wins } } } });
export const beatenSave = save(1);
export const shutSave = save(0);

async function server(s: Session) {
  await s.press('.enterbase');
  await s.page.waitForSelector('.base');
  await s.press(SERVER);
  await s.page.waitForSelector('.basepanel');
}

/** Como se publica: aunque el acto 1 esté vencido, no hay selector ni se nombra el acto 2. */
export async function hidden(s: Session) {
  await server(s);
  s.check(!(await s.page.locator('.actpick').count()), 'hay selector de acto');
  const text = await s.page.locator('.basepanel').innerText();
  s.check(!/nube|acto 2/i.test(text), 'se nombra el acto 2');
  await s.shot('actos-ocultos');
}

export async function shut(s: Session) {
  await server(s);
  s.check((await s.page.locator('.actpick button').count()) === 5, 'no salen los cinco actos');
  s.check(await s.page.locator('.actpick button').nth(1).isDisabled(), 'el acto 2 no está cerrado');
  s.check(await s.page.locator('.actpick button').nth(2).isDisabled(), 'el acto 3 no está cerrado');
  s.check(await s.page.locator('.actpick button').nth(3).isDisabled(), 'el acto 4 no está cerrado');
  s.check(await s.page.locator('.actpick button').nth(4).isDisabled(), 'el acto 5 no está cerrado');
  s.check((await s.page.locator('.basepanel').innerText()).includes('El acto 2 se abre al vencer a El Legacy'), 'no dice cómo se abre');
  await noSideScroll(s, 'servidor con el acto 2 cerrado'); await s.shot('actos-cerrado');
}

export async function choose(s: Session) {
  const { page } = s, pick = (n: number) => page.locator('.actpick button').nth(n);
  await server(s);
  s.check((await pick(1).getAttribute('aria-pressed')) === 'true', 'no viene marcado el último acto abierto');
  await s.press('.actpick button:nth-child(1)');
  s.check((await pick(0).getAttribute('aria-pressed')) === 'true', 'no se puede volver al acto 1');
  s.check((await page.locator('.basepanel .enter').innerText()).includes('Entrar al servidor'), 'el botón no cambia al elegir el acto 1');
  await s.press('.actpick button:nth-child(2)');
  await page.locator('.basepanel .enter').scrollIntoViewIfNeeded();
  await inside(s, ['.basepanel .enter'], 'botón de bajar');
  await noSideScroll(s, 'servidor con dos actos'); await s.shot('actos-elegir');
  await s.press('.basepanel .enter');
  for (const n of [1, 2]) {
    await page.waitForSelector('.patch');
    await wait(900);
    await s.shot(`actos-parche-${n}`);
    await s.press('.patch');
    await wait(300);
  }
  await wait(600);
  s.check(!(await page.locator('.patch').count()), 'se pide más de 2 parches');
  const run = (await s.saved()).actRun;
  s.check(run?.act === 2 && run.player.patches?.length === 2 && !run.picks, 'no se ha guardado el intento del acto 2 con sus 2 parches');
  await s.shot('actos-dentro');
}
