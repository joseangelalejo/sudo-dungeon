import { describe, expect, it } from 'vitest';
import { markSeen, markWoke, memberByName, memberOf, nextLine, wakeLine } from '../src/engine/dialogue';
import { emptySave } from '../src/engine/save';
import { accept, evaluate, storyOf } from '../src/engine/story';
import { sysadmin } from '../src/themes/sysadmin';
import { sprites } from '../src/themes/sysadmin/sprites';

const theme = sysadmin, profile = () => emptySave().profile;

describe('diálogos', () => {
  it('todas las líneas tienen un personaje con retrato y ids únicos', () => {
    const ids = theme.story!.lines.map(l => l.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const l of theme.story!.lines) expect(memberOf(theme, l.who), l.id).toBeTruthy();
    for (const m of Object.values(theme.story!.cast)) expect(sprites[m.portrait], m.id).toBeTruthy();
  });

  it('los tickets los piden personajes que existen', () => {
    for (const t of theme.story!.tickets) expect(memberByName(theme, t.from), t.id).toBeTruthy();
  });

  it('la primera viñeta es Marga y no se repite una vez vista', () => {
    const p = profile();
    const first = nextLine(theme, p, 'arrive')!;
    expect(first.who).toBe('marga');
    markSeen(p, first.id); markSeen(p, first.id);
    expect(storyOf(p).seen).toEqual([first.id]);
    expect(nextLine(theme, p, 'arrive')?.id).not.toBe(first.id);
  });

  it('las viñetas esperan a su ticket, su acto o sus bajadas', () => {
    const p = profile();
    markSeen(p, 'a-marga-1');
    expect(nextLine(theme, p, 'arrive')).toBeNull();
    p.nights = 2;
    expect(nextLine(theme, p, 'arrive')?.id).toBe('a-aurelio-1');
    markSeen(p, 'a-aurelio-1');
    p.acts = { 1: { deepest: 3, wins: 0 } } as never;
    accept(theme, p, 'INC-0001'); evaluate(theme, p);
    expect(nextLine(theme, p, 'arrive')?.id).toBe('a-nacho-1');
  });

  it('el chat de guardia sale solo en su acto y piso', () => {
    const p = profile();
    expect(nextLine(theme, p, 'floor', { act: 1, floor: 1 })).toBeNull();
    expect(nextLine(theme, p, 'floor', { act: 1, floor: 2 })?.id).toBe('f-marga-1-2');
    expect(nextLine(theme, p, 'floor', { act: 2, floor: 2 })?.id).toBe('f-pablo-2-2');
    markSeen(p, 'f-marga-1-2');
    expect(nextLine(theme, p, 'floor', { act: 1, floor: 2 })).toBeNull();
  });

  it('la línea de las 3:00 solo tras morir, una por muerte, y rota entre bajadas', () => {
    const p = profile();
    expect(wakeLine(theme, p)).toBeNull();
    p.last = 'won'; expect(wakeLine(theme, p)).toBeNull();
    p.last = 'dead'; p.nights = 1;
    const a = wakeLine(theme, p)!;
    expect(a.on).toBe('wake');
    markWoke(p);
    expect(wakeLine(theme, p)).toBeNull();
    p.nights = 2; p.last = 'dead';
    expect(wakeLine(theme, p)!.id).not.toBe(a.id);
  });

  it('las líneas del acto 2 no salen con el acto 1 sin ganar', () => {
    const p = profile(); p.last = 'dead';
    const seen = new Set<string>();
    for (let n = 0; n < 12; n++) { p.nights = n; seen.add(wakeLine(theme, p)!.id); markWoke(p); }
    expect(seen.has('w-pablo')).toBe(false);
    expect(nextLine(theme, { ...p, nights: 9 }, 'arrive')?.who).not.toBe('pablo');
  });
});
