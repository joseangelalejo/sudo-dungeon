import type { GameState } from '../engine/types';

export interface Light { x: number; y: number; color: string }
export interface Look {
  palette: Record<string, string>;
  sprites: Record<string, string[][]>;
  logo: (sprite: (name: string) => HTMLCanvasElement) => HTMLCanvasElement;
  /** Suelo y paredes de un piso, a la resolución del arte. */
  scenery: (s: GameState) => HTMLCanvasElement;
  /** Luces que parpadean en una casilla. */
  lights: (s: GameState, x: number, y: number, now: number) => Light[];
  blood: Record<string, string[]>;
  facing: string[];
}
