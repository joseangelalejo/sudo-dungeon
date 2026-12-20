import { describe, expect, it } from 'vitest';
import { Game } from '../src/engine/game';
import { campaignOf } from '../src/engine/meta';
import { emptySave, loadSave } from '../src/engine/save';
import { MAX_ACCEPTED, accept, acceptedOf, available, dailyOf, drop, evaluate, progress, storyOf } from '../src/engine/story';
import { sysadmin } from '../src/themes/sysadmin';

const theme = sysadmin, cls = theme.classes[0];
const profile = () => emptySave().profile;
const run = (seed = 1) => Game.create(theme, cls.id, seed, undefined, { ...campaignOf(theme, cls, profile()), act: 1, routes: true });

describe('tickets', () => {
  it('al principio solo están los que no piden nada antes ni un acto cerrado', () => {
    const ids = available(theme, profile()).map(t => t.id);
    expect(ids).toEqual(['INC-0001', 'INC-0007', 'INC-0020']);
  });

  it('aceptar tiene tope y se puede dejar', () => {
    const p = profile();
    expect(accept(theme, p, 'INC-0002')).toBe(false);
    for (const id of ['INC-0001', 'INC-0007', 'INC-0020']) expect(accept(theme, p, id)).toBe(true);
    expect(storyOf(p).accepted).toHaveLength(MAX_ACCEPTED);
    expect(accept(theme, p, 'INC-0001')).toBe(false);
    expect(drop(p, 'INC-0007')).toBe(true);
    expect(acceptedOf(theme, p).map(t => t.id)).toEqual(['INC-0001', 'INC-0020']);
  });

  it('los de piso y de victoria cuentan de forma retroactiva y pagan una sola vez', () => {
    const p = profile();
    p.acts = { 1: { deepest: 3, wins: 0 } };
    accept(theme, p, 'INC-0001');
    const solved = evaluate(theme, p);
    expect(solved.map(t => t.id)).toEqual(['INC-0001']);
    expect(p.shards).toBe(3);
    expect(evaluate(theme, p)).toEqual([]);
    expect(p.shards).toBe(3);
    expect(available(theme, p).map(t => t.id)).toContain('INC-0002');
    expect(available(theme, p).map(t => t.id)).not.toContain('INC-0001');
  });

  it('los de un intento solo cuentan con el intento delante', () => {
    const p = profile(), g = run();
    p.nights = 1; // el ticket del día de esta bajada cuenta cajas, no bajas
    accept(theme, p, 'INC-0007');
    g.s.kills = 19;
    expect(evaluate(theme, p, g.s)).toEqual([]);
    expect(evaluate(theme, p)).toEqual([]);
    g.s.kills = 20;
    expect(evaluate(theme, p, g.s).map(t => t.id)).toEqual(['INC-0007']);
    expect(p.shards).toBe(5);
  });

  it('cajas y etapas de Pipeline se cuentan en el intento', () => {
    const p = profile(), g = run();
    accept(theme, p, 'INC-0020');
    g.s.tally = { chests: 4, stages: 0 };
    expect(evaluate(theme, p, g.s).map(t => t.id)).toEqual(['INC-0020']);
    expect(progress(theme.story!.tickets.find(t => t.id === 'INC-0012')!, p, g.s)).toEqual({ have: 0, need: 3 });
  });

  it('los del acto 2 esperan a que el acto 1 esté ganado', () => {
    const p = profile();
    p.acts = { 1: { deepest: 4, wins: 1 } };
    accept(theme, p, 'INC-0001'); evaluate(theme, p);
    accept(theme, p, 'INC-0002'); evaluate(theme, p);
    const ids = available(theme, p).map(t => t.id);
    expect(ids).toContain('INC-0030');
    expect(ids).toContain('INC-0012');
    expect(ids).not.toContain('INC-0031');
  });

  it('el ticket del día cambia con cada bajada y se paga una vez por bajada', () => {
    const p = profile(), g = run();
    const first = dailyOf(theme, p)!;
    g.s.kills = 99; g.s.tally = { chests: 9, stages: 0 };
    expect(evaluate(theme, p, g.s).map(t => t.id)).toEqual([first.id]);
    expect(evaluate(theme, p, g.s)).toEqual([]);
    p.nights = 1;
    expect(dailyOf(theme, p)!.id).not.toBe(first.id);
    expect(evaluate(theme, p, g.s)).toHaveLength(1);
  });

  it('el estado es opcional: un perfil sin él o con basura no rompe nada y se conserva al cargar', () => {
    const p = profile();
    expect(storyOf(p)).toEqual({ accepted: [], done: [], seen: [], day: undefined, wake: undefined });
    (p as any).story = { accepted: [3, 'INC-0001', null], done: 'x' };
    expect(storyOf(p).accepted).toEqual(['INC-0001']);
    const save = emptySave(); accept(theme, save.profile, 'INC-0001');
    const back = loadSave(JSON.parse(JSON.stringify(save)), theme).save;
    expect(storyOf(back.profile).accepted).toEqual(['INC-0001']);
  });

  it('un tema sin historia no tiene tickets', () => {
    const bare = { ...theme, story: undefined };
    expect(available(bare, profile())).toEqual([]);
    expect(dailyOf(bare, profile())).toBeNull();
  });
});
