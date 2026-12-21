/** El acto 2 (no se prueba con `VITE_ACT2=0`): sus pisos, los avisos de sus enemigos y los carriles de tráfico. */
import { Game, IDLE } from '../../src/engine/game';
import { reveal } from '../../src/engine/fov';
import { forksOf } from '../../src/engine/routes';
import { campaignOf } from '../../src/engine/meta';
import { emptySave, type SaveData } from '../../src/engine/save';
import type { Enemy, EventKind } from '../../src/engine/types';
import { sysadmin } from '../../src/themes/sysadmin';
import { inside, noSideScroll, wait, type Session } from './lib';
import { at, open } from './saves';
import { written } from './stairs';

const cls = sysadmin.classes[0];
export function cloudGame(floor = 1, seed = 21, act = 2) {
  const g = Game.create(sysadmin, cls.id, seed, undefined, { ...campaignOf(sysadmin, cls, emptySave().profile), act, routes: true });
  g.s.offer = null; delete g.s.picks;
  for (let f = 2; f <= floor; f++) { g.s.floor = f; g.buildFloor(); }
  return g;
}
export const wrap = (g: Game): SaveData => ({ ...emptySave(), updatedAt: 1, actRun: g.s });
export const tough = (g: Game) => Object.assign(g.s.player, { hp: 999, maxHp: 999 });

/** Un piso de verdad, con el jugador junto a quien lo presenta. */
export const floorSave = (floor: number, act = 2) => () => {
  const g = cloudGame(floor, 21, act), s = g.s, id = sysadmin.acts![act - 1].floors[floor - 1].signature.id;
  const who = s.enemies.find(e => e.def === id)!;
  const spot = [[-2.5, 0], [2.5, 0], [0, 2.5], [0, -2.5], [-1.5, 0], [1.5, 0], [0, 1.5], [0, -1.5], [0, 0]].map(([x, y]) => ({ x: who.x + x, y: who.y + y })).find(p => g.fits(p.x, p.y, 0.3))!;
  tough(g); at(g, spot.x, spot.y);
  return wrap(g);
};
export const floorRun = (floor: number, act = 2) => async (s: Session) => {
  await s.press('.menu > button.primary');
  await s.page.waitForSelector('.board');
  await wait(900);
  await inside(s, ['.floorcard'], 'cartel del piso');
  await s.shot(`${act === 2 ? 'nube' : act === 3 ? 'soc' : 'borde'}-piso${floor}-cartel`);
  await wait(3800);
  await noSideScroll(s, `piso ${floor} del acto ${act}`);
  await s.shot(`${act === 2 ? 'nube' : act === 3 ? 'soc' : 'borde'}-piso${floor}`);
  const save = await s.saved();
  s.check(save.actRun?.act === act && save.actRun.floor === floor && !save.run, `el intento del acto ${act} no sigue en su hueco`);
};

/** Una sala abierta con lo que se pida. */
const stage = (floor: number, set: (g: Game, put: (id: string, x: number, y: number, more?: Partial<Enemy>) => Enemy) => void) => () => {
  const g = cloudGame(floor);
  open(g); delete g.s.routes; delete g.s.lanes; tough(g); at(g, 14.5, 12.5);
  set(g, (id, x, y, more = {}) => {
    g.spawn(id, { x, y });
    const e = g.s.enemies[g.s.enemies.length - 1];
    Object.assign(e, { awake: true, stun: 0, cooldown: 99 }, more);
    return e;
  });
  return wrap(g);
};
export const botsSave = stage(1, (_, put) => { put('bot', 16.5, 12.5, { charge: -0.1, stun: 999 }); put('bot', 17.5, 11, { charge: -0.1, stun: 999 }); put('bot', 17.5, 14, { charge: -0.1, stun: 999 }); });
export const wafSave = stage(2, (_, put) => { const w = put('waf', 18.5, 12.5); w.face = Math.PI; put('waf', 11, 9.5, { face: 0 }); });
/** La réplica espera quieta mientras el jugador recorre un trozo de sala: así hay rastro que repetir. */
export const echoSave = stage(3, (g, put) => { g.s.player.x = 10.5; put('echo', 19, 9, { cooldown: 0, stun: 6.4 }); });
export const walkThen = (name: string, shots: number, every: number) => async (s: Session) => {
  await s.press('.menu > button.primary');
  await s.page.waitForSelector('.board');
  await wait(4500);
  await s.page.keyboard.down('d'); await wait(1700); await s.page.keyboard.up('d');
  for (let i = 0; i < shots; i++) { await wait(every); await s.shot(`nube-${name}-${i}`); }
};
export const scalerSave = stage(4, (_, put) => { put('scaler', 19, 12.5, { cooldown: 0 }); });
export const lanesSave = (floor: number) => stage(floor, g => {
  g.s.lanes = [{ x0: 8, x1: 22, y0: 11, y1: 12, axis: 'x', sign: 1, flip: floor === 4 ? 6 : 0 }, { x0: 10, x1: 11, y0: 4, y1: 9, axis: 'y', sign: -1, flip: floor === 4 ? 6 : 0 }];
});
export const showcase = (name: string, shots: number, every: number) => async (s: Session) => {
  await s.press('.menu > button.primary');
  await s.page.waitForSelector('.board');
  for (let i = 0; i < shots; i++) { await wait(every); await s.shot(`nube-${name}-${i}`); }
  const save = await s.saved();
  s.check(save.actRun?.act === 2, 'el intento del acto 2 se ha perdido');
};

/** El Orquestador en una sala abierta, con el jugador a la izquierda. `set` lo deja a punto de hacer lo que se quiera ver; al continuar tarda 1,2 s en atacar. */
const orchStage = (set: (g: Game, e: Enemy) => void) => stage(4, (g, put) => {
  const e = put('orchestrator', 16, 12, { stun: 0 });
  e.boss!.area = { x0: 9, y0: 7, x1: 23, y1: 17 };
  Object.assign(g.s.player, { x: 11, y: 12.5 });
  set(g, e);
});
/** Qué dejar preparado para que lo primero que haga sea cada ataque (la rotación empieza en 0 de cada fase). */
export const ORCH_MOVES = {
  haz: orchStage(() => {}),
  despliegue: orchStage((_, e) => { e.orch!.next = 1; }),
  salto: orchStage((_, e) => { e.orch!.next = 2; }),
  triple: orchStage((_, e) => { Object.assign(e.boss!, { phase: 2 }); e.orch!.count = 3; e.hp = Math.round(e.maxHp * 0.5); }),
  cuartos: orchStage((_, e) => { e.boss!.phase = 3; e.hp = Math.round(e.maxHp * 0.2); }),
  bucle: orchStage((_, e) => { e.boss!.phase = 3; e.orch!.next = 1; e.hp = Math.round(e.maxHp * 0.2); }),
};
const burning = (g: Game) => Object.assign(g.s.player, { shield: 4, shieldTurns: 5 });
export const orchPhaseSave = orchStage((g, e) => { burning(g); Object.assign(e, { x: 12.8, y: 12.5 }); e.hp = Math.round(e.maxHp * 0.65) + 1; });
export const orchEndSave = orchStage((g, e) => { burning(g); Object.assign(e, { x: 12.8, y: 12.5 }); e.boss!.phase = 3; e.hp = 1; });
export const orchMove = (name: string, shots = 8, every = 300) => async (s: Session) => {
  await s.press('.menu > button.primary');
  await s.page.waitForSelector('.board');
  await s.page.waitForSelector('.bossbar');
  await inside(s, ['.bossbar'], 'barra del jefe');
  s.check((await s.page.locator('.bossbar').innerText()).includes('El Orquestador'), 'la barra no nombra al Orquestador');
  s.check(!(await s.page.locator('.floorcard').count()), 'el cartel tapa la pelea');
  await noSideScroll(s, `Orquestador ${name}`);
  for (let i = 0; i < shots; i++) { await wait(every); await s.shot(`nube-orq-${name}-${i}`); }
  const save = await s.saved();
  s.check(save.actRun?.act === 2, 'el intento del acto 2 se ha perdido');
};
export async function orchEnd(s: Session) {
  await s.press('.menu > button.primary');
  await s.page.waitForSelector('.board');
  for (let i = 0; i < 5; i++) { await wait(420); await s.shot(`nube-orq-apagado-${i}`); }
  await wait(2600);
  const report = await s.page.locator('.overlay pre').innerText();
  s.check(report.includes('repetir 03:00'), 'el informe no es el del acto 2');
  s.check(!(await s.page.locator('.bossbar').count()), 'la barra sigue tras ganar');
  await noSideScroll(s, 'victoria del acto 2'); await s.shot('nube-orq-informe');
}

/** Pipeline y sucesos nuevos del acto 2: junto a su consola, con la integridad a medias. */
function roomGame(kind: 'pipeline' | 'event', event?: EventKind, floor = 2, far = 1) {
  for (let seed = 5; seed < 500; seed++) {
    const g = cloudGame(floor, seed), door = forksOf(g.s).flatMap(f => f.options).find(d => d.kind === kind);
    if (!door) continue;
    if (event) door.event = event;
    g.s.enemies = [];
    const r = door.room, c = { x: r.x + (r.w >> 1) + 0.5, y: r.y + (r.h >> 1) + 0.5 };
    at(g, 1.5, 1.5); Object.assign(g.s.player, c); g.step(IDLE);
    Object.assign(g.s.player, { x: c.x + far, y: c.y, hp: 20, invuln: 60, history: [] });
    g.s.coins = 35; g.s.hazard = g.s.hazard.map(() => 0);
    reveal(g.s);
    return { g, door };
  }
  throw new Error(`ninguna semilla trae ${kind}`);
}
async function resume(s: Session) {
  await s.press('.menu > button.primary');
  await s.page.waitForSelector('.board');
  await s.page.waitForSelector('.floorcard', { state: 'detached', timeout: 9000 });
}
const openTerminal = async (s: Session) => {
  if (s.device.touch) await s.press('.termbtn'); else await s.page.keyboard.press('Enter');
  await s.page.waitForSelector('.terminalpanel', { timeout: 4000 });
  await wait(300);
};
const accept = async (s: Session) => { if (s.device.touch) await s.page.locator('.terminalpanel button.patch').first().click(); else await s.page.keyboard.press('1'); };

const pipelineSave = () => wrap(roomGame('pipeline').g);
async function pipelineRun(s: Session) {
  await resume(s);
  await s.shot('nube-pipeline-cerca');
  await openTerminal(s);
  const text = await s.page.locator('.terminalpanel').innerText();
  s.check(/Etapa 1 de 3/.test(text) && /build/i.test(text), `el panel no anuncia la primera etapa: ${text}`);
  await noSideScroll(s, 'pipeline'); await inside(s, ['.terminalpanel .patches', '.terminalpanel .close'], 'pipeline');
  await s.shot('nube-pipeline-panel');
  await accept(s);
  for (const [i, ms] of [200, 500, 900].entries()) { await wait(ms); await s.shot(`nube-pipeline-oleada-${i}`); }
  const run = (await s.saved()).actRun!, door = run.routes!.forks.flatMap(f => f.options).find(o => o.kind === 'pipeline')!;
  s.check(!!door.running && run.routes!.forks.some(f => f.locked), 'la sala no se cierra durante la oleada');
  s.check(run.enemies.filter(e => e.incident).length >= 3, 'la oleada no trae enemigos');
}
/** Oleada ya vencida: sin nadie vivo, al seguir se reparte el premio y se abre la sala. */
const pipelineDoneSave = () => {
  const { g, door } = roomGame('pipeline');
  const fork = forksOf(g.s).find(f => f.options.includes(door))!;
  fork.chosen = fork.options.indexOf(door); fork.locked = true; door.running = true; door.wave = 1;
  return wrap(g);
};
async function pipelineDoneRun(s: Session) {
  await resume(s);
  await wait(900);
  await s.shot('nube-pipeline-premio');
  const run = (await s.saved()).actRun!, door = run.routes!.forks.flatMap(f => f.options).find(o => o.kind === 'pipeline')!;
  s.check(door.wave === 2 && !door.running && !run.routes!.forks.some(f => f.locked), `la oleada no se cierra (${door.wave}, ${door.running})`);
  s.check(!door.done, 'la tercera etapa aún no ha pasado');
  await openTerminal(s);
  const text = await s.page.locator('.terminalpanel').innerText();
  s.check(/Etapa 3 de 3/.test(text), `el panel no anuncia la tercera etapa: ${text}`);
  await s.shot('nube-pipeline-panel-3');
}
const eventSave = (id: EventKind) => () => {
  const { g } = roomGame('event', id);
  if (id === 'rmrf') { g.s.player.patches = ['p_vigor', 'p_energy']; g.s.player.maxHp += 10; g.s.player.maxCpu += 3; }
  return wrap(g);
};
const eventRun = (id: EventKind) => async (s: Session) => {
  await resume(s);
  await openTerminal(s);
  const text = await s.page.locator('.terminalpanel').innerText();
  s.check(/Puedes ganar/.test(text) && /Puedes perder/.test(text), `no se ve lo que se puede ganar y perder: ${text}`);
  if (id === 'rmrf') s.check(/Ampliar núcleos/.test(text), `no se ve qué parche se pierde: ${text}`);
  if (id === 'secret') s.check(/40 %/.test(text), `no se ve el riesgo del WAF: ${text}`);
  await noSideScroll(s, `suceso ${id}`); await inside(s, ['.terminalpanel .patches', '.terminalpanel .close'], `suceso ${id}`);
  await s.shot(`nube-suceso-${id}`);
  await accept(s);
  await wait(500);
  await s.shot(`nube-suceso-${id}-hecho`);
  const run = (await s.saved()).actRun!;
  s.check(run.routes!.forks.flatMap(f => f.options).some(o => o.kind === 'event' && o.done), 'el suceso no queda usado');
  if (id === 'rmrf') s.check(run.player.patches!.length === 1 || (run.player.patches!.length === 2 && !!run.offer), `rm -rf no ha quitado el parche (${run.player.patches})`);
  s.check(!(await written(s)).some(w => /acércate/.test(w)), 'sigue ofreciéndose');
};
export const PIPELINE_SCENARIOS = [
  { id: 'nube-pipeline', save: pipelineSave, run: pipelineRun },
  { id: 'nube-pipeline-premio', save: pipelineDoneSave, run: pipelineDoneRun },
  ...(['migration', 'secret', 'rmrf'] as EventKind[]).map(id => ({ id: `nube-suceso-${id}`, save: eventSave(id), run: eventRun(id) })),
];
