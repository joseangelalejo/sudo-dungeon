/**
 * Capturas para la tienda: carga estados de partida guardados por `DUMP=carpeta` del bot de equilibrio
 * y los fotografía a 1920×1080. Uso: STATES=/tmp/states OUT=/tmp/store npx tsx tests/store-shots.ts
 */
import { readFileSync, mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { emptySave } from '../src/engine/save';
import { slotOf } from '../src/engine/slots';
import type { GameState } from '../src/engine/types';
import { serve, launch, URL_, wait } from './browser/lib';

const STATES = process.env.STATES ?? '/tmp/states', OUT = process.env.OUT ?? '/tmp/store';
const PICKS = (process.env.PICKS ?? 'clasico-sysadmin-3-accion,clasico-pentester-5-jefe,1-devops-2-accion,1-sysadmin-4-jefe,2-pentester-3-accion,2-devops-4-jefe,oleadas-sysadmin-3-accion,oleadas-devops-5-jefe').split(',');
mkdirSync(OUT, { recursive: true });
const stop = await serve();
const browser = await launch();
for (const pick of ['menu', ...PICKS]) {
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const save = emptySave(); save.updatedAt = 1;
  save.profile.achievements = ['primera_guardia','piso_3','piso_5','primera_victoria','kills_100','kills_1000','partidas_10','partidas_50','mejoras_5','nube','nube_victoria','tickets_5','tickets_10','inc_0000','oleada_10','oleada_25'];
  save.profile.acts = { '1': { deepest: 5, wins: 1 } } as never;
  if (pick !== 'menu') {
    const s = JSON.parse(readFileSync(`${STATES}/${pick}.json`, 'utf8')) as GameState;
    (save as unknown as Record<string, unknown>)[slotOf(s)] = s;
  }
  await context.addInitScript(([k, v]) => { if (!sessionStorage.getItem('e2e')) { sessionStorage.setItem('e2e', '1'); localStorage.setItem(k, v); } }, ['sd-save:~guest', JSON.stringify(save)] as const);
  await page.goto(URL_); await page.waitForSelector('.menu');
  if (pick !== 'menu') {
    await page.locator('.menu button', { hasText: 'Continuar' }).first().click();
    await page.waitForSelector('canvas'); await wait(700);
  }
  await page.screenshot({ path: `${OUT}/${pick}.png` });
  await context.close();
}
await browser.close(); stop();
