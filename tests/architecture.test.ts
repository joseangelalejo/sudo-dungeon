/** El motor no sabe nada de la ambientación, y la interfaz solo la conoce por themes/active. */
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Game, IDLE } from '../src/engine/game';
import type { Theme } from '../src/engine/types';
import { sysadmin } from '../src/themes/sysadmin';

const read = (dir: string) => readdirSync(dir).map(f => [`${dir}/${f}`, readFileSync(`${dir}/${f}`, 'utf8')] as const);
const imports = (code: string) => [...code.matchAll(/from\s+'([^']+)'/g)].map(m => m[1]);

describe('separación entre motor y ambientación', () => {
  it('el motor no importa temas ni interfaz, ni toca el navegador', () => {
    for (const [file, code] of read('src/engine')) {
      for (const from of imports(code)) expect(from, file).toMatch(/^\.\//);
      expect(code, file).not.toMatch(/\b(document|window|localStorage|requestAnimationFrame|Math\.random|Date\.now)\b/);
    }
  });
  it('la interfaz entra a la ambientación por themes/active', () => {
    for (const [file, code] of read('src/ui')) for (const from of imports(code)) if (from.includes('themes/')) expect(from, file).toBe('../themes/active');
  });
  it('el motor funciona con otra ambientación y no se le escapa ningún texto de esta', () => {
    // La misma estructura con otros nombres e identificadores, como haría una versión de fantasía.
    const id = (x: string) => `f_${x}`;
    const text = Object.fromEntries(Object.keys(sysadmin.text).map(k => [k, () => 'texto']));
    const other: Theme = {
      ...sysadmin, id: 'fantasia', bossId: id(sysadmin.bossId), minionId: id(sysadmin.minionId),
      words: { hp: 'Vida', energy: 'Maná', hazard: 'La maldición', stairs: 'la escalera' },
      text: { ...text, start: 'texto', stairsFound: 'texto', noStairs: 'texto', lastFloor: 'texto', inventoryFull: 'texto', maxed: 'texto', noEnergy: 'texto', noTargetReach: 'texto', noTargetNear: 'texto', nothingToClean: 'texto' } as unknown as Theme['text'],
      classes: sysadmin.classes.map(c => ({ ...c, id: id(c.id), name: 'Héroe', skills: c.skills.map(k => ({ ...k, name: 'Hechizo' })) as typeof c.skills, weapons: c.weapons.map(w => ({ ...w, id: id(w.id), name: 'Arma' })) as typeof c.weapons })),
      enemies: sysadmin.enemies.map(e => ({ ...e, id: id(e.id), name: 'Monstruo' })),
      items: sysadmin.items.map(i => ({ ...i, id: id(i.id), name: 'Objeto' })),
      effects: sysadmin.effects.map(e => ({ ...e, id: id(e.id), name: 'Encantamiento' })),
      patches: sysadmin.patches.map(d => ({ ...d, id: id(d.id), name: 'Bendición', requires: d.requires && id(d.requires) })),
    };
    for (const c of other.classes) for (const w of c.weapons) {
      const g = Game.create(other, c.id, 5, w.id);
      for (let floor = 1; floor <= other.floors; floor++) {
        g.s.floor = floor; g.buildFloor(); g.s.player.hp = g.s.player.maxHp = 9999;
        for (let t = 0; t < 400; t++) {
          g.step({ ...IDLE, mx: Math.sin(t / 40) > 0 ? 1 : -1, my: Math.cos(t / 55) > 0 ? 1 : -1, attack: true, dodge: t % 90 === 0 });
          if (t % 100 === 0) { g.choose(0); g.skill(0); g.skill(1); g.use(0); g.descend(); g.equip(0); g.sell('gear', 0); g.buy(0); }
        }
      }
      expect(g.s.log.join(' ')).not.toMatch(/bug|ransomware|CPU|integridad|backup|infección/i);
    }
  });
});
