/** Aspecto de la ambientación sysadmin: todo lo que la interfaz necesita para dibujarla. */
import type { Look } from '../look';
import { logo } from './logo';
import { highlight, live, room } from './office';
import { ledAt, mood, scenery } from './scenery';
import { actAmbient } from './scenery-act';
import { palette, sprites } from './sprites';

export const look: Look = {
  palette, sprites, logo, scenery, lights: ledAt, mood,
  ambient: (g, s, x, y, now, ox, oy) => { if (s.act !== undefined) actAmbient(g, s, x, y, now, ox, oy); },
  office: { room, live, highlight },
  /** Colores de las partículas al golpear cada enemigo. */
  blood: {
    bug: ['#e4533f', '#8f2a24'], worm: ['#9ad94f', '#4e8f2e'], trojan: ['#8a5230', '#fbd34a'], spyware: ['#fff3da', '#86f3e6'], miner: ['#fbd34a', '#a9a294'], ransomware: ['#e4533f', '#f2599f', '#fbd34a'],
    zombie: ['#9ad94f', '#4e8f2e', '#b5ab98'], tape: ['#8a5230', '#54301f', '#b5ab98'], leak: ['#86f3e6', '#2f9e9a', '#fbd34a'], dependency: ['#f7922d', '#fbd34a', '#a9561b'],
    bot: ['#b5ab98', '#86f3e6', '#e4533f'], waf: ['#e4533f', '#f7922d', '#8f2a24'], echo: ['#86f3e6', '#f2599f', '#fff3da'], scaler: ['#4796a0', '#9ad94f', '#fff3da'], pod: ['#f7922d', '#a9561b', '#fbd34a'],
  },
  /** Sprites que se voltean para mirar al jugador. */
  facing: ['worm', 'trojan', 'zombie', 'bot', 'echo'],
};
