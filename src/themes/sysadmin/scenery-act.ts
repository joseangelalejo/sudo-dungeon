/** Los cuatro ambientes del acto 1. La partida clásica sigue con el sótano de scenery.ts. */
import { WALL } from '../../engine/map';
import type { GameState } from '../../engine/types';
import { ART, disc, line, makeCanvas, noise } from '../../ui/pixel';
import type { Light, Mood } from '../look';
import { sysadmin } from './index';
import { actOf } from '../../engine/game';

type Rect = (x: number, y: number, w: number, h: number, color: string) => void;
interface Tile { g: CanvasRenderingContext2D; rect: Rect; x: number; y: number; px: number; py: number; seed: number; open: (dx: number, dy: number) => boolean }
interface Style {
  floors: string[]; grain: [string, string]; shadow: string;
  /** Techo del muro, sus cantos (claro y oscuro) y el borde de arriba del frente. */
  top: string; speck: string; edge: [string, string]; lip: string; front: string;
  floor: (t: Tile) => void;
  /** Frente de un muro que da a una sala: 12 píxeles de alto desde py + 3. */
  face: (t: Tile, kind: number) => void;
  /** Qué luces parpadean en un frente de ese tipo. */
  lights: (kind: number, x: number, y: number, now: number) => Light[];
  mood: Mood;
}
const blink = (x: number, y: number, u: number, now: number) => !!(Math.floor(now / (240 + noise(x, y, u) * 600) + u) % 3);

/** Cuarto de cableado: paneles de parcheo, mazos de colores, luz ámbar y LED azules. */
const wiring: Style = {
  floors: ['#5a4c40', '#554739', '#5e5043', '#52453a'], grain: ['#493c31', '#6d5c4b'], shadow: '18,10,6',
  top: '#2a1d14', speck: '#37271b', edge: ['#7d5c3c', '#4f3a28'], lip: '#a67c4b', front: '#33261c',
  floor({ g, rect, x, y, px, py, seed, open }) {
    // Mazos de cables pegados al muro, de lado a lado de la casilla.
    if (!open(0, -1) && noise(x, y, seed + 7) < 0.55) ['#2f8fd0', '#fbd34a', '#d8503c', '#9ad94f'].forEach((c, i) => {
      for (let u = 0; u < ART; u++) rect(px + u, py + 5 + i + Math.round(Math.sin((x * ART + u) / 9 + i) * 1.2), 1, 1, c);
      if (noise(x, i, seed) < 0.12) rect(px + 7, py + 4, 2, 6, '#e8e0c8'); // brida
    });
    else if (noise(x, y, seed + 8) < 0.07) { // un latiguillo suelto
      const c = ['#2f8fd0', '#fbd34a', '#d8503c'][Math.floor(noise(x, y, 2) * 3)];
      line(g, px + 2, py + 11, px + 7, py + 6, c); line(g, px + 7, py + 6, px + 12, py + 10, c);
      rect(px + 12, py + 9, 3, 3, '#cfc8b4'); rect(px, py + 10, 3, 3, '#cfc8b4');
    }
  },
  face({ rect, x, y, px, py, seed }, kind) {
    if (kind < 0.68) { // panel de parcheo con latiguillos que cuelgan
      rect(px + 1, py + 3, 14, 12, '#40444a'); rect(px + 1, py + 3, 14, 1, '#858b92');
      for (let row = 0; row < 2; row++) for (let i = 0; i < 4; i++) { rect(px + 2 + i * 3, py + 5 + row * 4, 2, 2, '#0f0c0b'); rect(px + 2 + i * 3, py + 5 + row * 4, 1, 1, '#c9a95e'); }
      for (let i = 0; i < 3; i++) if (noise(x, y, seed + i + 30) < 0.6) {
        const c = ['#2f8fd0', '#fbd34a', '#d8503c', '#9ad94f'][Math.floor(noise(x, i, y) * 4)], from = px + 2 + i * 4, drop = 4 + Math.floor(noise(y, x, i) * 5);
        rect(from, py + 6, 1, drop, c); rect(from + 1, py + 6 + drop, 3, 1, c); rect(from + 4, py + 7, 1, drop, c);
      }
    } else if (kind < 0.86) { // bajante de cables
      ['#2f8fd0', '#d8503c', '#fbd34a', '#26201c', '#9ad94f'].forEach((c, i) => rect(px + 3 + i * 2, py + 3, 2, 13, c));
      rect(px + 2, py + 7, 12, 2, '#cfc8b4');
    } else { // cuadro eléctrico
      rect(px + 3, py + 4, 10, 10, '#8b8f8a'); rect(px + 4, py + 5, 8, 8, '#a9ada6'); rect(px + 6, py + 7, 4, 3, '#fbd34a'); rect(px + 7, py + 8, 2, 1, '#2b1d17'); rect(px + 11, py + 9, 1, 2, '#2b1d17');
    }
  },
  lights: (kind, x, y, now) => kind < 0.68
    ? [0, 1, 2].filter(u => noise(x, y, u + 30) > 0.3 && blink(x, y, u, now)).map(u => ({ x: x * ART + 3 + u * 4, y: y * ART + 13, color: '#6fc3ff' })) : [],
  mood: { near: 'rgba(255,178,66,.13)', mid: 'rgba(130,70,10,.09)', far: 'rgba(18,9,2,.62)' },
};

/** Archivo de cintas: estanterías, cajas de cartón y penumbra verdosa. */
const tapes: Style = {
  floors: ['#3f463a', '#3b4237', '#43493d', '#394035'], grain: ['#323a2f', '#4f5746'], shadow: '6,14,8',
  top: '#161d14', speck: '#202a1c', edge: ['#56654a', '#37432f'], lip: '#6f7a55', front: '#20261b',
  floor({ g, rect, x, y, px, py, seed }) {
    if (x % 2 === 0) rect(px, py, 1, ART, '#353c31');
    if (y % 2 === 0) rect(px, py, ART, 1, '#353c31');
    const r = noise(x, y, seed + 11);
    if (r < 0.06) { // cinta desenrollada
      let ox = px + 1, oy = py + 4 + noise(x, y, 4) * 8;
      for (let i = 1; i <= 7; i++) { const nx = px + 1 + i * 2, ny = py + 8 + Math.sin(i * 1.7 + x) * 4; line(g, ox, oy, nx, ny, '#5c3a22'); ox = nx; oy = ny; }
    } else if (r < 0.1) { rect(px + 4, py + 6, 7, 4, '#d8d2b4'); rect(px + 5, py + 7, 5, 1, '#6c6a52'); rect(px + 5, py + 9, 3, 1, '#6c6a52'); } // etiqueta caída
    else if (r < 0.13) disc(g, px + 8, py + 9, 4 + noise(x, y, 3) * 3, 'rgba(8,20,8,.28)', 0.6);
  },
  face({ rect, x, y, px, py, seed }, kind) {
    if (kind < 0.7) { // estantería con cartuchos
      rect(px, py + 3, ART, 13, '#2c2218');
      for (let row = 0; row < 2; row++) {
        for (let i = 0; i < 5; i++) {
          if (noise(x * 5 + i, y + row, seed) < 0.1) continue;
          const h = 4 + Math.floor(noise(x + i, y, row) * 2);
          rect(px + 1 + i * 3, py + 8 + row * 6 - h, 2, h, ['#22262a', '#3d4a40', '#5a3c2c', '#2c3642'][Math.floor(noise(i, x, y + row) * 4)]);
          rect(px + 1 + i * 3, py + 9 + row * 6 - h, 2, 1, '#d8d2b4');
        }
        rect(px, py + 8 + row * 6, ART, 1, '#8b7550');
      }
    } else if (kind < 0.9) { // cajas de cartón apiladas
      for (const [bx, by, w, h] of [[1, 9, 8, 6], [8, 8, 7, 7], [4, 3, 8, 6]]) {
        rect(px + bx, py + by, w, h, '#8f6f45'); rect(px + bx, py + by, w, 1, '#b99563'); rect(px + bx + (w >> 1) - 1, py + by, 2, h, '#6c5232'); rect(px + bx + 1, py + by + 2, 3, 2, '#d8d2b4');
      }
    } else { // cartel de «última copia»
      rect(px + 3, py + 4, 10, 9, '#cfd6b0'); rect(px + 5, py + 6, 6, 1, '#34402a'); rect(px + 5, py + 8, 4, 1, '#34402a'); rect(px + 5, py + 10, 5, 1, '#8f2a24');
    }
  },
  lights: (kind, x, y, now) => kind >= 0.9 || noise(x, y, 33) > 0.16 || !blink(x, y, 1, now) ? [] : [{ x: x * ART + 13, y: y * ART + 4, color: '#a8ec5a' }],
  mood: { near: 'rgba(160,220,110,.08)', mid: 'rgba(30,80,30,.14)', far: 'rgba(2,14,6,.72)' },
};

/** CPD sin refrigeración: pasillos de armarios, luz blanca azulada, suelo técnico, charcos y vapor. */
const cooling: Style = {
  floors: ['#59636e', '#555f6a', '#5c6671', '#525c67'], grain: ['#4a545f', '#69737e'], shadow: '8,12,22',
  top: '#131821', speck: '#1b2330', edge: ['#7f93a8', '#46566a'], lip: '#b8c9da', front: '#1c2430',
  floor({ g, rect, x, y, px, py, seed, open }) {
    rect(px, py, ART, 1, '#3f4853'); rect(px, py, 1, ART, '#3f4853'); rect(px + 1, py + 1, ART - 1, 1, '#6f7a86');
    const r = noise(x, y, seed + 12);
    if (r < 0.1) for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) rect(px + 3 + i * 3, py + 3 + j * 3, 2, 2, '#333c47'); // baldosa perforada
    else if (r < 0.16 && open(1, 0)) { // charco: agua quieta, azul y con brillos; no hace nada
      disc(g, px + 10, py + 9, 6 + noise(x, y, 5) * 3, 'rgba(90,150,205,.45)', 0.55);
      disc(g, px + 13, py + 10, 4, 'rgba(90,150,205,.4)', 0.55);
      rect(px + 7, py + 7, 4, 1, '#cfe6fa'); rect(px + 12, py + 11, 2, 1, '#cfe6fa');
    }
  },
  face({ rect, x, y, px, py }, kind) {
    if (kind < 0.82) { // puerta de armario con rejilla
      rect(px + 1, py + 3, 14, 13, '#2a333f'); rect(px + 1, py + 3, 1, 13, '#91a5ba'); rect(px + 14, py + 3, 1, 13, '#10151c');
      for (let u = 0; u < 5; u++) for (let v = 0; v < 5; v++) rect(px + 3 + v * 2 + (u % 2), py + 5 + u * 2, 1, 1, '#0b0f15');
      rect(px + 13, py + 8, 1, 3, '#cfd9e4');
    } else { // climatizador parado, con su aviso
      rect(px + 1, py + 3, 14, 13, '#b9c3cc'); rect(px + 1, py + 3, 14, 1, '#e8eef4');
      for (let u = 0; u < 4; u++) rect(px + 3, py + 8 + u * 2, 10, 1, '#5d6873');
      rect(px + 4, py + 4, 5, 3, '#1c2430'); rect(px + 5, py + 5, 3, 1, noise(x, y, 8) < 0.5 ? '#ff5a3c' : '#ffb02e');
    }
  },
  lights: (kind, x, y, now) => kind < 0.82
    ? [0, 1, 2].filter(u => noise(x, y, u + 30) > 0.25 && blink(x, y, u, now)).map(u => ({ x: x * ART + 4 + u * 3, y: y * ART + 4, color: noise(x, y, u + 31) > 0.75 ? '#ff5a3c' : '#cfefff' })) : [],
  mood: { near: 'rgba(200,230,255,.10)', mid: 'rgba(50,90,140,.10)', far: 'rgba(4,8,22,.62)' },
};

/** Sala sin inventariar, año 1999: plástico beige, monitores ámbar, papel continuo, disquetes y polvo. */
const unlisted: Style = {
  floors: ['#7a6c52', '#756750', '#7f7156', '#71644d'], grain: ['#645842', '#8e7f61'], shadow: '28,18,6',
  top: '#2b2417', speck: '#3a3120', edge: ['#b4a47e', '#7d7053'], lip: '#d9caa0', front: '#4a402c',
  floor({ g, rect, x, y, px, py, seed, open }) {
    if ((x + y) % 2) rect(px, py, ART, ART, 'rgba(255,240,200,.04)');
    const r = noise(x, y, seed + 13);
    if (r < 0.06 && open(1, 0)) { // papel continuo, con sus bandas y agujeros
      rect(px + 1, py + 5, 28, 8, '#d9d6bd');
      for (let u = 0; u < 3; u++) rect(px + 4, py + 6 + u * 3, 22, 1, '#9fbb93');
      for (let i = 0; i < 14; i++) { rect(px + 2 + i * 2, py + 5, 1, 1, '#4a402c'); rect(px + 2 + i * 2, py + 12, 1, 1, '#4a402c'); }
      rect(px + 15, py + 5, 1, 8, '#a9a68e');
    } else if (r < 0.1) { // disquete
      rect(px + 5, py + 5, 7, 7, '#23262c'); rect(px + 6, py + 5, 4, 2, '#aeb4ba'); rect(px + 6, py + 8, 5, 3, '#e8dcb8'); rect(px + 8, py + 5, 1, 2, '#23262c');
    } else if (r < 0.2) for (let i = 0; i < 9; i++) rect(px + Math.floor(noise(x, i, 6) * ART), py + Math.floor(noise(y, i, 7) * ART), 2, 1, 'rgba(230,218,190,.35)'); // polvo
    else if (r < 0.215) disc(g, px + 8, py + 8, 5, 'rgba(60,40,10,.2)', 0.55);
  },
  face({ rect, x, y, px, py }, kind) {
    if (kind < 0.4) { // monitor de tubo encendido en ámbar
      rect(px + 1, py + 3, 14, 11, '#cbbd97'); rect(px + 1, py + 3, 14, 1, '#ecdfba'); rect(px + 3, py + 5, 10, 7, '#241703');
      for (let u = 0; u < 3; u++) rect(px + 4, py + 6 + u * 2, 3 + Math.floor(noise(x, y, u) * 5), 1, '#c98a1e');
      rect(px + 5, py + 14, 6, 2, '#a99c7a');
    } else if (kind < 0.75) { // torres beige
      for (const bx of [1, 9]) {
        rect(px + bx, py + 3, 6, 13, '#c3b591'); rect(px + bx, py + 3, 1, 13, '#e6d9b4'); rect(px + bx + 5, py + 3, 1, 13, '#8f8365');
        rect(px + bx + 1, py + 5, 4, 1, '#4a402c'); rect(px + bx + 1, py + 7, 4, 1, '#4a402c'); rect(px + bx + 2, py + 11, 2, 2, '#8f8365');
      }
    } else { // balda con disqueteras y manuales
      for (let i = 0; i < 5; i++) { const h = 8 + Math.floor(noise(x, i, y) * 4); rect(px + 1 + i * 3, py + 15 - h, 2, h, ['#8f3a2a', '#2c4a6c', '#cbbd97', '#3d5a40'][Math.floor(noise(i, y, x) * 4)]); rect(px + 1 + i * 3, py + 16 - h, 2, 1, '#e8dcb8'); }
    }
  },
  lights: (kind, x, y, now) => {
    // El cursor de los monitores y el piloto de las torres.
    if (kind < 0.4) return Math.floor(now / 520 + x) % 2 ? [{ x: x * ART + 10, y: y * ART + 10, color: '#ffc23c' }] : [];
    return kind < 0.75 && blink(x, y, 2, now) ? [{ x: x * ART + 2, y: y * ART + 14, color: noise(x, y, 34) > 0.5 ? '#a8ec5a' : '#ffb02e' }] : [];
  },
  mood: { near: 'rgba(255,196,80,.11)', mid: 'rgba(120,90,20,.10)', far: 'rgba(20,12,0,.66)' },
};

const STYLES: Record<string, Style> = { wiring, tapes, cooling, unlisted };
const floorId = (s: GameState) => actOf(sysadmin, s.act)?.floors[s.floor - 1]?.id ?? 'wiring';
const styleOf = (s: GameState) => STYLES[floorId(s)] ?? wiring;
const seedOf = (s: GameState) => s.floor * 97 + (s.seed & 1023);

export function actScenery(s: GameState): HTMLCanvasElement {
  const style = styleOf(s), c = makeCanvas(s.w * ART, s.h * ART), g = c.getContext('2d')!, seed = seedOf(s);
  const wall = (x: number, y: number) => x < 0 || y < 0 || x >= s.w || y >= s.h || s.tiles[y * s.w + x] === WALL;
  const rect: Rect = (x, y, w, h, color) => { g.fillStyle = color; g.fillRect(x, y, w, h); };
  const tile = (x: number, y: number): Tile => ({ g, rect, x, y, px: x * ART, py: y * ART, seed, open: (dx, dy) => !wall(x + dx, y + dy) });
  const each = (fn: (x: number, y: number) => void) => { for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) fn(x, y); };
  each((x, y) => {
    if (wall(x, y)) return;
    const px = x * ART, py = y * ART;
    rect(px, py, ART, ART, style.floors[Math.floor(noise(x >> 1, y >> 1, seed) * style.floors.length)]);
    for (let i = 0; i < 10; i++) rect(px + Math.floor(noise(x, y, seed + i) * ART), py + Math.floor(noise(y, x, seed + i) * ART), 1, 1, style.grain[i % 3 ? 0 : 1]);
  });
  // Los adornos van después de todo el suelo: alguno ocupa dos casillas.
  each((x, y) => { if (!wall(x, y)) style.floor(tile(x, y)); });
  each((x, y) => {
    const px = x * ART, py = y * ART;
    if (!wall(x, y)) {
      if (wall(x, y - 1)) { rect(px, py, ART, 3, `rgba(${style.shadow},.45)`); rect(px, py + 3, ART, 2, `rgba(${style.shadow},.2)`); }
      if (wall(x - 1, y)) rect(px, py, 3, ART, `rgba(${style.shadow},.3)`);
      return;
    }
    rect(px, py, ART, ART, style.top);
    for (let i = 0; i < 4; i++) rect(px + Math.floor(noise(x, y, i + 60) * 15), py + Math.floor(noise(y, x, i + 60) * 15), 2, 1, style.speck);
    if (!wall(x - 1, y)) rect(px, py, 2, ART, style.edge[0]);
    if (!wall(x + 1, y)) rect(px + 14, py, 2, ART, style.edge[1]);
    if (!wall(x, y - 1)) rect(px, py, ART, 2, style.edge[1]);
    if (wall(x, y + 1)) return;
    rect(px, py, ART, 3, style.lip); rect(px, py + 3, ART, 13, style.front); rect(px, py + 15, ART, 1, '#0e0b08');
    style.face(tile(x, y), noise(x, y, seed + 20));
  });
  return c;
}

const frontOf = (s: GameState, x: number, y: number) => s.tiles[y * s.w + x] === WALL && y + 1 < s.h && s.tiles[(y + 1) * s.w + x] !== WALL;
export const actLights = (s: GameState, x: number, y: number, now: number): Light[] =>
  frontOf(s, x, y) ? styleOf(s).lights(noise(x, y, seedOf(s) + 20), x, y, now) : [];
export const actMood = (s: GameState): Mood => styleOf(s).mood;

/** En la sala sin refrigeración sale vapor del suelo aquí y allá. Es blanco y tenue: no avisa de nada ni hace daño. */
export function actAmbient(g: CanvasRenderingContext2D, s: GameState, x: number, y: number, now: number, ox: number, oy: number) {
  const id = floorId(s);
  if (s.tiles[y * s.w + x] === WALL) return;
  if (id === 'cooling' && noise(x, y, seedOf(s) + 50) < 0.04) for (let i = 0; i < 4; i++) {
    const k = (now / 2200 + i / 4 + noise(x, y, i)) % 1;
    disc(g, x * ART - ox + 8 + Math.sin(k * 6 + i) * 3, y * ART - oy + 12 - k * 20, 2 + k * 4, `rgba(226,240,255,${0.16 * Math.sin(k * Math.PI)})`);
  }
  if (id === 'unlisted' && noise(x, y, seedOf(s) + 51) < 0.12) { // motas de polvo en el aire
    const k = (now / 5200 + noise(x, y, 9)) % 1;
    g.fillStyle = `rgba(255,236,190,${0.5 * Math.sin(k * Math.PI)})`;
    g.fillRect(Math.round(x * ART - ox + noise(x, y, 10) * 14 + Math.sin(k * 9) * 3), Math.round(y * ART - oy + 14 - k * 12), 1, 1);
  }
}
