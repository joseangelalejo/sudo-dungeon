/** Aspecto de la ambientación sysadmin: todo lo que la interfaz necesita para dibujarla. */
import type { Look } from '../look';
import { logo } from './logo';
import { highlight, live, room } from './office';
import { ledAt, scenery } from './scenery';
import { palette, sprites } from './sprites';

export const look: Look = {
  palette, sprites, logo, scenery, lights: ledAt, office: { room, live, highlight },
  /** Colores de las partículas al golpear cada enemigo. */
  blood: {
    bug: ['#e4533f', '#8f2a24'], worm: ['#9ad94f', '#4e8f2e'], trojan: ['#8a5230', '#fbd34a'], spyware: ['#fff3da', '#86f3e6'], miner: ['#fbd34a', '#a9a294'], ransomware: ['#e4533f', '#f2599f', '#fbd34a'],
  },
  /** Sprites que se voltean para mirar al jugador. */
  facing: ['worm', 'trojan'],
};
