/** Acto 3: la barra de Alerta, el Escalado, los Playbooks y los ladrones. */
import { describe, expect, it } from 'vitest';
import { ALERT_MAX, ALERT_RESET, DT, Game, IDLE, PLAYBOOK_DROP } from '../src/engine/game';
import { campaignOf } from '../src/engine/meta';
import { emptySave } from '../src/engine/save';
import { sysadmin } from '../src/themes/sysadmin';

const cls = sysadmin.classes[0];
function soc(floor = 1, seed = 5) {
  const g = Game.create(sysadmin, cls.id, seed, undefined, { ...campaignOf(sysadmin, cls, emptySave().profile), act: 3, routes: true });
  g.s.offer = null; delete g.s.picks;
  for (let f = 2; f <= floor; f++) { g.s.floor = f; g.buildFloor(); }
  Object.assign(g.s.player, { hp: 999, maxHp: 999 });
  return g;
}
const run = (g: Game, secs: number) => { for (let i = 0; i < secs / DT; i++) g.step({ ...IDLE }); };

describe('Alerta (acto 3)', () => {
  it('empieza en 0 y sube con enemigos despiertos', () => {
    const g = soc();
    expect(g.s.alert ?? 0).toBe(0);
    for (const e of g.s.enemies) { e.awake = true; e.born = 0; }
    Object.assign(g.s.player, { x: g.s.enemies[0].x + 3, y: g.s.enemies[0].y });
    run(g, 5);
    expect(g.s.alert!).toBeGreaterThan(3);
  });
  it('no sube sin enemigos despiertos', () => {
    const g = soc();
    g.s.enemies.forEach(e => { e.awake = false; });
    run(g, 5);
    expect(g.s.alert ?? 0).toBe(0);
  });
  it('el ruido la sube y no pasa de 100', () => {
    const g = soc();
    g.noise(30); expect(g.s.alert).toBe(30);
    g.noise(500); expect(g.s.alert).toBe(ALERT_MAX);
  });
  it('no existe fuera del acto 3', () => {
    const g = Game.create(sysadmin, cls.id, 5);
    g.noise(50); run(g, 2);
    expect(g.s.alert).toBeUndefined();
  });
  it('al llegar a 100 hay Escalado: enemigos nuevos y la barra vuelve a 40', () => {
    const g = soc(2);
    const before = g.s.enemies.length;
    g.s.alert = ALERT_MAX;
    g.step({ ...IDLE });
    expect(g.s.alert).toBeLessThanOrEqual(ALERT_RESET + 1);
    expect(g.s.enemies.length).toBeGreaterThan(before);
    expect(g.s.enemies.some(e => e.born)).toBe(true);
  });
  it('en el piso 1 el Escalado no trae élites', () => {
    const g = soc(1);
    const ids = new Set(g.s.enemies.map(e => e.uid));
    g.s.alert = ALERT_MAX; g.step({ ...IDLE });
    expect(g.s.enemies.filter(e => !ids.has(e.uid) && e.elite).length).toBe(0);
  });
  it('es determinista', () => {
    const a = soc(2, 9), b = soc(2, 9);
    for (const g of [a, b]) { g.s.alert = ALERT_MAX; run(g, 1); }
    expect(JSON.stringify(a.s.enemies.map(e => [e.def, e.x, e.y]))).toBe(JSON.stringify(b.s.enemies.map(e => [e.def, e.x, e.y])));
  });
});

describe('ladrones', () => {
  it('el Exfiltrador roba créditos al herirte y huye; matarlo los devuelve', () => {
    const g = soc(2);
    g.s.coins = 50;
    const e = g.spawn('exfil', { x: g.s.player.x + 0.4, y: g.s.player.y });
    Object.assign(e, { awake: true, born: 0, cooldown: 0 });
    for (let i = 0; i < 200 && !e.loot; i++) g.step({ ...IDLE });
    expect(e.loot).toBeGreaterThan(0);
    expect(g.s.coins).toBe(50 - e.loot!);
    expect(e.flee).toBeGreaterThan(0);
    const after = g.s.coins!, loot = e.loot!;
    e.hp = 1; (g as any).strike(e, 99999, true);
    expect(g.s.coins!).toBeGreaterThanOrEqual(after + loot);
  });
  it('si huye el tiempo entero se esfuma con ellos', () => {
    const g = soc(2);
    g.s.coins = 50;
    const e = g.spawn('exfil', { x: g.s.player.x + 0.4, y: g.s.player.y });
    Object.assign(e, { awake: true, born: 0, cooldown: 0, loot: 20, flee: 0.5 });
    run(g, 1);
    expect(g.s.enemies.includes(e)).toBe(false);
    expect(g.s.coins).toBe(50);
  });
});

describe('Playbook', () => {
  it('baja la alerta 50 a cambio de integridad; con poca alerta no se puede', () => {
    const g = soc(2);
    expect(g.eventBlocked('playbook')).not.toBeNull();
    g.s.alert = 80;
    expect(g.eventBlocked('playbook')).toBeNull();
    expect(g.eventTerms('playbook').cost).toBeGreaterThan(0);
    expect(PLAYBOOK_DROP).toBe(50);
  });
});

describe('El APT y las balizas C2', () => {
  const boss = (seed = 5) => {
    const g = soc(4, seed);
    const apt = g.s.enemies.find(e => e.def === 'apt')!;
    return { g, apt };
  };
  it('en la sala final hay 3 balizas lejos de él', () => {
    const { g, apt } = boss();
    const beacons = g.s.enemies.filter(e => e.def === 'baliza');
    expect(beacons.length).toBe(3);
    for (const b of beacons) expect(Math.hypot(b.x - apt.x, b.y - apt.y)).toBeGreaterThanOrEqual(3.4);
  });
  it('mientras haya balizas se cura; sin ellas no', () => {
    const { g, apt } = boss();
    Object.assign(apt, { awake: true, born: 0 }); apt.boss!.shift = 0;
    apt.hp = apt.maxHp * 0.8; const before = apt.hp;
    run(g, 3);
    expect(apt.hp).toBeGreaterThan(before);
    g.s.enemies = g.s.enemies.filter(e => e.def !== 'baliza');
    const mid = apt.hp;
    run(g, 3);
    expect(apt.hp).toBeLessThanOrEqual(mid);
  });
  it('con alguna baliza viva se levanta una vez al 30 %; con todas cortadas cae', () => {
    const { g, apt } = boss();
    Object.assign(apt, { awake: true, born: 0 }); apt.boss!.shift = 0; apt.boss!.phase = 3;
    apt.hp = 1; (g as any).strike(apt, 99999, true);
    expect(g.s.status).toBe('playing');
    expect(apt.risen).toBe(true);
    expect(apt.hp).toBeCloseTo(apt.maxHp * 0.3, -1);
    // Cortadas las balizas, el siguiente golpe lo remata y se gana el acto.
    g.s.enemies = g.s.enemies.filter(e => e.def !== 'baliza');
    apt.boss!.shift = 0; apt.hp = 1; (g as any).strike(apt, 99999, true);
    expect(g.s.status).toBe('won');
  });
  it('cortar todas las balizas antes lo deja caer a la primera', () => {
    const { g, apt } = boss(8);
    g.s.enemies = g.s.enemies.filter(e => e.def !== 'baliza');
    Object.assign(apt, { awake: true, born: 0 }); apt.boss!.shift = 0; apt.boss!.phase = 3;
    apt.hp = 1; (g as any).strike(apt, 99999, true);
    expect(g.s.status).toBe('won');
  });
});
