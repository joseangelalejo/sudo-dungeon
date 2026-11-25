import { describe, expect, it } from 'vitest';
import { InputBuffer } from '../src/ui/input-buffer';
import { stickMove, STICK_DEAD } from '../src/ui/input-rules';
import { hitStop } from '../src/ui/feel';
import { fitView, WIDE } from '../src/ui/view';

const none = () => null;

describe('pulsaciones cortas', () => {
  it.each([' ', 'd', 'arrowup'])('"%s" pulsada y soltada sin ningún tick por medio no se pierde', key => {
    const b = new InputBuffer();
    b.press(key); b.release(key);
    // Pantalla rápida: varios fotogramas miran la entrada antes de que toque un tick.
    b.read(none); b.read(none);
    const input = b.read(none);
    expect(input.attack || input.mx !== 0 || !!input.aim).toBe(true);
    b.consume();
    expect(b.read(none)).toEqual({ mx: 0, my: 0, aim: null, attack: false, dodge: false });
  });
  it('lo mismo con la esquiva y con un clic en el tablero', () => {
    const b = new InputBuffer();
    b.pressDodge(); b.boardDown(1); b.pointerUp(1);
    b.read(none);
    const input = b.read(() => ({ x: 1, y: 0 }));
    expect(input.dodge).toBe(true);
    expect(input.aim).toEqual({ x: 1, y: 0 });
  });
});
describe('varios dedos a la vez', () => {
  it('levantar otro dedo (el del joystick) no corta el ataque mantenido en el tablero', () => {
    const b = new InputBuffer(), board = () => ({ x: 0, y: 1 });
    b.boardDown(7); b.consume();
    b.pointerUp(3);
    expect(b.read(board).aim).toEqual({ x: 0, y: 1 });
    b.pointerUp(7);
    expect(b.read(board).aim).toBeNull();
  });
  it('joystick y botón de ataque funcionan a la vez', () => {
    const b = new InputBuffer();
    b.setStick(0.9, 0); b.press(' ');
    expect(b.read(none)).toMatchObject({ mx: 1, my: 0, attack: true });
    b.setStick(null);
    expect(b.read(none)).toMatchObject({ mx: 0, attack: true });
  });
});
describe('joystick', () => {
  it('tiene zona muerta', () => { expect(stickMove(STICK_DEAD * 0.9, 0)).toBeNull(); });
  it('da la dirección exacta, a velocidad completa', () => {
    const m = stickMove(0.3, 0.3)!;
    expect(Math.hypot(m.x, m.y)).toBeCloseTo(1, 9);
    expect(m.x).toBeCloseTo(m.y, 9);
  });
});
describe('parada de impacto', () => {
  it('se nota más cuanto más gordo es el golpe', () => {
    expect(hitStop(['hit'], 'slam')).toBeGreaterThan(hitStop(['hit'], 'sweep'));
    expect(hitStop(['hit', 'skill'], 'sweep')).toBeGreaterThan(hitStop(['hit'], 'slam'));
  });
  it('disparar no entrecorta la partida; matar sí se nota un poco', () => {
    expect(hitStop(['hit'], 'shot')).toBe(0);
    expect(hitStop(['hit', 'kill'], 'shot')).toBeGreaterThan(0);
  });
  it('sin golpes no hay parada y nunca pasa de un quinto de segundo', () => {
    expect(hitStop(['pickup', 'shoot', 'warn', 'dodge'], 'sweep')).toBe(0);
    expect(hitStop(['death', 'hurt', 'hit', 'skill'], 'slam')).toBeLessThan(0.2);
  });
});
describe('tamaño de la vista', () => {
  it('en pantallas anchas, la de siempre', () => {
    for (const [w, h] of [[880, 650], [768, 900], [532, 390], [1024, 700]]) expect(fitView(w, h)).toEqual(WIDE);
  });
  it('en un móvil en vertical, menos ancho y más grande', () => {
    const v = fitView(390, 520);
    expect(v.w).toBe(11);
    expect(v.h).toBeGreaterThanOrEqual(11);
    expect(v.h).toBeLessThanOrEqual(14);
  });
});
