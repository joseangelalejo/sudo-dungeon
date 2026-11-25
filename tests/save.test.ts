import { describe, expect, it } from 'vitest';
import { Game, IDLE } from '../src/engine/game';
import { emptySave, loadSave, SAVE_VERSION } from '../src/engine/save';
import { sysadmin } from '../src/themes/sysadmin';
import published from './fixtures/saves-v1.json';

/** Guardados reales generados con la versión publicada antes de este cambio (commit fc06e8c). */
const fixtures = published as any[];
const copy = <T>(v: T): T => JSON.parse(JSON.stringify(v));

describe('guardados de la versión publicada', () => {
  it.each(fixtures.map((f, i) => [f.run.player.cls, i]))('el de %s conserva estadísticas e intento, y se puede seguir jugando', (_, i) => {
    const old = copy(fixtures[i as number]);
    const { save, converted, dropped, newer } = loadSave(copy(old), sysadmin);
    expect({ converted, dropped, newer }).toEqual({ converted: true, dropped: false, newer: false });
    expect(save.version).toBe(SAVE_VERSION);
    expect(save.updatedAt).toBe(old.updatedAt);
    expect(save.meta).toEqual(old.meta);
    expect(save.run).toEqual(old.run);
    expect(save.profile).toEqual({ loadout: {} });
    const g = new Game(sysadmin, save.run!);
    for (let t = 0; t < 600 && g.s.status === 'playing'; t++) g.step({ ...IDLE, mx: t % 80 < 40 ? 1 : -1, attack: true });
    expect(Number.isFinite(g.s.player.x + g.s.player.y + g.s.player.hp)).toBe(true);
    expect(g.s.enemies.every(e => Number.isFinite(e.x + e.y + e.hp + e.cooldown))).toBe(true);
  });
});

describe('formato de guardado', () => {
  it('convertir dos veces no cambia nada', () => {
    const once = loadSave(copy(fixtures[0]), sysadmin).save, twice = loadSave(copy(once), sysadmin);
    expect(twice.save).toEqual(once);
    expect(twice.converted).toBe(false);
  });
  it('sin datos, o con basura, devuelve un guardado vacío', () => {
    for (const raw of [null, undefined, 7, 'x', []]) expect(loadSave(raw, sysadmin).save).toEqual(emptySave());
  });
  it('un intento ilegible se aparta sin perder las estadísticas', () => {
    const raw = copy(fixtures[1]); raw.run.enemies[0].def = 'dragon';
    const out = loadSave(raw, sysadmin);
    expect(out.dropped).toBe(true);
    expect(out.save.run).toBeNull();
    expect(out.save.meta).toEqual(fixtures[1].meta);
  });
  it('las partidas por turnos antiguas no se continúan', () => {
    const out = loadSave({ updatedAt: 5, meta: { runs: 1, wins: 0, kills: 2, bestFloor: 1 }, run: { version: 1 } }, sysadmin);
    expect(out.save.run).toBeNull();
    expect(out.save.meta.kills).toBe(2);
  });
  it('lo de una versión más nueva se marca para no sobrescribirlo', () => {
    expect(loadSave({ ...copy(fixtures[0]), version: SAVE_VERSION + 1 }, sysadmin).newer).toBe(true);
    const raw = copy(fixtures[0]); raw.run.version = 3;
    expect(loadSave(raw, sysadmin).newer).toBe(true);
  });
  it('conserva campos que todavía no conoce', () => {
    const raw = { ...loadSave(copy(fixtures[0]), sysadmin).save, extra: { a: 1 } } as any;
    raw.profile.later = [1, 2];
    const out = loadSave(raw, sysadmin).save as any;
    expect(out.extra).toEqual({ a: 1 });
    expect(out.profile.later).toEqual([1, 2]);
  });
  it('el progreso permanente no depende del intento', () => {
    const save = loadSave(copy(fixtures[2]), sysadmin).save;
    save.profile.loadout.devops = 'hammer'; save.run = null;
    const out = loadSave(copy(save), sysadmin).save;
    expect(out.profile.loadout).toEqual({ devops: 'hammer' });
    expect(out.meta).toEqual(fixtures[2].meta);
  });
});
