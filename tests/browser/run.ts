/**
 * Pruebas en navegador en PC, tablet y móvil simulados: npm run e2e
 * Para una parte: npm run e2e -- minimapa movil. Capturas en tests/browser/shots/.
 */
import { basics } from './basics';
import { checkCount, DEVICES, failures, launch, serve, SHOTS, withPage, type Session } from './lib';
import { corner, cornerSave, full, fullSave, middle, middleSave, minimap, minimapSave } from './minimap';
import type { SaveData } from '../../src/engine/save';

const SCENARIOS: { id: string; save?: () => SaveData; run: (s: Session) => Promise<void> }[] = [
  { id: 'basico', run: basics },
  { id: 'minimapa', save: minimapSave, run: minimap },
  { id: 'minimapa-esquina', save: cornerSave, run: corner },
  { id: 'minimapa-libre', save: middleSave, run: middle },
  { id: 'minimapa-completo', save: fullSave, run: full },
];

const wanted = process.argv.slice(2);
const ids = (list: { id: string }[]) => list.filter(x => wanted.includes(x.id)).map(x => x.id);
const scenarios = ids(SCENARIOS), devices = ids(DEVICES);
const unknown = wanted.filter(w => !scenarios.includes(w) && !devices.includes(w));
if (unknown.length) throw new Error(`No existe: ${unknown.join(', ')}. Opciones: ${[...SCENARIOS, ...DEVICES].map(x => x.id).join(' ')}`);

const stop = await serve();
try {
  const browser = await launch();
  for (const device of DEVICES.filter(d => !devices.length || devices.includes(d.id))) {
    const before = failures.length;
    for (const s of SCENARIOS.filter(x => !scenarios.length || scenarios.includes(x.id))) await withPage(browser, device, s.id, s.save?.() ?? null, s.run);
    console.log(`${failures.length === before ? '✓' : '✗'} ${device.name}`);
  }
  await browser.close();
} finally { stop(); }
console.log(`\n${checkCount()} comprobaciones, ${failures.length} fallos. Capturas en ${SHOTS}/`);
for (const f of failures) console.log(`  - ${f}`);
process.exitCode = failures.length ? 1 : 0;
