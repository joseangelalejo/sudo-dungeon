import { describe, expect, it } from 'vitest';
import { achievedOf, award } from '../src/engine/achievements';
import { emptySave, loadSave } from '../src/engine/save';
import { keep, storyOf } from '../src/engine/story';
import { theme } from '../src/themes/active';

const defs = theme.achievements!;
const fresh = () => emptySave();

describe('logros', () => {
  it('los ids son únicos y legibles para Steam', () => {
    const ids = defs.map(d => d.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9_]+$/);
  });
  it('un perfil vacío no tiene ninguno', () => {
    const s = fresh();
    expect(award(defs, s.meta, s.profile)).toEqual([]);
    expect(achievedOf(s.profile)).toEqual([]);
  });
  it('se conceden una sola vez y no se quitan', () => {
    const s = fresh();
    s.meta.runs = 1; s.meta.bestFloor = 3; s.meta.kills = 120;
    expect(award(defs, s.meta, s.profile).map(d => d.id).sort()).toEqual(['kills_100', 'piso_3', 'primera_guardia']);
    expect(award(defs, s.meta, s.profile)).toEqual([]);
    s.meta.kills = 0; s.meta.bestFloor = 0;
    award(defs, s.meta, s.profile);
    expect(achievedOf(s.profile)).toHaveLength(3);
  });
  it('actos, mejoras y tickets cuentan', () => {
    const s = fresh();
    s.profile.acts = { 1: { deepest: 5, wins: 1 }, 2: { deepest: 3, wins: 1 }, 3: { deepest: 4, wins: 1 }, 4: { deepest: 4, wins: 1 } };
    s.profile.upgrades = { hp: 3, cpu: 2 } as never;
    const story = storyOf(s.profile); story.done = ['a', 'b', 'c', 'd', 'e', 'INC-0000']; keep(s.profile, story);
    const ids = award(defs, s.meta, s.profile).map(d => d.id);
    expect(ids).toEqual(expect.arrayContaining(['nube', 'nube_victoria', 'soc', 'soc_victoria', 'borde', 'borde_victoria', 'mejoras_5', 'tickets_5', 'inc_0000']));
    expect(ids).not.toContain('tickets_10');
  });
  it('el secreto está marcado como tal', () => {
    expect(defs.find(d => d.id === 'inc_0000')?.secret).toBe(true);
  });
  it('sobreviven a guardar y cargar, y un campo roto se ignora', () => {
    const s = fresh(); s.meta.runs = 1; award(defs, s.meta, s.profile);
    const back = loadSave(JSON.parse(JSON.stringify(s)), theme).save;
    expect(achievedOf(back.profile)).toEqual(['primera_guardia']);
    expect(achievedOf({ loadout: {}, achievements: 'x' } as never)).toEqual([]);
    expect(achievedOf({ loadout: {}, achievements: ['a', 3, null] } as never)).toEqual(['a']);
  });
});
