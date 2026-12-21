import { Game } from '../../src/engine/game';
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

/** Una guardia a punto de cerrar la oleada 2: tras elegir parche y el reposo debe arrancar la 3 (cambio de nivel) sin quedarse parada. */
export const changeSave = (): SaveData => {
  const g = Game.create(sysadmin, sysadmin.classes[0].id, 7, undefined, undefined, true);
  g.s.offer = null; delete g.s.picks;
  Object.assign(g.s.arena!, { n: 2, phase: 'fight', todo: 0, cleared: 1 });
  g.s.enemies = [];
  const s = emptySave(); s.updatedAt = 1; s.waveRun = g.s;
  return s;
};
export async function change(s: Session) {
  const { page } = s;
  await page.waitForSelector('.waves');
  await page.locator('button.primary', { hasText: 'Continuar la Guardia' }).click();
  await page.waitForSelector('canvas');
  await page.waitForSelector('button.patch', { timeout: 8000 });
  await wait(700);
  await page.locator('button.patch').first().click();
  await wait(1500);
  await s.shot('oleadas-cambio-reposo');
  const rest = await page.evaluate(() => document.body.innerText.match(/oleada\s*\d+/i)?.[0] ?? '');
  await wait(14000);
  await s.shot('oleadas-cambio-oleada');
  const body = await page.locator('body').innerText();
  s.check(/oleada\s*3/i.test(body), `la oleada 3 no ha empezado tras el reposo (HUD: ${rest} → ${body.match(/oleada\s*\d+/i)?.[0] ?? 'nada'})`);
  const saved = await page.evaluate(() => JSON.stringify(Object.keys(localStorage)));
  s.check(!!saved, 'sin guardado');
}

/** La oleada 5 trae al jefe: su aviso no puede romper el dibujo. */
export const bossSave = (): SaveData => {
  const g = Game.create(sysadmin, sysadmin.classes[0].id, 7, undefined, undefined, true);
  g.s.offer = null; delete g.s.picks;
  Object.assign(g.s.arena!, { n: 4, phase: 'rest', t: 1, todo: 0, cleared: 4 });
  g.s.enemies = [];
  const s = emptySave(); s.updatedAt = 1; s.waveRun = g.s;
  return s;
};
export async function boss(s: Session) {
  const { page } = s;
  await page.waitForSelector('.waves');
  await page.locator('button.primary', { hasText: 'Continuar la Guardia' }).click();
  await page.waitForSelector('canvas');
  await wait(3500);
  await s.shot('oleadas-jefe');
  const body = await page.locator('body').innerText();
  s.check(/oleada\s*5/i.test(body), `la oleada del jefe no ha empezado (${body.match(/oleada\s*\d+/i)?.[0] ?? 'nada'})`);
}

/** Una oleada concreta, en el nivel que le toca: cada tipo de bicho y cada jefe tiene que poder dibujarse. */
export const tierSave = (n: number) => (): SaveData => {
  const g = Game.create(sysadmin, sysadmin.classes[0].id, 11, undefined, undefined, true);
  g.s.offer = null; delete g.s.picks;
  Object.assign(g.s.arena!, { n, phase: 'rest', t: 0.5, todo: 0, cleared: n });
  Object.assign(g.s.player, { hp: 9999, maxHp: 9999 });
  g.s.enemies = [];
  const s = emptySave(); s.updatedAt = 1; s.waveRun = g.s;
  return s;
};
export const tier = (n: number) => async (s: Session) => {
  const { page } = s;
  await page.waitForSelector('.waves');
  await page.locator('button.primary', { hasText: 'Continuar la Guardia' }).click();
  await page.waitForSelector('canvas');
  await wait(9000);
  await s.shot(`oleadas-n${n + 1}`);
  const body = await page.locator('body').innerText();
  s.check(new RegExp(`oleada\\s*${n + 1}\\b`, 'i').test(body), `la oleada ${n + 1} no ha empezado (${body.match(/oleada\s*\d+/i)?.[0] ?? 'nada'})`);
};

/** Jugar de verdad varias oleadas seguidas (con un personaje que aguanta y pega fuerte): el reparto de parches y los reposos no pueden detenerse. */
export const playSave = (): SaveData => {
  const g = Game.create(sysadmin, sysadmin.classes[0].id, 13, undefined, undefined, true);
  g.s.offer = null; delete g.s.picks;
  Object.assign(g.s.arena!, { n: 0, phase: 'rest', t: 1 });
  Object.assign(g.s.player, { hp: 99999, maxHp: 99999, atk: 400 });
  const s = emptySave(); s.updatedAt = 1; s.waveRun = g.s;
  return s;
};
export async function play(s: Session) {
  const { page } = s;
  await page.waitForSelector('.waves');
  await page.locator('button.primary', { hasText: 'Continuar la Guardia' }).click();
  await page.waitForSelector('canvas');
  const box = (await page.locator('canvas').first().boundingBox())!;
  const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  let top = 0, last = Date.now(), lastWave = 0, still = 0;
  await page.mouse.move(cx + 60, cy); await page.mouse.down();
  for (let t = 0; t < 400; t++) {
    if (await page.locator('button.patch').count()) { await wait(700); await page.locator('button.patch').first().click().catch(() => {}); await page.mouse.move(cx + 60, cy); await page.mouse.down(); }
    const a = t / 3; await page.mouse.move(cx + Math.cos(a) * 120, cy + Math.sin(a) * 90);
    const m = (await page.locator('body').innerText()).match(/oleada\s*(\d+)/i);
    const n = m ? Number(m[1]) : 0;
    if (n > top) { top = n; last = Date.now(); }
    if (n === 0 && !(await page.locator('canvas').first().count())) break;
    if (Date.now() - last > 70000) { still = 1; break; }
    await wait(250);
  }
  await page.mouse.up();
  await s.shot('oleadas-juego');
  const body = await page.locator('body').innerText();
  s.check(!still, `la guardia se ha quedado parada en la oleada ${top} (HUD: ${body.match(/oleada[^\n]*/i)?.[0] ?? '?'}; ${body.match(/quedan \d+/i)?.[0] ?? ''})`);
  s.check(top >= 3, `solo ha llegado a la oleada ${top}`);
}
