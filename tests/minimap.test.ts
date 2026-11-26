import { describe, expect, it } from 'vitest';
import { reveal } from '../src/engine/fov';
import { mapCell, mapMarks } from '../src/engine/minimap';
import { Game } from '../src/engine/game';
import { sysadmin } from '../src/themes/sysadmin';
import { arena, dummy, wall } from './helpers';

const kinds = (g: Game) => mapMarks(g).map(m => m.kind).sort();
/** Sala despejada sin nada explorado todavía, con el jugador en (10.5, 10.5). */
function blank() {
  const g = arena();
  Object.assign(g.s, { chests: [], loot: [], shop: null });
  g.s.seen.fill(0);
  return g;
}

describe('minimapa', () => {
  it('no enseña nada que no se haya visto', () => {
    const g = blank();
    g.s.stairs = { x: 30, y: 10 };
    g.s.chests = [{ x: 30.5, y: 12.5, open: false }];
    g.s.shop = { x: 30.5, y: 14.5, stock: [] };
    reveal(g.s);
    expect(mapCell(g.s, 30, 10)).toBe(0);
    expect(kinds(g)).toEqual([]);
  });
  it('recuerda salida, máquina, cajas sin abrir y equipo en el suelo', () => {
    const g = blank();
    g.s.stairs = { x: 12, y: 10 };
    g.s.chests = [{ x: 8.5, y: 10.5, open: false }, { x: 8.5, y: 12.5, open: true }];
    g.s.shop = { x: 10.5, y: 12.5, stock: [] };
    g.s.loot = [{ x: 10.5, y: 8.5, gear: g.gear.weapon }];
    reveal(g.s);
    expect(kinds(g)).toEqual(['chest', 'gear', 'shop', 'stairs']);
    // Al alejarse se siguen recordando.
    g.s.player.x = 35.5;
    expect(kinds(g)).toEqual(['chest', 'gear', 'shop', 'stairs']);
    expect(mapCell(g.s, 10, 10)).toBe(2);
  });
  it('nunca enseña enemigos normales ni élites, ni delata a un troyano dormido', () => {
    const g = blank();
    reveal(g.s);
    dummy(g, 2);
    dummy(g, 3, 90).elite = 'turbo';
    const trojan = dummy(g, 4, 180, 'trojan');
    trojan.awake = false;
    g.s.items = [{ x: 12.5, y: 12.5, def: 'patch' }];
    expect(kinds(g)).toEqual([]);
  });
  it('el escaneo añade lo suelto, y el troyano dormido sale como un objeto más', () => {
    const g = blank();
    const trojan = dummy(g, 4, 180, 'trojan');
    trojan.awake = false;
    g.s.items = [{ x: 30.5, y: 12.5, def: sysadmin.items[0].id }];
    g.s.seen.fill(1); g.s.scanned = g.s.floor;
    expect(kinds(g)).toEqual(['item', 'item']);
  });
  it('el jefe aparece cuando se le ha encontrado', () => {
    const g = blank();
    const boss = dummy(g, 20, 0, sysadmin.bossId);
    boss.awake = false;
    reveal(g.s);
    expect(kinds(g)).toEqual([]);
    boss.awake = true;
    expect(kinds(g)).toEqual(['boss']);
    boss.awake = false; boss.x = g.s.player.x + 3;
    expect(kinds(g)).toEqual(['boss']);
  });
  it('la infección solo se pinta donde se está viendo', () => {
    const g = blank();
    const at = 10 * g.s.w + 12;
    g.s.hazard[at] = 1; reveal(g.s);
    expect(mapCell(g.s, 12, 10)).toBe(4);
    wall(g, 11, 10);
    expect(mapCell(g.s, 12, 10)).toBe(2);
  });
  it('mirar el mapa no cambia la partida ni gasta azar', () => {
    const g = Game.create(sysadmin, 'sysadmin', 99);
    const before = JSON.stringify(g.s);
    mapMarks(g);
    for (let y = 0; y < g.s.h; y++) for (let x = 0; x < g.s.w; x++) mapCell(g.s, x, y);
    expect(JSON.stringify(g.s)).toBe(before);
  });
});
