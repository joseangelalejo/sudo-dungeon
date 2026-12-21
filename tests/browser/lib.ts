/**
 * Herramientas de las pruebas en navegador. No forman parte del juego: no se importan desde src y no
 * necesitan ganchos dentro de él. Una situación se prepara escribiendo una partida guardada, creada con
 * el motor, y el resultado se lee de lo que el propio juego guarda.
 */
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { chromium, type Browser, type Page } from 'playwright-core';
import type { SaveData } from '../../src/engine/save';

export const SHOTS = 'tests/browser/shots';
const PORT = Number(process.env.E2E_PORT) || 4317;
export const URL_ = process.env.E2E_URL ?? `http://localhost:${PORT}/`;
const SAVE_KEY = 'sd-save:~guest';

export interface Device { id: string; name: string; width: number; height: number; touch: boolean }
export const DEVICES: Device[] = [
  { id: 'pc', name: 'PC 1280×720', width: 1280, height: 720, touch: false },
  { id: 'itch', name: 'Marco de itch 1000×760', width: 1000, height: 760, touch: false },
  { id: 'tablet-h', name: 'Tablet apaisada 1180×820', width: 1180, height: 820, touch: true },
  { id: 'tablet-v', name: 'Tablet vertical 820×1180', width: 820, height: 1180, touch: true },
  { id: 'movil', name: 'Móvil 390×844', width: 390, height: 844, touch: true },
  { id: 'movil-320', name: 'Móvil 320×568', width: 320, height: 568, touch: true },
  { id: 'movil-h', name: 'Móvil apaisado 844×390', width: 844, height: 390, touch: true },
];

/** Sirve la compilación con la API sobre Postgres en memoria. Con E2E_URL se prueba otra dirección. */
export async function serve(): Promise<() => void> {
  if (process.env.E2E_URL) return () => {};
  const child = spawn(process.execPath, ['--import', 'tsx', 'tests/dev-api.ts'], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
  for (let i = 0; i < 100; i++) {
    if (child.exitCode !== null) break;
    if (await fetch(URL_).then(r => r.ok, () => false)) return () => void child.kill();
    await new Promise(r => setTimeout(r, 100));
  }
  child.kill();
  throw new Error(`El servidor de pruebas no arranca en ${URL_}`);
}
/** Usa el Chrome ya instalado (o el que diga CHROME_PATH); las pruebas no descargan ningún navegador. */
export const launch = (): Promise<Browser> =>
  chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' });

export const failures: string[] = [];
let checks = 0;
export const checkCount = () => checks;

export interface Session {
  page: Page; device: Device;
  check: (ok: boolean, what: string) => void;
  shot: (name: string) => Promise<void>;
  /** Lo último que el juego ha guardado. */
  saved: () => Promise<SaveData>;
  /** Toca o hace clic en un elemento, según el aparato. */
  press: (selector: string) => Promise<void>;
}

export async function withPage(browser: Browser, device: Device, scenario: string, save: SaveData | null, fn: (s: Session) => Promise<void>) {
  const context = await browser.newContext({ viewport: { width: device.width, height: device.height }, hasTouch: device.touch, isMobile: device.touch, deviceScaleFactor: 1 });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  const where = `${scenario} · ${device.name}`;
  const check = (ok: boolean, what: string) => { checks++; if (!ok) failures.push(`${where}: ${what}`); };
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.stack ?? e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('dialog', d => void d.accept());
  if (save) await context.addInitScript(([key, value]) => {
    // Solo la primera vez: al recargar manda lo que haya guardado el juego.
    if (!sessionStorage.getItem('e2e')) { sessionStorage.setItem('e2e', '1'); localStorage.setItem(key, value); }
  }, [SAVE_KEY, JSON.stringify(save)] as const);
  mkdirSync(SHOTS, { recursive: true });
  try {
    await page.goto(URL_);
    await page.waitForSelector('.menu');
    await fn({
      page, device, check,
      shot: async name => void (await page.screenshot({ path: `${SHOTS}/${device.id}-${name}.png` })),
      saved: async () => JSON.parse((await page.evaluate(key => localStorage.getItem(key), SAVE_KEY)) ?? 'null'),
      press: selector => (device.touch ? page.locator(selector).first().tap() : page.locator(selector).first().click()),
    });
  } catch (e) {
    failures.push(`${where}: ${(e as Error).message.split('\n')[0]}`);
    await page.screenshot({ path: `${SHOTS}/${device.id}-${scenario}-error.png` }).catch(() => {});
  }
  check(!errors.length, `errores en la consola: ${errors.join(' | ')}`);
  await context.close();
}

/** La página no se desplaza a lo ancho. */
export async function noSideScroll(s: Session, screen: string) {
  s.check(await s.page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${screen}: se desplaza a lo ancho`);
}
/** Cada elemento se ve entero dentro de la ventana. */
export async function inside(s: Session, selectors: string[], screen: string) {
  for (const selector of selectors) {
    const box = await s.page.locator(selector).first().boundingBox();
    s.check(!!box && box.x >= -0.5 && box.y >= -0.5 && box.x + box.width <= s.device.width + 0.5 && box.y + box.height <= s.device.height + 0.5,
      `${screen}: ${selector} se sale o no se ve (${box ? [box.x, box.y, box.width, box.height].map(Math.round).join(',') : 'sin caja'})`);
  }
}
/** Con teclado, el panel lateral cabe entero también cuando aparece un botón de más. */
export async function sidePanelFits(s: Session, screen: string) {
  if (!s.device.touch) await inside(s, ['.game aside .hatch', '.game aside .row button:last-child'], screen);
}
export const wait = (ms: number) => new Promise(r => setTimeout(r, ms));
