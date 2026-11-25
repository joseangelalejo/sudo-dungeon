import { describe, expect, it } from 'vitest';
import { Game, IDLE, INVENTORY, STACK } from '../src/engine/game';
import { FLOOR, WALL } from '../src/engine/map';
import type { ClassId, Input } from '../src/engine/types';
import { sysadmin } from '../src/themes/sysadmin';
import { arrowAim, itemSlot } from '../src/ui/input-rules';

const X = 10.5, Y = 10.5, DEG = Math.PI / 180;
/** Sala despejada, sin infección ni objetos, con el jugador en (X, Y). */
function arena(cls: ClassId = 'sysadmin') {
  const g = Game.create(sysadmin, cls, 21), s = g.s;
  s.tiles = s.tiles.map((_, i) => { const x = i % s.w, y = Math.floor(i / s.w); return x && y && x < s.w - 1 && y < s.h - 1 ? FLOOR : WALL; });
  s.hazard.fill(0); s.enemies = []; s.items = []; s.stairs = null;
  Object.assign(s.player, { x: X, y: Y });
  return g;
}
/** Enemigo quieto, a una distancia y un ángulo (0 = derecha) del jugador. */
function dummy(g: Game, dist: number, deg = 0, id = 'bug') {
  g.spawn(id, { x: g.s.player.x + Math.cos(deg * DEG) * dist, y: g.s.player.y + Math.sin(deg * DEG) * dist });
  const e = g.s.enemies[g.s.enemies.length - 1];
  Object.assign(e, { awake: true, stun: 999, hp: 999, maxHp: 999 });
  return e;
}
const wall = (g: Game, x: number, y: number) => { g.s.tiles[y * g.s.w + x] = WALL; };
const run = (g: Game, n: number, input: Partial<Input> = {}) => { for (let i = 0; i < n; i++) g.step({ ...IDLE, ...input }); };
/** Un único ataque hacia la derecha, hasta que termina la animación. */
const strikeRight = (g: Game) => { run(g, 1, { aim: { x: 1, y: 0 } }); run(g, 24); };
const blows = (g: Game) => g.fx.filter(f => f.kind === 'damage').length;

describe.each(['sysadmin', 'devops'])('golpe cuerpo a cuerpo (%s)', cls => {
  it.each([[1.65, 0], [1.5, 80], [1.5, -80], [1.6, 45], [1.6, -45]])('hiere si el arco toca el cuerpo: distancia %s, %s grados', (d, deg) => {
    const g = arena(cls), e = dummy(g, d, deg);
    strikeRight(g);
    expect(e.hp).toBeLessThan(999);
  });
  it.each([[2.1, 0], [1.5, 120], [1.3, 180]])('no hiere lo que el arco no toca: distancia %s, %s grados', (d, deg) => {
    const g = arena(cls), e = dummy(g, d, deg);
    strikeRight(g);
    expect(e.hp).toBe(999);
  });
  it('hiere al que entra en el arco con el golpe ya empezado', () => {
    const g = arena(cls);
    run(g, 1, { aim: { x: 1, y: 0 } }); run(g, 3);
    const e = dummy(g, 1.2);
    run(g, 20);
    expect(e.hp).toBeLessThan(999);
  });
  it('cada enemigo recibe un solo golpe por ataque', () => {
    const g = arena(cls); dummy(g, 1.2, 0); dummy(g, 1.2, 50, 'worm'); dummy(g, 1.2, -50, 'miner');
    strikeRight(g);
    expect(blows(g)).toBe(3);
  });
  it('al jefe se le cuenta su tamaño', () => {
    const g = arena(cls), e = dummy(g, 1.95, 0, 'ransomware');
    strikeRight(g);
    expect(e.hp).toBeLessThan(999);
  });
  it('no atraviesa la esquina entre dos paredes en diagonal', () => {
    const g = arena(cls); Object.assign(g.s.player, { x: 10.65, y: 10.65 });
    wall(g, 11, 10); wall(g, 10, 11);
    const e = dummy(g, Math.hypot(0.7, 0.7), 45);
    run(g, 1, { aim: { x: 1, y: 1 } }); run(g, 24);
    expect(e.hp).toBe(999);
  });
  it('no atraviesa un muro', () => {
    const g = arena(cls); g.s.player.x = 10.69;
    wall(g, 11, 9); wall(g, 11, 10); wall(g, 11, 11);
    const e = dummy(g, 1.65);
    strikeRight(g);
    expect(e.hp).toBe(999);
  });
  it('el botón de ataque (espacio o táctil) alcanza lo que toca el arco', () => {
    const g = arena(cls), e = dummy(g, 1.7, 150);
    run(g, 1, { attack: true }); run(g, 24);
    expect(e.hp).toBeLessThan(999);
  });
});

describe('proyectiles del Pentester', () => {
  it('impacta si el proyectil dibujado toca el cuerpo', () => {
    const g = arena('pentester'), e = dummy(g, 0);
    Object.assign(e, { x: X + 2.5, y: Y + 0.55 });
    run(g, 1, { aim: { x: 1, y: 0 } }); run(g, 40);
    expect(e.hp).toBeLessThan(999);
  });
  it('pasa de largo si no llega a tocarlo', () => {
    const g = arena('pentester'), e = dummy(g, 0);
    Object.assign(e, { x: X + 2.5, y: Y + 0.75 });
    run(g, 1, { aim: { x: 1, y: 0 } }); run(g, 40);
    expect(e.hp).toBe(999);
  });
  it('no se cuela entre dos paredes en diagonal', () => {
    const g = arena('pentester'); wall(g, 11, 10); wall(g, 10, 11);
    const e = dummy(g, Math.hypot(2, 2), 45);
    run(g, 1, { aim: { x: 1, y: 1 } }); run(g, 40);
    expect(e.hp).toBe(999);
  });
  it('Exploit atraviesa y hiere una sola vez a cada uno', () => {
    const g = arena('pentester'); dummy(g, 2); dummy(g, 4);
    g.skill(0, { x: 1, y: 0 }); run(g, 50);
    expect(blows(g)).toBe(2);
  });
});

describe('habilidades', () => {
  it('docker prune hiere cuando la onda toca el cuerpo, una vez y no antes', () => {
    const g = arena('devops'), near = dummy(g, 1), far = dummy(g, 2.85, 90), out = dummy(g, 3.15, 180);
    expect(g.skill(0)).toBe(true);
    run(g, 5);
    expect(near.hp).toBeLessThan(999);
    expect(far.hp).toBe(999);
    run(g, 40);
    expect(far.hp).toBeLessThan(999);
    expect(out.hp).toBe(999);
    expect(blows(g)).toBe(2);
  });
  it('docker prune no atraviesa paredes', () => {
    const g = arena('devops'); g.s.player.x = 10.69;
    wall(g, 11, 9); wall(g, 11, 10); wall(g, 11, 11);
    dummy(g, 1, 180); const hidden = dummy(g, 1.65);
    g.skill(0); run(g, 40);
    expect(hidden.hp).toBe(999);
  });
  it('kill -9 conserva su alcance de 1,9', () => {
    const g = arena(), far = dummy(g, 2.05);
    expect(g.skill(0)).toBe(false);
    far.x = X + 1.85;
    expect(g.skill(0)).toBe(true);
    expect(far.hp).toBeLessThan(999);
  });
});

describe('inventario', () => {
  it('el antivirus no se gasta si no hay nada que limpiar', () => {
    const g = arena(); g.s.player.inventory = ['antivirus'];
    expect(g.use(0)).toBe(false);
    expect(g.s.player.inventory).toEqual(['antivirus']);
  });
  it('el antivirus se gasta si limpia infección o hiere', () => {
    const g = arena(); g.s.player.inventory = ['antivirus', 'antivirus'];
    g.s.hazard[10 * g.s.w + 12] = 1;
    expect(g.use(0)).toBe(true);
    const e = dummy(g, 3);
    expect(g.use(0)).toBe(true);
    expect(e.hp).toBeLessThan(999);
    expect(g.s.player.inventory).toEqual([]);
  });
  it.each(sysadmin.items.map(i => i.id))('%s no desaparece si el uso falla', id => {
    const g = arena(), p = g.s.player; p.inventory = [id];
    if (!g.use(0)) expect(p.inventory).toEqual([id]);
    else expect.fail(`${id} se consumió sin tener ningún efecto`);
  });
  it('no existe forma de descartar y el inventario lleno no pierde nada', () => {
    // Lleno son todos los huecos ocupados por pilas completas.
    const g = arena(), p = g.s.player, full = Array(INVENTORY * STACK).fill('backup'); p.inventory = [...full];
    expect('drop' in g).toBe(false);
    g.s.items = [{ x: p.x, y: p.y, def: 'coffee' }];
    run(g, 1);
    expect(p.inventory).toEqual(full);
    expect(g.s.items).toHaveLength(1);
  });
});

describe('teclado', () => {
  it('dos flechas dan una diagonal y en el mismo eje manda la última', () => {
    expect(arrowAim(['arrowup', 'arrowright'])).toEqual({ x: 1, y: -1 });
    expect(arrowAim(['arrowleft', 'arrowdown'])).toEqual({ x: -1, y: 1 });
    expect(arrowAim(['arrowleft', 'arrowright'])).toEqual({ x: 1, y: 0 });
    expect(arrowAim([])).toBeNull();
  });
  it('los números usan el objeto y con Mayús no hacen nada', () => {
    expect(itemSlot('Digit1', false)).toBe(0);
    expect(itemSlot('Numpad8', false)).toBe(7);
    for (let n = 1; n <= 8; n++) expect(itemSlot(`Digit${n}`, true)).toBeNull();
  });
});
describe('partidas guardadas', () => {
  it('una partida anterior, sin estado de golpe, se puede continuar', () => {
    const old = JSON.parse(JSON.stringify(Game.create(sysadmin, 'devops', 5).s));
    delete old.player.swing; delete old.wave;
    const g = new Game(sysadmin, old);
    expect(() => run(g, 60, { attack: true })).not.toThrow();
    expect(g.s.player.swing).toBeTruthy();
  });
});
