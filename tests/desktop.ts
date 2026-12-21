/**
 * Comprueba el envoltorio de escritorio de verdad (Electron, con pantalla virtual): la partida se guarda como
 * archivo en la carpeta del usuario, sobrevive a reiniciar y no hay cuentas.
 * Uso: npm run build:desktop && cd desktop && npm i && cd .. && xvfb-run -a npx tsx tests/desktop.ts
 */
import { _electron as electron } from 'playwright-core';
import { mkdtempSync, existsSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const data = mkdtempSync(path.join(tmpdir(), 'sd-desktop-'));
let fails = 0, total = 0;
const check = (ok: boolean, msg: string) => { total++; if (!ok) { fails++; console.log('✗', msg); } };
const launch = () => electron.launch({ executablePath: path.join(root, 'desktop/node_modules/electron/dist/electron'), args: ['--no-sandbox', `--user-data-dir=${data}`, path.join(root, 'desktop')] });
const file = path.join(data, 'saves', 'saves.json');

const first = await launch();
let page = await first.firstWindow();
await page.waitForSelector('button');
check(await page.evaluate(() => !!(window as any).sdDesktop), 'no existe el puente sdDesktop');
check(await page.evaluate(() => !document.body.innerText.includes('Entrar') && !document.body.innerText.includes('Crear cuenta')), 'se ven las cuentas');
await page.screenshot({ path: path.join(root, 'tests/browser/shots/escritorio-menu.png') });
// Empezar una partida guarda al momento: tarjeta de clase del menú.
await page.locator('.badge').first().click();
await page.waitForSelector('.board:not(.baseboard)', { timeout: 8000 });
await new Promise(r => setTimeout(r, 800));
await page.screenshot({ path: path.join(root, 'tests/browser/shots/escritorio-base.png') });
await first.close();

check(existsSync(file), 'no se creó saves.json');
const saved = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
check('sd-save:~guest' in saved, `falta sd-save:~guest (${Object.keys(saved)})`);
check(!existsSync(file + '.tmp'), 'quedó un .tmp');

const second = await launch();
page = await second.firstWindow();
await page.waitForSelector('button');
const keys = await page.evaluate(() => Object.keys((window as any).sdDesktop.files));
check(keys.includes('sd-save:~guest'), 'la partida no se recupera al reiniciar');
const inLocal = await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('sd-save')));
check(inLocal.length === 0, `la partida también está en localStorage (${inLocal})`);
// Los logros ya conseguidos están en la partida, el puente de Steam existe y no lanza sin Steam.
check(await page.evaluate(() => typeof (window as any).sdDesktop.unlock === 'function'), 'no existe sdDesktop.unlock');
check(await page.evaluate(() => { try { (window as any).sdDesktop.unlock('primera_guardia'); return true; } catch { return false; } }), 'unlock lanza sin Steam');
const achieved = JSON.parse(await page.evaluate(() => (window as any).sdDesktop.files['sd-save:~guest'])).profile.achievements;
check(Array.isArray(achieved) && achieved.includes('primera_guardia'), `la partida no guarda el logro (${achieved})`);
await second.close();

rmSync(data, { recursive: true, force: true });
console.log(`${total} comprobaciones, ${fails} fallos`);
process.exit(fails ? 1 : 0);
