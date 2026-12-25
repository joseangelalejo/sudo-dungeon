/**
 * Pruebas en navegador en PC, tablet y móvil simulados: npm run e2e (como se publica, con el acto 1)
 * y npm run e2e:sin-acto (compilado sin él). Con VITE_ROUTES=0, compilado sin salas, y con VITE_ACT2=0, sin el acto 2.
 * Para una parte: npm run e2e -- minimapa movil. Capturas en tests/browser/shots/.
 */
import * as act from './act';
import * as story from './story';
import * as pad from './pad';
import * as medals from './medals';
import * as waves from './waves';
import * as acts from './acts';
import * as soc from './soc';
import * as heat from './borde';
import * as casa from './casa';
import * as cloud from './cloud';
import * as music from './music';
import * as routes from './routes';
import * as stairs from './stairs';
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
const WITH_ACT: typeof SCENARIOS = [
  { id: 'escalera-cerca', save: stairs.nearSave, run: stairs.near },
  { id: 'escalera-encima', save: stairs.onSave, run: stairs.on },
  { id: 'pista-tienda-cerca', save: stairs.shopNearSave, run: stairs.shopNear },
  { id: 'pista-tienda', save: stairs.shopSave, run: stairs.shop },
  { id: 'pista-cofre', save: stairs.chestSave, run: stairs.chest },
  { id: 'pista-objeto', save: stairs.itemSave, run: stairs.item },
  { id: 'pista-base', run: stairs.base },
  { id: 'acto-nuevo', run: act.newRun },
  { id: 'acto-nube', run: act.cloud },
  ...[1, 2, 3, 4].map(n => ({ id: `acto-piso${n}`, save: act.floorSave(n), run: act.floorRun(n) })),
  { id: 'acto-zombi', save: act.zombieSave, run: act.showcase('zombi', 6, 400) },
  { id: 'acto-cinta', save: act.tapeSave, run: act.showcase('cinta', 8, 220) },
  { id: 'acto-fuga', save: act.leakSave, run: act.showcase('fuga', 8, 220) },
  { id: 'acto-cable', save: act.cableSave, run: act.showcase('cable', 8, 220) },
  ...Object.entries(act.BOSS_MOVES).map(([name, save]) => ({ id: `jefe-${name}`, save, run: act.bossMove(name) })),
  { id: 'jefe-fase', save: act.phaseSave, run: act.bossPhase },
  { id: 'jefe-apagado', save: act.endSave, run: act.bossEnd },
  { id: 'acto-dos', save: act.bothSave, run: act.both },
  { id: 'logros-panel', save: medals.panelSave, run: medals.panel },
  { id: 'logros-cartel', run: medals.toast },
  { id: 'oleadas', save: waves.menuSave, run: waves.run },
  { id: 'oleadas-caida', save: waves.menuSave, run: waves.death },
  { id: 'oleadas-cambio', save: waves.changeSave, run: waves.change },
  { id: 'oleadas-jefe', save: waves.bossSave, run: waves.boss },
  { id: 'oleadas-juego', save: waves.playSave, run: waves.play },
  ...[2, 5, 7, 9, 14, 24].map(n => ({ id: `oleadas-n${n + 1}`, save: waves.tierSave(n), run: waves.tier(n) })),
  { id: 'mando-menu', save: pad.menuSave, run: pad.menu },
  { id: 'mando-juego', save: pad.playSave, run: pad.play },
  { id: 'mando-volumen', save: pad.playSave, run: pad.sliders },
  ...(process.env.VITE_STORY === '0' ? [] : [
    { id: 'tickets-mesa', save: story.deskSave, run: story.desk },
    { id: 'charla-base', save: story.introSave, run: story.intro },
    { id: 'charla-despertar', save: story.wakeSave, run: story.wake },
    { id: 'charla-piso', save: routes.stairsSave, run: story.floorChat },
    { id: 'charla-revelacion', save: story.endSave, run: story.end },
  ]),
  { id: 'acto-desconocido', save: act.unknownSave, run: act.unknown },
  { id: 'rutas-carteles', save: routes.signsSave, run: routes.signs },
  { id: 'rutas-cerrando', save: routes.closingSave, run: routes.closing },
  { id: 'rutas-cerrada', save: routes.shutSave, run: routes.shut },
  { id: 'rutas-tienda', save: routes.shopSave, run: routes.shopRoom },
  { id: 'rutas-bajar', save: routes.stairsSave, run: routes.descend },
  { id: 'salas-incidente', save: routes.incidentSave, run: routes.incident },
  { id: 'salas-resuelto', save: routes.resolvedSave, run: routes.resolved },
  { id: 'salas-cafe-cerca', save: routes.coffeeNearSave, run: routes.coffeeNear },
  { id: 'salas-cafe', save: routes.coffeeSave, run: routes.coffeeDrink },
  { id: 'salas-cafe-leer', save: routes.coffeeSave, run: routes.coffeeRead },
  { id: 'salas-terminal-cerca', save: routes.terminalNearSave, run: routes.terminalNear },
  ...(Object.keys(routes.terminalSaves) as (keyof typeof routes.terminalSaves)[]).map(id => ({ id: `salas-terminal-${id}`, save: routes.terminalSaves[id], run: routes.terminalRun(id) })),
  { id: 'salas-terminal-mala', save: routes.terminalBadSave, run: routes.terminalBad },
  { id: 'musica-menu', run: music.menu },
  { id: 'musica-combate', save: act.zombieSave, run: music.combat },
  { id: 'musica-jefe', save: act.phaseSave, run: music.boss },
  { id: 'musica-final', save: act.endSave, run: music.ending },
];
// La compilación decide qué hay que comprobar: la misma variable activa el acto en el juego.
SCENARIOS.push(...(process.env.VITE_ACT1 === '0' ? [{ id: 'sin-acto', save: act.disabledSave, run: act.disabled }] : [...WITH_ACT,
  ...(process.env.VITE_ACT2 !== '0'
    ? [{ id: 'actos-cerrado', save: acts.shutSave, run: acts.shut }, { id: 'actos-elegir', save: acts.beatenSave, run: acts.choose },
      ...[1, 2, 3, 4].map(n => ({ id: `nube-piso${n}`, save: cloud.floorSave(n), run: cloud.floorRun(n) })),
      ...(process.env.VITE_ACT4 !== '0' ? [{ id: 'borde-firmware', save: heat.firmwareSave(false), run: heat.firmwareRun(false) }, { id: 'borde-firmware-colgado', save: heat.firmwareSave(true), run: heat.firmwareRun(true) }, { id: 'borde-calor', save: heat.heatSave(false), run: heat.heatRun(false) }, { id: 'borde-throttling', save: heat.heatSave(true), run: heat.heatRun(true) }] : []),
      ...(process.env.VITE_ACT4 !== '0' ? [1, 2, 3, 4].map(n => ({ id: `borde-piso${n}`, save: cloud.floorSave(n, 4), run: cloud.floorRun(n, 4) })) : []),
      ...(process.env.VITE_ACT5 !== '0' ? [{ id: 'casa-cobertura', save: casa.coverageSave, run: casa.coverageRun }] : []),
      ...(process.env.VITE_ACT5 !== '0' ? [1, 2, 3, 4].map(n => ({ id: `casa-piso${n}`, save: cloud.floorSave(n, 5), run: cloud.floorRun(n, 5) })) : []),
      ...(process.env.VITE_ACT3 !== '0' ? [1, 2, 3, 4].map(n => ({ id: `soc-piso${n}`, save: cloud.floorSave(n, 3), run: cloud.floorRun(n, 3) })) : []),
      { id: 'nube-bots', save: cloud.botsSave, run: cloud.showcase('bots', 8, 330) },
      { id: 'nube-waf', save: cloud.wafSave, run: cloud.showcase('waf', 4, 500) },
      { id: 'nube-eco', save: cloud.echoSave, run: cloud.walkThen('eco', 10, 140) },
      { id: 'nube-escalador', save: cloud.scalerSave, run: cloud.showcase('escalador', 8, 260) },
      { id: 'nube-carriles', save: cloud.lanesSave(2), run: cloud.showcase('carriles', 3, 400) },
      ...Object.entries(cloud.ORCH_MOVES).map(([name, save]) => ({ id: `nube-orq-${name}`, save, run: cloud.orchMove(name, name === 'haz' ? 10 : 8, name === 'haz' ? 280 : 300) })),
      ...cloud.PIPELINE_SCENARIOS,
      { id: 'nube-orq-fase', save: cloud.orchPhaseSave, run: cloud.orchMove('fase', 5, 260) },
      { id: 'soc-apt', save: soc.aptSave, run: soc.aptRun('inicio') },
      { id: 'soc-apt-tarde', save: soc.aptLateSave, run: soc.aptRun('tarde') },
      { id: 'nube-orq-fin', save: cloud.orchEndSave, run: cloud.orchEnd },
      { id: 'nube-carriles-inversion', save: cloud.lanesSave(4), run: cloud.showcase('carriles-inv', 6, 1100) }]
    : [{ id: 'actos-ocultos', save: acts.beatenSave, run: acts.hidden }])]));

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
