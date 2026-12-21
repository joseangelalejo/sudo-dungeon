import { describe, expect, it } from 'vitest';
import { Game, IDLE } from '../src/engine/game';
import { emptySave, loadSave, trackWaves, waveRunOf, unknownWaveRun } from '../src/engine/save';
import { clearRun, keepRun, openRuns, slotOf } from '../src/engine/slots';
import { aliveCap, eliteCount, isBossWave, waveSize } from '../src/engine/waves';
import { sysadmin } from '../src/themes/sysadmin';

const copy = <T>(v: T): T => JSON.parse(JSON.stringify(v));
const make = (seed = 7) => Game.create(sysadmin, 'sysadmin', seed, undefined, undefined, true);
/** Juega con un jugador que no puede morir y se queda quieto: solo avanza el reloj y las oleadas. */
function play(g: Game, ticks: number, kill = false) {
  for (let i = 0; i < ticks && g.s.status === 'playing'; i++) {
    g.s.player.hp = g.s.player.maxHp;
    if (kill) for (const e of [...g.s.enemies]) if (e.hp > 0) (g as any).strike(e, 99999, true);
    g.step({ ...IDLE });
    g.events = []; g.fx.length = 0;
  }
}

describe('Guardia 24/7', () => {
  it('empieza en una sola sala, en reposo y con un parche a elegir', () => {
    const g = make();
    expect(g.s.mode).toBe('waves');
    expect(g.s.arena).toMatchObject({ n: 0, phase: 'rest', cleared: 0 });
    expect(g.s.built).toBe(g.s.floor);
    expect(g.choosing).toBe(true);
  });

  it('las oleadas avanzan y cada quinta trae al jefe', () => {
    const g = make();
    g.choose(0);
    let boss = 0;
    const seen = new Set<number>();
    for (let i = 0; i < 60 * 60 * 6 && g.s.arena!.n < 11 && g.s.status === 'playing'; i++) {
      play(g, 1, true);
      const a = g.s.arena!;
      if (a.n > 0 && !seen.has(a.n)) { seen.add(a.n); if (a.boss) { boss++; expect(isBossWave(a.n)).toBe(true); } else expect(isBossWave(a.n)).toBe(false); }
      if (g.choosing) g.choose(0);
    }
    expect(g.s.arena!.n).toBeGreaterThanOrEqual(11);
    expect(boss).toBe(2);
    expect(g.s.mode).toBe('waves');
    expect(g.s.status).toBe('playing');
  });

  it('el jefe muerto no gana la partida: sigue la guardia', () => {
    const g = make();
    g.choose(0);
    for (let i = 0; i < 60 * 60 * 6 && g.s.arena!.n < 6; i++) { play(g, 1, true); if (g.choosing) g.choose(0); }
    expect(g.s.status).toBe('playing');
    expect(g.s.arena!.cleared).toBeGreaterThanOrEqual(5);
  });

  it('la dificultad crece sin pasar de los topes', () => {
    for (let n = 1; n < 80; n++) {
      expect(waveSize(n + 1)).toBeGreaterThan(waveSize(n));
      expect(aliveCap(n)).toBeLessThanOrEqual(18);
      expect(eliteCount(n)).toBeLessThanOrEqual(4);
    }
    expect(eliteCount(2)).toBe(0);
    expect(eliteCount(3)).toBeGreaterThan(0);
  });

  it('es determinista con la misma semilla y las mismas entradas', () => {
    const run = (seed: number) => {
      const g = make(seed); g.choose(0);
      for (let i = 0; i < 60 * 120; i++) { g.s.player.hp = g.s.player.maxHp; g.step({ ...IDLE, mx: i % 90 < 45 ? 1 : -1 }); g.events = []; g.fx.length = 0; }
      return JSON.stringify(g.s);
    };
    expect(run(3)).toBe(run(3));
    expect(run(3)).not.toBe(run(4));
  });

  it('morir termina la guardia con el resultado de las oleadas', () => {
    const g = make(); g.choose(0);
    for (let i = 0; i < 60 * 120 && g.s.status === 'playing'; i++) g.step({ ...IDLE });
    expect(g.s.status).toBe('dead');
  });
});

describe('Guardia 24/7: guardado', () => {
  const started = () => { const g = make(); g.choose(0); play(g, 60 * 8); return g; };

  it('va en su propio hueco y no pisa la partida clásica ni el acto', () => {
    const g = started();
    expect(slotOf(g.s)).toBe('waveRun');
    const d = emptySave();
    const classic = Game.create(sysadmin, 'sysadmin', 1).s;
    keepRun(d, classic); keepRun(d, g.s);
    expect(d.run).toEqual(classic);
    expect(openRuns(d, sysadmin, true).length).toBe(2);
    clearRun(d, g.s);
    expect(d.waveRun ?? null).toBeNull();
    expect(d.run).toEqual(classic);
  });

  it('sobrevive a guardar y cargar, y sigue siendo determinista', () => {
    const g = started();
    const d = emptySave(); keepRun(d, g.s);
    const back = loadSave(copy(d), sysadmin).save;
    const run = waveRunOf(back, sysadmin)!;
    expect(run).toBeTruthy();
    const a = new Game(sysadmin, copy(run)), b = new Game(sysadmin, copy(g.s));
    for (let i = 0; i < 600; i++) { a.step({ ...IDLE }); b.step({ ...IDLE }); }
    expect(JSON.stringify(a.s)).toBe(JSON.stringify(b.s));
  });

  it('un guardado de waveRun roto no se usa pero tampoco se borra', () => {
    const d = emptySave(); d.waveRun = { nonsense: true } as any;
    const back = loadSave(copy(d), sysadmin).save;
    expect(waveRunOf(back, sysadmin)).toBeNull();
    expect(unknownWaveRun(back, sysadmin)).toBe(true);
    expect(back.waveRun).toEqual(d.waveRun);
  });

  it('la mejor marca solo sube y cuenta las partidas al terminar', () => {
    const g = started(); g.s.arena!.cleared = 7;
    const p = emptySave().profile;
    trackWaves(p, g.s); expect(p.waves).toEqual({ best: 7, runs: 0 });
    g.s.arena!.cleared = 3; trackWaves(p, g.s, true); expect(p.waves).toEqual({ best: 7, runs: 1 });
  });
});

describe('cambio de oleada', () => {
  it('el efecto del descanso lleva todo lo que la interfaz necesita para dibujarlo', () => {
    const g = Game.create(sysadmin, sysadmin.classes[0].id, 3, undefined, undefined, true);
    g.s.offer = null; delete g.s.picks;
    Object.assign(g.s.arena!, { n: 1, phase: 'fight', todo: 0 });
    g.s.enemies = [];
    g.fx.length = 0;
    g.step({ ...IDLE });
    const rest = g.fx.find(f => f.kind === 'rest');
    expect(rest).toBeTruthy();
    expect(rest!.targets?.length).toBeGreaterThan(0);
    expect(typeof rest!.value).toBe('number');
  });
});

describe('oleada de jefe', () => {
  it('el aviso de la oleada del jefe lleva los puntos que la interfaz dibuja', () => {
    const g = Game.create(sysadmin, sysadmin.classes[0].id, 3, undefined, undefined, true);
    g.s.offer = null; delete g.s.picks;
    Object.assign(g.s.arena!, { n: 4, phase: 'rest', t: 0.01, todo: 0 });
    g.fx.length = 0;
    g.step({ ...IDLE });
    const alarm = g.fx.find(f => f.kind === 'incident');
    expect(alarm).toBeTruthy();
    expect(alarm!.targets?.length).toBeGreaterThan(0);
  });
});

describe('oleada atascada', () => {
  it('si quedan enemigos que no llegan hasta ti, a los 20 s aparecen cerca y la oleada puede acabar', () => {
    const g = Game.create(sysadmin, sysadmin.classes[0].id, 3, undefined, undefined, true);
    g.s.offer = null; delete g.s.picks;
    Object.assign(g.s.arena!, { n: 1, phase: 'fight', todo: 0, t: 0 });
    g.s.enemies = [];
    const p = g.s.player;
    const far = g.spawn('bug', { x: p.x + 11, y: p.y });
    Object.assign(far, { awake: true, born: 0, stun: 99999 });
    const start = Math.hypot(far.x - p.x, far.y - p.y);
    for (let i = 0; i < 60 * 19; i++) { g.step({ ...IDLE }); g.fx.length = 0; g.events = []; }
    expect(Math.hypot(far.x - p.x, far.y - p.y)).toBeGreaterThanOrEqual(start - 0.5);
    for (let i = 0; i < 60 * 3; i++) { g.step({ ...IDLE }); g.fx.length = 0; g.events = []; }
    expect(Math.hypot(far.x - p.x, far.y - p.y)).toBeLessThan(8.5);
  });
});
