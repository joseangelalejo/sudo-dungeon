/** La partida clásica tiene que jugarse exactamente igual que en a30a23d, antes del acto 1. */
import { describe, expect, it } from 'vitest';
import { classicPrint, CASES } from './classic-print';
import expected from './fixtures/classic-a30a23d.json';

describe('partida clásica sin cambios', () => {
  it.each(CASES)('%s con %s, semilla %i', (cls, arm, seed) => {
    expect(classicPrint(cls, arm, seed)).toBe((expected as Record<string, string>)[`${cls}/${arm}/${seed}`]);
  });
});
