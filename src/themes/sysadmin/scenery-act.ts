/** Los ambientes de los actos: cuatro de cada uno de los actos 1, 2, 3, 4 y 5. La partida clásica sigue con el sótano de scenery.ts. */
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


/** DMZ: hormigón con vallas, barreras amarillas y negras y balizas naranjas. */
const dmz: Style = {
  floors: ['#6b6c68', '#666763', '#706f6a', '#62635f'], grain: ['#555651', '#807f78'], shadow: '14,12,6',
  top: '#1b1b19', speck: '#262623', edge: ['#8d8b80', '#555449'], lip: '#e3b422', front: '#383835',
  floor({ g, rect, x, y, px, py, seed, open }) {
    if (!open(0, -1) && noise(x, y, seed + 14) < 0.6) for (let u = 0; u < ART; u += 4) { rect(px + u, py + 2, 2, 3, '#e3b422'); rect(px + u + 2, py + 2, 2, 3, '#1b1b19'); } // franja de obras
    else if (noise(x, y, seed + 15) < 0.05) { // cono caído
      rect(px + 5, py + 8, 7, 4, '#e8742a'); rect(px + 6, py + 9, 5, 1, '#fff3da'); rect(px + 4, py + 12, 9, 1, '#2a1d14');
    } else if (noise(x, y, seed + 16) < 0.06) { rect(px + 1, py + 7, ART - 2, 1, '#8d8b80'); rect(px + 5, py, 1, ART, '#5a5a55'); } // juntas del hormigón
    else if (noise(x, y, seed + 17) < 0.05) disc(g, px + 8, py + 9, 4 + noise(x, y, 3) * 3, 'rgba(10,10,8,.25)', 0.6);
  },
  face({ rect, x, y, px, py }, kind) {
    if (kind < 0.55) { // valla de malla
      rect(px, py + 3, ART, 13, '#2a2b2a');
      for (let u = 0; u < ART; u += 3) rect(px + u, py + 4, 1, 11, '#9aa0a4');
      for (let v = 0; v < 11; v += 3) rect(px, py + 4 + v, ART, 1, '#7c8286');
      rect(px, py + 3, ART, 1, '#c9ced0'); rect(px + 1, py + 3, 1, 13, '#c9ced0'); rect(px + 14, py + 3, 1, 13, '#5b6064');
    } else if (kind < 0.82) { // barrera a rayas
      rect(px, py + 3, ART, 13, '#1b1b19'); rect(px, py + 3, ART, 2, '#e3b422'); rect(px, py + 14, ART, 2, '#e3b422');
      for (let u = -9; u < ART; u += 5) for (let v = 0; v < 9; v++) { const xx = u + v; if (xx >= 0 && xx < ART) rect(px + xx, py + 5 + v, Math.min(3, ART - xx), 1, '#e3b422'); }
    } else { // cartel de triángulo y baliza
      rect(px + 2, py + 4, 12, 11, '#e3b422'); rect(px + 3, py + 5, 10, 9, '#1b1b19');
      for (let i = 0; i < 5; i++) rect(px + 8 - i, py + 6 + i * 2 - (i ? 1 : 0), 1 + i * 2, 1, '#e3b422');
      rect(px + 7, py + 10, 2, 2, '#e3b422');
    }
  },
  lights: (kind, x, y, now) => kind < 0.55 ? (noise(x, y, 35) > 0.7 && Math.floor(now / 500 + x) % 2 ? [{ x: x * ART + 8, y: y * ART + 3, color: '#ff8a2a' }] : []) : kind >= 0.82 && blink(x, y, 3, now) ? [{ x: x * ART + 8, y: y * ART + 5, color: '#ff8a2a' }] : [],
  mood: { near: 'rgba(255,160,50,.10)', mid: 'rgba(120,64,10,.10)', far: 'rgba(10,6,2,.66)' },
};

/** Granja de contenedores: azul petróleo de noche, contenedores de colores apilados y brazos de grúa. */
const containers: Style = {
  floors: ['#2e4752', '#2a424d', '#324c58', '#283f4a'], grain: ['#223640', '#436070'], shadow: '2,12,18',
  top: '#0d171d', speck: '#142329', edge: ['#5d8396', '#2b4655'], lip: '#7fb0c4', front: '#17262e',
  floor({ g, rect, x, y, px, py, seed }) {
    if (y % 4 === 0) rect(px, py + 7, ART, 2, 'rgba(230,236,240,.2)'); // marca de calle pintada
    const r = noise(x, y, seed + 18);
    if (r < 0.07) { disc(g, px + 8, py + 9, 5 + noise(x, y, 5) * 3, 'rgba(110,180,210,.3)', 0.55); rect(px + 6, py + 8, 4, 1, '#cfe6fa'); } // charco con reflejo
    else if (r < 0.1) { rect(px + 4, py + 4, 8, 8, '#1d2f38'); rect(px + 5, py + 5, 6, 6, '#35505d'); rect(px + 7, py + 7, 2, 2, '#1d2f38'); } // tapa de registro
    else if (r < 0.14) for (let i = 0; i < 4; i++) rect(px + 3 + i * 3, py + 6, 1, 4, 'rgba(8,16,22,.5)'); // marcas de ruedas
  },
  face({ rect, x, y, px, py, seed }, kind) {
    if (kind < 0.72) { // contenedor con nervios
      const c = [['#b5442f', '#7e2d1f'], ['#2f6fa8', '#1f4a73'], ['#d9822b', '#9a5a1b'], ['#3f8f5a', '#2a6240']][Math.floor(noise(x, y, seed + 21) * 4)];
      rect(px, py + 3, ART, 13, c[0]); rect(px, py + 3, ART, 1, '#ffffff22'); rect(px, py + 15, ART, 1, c[1]);
      for (let u = 1; u < ART; u += 3) rect(px + u, py + 4, 1, 11, c[1]);
      rect(px + 1, py + 3, 1, 13, '#e6eef0'); rect(px + 14, py + 3, 1, 13, '#101a1f');
      if (noise(x, y, seed + 22) < 0.5) { rect(px + 4, py + 7, 8, 3, '#e6eef0'); rect(px + 5, py + 8, 6, 1, c[1]); } // rótulo
    } else if (kind < 0.9) { // mástil de grúa y cables
      rect(px, py + 3, ART, 13, '#17262e');
      rect(px + 6, py + 3, 4, 13, '#e3b422'); for (let v = 0; v < 13; v += 4) { rect(px + 6, py + 4 + v, 4, 1, '#8b6a14'); rect(px + 7, py + 3 + v, 2, 2, '#8b6a14'); }
      rect(px + 2, py + 3, 1, 13, '#7fb0c4'); rect(px + 13, py + 3, 1, 13, '#7fb0c4');
    } else { // foco de sodio y su soporte
      rect(px, py + 3, ART, 13, '#17262e'); rect(px + 7, py + 5, 2, 10, '#5d8396'); rect(px + 4, py + 4, 8, 3, '#2b4655'); rect(px + 5, py + 6, 6, 1, '#ffd98a');
    }
  },
  lights: (kind, x, y, now) => kind >= 0.9 ? [{ x: x * ART + 8, y: y * ART + 7, color: '#ffd98a' }] : kind >= 0.72 && blink(x, y, 4, now) && noise(x, y, 36) > 0.5 ? [{ x: x * ART + 8, y: y * ART + 3, color: '#ff5a3c' }] : [],
  mood: { near: 'rgba(120,210,225,.09)', mid: 'rgba(20,80,100,.15)', far: 'rgba(2,10,18,.74)' },
};

/** Región de respaldo: la oficina en espejo, magenta y cian, con la imagen fallando. */
const replica: Style = {
  floors: ['#2b2040', '#271d3b', '#2f2345', '#251b38'], grain: ['#1f1730', '#41305f'], shadow: '14,4,26',
  top: '#0d0816', speck: '#171028', edge: ['#c458d6', '#3a8fa8'], lip: '#59e0e8', front: '#1b1230',
  floor({ g, rect, x, y, px, py, seed }) {
    if ((x + y) % 2 === 0) rect(px, py, ART, ART, 'rgba(255,90,210,.05)');
    rect(px, py, ART, 1, 'rgba(89,224,232,.14)'); rect(px, py, 1, ART, 'rgba(255,90,210,.12)');
    const r = noise(x, y, seed + 23);
    if (r < 0.08) { const o = Math.floor(noise(x, y, 6) * 5) - 2; rect(px + o, py + 3 + Math.floor(noise(y, x, 7) * 8), ART - Math.abs(o), 2, 'rgba(89,224,232,.35)'); rect(px - o, py + 9, ART, 1, 'rgba(255,90,210,.35)'); } // franja desplazada
    else if (r < 0.11) { rect(px + 3, py + 5, 10, 6, '#3b2a5c'); rect(px + 4, py + 6, 8, 4, '#59e0e8'); rect(px + 4, py + 6, 8, 1, '#fff3da'); } // papel espejo
    else if (r < 0.13) disc(g, px + 8, py + 8, 4, 'rgba(255,90,210,.18)', 0.6);
  },
  face({ rect, x, y, px, py }, kind) {
    if (kind < 0.5) { // monitor: la oficina de arriba, al revés
      rect(px + 1, py + 3, 14, 11, '#3b2a5c'); rect(px + 1, py + 3, 14, 1, '#c458d6'); rect(px + 2, py + 4, 12, 9, '#0d0816');
      for (let u = 0; u < 4; u++) rect(px + 3, py + 5 + u * 2, 3 + Math.floor(noise(x, y, u) * 7), 1, u % 2 ? '#59e0e8' : '#ff5ad2');
      rect(px + 6, py + 14, 4, 2, '#3b2a5c');
    } else if (kind < 0.8) { // archivadores con la etiqueta al revés
      for (const bx of [1, 8]) { rect(px + bx, py + 3, 7, 13, '#33264f'); rect(px + bx, py + 3, 7, 1, '#59e0e8'); for (let v = 0; v < 3; v++) { rect(px + bx + 1, py + 5 + v * 4, 5, 3, '#241a38'); rect(px + bx + 2, py + 6 + v * 4, 3, 1, v % 2 ? '#ff5ad2' : '#59e0e8'); } }
    } else if (kind < 0.9) { // reloj parado a las 3:00
      rect(px + 3, py + 4, 10, 10, '#241a38'); rect(px + 4, py + 5, 8, 8, '#e8dcf8');
      rect(px + 8, py + 6, 1, 3, '#1b1230'); rect(px + 8, py + 9, 3, 1, '#1b1230'); rect(px + 8, py + 9, 1, 1, '#ff5ad2');
    } else { // pared que se ha desgarrado: media imagen desplazada
      rect(px, py + 3, ART, 13, '#241a38'); rect(px + 3, py + 5, ART - 3, 3, '#59e0e8'); rect(px, py + 9, ART - 4, 2, '#ff5ad2'); rect(px + 2, py + 12, ART - 2, 1, '#e8dcf8');
    }
  },
  lights: (kind, x, y, now) => kind < 0.5 ? (blink(x, y, 5, now) ? [{ x: x * ART + 4, y: y * ART + 14, color: noise(x, y, 37) > 0.5 ? '#59e0e8' : '#ff5ad2' }] : []) : kind >= 0.9 && Math.floor(now / 260 + x) % 3 ? [{ x: x * ART + 8, y: y * ART + 8, color: '#59e0e8' }] : [],
  mood: { near: 'rgba(255,100,220,.10)', mid: 'rgba(100,40,160,.14)', far: 'rgba(8,2,18,.72)' },
};

/** Plano de control: centro de datos blanco y azul, con paneles enormes de luces verdes. */
const control: Style = {
  floors: ['#c9d3dc', '#c3cdd7', '#ced8e1', '#bfc9d3'], grain: ['#aab6c2', '#e1e9f0'], shadow: '12,24,44',
  top: '#16263f', speck: '#1f3454', edge: ['#7fa2d4', '#3a5b8c'], lip: '#e6f0fb', front: '#243a5c',
  floor({ g, rect, x, y, px, py, seed, open }) {
    rect(px, py, ART, 1, '#9fb0c2'); rect(px, py, 1, ART, '#9fb0c2'); rect(px + 1, py + 1, ART - 1, 1, '#f0f6fb');
    const r = noise(x, y, seed + 24);
    if (!open(0, -1) && r < 0.4) { rect(px, py + 3, ART, 2, '#2f6fd0'); rect(px, py + 3, ART, 1, '#7fb0ff'); } // canaleta azul pegada al muro
    else if (r < 0.1) for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) rect(px + 4 + i * 3, py + 4 + j * 3, 2, 2, '#9fb0c2'); // baldosa ventilada
    else if (r < 0.13) { rect(px + 2, py + 7, ART - 4, 1, '#2f6fd0'); rect(px + 8, py + 2, 1, ART - 4, '#2f6fd0'); }
  },
  face({ rect, x, y, px, py }, kind) {
    if (kind < 0.7) { // panel de servidores con filas de luces
      rect(px + 1, py + 3, 14, 13, '#1a2b46'); rect(px + 1, py + 3, 14, 1, '#7fa2d4'); rect(px + 1, py + 3, 1, 13, '#7fa2d4');
      for (let v = 0; v < 5; v++) { rect(px + 2, py + 5 + v * 2, 12, 1, '#0d1626'); for (let u = 0; u < 4; u++) rect(px + 3 + u * 3, py + 5 + v * 2, 1, 1, noise(x * 4 + u, y + v, 9) > 0.1 ? '#3fe07a' : '#2a3a54'); }
    } else if (kind < 0.88) { // pantalla de estado: todo en verde
      rect(px + 1, py + 3, 14, 12, '#e6f0fb'); rect(px + 2, py + 4, 12, 10, '#0d1626');
      for (let v = 0; v < 3; v++) { rect(px + 3, py + 5 + v * 3, 8, 2, '#1c5a36'); rect(px + 3, py + 5 + v * 3, 8, 1, '#3fe07a'); rect(px + 12, py + 5 + v * 3, 1, 2, '#3fe07a'); }
    } else { // cuadro de refrigeración con rótulo
      rect(px + 2, py + 3, 12, 13, '#e6f0fb'); rect(px + 3, py + 4, 10, 4, '#2f6fd0'); rect(px + 5, py + 5, 6, 1, '#e6f0fb'); for (let v = 0; v < 3; v++) rect(px + 4, py + 10 + v * 2, 8, 1, '#9fb0c2');
    }
  },
  lights: (kind, x, y, now) => kind < 0.7
    ? [0, 1, 2, 3].filter(u => noise(x, y, u + 40) > 0.2 && Math.floor(now / (300 + noise(x, y, u) * 700) + u) % 5 !== 0).map(u => ({ x: x * ART + 3 + u * 3, y: y * ART + 5 + Math.floor(noise(x, y, u + 44) * 4) * 2, color: '#3fe07a' })) : [],
  mood: { near: 'rgba(210,240,255,.12)', mid: 'rgba(70,120,190,.10)', far: 'rgba(4,10,24,.62)' },
};


// ---------- Acto 3, «El SOC» ----------
const blinker = (color: string, n: number) => (kind: number, x: number, y: number, now: number): Light[] =>
  Array.from({ length: n }, (_, u) => u).filter(u => noise(x, y, u + 70) > 0.3 && Math.floor(now / (260 + noise(x, y, u) * 800) + u) % 4 !== 0)
    .map(u => ({ x: x * ART + 3 + u * 4, y: y * ART + 5 + Math.floor(noise(x, y, u + 74) * 4) * 2, color }));

const monitores: Style = {
  floors: ['#262b36', '#232833', '#292e39', '#20252f'], grain: ['#1b1f28', '#3a4152'], shadow: '4,6,14',
  top: '#0d1018', speck: '#151a26', edge: ['#5b6b86', '#2b3447'], lip: '#8a9bb8', front: '#161b28',
  floor({ rect, x, y, px, py, seed, open }) {
    rect(px, py, ART, 1, '#1b1f28'); rect(px, py, 1, ART, '#1b1f28');
    const r = noise(x, y, seed + 31);
    if (!open(0, -1) && r < 0.45) { rect(px + 2, py + 4, ART - 4, 1, '#3a4152'); rect(px + 2, py + 7, ART - 4, 1, '#3a4152'); } // regleta de cables
    else if (r < 0.06) { rect(px + 5, py + 5, 6, 4, '#15181f'); rect(px + 6, py + 6, 4, 2, '#e4533f'); } // piloto de una torre apagada
  },
  face({ rect, x, y, px, py }, kind) {
    if (kind < 0.75) { // fila de monitores con gráficas y un aviso rojo
      rect(px + 1, py + 3, 14, 12, '#2b3447'); rect(px + 2, py + 4, 12, 10, '#05070c');
      for (let u = 0; u < 5; u++) rect(px + 3 + u * 2, py + 12 - Math.floor(noise(x * 3 + u, y, 5) * 6), 1, 1 + Math.floor(noise(x * 3 + u, y, 5) * 6), '#3fe07a');
      if (noise(x, y, 33) > 0.45) rect(px + 11, py + 5, 2, 2, '#e4533f');
    } else { // pantalla grande con una alerta abierta
      rect(px + 1, py + 3, 14, 12, '#8a9bb8'); rect(px + 2, py + 4, 12, 10, '#2a0b0b');
      rect(px + 4, py + 6, 8, 1, '#e4533f'); rect(px + 4, py + 8, 6, 1, '#e4533f'); rect(px + 4, py + 10, 7, 1, '#7a2a24');
    }
  },
  lights: blinker('#e4533f', 4),
  mood: { near: 'rgba(255,120,100,.09)', mid: 'rgba(70,90,150,.10)', far: 'rgba(2,4,12,.68)' },
};

const bandeja: Style = {
  floors: ['#8b8e96', '#858890', '#91949c', '#7f828a'], grain: ['#6f727a', '#a7aab2'], shadow: '16,14,20',
  top: '#2c2a33', speck: '#38353f', edge: ['#a39bb5', '#58526a'], lip: '#d8d3e2', front: '#403c4c',
  floor({ rect, x, y, px, py, seed }) {
    rect(px, py, ART, 1, '#6f727a'); rect(px, py, 1, ART, '#6f727a');
    const r = noise(x, y, seed + 32);
    if (r < 0.08) { rect(px + 3, py + 4, 9, 7, '#f1e9d2'); rect(px + 4, py + 6, 7, 1, '#b5ab98'); rect(px + 4, py + 8, 5, 1, '#b5ab98'); } // papel en el suelo
    else if (r < 0.11) { rect(px + 4, py + 3, 8, 9, '#fbd34a'); rect(px + 5, py + 5, 6, 1, '#b88c1c'); } // pegatina caída
  },
  face({ rect, x, y, px, py }, kind) {
    if (kind < 0.7) { // tablón de corcho lleno de tickets
      rect(px + 1, py + 3, 14, 12, '#8a5230'); rect(px + 2, py + 4, 12, 10, '#b97656');
      for (let v = 0; v < 2; v++) for (let u = 0; u < 3; u++) rect(px + 3 + u * 4, py + 5 + v * 5, 3, 4, noise(x * 3 + u, y + v, 6) > 0.5 ? '#fbd34a' : '#fff3da');
    } else { // archivador con etiquetas
      rect(px + 2, py + 3, 12, 13, '#a39bb5');
      for (let v = 0; v < 3; v++) { rect(px + 3, py + 4 + v * 4, 10, 3, '#58526a'); rect(px + 6, py + 5 + v * 4, 4, 1, '#fff3da'); }
    }
  },
  lights: () => [],
  mood: { near: 'rgba(255,236,200,.10)', mid: 'rgba(120,110,150,.09)', far: 'rgba(8,6,14,.60)' },
};

const forense: Style = {
  floors: ['#b9cfd0', '#b2c9ca', '#c0d6d7', '#abc2c3'], grain: ['#8fa9aa', '#dcecec'], shadow: '8,24,26',
  top: '#12292b', speck: '#1a3a3d', edge: ['#7fc9c9', '#2f6e70'], lip: '#e6f6f6', front: '#1c3d40',
  floor({ rect, x, y, px, py, seed, open }) {
    rect(px, py, ART, 1, '#8fa9aa'); rect(px, py, 1, ART, '#8fa9aa');
    const r = noise(x, y, seed + 33);
    if (!open(0, -1) && r < 0.35) { rect(px + 1, py + 3, ART - 2, 3, '#e6f6f6'); rect(px + 1, py + 6, ART - 2, 1, '#8fa9aa'); } // banco de trabajo
    else if (r < 0.07) { rect(px + 4, py + 4, 8, 8, 'rgba(255,255,255,.35)'); rect(px + 6, py + 6, 4, 4, '#e4533f'); } // bolsa de pruebas
  },
  face({ rect, x, y, px, py }, kind) {
    if (kind < 0.7) { // estantería de bolsas numeradas
      rect(px + 1, py + 3, 14, 13, '#0e2224');
      for (let v = 0; v < 3; v++) { rect(px + 1, py + 6 + v * 4, 14, 1, '#7fc9c9'); for (let u = 0; u < 3; u++) rect(px + 2 + u * 4, py + 3 + v * 4, 3, 3, noise(x * 3 + u, y + v, 7) > 0.6 ? '#e4533f' : '#e6f6f6'); }
    } else { // panel con una lupa y una huella
      rect(px + 2, py + 3, 12, 13, '#e6f6f6'); rect(px + 4, py + 5, 6, 6, '#12292b'); rect(px + 5, py + 6, 4, 4, '#7fc9c9'); rect(px + 10, py + 11, 3, 1, '#12292b');
    }
  },
  lights: blinker('#59e0e8', 3),
  mood: { near: 'rgba(200,255,250,.12)', mid: 'rgba(60,140,150,.10)', far: 'rgba(2,14,16,.64)' },
};

const guerra: Style = {
  floors: ['#2b1a1d', '#281719', '#2e1d20', '#251517'], grain: ['#1b0f11', '#4a2a2e'], shadow: '14,2,4',
  top: '#150a0c', speck: '#22100f', edge: ['#c05a4a', '#5e2620'], lip: '#e4a49a', front: '#2a1215',
  floor({ rect, x, y, px, py, seed }) {
    rect(px, py, ART, 1, '#1b0f11'); rect(px, py, 1, ART, '#1b0f11');
    const r = noise(x, y, seed + 34);
    if (r < 0.09) { rect(px + 7, py + 3, 2, 10, '#5e2620'); rect(px + 3, py + 7, 10, 2, '#5e2620'); } // marca de cruz en el suelo
  },
  face({ rect, x, y, px, py }, kind) {
    if (kind < 0.65) { // mapa del mundo con puntos rojos
      rect(px + 1, py + 3, 14, 12, '#3a1b1e'); rect(px + 2, py + 4, 12, 10, '#12090a');
      for (let u = 0; u < 4; u++) rect(px + 3 + Math.floor(noise(x * 5 + u, y, 8) * 9), py + 5 + Math.floor(noise(x * 5 + u, y, 9) * 7), 2, 2, '#e4533f');
    } else { // reloj de pared con la hora de la alerta
      rect(px + 3, py + 3, 10, 10, '#e4a49a'); rect(px + 4, py + 4, 8, 8, '#12090a'); rect(px + 8, py + 5, 1, 4, '#fff3da'); rect(px + 8, py + 8, 3, 1, '#fff3da');
    }
  },
  lights: blinker('#ff5a43', 4),
  mood: { near: 'rgba(255,90,70,.12)', mid: 'rgba(120,30,30,.12)', far: 'rgba(8,0,2,.72)' },
};

// ---------- Acto 4, «El borde» ----------
const cctv: Style = {
  floors: ['#2a3131', '#272d2d', '#2d3434', '#242a2a'], grain: ['#1b2121', '#3f4a4a'], shadow: '2,8,8',
  top: '#0b0f0f', speck: '#121818', edge: ['#6a8a80', '#2d4040'], lip: '#9fc4b6', front: '#151c1c',
  floor({ rect, x, y, px, py, seed, open }) {
    rect(px, py, ART, 1, '#1b2121'); rect(px, py, 1, ART, '#1b2121');
    const r = noise(x, y, seed + 41);
    if (!open(0, -1) && r < 0.4) { rect(px + 2, py + 5, ART - 4, 1, '#3f4a4a'); rect(px + 2, py + 8, ART - 4, 1, '#3f4a4a'); } // canaleta de cable
    else if (r < 0.05) { rect(px + 6, py + 6, 4, 4, '#0b0f0f'); rect(px + 7, py + 7, 2, 2, '#e4533f'); } // piloto de grabación
  },
  face({ rect, x, y, px, py }, kind) {
    if (kind < 0.75) { // dos monitores con imagen granulada
      for (let u = 0; u < 2; u++) {
        rect(px + 1 + u * 7, py + 4, 7, 9, '#2d4040'); rect(px + 2 + u * 7, py + 5, 5, 7, '#06100d');
        for (let v = 0; v < 3; v++) rect(px + 2 + u * 7 + Math.floor(noise(x * 4 + u, y + v, 10) * 4), py + 6 + v * 2, 1, 1, '#7dff9a');
      }
    } else { // cámara colgada con su piloto
      rect(px + 3, py + 4, 10, 6, '#9fc4b6'); rect(px + 5, py + 5, 6, 4, '#06100d'); rect(px + 7, py + 6, 2, 2, '#59e0e8'); rect(px + 7, py + 10, 2, 4, '#2d4040');
    }
  },
  lights: blinker('#7dff9a', 3),
  mood: { near: 'rgba(130,255,170,.08)', mid: 'rgba(40,110,90,.12)', far: 'rgba(0,8,6,.70)' },
};

const impresoras: Style = {
  floors: ['#b8ad96', '#b2a78f', '#beb39c', '#aca189'], grain: ['#8f8570', '#d4c9b1'], shadow: '24,18,8',
  top: '#2e2a22', speck: '#3b362c', edge: ['#c9b98f', '#6b5f3f'], lip: '#efe3c2', front: '#3d382e',
  floor({ rect, x, y, px, py, seed }) {
    rect(px, py, ART, 1, '#8f8570'); rect(px, py, 1, ART, '#8f8570');
    const r = noise(x, y, seed + 42);
    if (r < 0.1) { rect(px + 3, py + 4, 9, 7, '#fffaf0'); rect(px + 4, py + 6, 7, 1, '#cfc6b3'); rect(px + 4, py + 8, 5, 1, '#cfc6b3'); } // hoja suelta
    else if (r < 0.13) { rect(px + 5, py + 5, 6, 6, '#3d382e'); rect(px + 6, py + 6, 4, 4, '#4ac1ff'); } // cartucho de tóner
  },
  face({ rect, x, y, px, py }, kind) {
    if (kind < 0.7) { // impresora grande con una hoja saliendo
      rect(px + 1, py + 6, 14, 9, '#a8a08c'); rect(px + 1, py + 6, 14, 1, '#efe3c2'); rect(px + 4, py + 2, 8, 5, '#fffaf0'); rect(px + 5, py + 3, 6, 1, '#cfc6b3');
      rect(px + 11, py + 9, 2, 2, noise(x, y, 11) > 0.5 ? '#e4533f' : '#9ad94f');
    } else { // pila de resmas
      for (let v = 0; v < 3; v++) { rect(px + 2, py + 4 + v * 4, 12, 3, '#fffaf0'); rect(px + 2, py + 6 + v * 4, 12, 1, '#cfc6b3'); }
    }
  },
  lights: blinker('#4ac1ff', 3),
  mood: { near: 'rgba(255,240,200,.10)', mid: 'rgba(150,130,90,.09)', far: 'rgba(14,10,4,.60)' },
};

const domotica: Style = {
  floors: ['#3b2f3f', '#382c3c', '#3e3242', '#352a39'], grain: ['#271e2b', '#54445a'], shadow: '10,4,14',
  top: '#170f1a', speck: '#221829', edge: ['#c488d8', '#5e3a70'], lip: '#e8c4f2', front: '#2a1d30',
  floor({ rect, x, y, px, py, seed }) {
    rect(px, py, ART, 1, '#271e2b'); rect(px, py, 1, ART, '#271e2b');
    const r = noise(x, y, seed + 43);
    if (r < 0.07) { rect(px + 5, py + 5, 6, 6, '#ffb347'); rect(px + 6, py + 6, 4, 4, '#fff3c4'); } // bombilla en el suelo
    else if (r < 0.1) { rect(px + 6, py + 4, 4, 8, '#54445a'); rect(px + 7, py + 5, 2, 2, '#59e0e8'); } // enchufe inteligente
  },
  face({ rect, x, y, px, py }, kind) {
    if (kind < 0.7) { // termostato en la pared
      rect(px + 3, py + 3, 10, 11, '#e8c4f2'); rect(px + 4, py + 4, 8, 6, '#0f0a12'); rect(px + 6, py + 6, 4, 2, noise(x, y, 12) > 0.5 ? '#ff7a59' : '#59a8ff'); rect(px + 6, py + 11, 4, 2, '#54445a');
    } else { // regleta de bombillas
      for (let u = 0; u < 3; u++) { rect(px + 2 + u * 5, py + 4, 4, 5, noise(x * 3 + u, y, 13) > 0.4 ? '#ffb347' : '#54445a'); rect(px + 3 + u * 5, py + 9, 2, 3, '#e8c4f2'); }
    }
  },
  lights: blinker('#ffb347', 4),
  mood: { near: 'rgba(255,190,120,.10)', mid: 'rgba(130,60,160,.12)', far: 'rgba(10,2,14,.68)' },
};

const antenas: Style = {
  floors: ['#1d2a3a', '#1b2837', '#202e3f', '#192533'], grain: ['#111b27', '#34485f'], shadow: '2,6,16',
  top: '#090e16', speck: '#101826', edge: ['#7fa3d0', '#2e4666'], lip: '#b8d2f2', front: '#0f1722',
  floor({ rect, x, y, px, py, seed }) {
    rect(px, py, ART, 1, '#111b27'); rect(px, py, 1, ART, '#111b27');
    const r = noise(x, y, seed + 44);
    if (r < 0.08) { rect(px + 2, py + 7, 12, 1, '#34485f'); rect(px + 7, py + 2, 1, 12, '#34485f'); } // junta de la azotea
    else if (r < 0.11) { rect(px + 6, py + 6, 4, 4, '#e4533f'); } // baliza de aviso en el suelo
  },
  face({ rect, x, y, px, py }, kind) {
    if (kind < 0.7) { // torre de antena de celosía
      rect(px + 7, py + 2, 2, 14, '#7fa3d0');
      for (let v = 0; v < 4; v++) { rect(px + 4, py + 4 + v * 3, 8, 1, '#2e4666'); }
      rect(px + 6, py + 2, 4, 1, '#e4533f');
    } else { // parabólica
      rect(px + 3, py + 4, 10, 7, '#b8d2f2'); rect(px + 4, py + 5, 8, 5, '#2e4666'); rect(px + 7, py + 7, 2, 2, '#e4533f'); rect(px + 7, py + 11, 2, 4, '#7fa3d0');
    }
  },
  lights: blinker('#ff5a43', 2),
  mood: { near: 'rgba(160,200,255,.08)', mid: 'rgba(40,70,130,.12)', far: 'rgba(0,2,10,.74)' },
};

// ---------- Acto 5, «Shadow IT» ----------
const salon: Style = {
  floors: ['#8a5a36', '#825533', '#915f39', '#7c5030'], grain: ['#6a4228', '#a87248'], shadow: '20,10,4',
  top: '#2b1a14', speck: '#382419', edge: ['#d8b98a', '#7a5a3c'], lip: '#f0dcb4', front: '#6f7f6a',
  floor({ rect, x, y, px, py, seed }) {
    rect(px, py + 7, ART, 1, '#6a4228'); rect(px, py, ART, 1, '#6a4228'); rect(px + (y % 2 ? 4 : 11), py, 1, 7, '#6a4228'); // parqué
    const r = noise(x, y, seed + 45);
    if (r < 0.04) { rect(px + 4, py + 6, 8, 3, '#1c1114'); rect(px + 5, py + 7, 1, 1, '#e4533f'); rect(px + 7, py + 7, 4, 1, '#655d55'); } // mando de la tele
    else if (r < 0.07) { rect(px + 3, py + 3, 10, 10, '#9c4a52'); rect(px + 5, py + 5, 6, 6, '#c47a6a'); } // cojín
  },
  face({ rect, x, y, px, py }, kind) {
    if (kind < 0.5) { // papel pintado y un cuadro
      rect(px + 3, py + 4, 10, 9, '#d8b98a'); rect(px + 4, py + 5, 8, 7, '#8fb8c8'); rect(px + 4, py + 9, 8, 3, noise(x, y, 14) > 0.5 ? '#6f9a5a' : '#c8a060');
    } else if (kind < 0.8) { // tele pidiendo actualizarse
      rect(px + 1, py + 3, 14, 10, '#1c1114'); rect(px + 2, py + 4, 12, 8, '#25545f'); rect(px + 4, py + 8, 8, 2, '#0f0c0b'); rect(px + 4, py + 8, 3, 2, '#86f3e6');
    } else { // estantería con el router
      rect(px + 1, py + 11, 14, 2, '#54301f'); rect(px + 4, py + 8, 8, 3, '#26201c'); rect(px + 5, py + 4, 1, 4, '#26201c'); rect(px + 10, py + 4, 1, 4, '#26201c'); rect(px + 6, py + 9, 1, 1, '#9ad94f');
    }
  },
  lights: blinker('#86f3e6', 3),
  mood: { near: 'rgba(255,200,130,.12)', mid: 'rgba(140,80,30,.10)', far: 'rgba(16,8,2,.62)' },
};

const teletrabajo: Style = {
  floors: ['#4a5670', '#46516a', '#4e5a75', '#424d64'], grain: ['#363f55', '#65728f'], shadow: '6,8,18',
  top: '#141826', speck: '#1e2334', edge: ['#a8b4d0', '#4c5674'], lip: '#d2dcf4', front: '#2a3148',
  floor({ rect, x, y, px, py, seed }) {
    const r = noise(x, y, seed + 46);
    if (r < 0.06) { rect(px + 4, py + 4, 8, 8, '#fff3da'); rect(px + 6, py + 6, 4, 4, '#8a5230'); } // taza
    else if (r < 0.1) { rect(px + 3, py + 5, 10, 7, '#fbd34a'); rect(px + 4, py + 7, 8, 1, '#8a5230'); rect(px + 4, py + 9, 5, 1, '#8a5230'); } // post-it
    else if (r < 0.3) rect(px + 3 + Math.floor(r * 30), py + 9, 1, 1, '#65728f'); // pelusa de la moqueta
  },
  face({ rect, x, y, px, py }, kind) {
    if (kind < 0.55) { // videollamada con cuatro casillas
      rect(px + 1, py + 3, 14, 11, '#1c1114');
      for (let i = 0; i < 4; i++) { const u = px + 2 + (i % 2) * 6, v = py + 4 + Math.floor(i / 2) * 5; rect(u, v, 6, 4, noise(x + i, y, 15) > 0.4 ? '#4796a0' : '#8c6aa8'); rect(u + 2, v + 1, 2, 2, '#edb48b'); }
    } else { // archivadores
      for (let u = 0; u < 4; u++) { const c = ['#d8503c', '#4ac1ff', '#fbd34a', '#9ad94f'][Math.floor(noise(x, u, y) * 4)]; rect(px + 2 + u * 3, py + 4, 2, 9, c); rect(px + 2 + u * 3, py + 6, 2, 2, '#fff3da'); }
      rect(px + 1, py + 13, 14, 2, '#a8b4d0');
    }
  },
  lights: blinker('#ff5a43', 4),
  mood: { near: 'rgba(170,190,255,.10)', mid: 'rgba(60,70,130,.11)', far: 'rgba(4,4,14,.66)' },
};

const trastero: Style = {
  floors: ['#6b665c', '#666157', '#706b61', '#615c53'], grain: ['#504b43', '#8a8478'], shadow: '12,10,6',
  top: '#22201b', speck: '#2d2a23', edge: ['#b09a70', '#5e503a'], lip: '#d8c49a', front: '#3a3428',
  floor({ rect, x, y, px, py, seed }) {
    const r = noise(x, y, seed + 47);
    if (r < 0.06) { rect(px + 3, py + 4, 10, 9, '#a9743f'); rect(px + 3, py + 4, 10, 2, '#c99559'); rect(px + 7, py + 4, 2, 9, '#8a5230'); } // caja
    else if (r < 0.1) { rect(px + 4, py + 7, 3, 3, '#e4533f'); rect(px + 9, py + 5, 3, 3, '#fbd34a'); rect(px + 6, py + 8, 5, 1, '#4e8f2e'); } // bolas de Navidad
  },
  face({ rect, x, y, px, py }, kind) {
    if (kind < 0.55) { // estantería metálica con cajas
      rect(px + 1, py + 3, 1, 13, '#8a8478'); rect(px + 14, py + 3, 1, 13, '#8a8478');
      for (let v = 0; v < 2; v++) { rect(px + 1, py + 8 + v * 6, 14, 1, '#8a8478'); rect(px + 3 + Math.floor(noise(x, y + v, 16) * 4), py + 4 + v * 6, 8, 4, '#a9743f'); }
    } else if (kind < 0.8) { // el NAS
      rect(px + 3, py + 3, 10, 12, '#26201c'); for (let v = 0; v < 4; v++) { rect(px + 4, py + 4 + v * 3, 6, 2, '#54445a'); rect(px + 11, py + 4 + v * 3, 1, 1, '#9ad94f'); }
    } else { // rueda de la bici estática
      rect(px + 4, py + 5, 8, 8, '#1c1114'); rect(px + 6, py + 7, 4, 4, '#6b665c'); rect(px + 7, py + 3, 2, 10, '#e4533f'); rect(px + 5, py + 3, 6, 2, '#1c1114');
    }
  },
  lights: blinker('#9ad94f', 3),
  mood: { near: 'rgba(255,225,170,.09)', mid: 'rgba(90,75,40,.11)', far: 'rgba(8,6,2,.72)' },
};

const cuadro: Style = {
  floors: ['#35302c', '#322d29', '#38332f', '#2f2a27'], grain: ['#24201d', '#4d4640'], shadow: '8,4,2',
  top: '#120e0c', speck: '#1c1714', edge: ['#f0c850', '#6e5618'], lip: '#ffe58a', front: '#1f1a17',
  floor({ rect, x, y, px, py, seed }) {
    rect(px, py, ART, 1, '#24201d'); rect(px, py, 1, ART, '#24201d');
    const r = noise(x, y, seed + 48);
    if (r < 0.07) { rect(px + 2, py + 6, 12, 5, '#e8e0c8'); for (let u = 0; u < 3; u++) rect(px + 4 + u * 3, py + 8, 2, 2, '#1c1114'); } // regleta suelta
    else if (r < 0.13) { rect(px, py + 9, ART, 1, '#1c1114'); rect(px + 6, py + 8, 3, 1, '#1c1114'); } // cable cruzado
  },
  face({ rect, x, y, px, py }, kind) {
    if (kind < 0.7) { // diferenciales
      rect(px + 1, py + 3, 14, 12, '#d8d2c0');
      for (let u = 0; u < 4; u++) { rect(px + 2 + u * 3, py + 5, 2, 7, '#655d55'); rect(px + 2 + u * 3, py + (noise(x * 4 + u, y, 17) > 0.5 ? 5 : 9), 2, 3, '#1c1114'); }
    } else { // señal de peligro
      rect(px + 3, py + 4, 10, 10, '#fbd34a'); rect(px + 8, py + 5, 2, 4, '#1c1114'); rect(px + 7, py + 8, 2, 4, '#1c1114');
    }
  },
  lights: blinker('#ffe58a', 3),
  mood: { near: 'rgba(255,220,100,.10)', mid: 'rgba(140,100,0,.10)', far: 'rgba(10,6,0,.74)' },
};

const STYLES: Record<string, Style> = { wiring, tapes, cooling, unlisted, dmz, containers, replica, control, monitores, bandeja, forense, guerra, cctv, impresoras, domotica, antenas, salon, teletrabajo, trastero, cuadro };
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
  if (id === 'replica' && noise(x, y, seedOf(s) + 52) < 0.05) { // la imagen falla: una franja se desplaza un instante
    const k = (now / 1800 + noise(x, y, 11)) % 1;
    if (k < 0.12) { g.fillStyle = k < 0.06 ? 'rgba(89,224,232,.5)' : 'rgba(255,90,210,.5)'; g.fillRect(Math.round(x * ART - ox + (k < 0.06 ? 2 : -2)), Math.round(y * ART - oy + 3 + noise(x, y, 12) * 9), ART, 2); }
  }
  if (id === 'containers' && noise(x, y, seedOf(s) + 53) < 0.03) { // llovizna sobre el patio
    const k = (now / 900 + noise(x, y, 13)) % 1;
    g.fillStyle = `rgba(200,225,240,${0.5 * Math.sin(k * Math.PI)})`; g.fillRect(Math.round(x * ART - ox + noise(x, y, 14) * 14), Math.round(y * ART - oy + k * 14), 1, 3);
  }
  if (id === 'unlisted' && noise(x, y, seedOf(s) + 51) < 0.12) { // motas de polvo en el aire
    const k = (now / 5200 + noise(x, y, 9)) % 1;
    g.fillStyle = `rgba(255,236,190,${0.5 * Math.sin(k * Math.PI)})`;
    g.fillRect(Math.round(x * ART - ox + noise(x, y, 10) * 14 + Math.sin(k * 9) * 3), Math.round(y * ART - oy + 14 - k * 12), 1, 1);
  }
}
