import { describe, expect, it } from 'vitest';
import { InputBuffer } from '../src/ui/input-buffer';
import { BTN, navDir, nextBox, padSlot, padStick, pressed, type Box } from '../src/ui/pad-rules';

describe('mando', () => {
  it('detecta solo los botones recién pulsados', () => {
    expect(pressed([false, true, false], [true, true, false])).toEqual([0]);
    expect(pressed([], [false, true])).toEqual([1]);
    expect(pressed([true], [false])).toEqual([]);
  });

  it('la palanca tiene zona muerta y se normaliza', () => {
    expect(padStick(0.1, 0.1)).toBeNull();
    const v = padStick(0.9, 0)!;
    expect(v.x).toBeCloseTo(1); expect(v.y).toBeCloseTo(0);
    const d = padStick(0.6, 0.6)!;
    expect(Math.hypot(d.x, d.y)).toBeCloseTo(1);
  });

  it('para los menús hace falta empujar con ganas y manda el eje dominante', () => {
    expect(navDir(0.4, 0.1)).toBeNull();
    expect(navDir(0.9, 0.3)).toBe('right');
    expect(navDir(-0.9, 0.3)).toBe('left');
    expect(navDir(0.2, -0.9)).toBe('up');
    expect(navDir(0, 0.8)).toBe('down');
  });

  const col: Box[] = [{ x: 0, y: 0, w: 100, h: 20 }, { x: 0, y: 40, w: 100, h: 20 }, { x: 0, y: 80, w: 100, h: 20 }];
  it('el foco baja y sube por una columna y se para en los extremos', () => {
    expect(nextBox(col[0], col, 'down')).toBe(1);
    expect(nextBox(col[1], col, 'down')).toBe(2);
    expect(nextBox(col[2], col, 'down')).toBe(-1);
    expect(nextBox(col[1], col, 'up')).toBe(0);
    expect(nextBox(col[0], col, 'left')).toBe(-1);
  });
  it('en una rejilla va a lo más cercano hacia ese lado y prefiere no desviarse', () => {
    const grid: Box[] = [{ x: 0, y: 0, w: 50, h: 20 }, { x: 60, y: 0, w: 50, h: 20 }, { x: 0, y: 30, w: 50, h: 20 }, { x: 60, y: 30, w: 50, h: 20 }];
    expect(nextBox(grid[0], grid, 'right')).toBe(1);
    expect(nextBox(grid[0], grid, 'down')).toBe(2);
    expect(nextBox(grid[3], grid, 'left')).toBe(2);
    expect(nextBox(grid[3], grid, 'up')).toBe(1);
  });
  it('sin foco previo empieza por el primero y sin elementos no hay nada', () => {
    expect(nextBox(null, col, 'down')).toBe(0);
    expect(nextBox(null, [], 'down')).toBe(-1);
  });

  it('la cruceta da los objetos 1-4 y con el gatillo 5-8', () => {
    expect([BTN.up, BTN.right, BTN.down, BTN.left].map(b => padSlot(b, false))).toEqual([0, 1, 2, 3]);
    expect([BTN.up, BTN.right, BTN.down, BTN.left].map(b => padSlot(b, true))).toEqual([4, 5, 6, 7]);
    expect(padSlot(BTN.a, false)).toBeNull();
  });

  it('la palanca derecha apunta, las flechas mandan sobre ella y al soltar se queda sin apuntar', () => {
    const b = new InputBuffer(), none = () => null;
    b.setPad({ x: 1, y: 0 }, { x: 0, y: -1 });
    expect(b.read(none)).toMatchObject({ mx: 1, my: 0, aim: { x: 0, y: -1 } });
    b.press('arrowleft');
    expect(b.read(none).aim).toEqual({ x: -1, y: 0 });
    b.release('arrowleft'); b.consume();
    b.setPad(null, null);
    expect(b.read(none)).toMatchObject({ mx: 0, my: 0, aim: null });
  });
  it('el teclado manda sobre el mando al moverse', () => {
    const b = new InputBuffer();
    b.setPad({ x: 1, y: 0 }, null); b.press('a');
    expect(b.read(() => null).mx).toBe(-1);
  });
});
