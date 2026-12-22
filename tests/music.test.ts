/** Las canciones están bien escritas y duran lo prometido. Cómo suenan solo se sabe escuchándolas. */
import { describe, expect, it } from 'vitest';
import { MUSIC } from '../src/themes/sysadmin/music';
import { sysadmin } from '../src/themes/sysadmin';
import { bars, midi, readLine, songSeconds } from '../src/ui/music';

describe('música', () => {
  it('lee las notas y alarga las ligadas', () => {
    expect([midi('A4'), midi('C4'), midi('G#3'), midi('Bb3')]).toEqual([69, 60, 56, 58]);
    const line = readLine('A4 - - . C5 . . . . . . . . . E5 -');
    expect(line[0]).toEqual({ note: 69, steps: 3 });
    expect(line[4]).toEqual({ note: 72, steps: 1 });
    expect(line[14]).toEqual({ note: 76, steps: 2 });
    expect(() => readLine('A4 . .')).toThrow();
    expect(() => midi('H2')).toThrow();
  });
  const { menu, classic, floors, boss, win, lose } = MUSIC;
  const cloud = MUSIC.acts![2];
  const loops = Object.entries({ menu, classic, boss, ...Object.fromEntries(floors.map((f, n) => [`piso ${n + 1}`, f])),
    'jefe del acto 2': cloud.boss, ...Object.fromEntries(cloud.floors.map((f, n) => [`acto 2, piso ${n + 1}`, f])),
    'jefe del acto 3': MUSIC.acts![3].boss, ...Object.fromEntries(MUSIC.acts![3].floors.map((f, n) => [`acto 3, piso ${n + 1}`, f])),
    'jefe del acto 4': MUSIC.acts![4].boss, ...Object.fromEntries(MUSIC.acts![4].floors.map((f, n) => [`acto 4, piso ${n + 1}`, f])) });
  it.each(loops)('el tema «%s» está bien escrito y tarda en repetirse', (_, song) => {
    expect(() => bars(song)).not.toThrow();
    expect(songSeconds(song)).toBeGreaterThanOrEqual(38);
    expect(songSeconds(song)).toBeLessThanOrEqual(75);
    // No sobra ninguna parte escrita.
    expect(Object.keys(song.parts).sort()).toEqual([...new Set(song.order)].sort());
  });
  it('hay un tema por piso del acto y los remates son cortos', () => {
    expect(floors).toHaveLength(sysadmin.acts![0].floors.length);
    expect(cloud.floors).toHaveLength(sysadmin.acts![1].floors.length);
    for (const song of [win, lose]) { expect(() => bars(song)).not.toThrow(); expect(songSeconds(song)).toBeLessThan(9); }
  });
  it('los pisos y la clásica tienen capa de combate', () => {
    for (const song of [classic, boss, ...floors, cloud.boss, ...cloud.floors]) expect(bars(song).some(b => b.hits.warKick || b.hits.warHat)).toBe(true);
  });
});
