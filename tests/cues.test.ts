import { describe, expect, it } from 'vitest';
import { reveal } from '../src/engine/fov';
import { Game } from '../src/engine/game';
import { BAG } from '../src/engine/gear';
import { FLOOR } from '../src/engine/map';
import { campaignOf } from '../src/engine/meta';
import { emptySave } from '../src/engine/save';
import type { Pos } from '../src/engine/types';
import { sysadmin } from '../src/themes/sysadmin';
import { cuesFor } from '../src/ui/cues';

/** El segundo piso del acto, vacío, con el jugador a `far` casillas de la máquina. */
function scene(far: number) {
  const cls = sysadmin.classes[0];
  const g = Game.create(sysadmin, cls.id, 5, undefined, { ...campaignOf(sysadmin, cls, emptySave().profile), act: sysadmin.acts![0].id });
  g.s.floor = 2; g.buildFloor();
  const target: Pos = { x: g.s.shop!.x, y: g.s.shop!.y };
  g.s.enemies = []; g.s.items = []; g.s.loot = []; g.s.chests = [];
  const stand = (d: number) => {
    const p = [[-1, 0], [1, 0], [0, 1], [0, -1]].map(([dx, dy]) => ({ x: target.x + dx * d, y: target.y + dy * d }))
      .find(q => g.s.tiles[Math.floor(q.y) * g.s.w + Math.floor(q.x)] === FLOOR)!;
    Object.assign(g.s.player, p); reveal(g.s);
  };
  stand(far);
  return { g, target, stand };
}
const texts = (g: Game, touch = false) => cuesFor(g, touch).filter(c => c.kind !== 'stairs').map(c => c.text);

describe('pistas de lo que se puede usar', () => {
  it('la escalera: qué es, que hay que ponerse encima y cómo bajar', () => {
    const { g } = scene(1);
    g.s.shop = null;
    const st = g.s.stairs!, say = (touch = false) => cuesFor(g, touch).find(c => c.kind === 'stairs')?.text;
    g.s.seen[st.y * g.s.w + st.x] = true as never;
    Object.assign(g.s.player, { x: st.x + 6.5, y: st.y + 0.5 });
    expect(say()).toBe('SALIDA');
    g.s.player.x = st.x + 2.5;
    expect(say()).toBe('Ponte encima');
    g.s.player.x = st.x + 0.5;
    expect(say()).toBe('Enter · Bajar');
    expect(say(true)).toBe('Toca «Bajar de piso»');
    g.s.shop = { x: st.x + 1, y: st.y + 0.5, stock: [] };
    expect(say()).not.toContain('Enter');
  });
  it('la tienda: de cerca pide acercarse y a distancia de compra dice qué pulsar', () => {
    const { g, stand } = scene(2);
    expect(texts(g)).toEqual(['Tienda: acércate']);
    stand(1);
    expect(texts(g)).toEqual(['Enter · Tienda']);
    expect(texts(g, true)).toEqual(['Toca 🛒']);
  });
  it('cofres y objetos: solo se explica lo más cercano, y un cofre abierto ya no', () => {
    const { g, target } = scene(1.5);
    g.s.shop = null;
    g.s.chests = [{ ...target, open: false }];
    expect(texts(g)).toEqual(['Acércate para abrir']);
    g.s.items = [{ def: 'backup', ...target }];
    expect(texts(g)).toHaveLength(1);
    g.s.chests[0].open = true;
    expect(texts(g)).toEqual(['Pisa para coger']);
  });
  it('avisa cuando no cabe', () => {
    const { g, target } = scene(1.5);
    g.s.shop = null;
    const piece = { uid: 99, slot: 'armor' as const, base: 'vpn', rarity: 0 as const, bonus: 0 };
    g.s.loot = [{ ...target, gear: piece }];
    g.s.player.gear!.armor = { ...piece, uid: 98 };
    g.s.player.bag = Array.from({ length: BAG }, (_, i) => ({ ...piece, uid: i + 1 }));
    expect(texts(g)).toEqual(['Mochila llena']);
  });
  it('un enemigo disfrazado de objeto no se delata, y en pleno combate lo del suelo calla', () => {
    const { g, target } = scene(1.5);
    g.s.shop = null;
    const trojan = { uid: 500, def: 'trojan', ...target, hp: 10, maxHp: 10, awake: false, cooldown: 0 };
    g.s.enemies = [trojan as never];
    expect(texts(g)).toEqual(['Pisa para coger']);
    g.s.items = [{ def: 'backup', ...target }];
    g.s.enemies = [{ ...trojan, uid: 501, def: 'bug', awake: true } as never];
    expect(texts(g)).toEqual([]);
  });
  it('no cambia nada de la partida', () => {
    const { g } = scene(1);
    const before = JSON.stringify(g.s);
    cuesFor(g, false); cuesFor(g, true);
    expect(JSON.stringify(g.s)).toBe(before);
  });
});
