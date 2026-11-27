/** La campaña por actos: cuál se puede jugar, cómo empieza cada uno y qué pasa en una versión que no lo conoce. */
import { describe, expect, it } from 'vitest';
import { Game, floorsOf } from '../src/engine/game';
import { campaignOf } from '../src/engine/meta';
import { actOpen, actRunOf, chosenAct, emptySave, loadSave, trackAct, unknownActRun, validRun, type Profile } from '../src/engine/save';
import { blockedAct, openRuns } from '../src/engine/slots';
import { sysadmin } from '../src/themes/sysadmin';

const cls = sysadmin.classes[0], [act1, act2] = sysadmin.acts!;
/** Lo que se publica mientras el acto 2 está en construcción. */
const published = { ...sysadmin, acts: [act1] };
const start = (act: number, seed = 5) => Game.create(sysadmin, cls.id, seed, undefined, { ...campaignOf(sysadmin, cls, emptySave().profile), act, routes: true });
const beaten: Profile = { loadout: {}, acts: { '1': { deepest: 4, wins: 1 } } };
const copy = <T>(v: T): T => JSON.parse(JSON.stringify(v));

describe('elegir acto', () => {
  it('el acto 2 se abre al vencer el acto 1, y no solo por llegar al final', () => {
    expect(actOpen(sysadmin, { loadout: {} }, 1)).toBe(true);
    expect(actOpen(sysadmin, { loadout: {}, acts: { '1': { deepest: 4, wins: 0 } } }, 2)).toBe(false);
    expect(actOpen(sysadmin, beaten, 2)).toBe(true);
    expect(actOpen(sysadmin, beaten, 3)).toBe(false);
  });
  it('sin pedir nada se baja al último abierto; uno cerrado no se puede forzar', () => {
    expect(chosenAct(sysadmin, { loadout: {} }, 2)).toBe(act1);
    expect(chosenAct(sysadmin, beaten)).toBe(act2);
    expect(chosenAct(sysadmin, beaten, 1)).toBe(act1);
    expect(chosenAct(published, beaten, 2)?.id).toBe(1);
  });
  it('la victoria de un acto queda en su propia cuenta', () => {
    const profile = copy(beaten), run = start(2).s;
    trackAct(profile, run);
    expect(profile.acts).toEqual({ '1': { deepest: 4, wins: 1 }, '2': { deepest: 1, wins: 0 } });
  });
});

describe('el acto 2 al empezar', () => {
  it('el acto 1 empieza sin elecciones pendientes', () => {
    const s = start(1).s;
    expect(s.offer ?? null).toBeNull();
    expect(s.picks).toBeUndefined();
  });
  it('deja elegir 2 parches antes de jugar', () => {
    const g = start(2);
    expect(g.s.offer).toHaveLength(3);
    expect(g.s.picks).toBe(1);
    expect(g.choose(0)).toBe(true);
    expect(g.choosing).toBe(true);
    expect(g.s.picks).toBeUndefined();
    expect(g.choose(0)).toBe(true);
    expect(g.choosing).toBe(false);
    expect(g.s.player.patches).toHaveLength(2);
  });
  it('si se guarda a medias de elegir, se sigue eligiendo al volver', () => {
    const g = start(2);
    const saved = copy(g.s);
    expect(validRun(saved, sysadmin)).toBe(true);
    const back = new Game(sysadmin, saved);
    back.choose(1); back.choose(1);
    expect(back.s.player.patches).toHaveLength(2);
    expect(back.choosing).toBe(false);
  });
  it('tiene sus 4 pisos y da sus commits al bajar', () => {
    const g = start(2);
    g.choose(0); g.choose(0);
    expect(floorsOf(sysadmin, g.s)).toBe(4);
    expect(g.floorDef!.name).toBe('La DMZ');
    const gained: number[] = [];
    for (let floor = 2; floor <= 4; floor++) {
      const before = g.s.shards ?? 0;
      Object.assign(g.s.player, { x: g.s.stairs!.x + 0.5, y: g.s.stairs!.y + 0.5 });
      expect(g.descend()).toBe(true);
      gained.push(g.s.shards! - before);
      while (g.choosing) g.choose(0);
    }
    expect(gained).toEqual([3, 4, 5]);
  });
});

describe('una versión sin el acto 2', () => {
  const save = () => { const d = emptySave(); d.profile = copy(beaten); d.actRun = copy(start(2).s); return d; };
  it('no lo abre ni deja empezar otro encima', () => {
    const d = save();
    expect(actRunOf(d, published)).toBeNull();
    expect(unknownActRun(d, published)).toBe(true);
    expect(openRuns(d, published, true)).toEqual([]);
    expect(blockedAct(d, published, true)).toBe(true);
  });
  it('al cargar el guardado lo conserva tal cual, con el avance de cada acto', () => {
    const d = save(); trackAct(d.profile, d.actRun!);
    const back = loadSave(copy(d), published).save;
    expect(back.actRun).toEqual(d.actRun);
    expect(back.profile.acts).toEqual(d.profile.acts);
  });
  it('la versión que sí lo conoce lo continúa', () => {
    expect(openRuns(save(), sysadmin, true)).toHaveLength(1);
  });
});
