/** La base: la oficina de guardia del sótano, a las 3:00. La infección ya asoma por debajo de la puerta. */
import { BASE_H, BASE_W, STATIONS, type StationId } from '../../engine/base';
import { ART, disc, line, makeCanvas, noise, ring } from '../../ui/pixel';

type G = CanvasRenderingContext2D;
const INK = '#160d10';
const body = (id: StationId) => {
  const r = STATIONS.find(s => s.id === id)!.body;
  return { x: Math.round(r.x * ART), y: Math.round(r.y * ART), w: Math.round(r.w * ART), h: Math.round(r.h * ART) };
};
const painter = (g: G) => (x: number, y: number, w: number, h: number, color: string) => { g.fillStyle = color; g.fillRect(x, y, w, h); };
/** Caja con contorno, brillo arriba y sombra abajo. */
function box(g: G, x: number, y: number, w: number, h: number, fill: string, light: string, dark: string) {
  const rect = painter(g);
  rect(x - 1, y - 1, w + 2, h + 2, INK); rect(x, y, w, h, fill); rect(x, y, w, 1, light); rect(x, y + h - 2, w, 2, dark);
}
const shadow = (g: G, x: number, y: number, w: number) => { painter(g)(x - 1, y, w + 3, 3, 'rgba(18,10,8,.45)'); };

let cached: HTMLCanvasElement | null = null;
/** Todo lo que no se mueve. */
export function room(): HTMLCanvasElement {
  if (cached) return cached;
  const W = BASE_W * ART, H = BASE_H * ART, c = makeCanvas(W, H), g = c.getContext('2d')!, rect = painter(g);
  // Suelo técnico: baldosas desgastadas
  rect(0, 0, W, H, '#241a18');
  for (let y = 3 * ART; y < 10 * ART; y += ART) for (let x = ART; x < 14 * ART; x += ART) {
    rect(x, y, ART, ART, ['#5b4a3d', '#57463a', '#5f4d3f', '#544438'][Math.floor(noise(x >> 5, y >> 5, 11) * 4)]);
    rect(x, y, ART, 1, '#6d5949'); rect(x, y, 1, ART, '#4a3b31');
    for (let i = 0; i < 7; i++) rect(x + Math.floor(noise(x, y, i) * 15), y + Math.floor(noise(y, x, i) * 15), 1, 1, i % 2 ? '#4a3b31' : '#6d5949');
    if (noise(x, y, 40) < 0.07) disc(g, x + 8, y + 9, 4 + noise(x, y, 3) * 3, 'rgba(35,24,18,.28)', 0.6);
  }
  // Alfombra raída en el centro
  box(g, 5 * ART, 5 * ART + 6, 5 * ART, 3 * ART, '#6e3a33', '#8a4d40', '#4f2824');
  for (let i = 0; i < 2; i++) { const m = 3 + i * 4; g.strokeStyle = i ? '#b8902c' : '#2f1a18'; g.strokeRect(5 * ART + m + 0.5, 5 * ART + 6 + m + 0.5, 5 * ART - m * 2 - 1, 3 * ART - m * 2 - 1); }
  for (let i = 0; i < 90; i++) rect(5 * ART + 2 + Math.floor(noise(i, 3) * 76), 5 * ART + 8 + Math.floor(noise(i, 4) * 43), 1, 1, i % 2 ? '#4f2824' : '#8a4d40');
  // Pared del fondo: ladrillo con zócalo
  rect(0, 0, W, 3 * ART, '#3a2a25');
  for (let u = 0; u < 9; u++) for (let v = -1; v < W / 14; v++) rect(v * 14 + (u % 2) * 7, u * 5, 13, 4, noise(v, u, 8) < 0.2 ? '#7a4a38' : '#6e4433');
  rect(0, 3 * ART - 4, W, 3, '#8b6a52'); rect(0, 3 * ART - 1, W, 1, INK); rect(ART, 3 * ART, W - 2 * ART, 4, 'rgba(18,10,8,.4)');
  // Tubería y cables por la pared
  rect(0, 6, W, 3, '#6d7d74'); rect(0, 6, W, 1, '#c7d0c4'); for (let x = 20; x < W; x += 48) rect(x, 4, 3, 7, '#3a2a25');
  // Muros laterales y delantero
  for (const [x, w] of [[0, ART], [W - ART, ART]] as const) { rect(x, 3 * ART - 4, w, H, '#241a18'); rect(x ? x : ART - 2, 3 * ART, 2, 7 * ART, '#6f5444'); }
  rect(ART - 2, 10 * ART, W - 2 * ART + 4, 2, '#6f5444'); rect(0, 10 * ART + 2, W, ART, '#241a18');
  for (let i = 0; i < 60; i++) rect(Math.floor(noise(i, 1) * W), 10 * ART + 3 + Math.floor(noise(i, 2) * 12), 2, 1, '#2f221e');
  // Cables sueltos de la mesa al terminal y del terminal al servidor
  const cable = (ax: number, ay: number, bx: number, by: number, sag: number, color: string) => {
    let ox = ax, oy = ay;
    for (let i = 1; i <= 24; i++) { const t = i / 24, nx = ax + (bx - ax) * t, ny = ay + (by - ay) * t + Math.sin(t * Math.PI) * sag; line(g, ox, oy + 1, nx, ny + 1, 'rgba(20,12,8,.45)', 2); line(g, ox, oy, nx, ny, color, 2); ox = nx; oy = ny; }
  };
  cable(60, 52, 96, 50, 10, '#2f6d76'); cable(132, 50, 168, 47, 12, '#a8452f'); cable(30, 143, 90, 156, 6, '#2b1f1a');
  // Carteles en la pared
  box(g, 70, 14, 16, 18, '#e8dcb8', '#fff3da', '#c9b58f'); rect(75, 12, 6, 3, '#c9a95e');
  rect(73, 18, 10, 3, '#b5362b'); for (let u = 0; u < 3; u++) rect(73, 23 + u * 3, 6 + (u % 2) * 4, 1, '#7c6b52');
  box(g, 144, 16, 13, 14, '#f7d558', '#fff3b0', '#b89a22'); for (let u = 0; u < 3; u++) rect(146, 20 + u * 3, 9 - u, 1, '#2b1d17');

  // Mesa: tablero, monitor, teclado, taza y busca
  const d = body('desk');
  shadow(g, d.x, d.y + d.h, d.w);
  box(g, d.x, d.y + 14, d.w, 11, '#8a5230', '#b97a4a', '#54301f');
  rect(d.x + 2, d.y + 25, 4, 8, '#54301f'); rect(d.x + d.w - 6, d.y + 25, 4, 8, '#54301f');
  box(g, d.x + 8, d.y - 3, 22, 16, '#b5ab98', '#e9ddbd', '#655d55'); rect(d.x + 11, d.y, 16, 10, '#12211a'); rect(d.x + 16, d.y + 13, 6, 2, '#655d55');
  box(g, d.x + 10, d.y + 17, 17, 4, '#cdbf9d', '#e9ddbd', '#8d7d5f'); for (let i = 0; i < 7; i++) rect(d.x + 11 + i * 2, d.y + 18, 1, 1, '#655d55');
  box(g, d.x + 33, d.y + 12, 5, 6, '#fff3da', '#ffffff', '#b5ab98'); rect(d.x + 38, d.y + 13, 2, 3, '#fff3da');
  // Reloj de pared
  box(g, d.x + 33, d.y - 6, 15, 9, '#1c1114', '#4a3730', '#120b0a');

  // Terminal de mejoras: armario con pantalla grande
  const t = body('upgrades');
  shadow(g, t.x, t.y + t.h, t.w);
  box(g, t.x, t.y - 2, t.w, t.h + 2, '#48565c', '#8d948c', '#2a2422');
  box(g, t.x + 5, t.y + 2, t.w - 10, 17, '#0f1a14', '#26402f', '#0a120d');
  for (let u = 0; u < 3; u++) { rect(t.x + 4, t.y + 22 + u * 3, t.w - 8, 2, '#241c1b'); rect(t.x + 6, t.y + 22 + u * 3, 5 + u * 3, 1, '#6d716b'); }

  // Taquillas
  const l = body('lockers');
  shadow(g, l.x, l.y + l.h, l.w);
  for (let i = 0; i < 3; i++) {
    const y = l.y + i * 17;
    box(g, l.x, y, l.w - 2, 15, ['#2f6d76', '#35747a', '#2c666f'][i], '#5aa0a6', '#1d474d');
    for (let u = 0; u < 3; u++) rect(l.x + 4, y + 3 + u * 2, 8, 1, '#143439');
    rect(l.x + l.w - 6, y + 8, 2, 4, '#c9b58f');
  }
  rect(l.x + 3, l.y + 28, 7, 5, '#e8dcb8'); rect(l.x + 4, l.y + 29, 3, 3, '#b5362b');

  // Almacén: estantería metálica
  const s = body('stash');
  shadow(g, s.x, s.y + s.h, s.w);
  box(g, s.x + 1, s.y, s.w - 2, s.h, '#3a2a25', '#6f5444', '#17100e');
  for (let i = 0; i <= 3; i++) rect(s.x, s.y + i * 19 + 3, s.w, 2, '#8d948c');
  rect(s.x + 1, s.y, 2, s.h, '#655d55'); rect(s.x + s.w - 3, s.y, 2, s.h, '#655d55');

  // Puerta del servidor
  const p = body('server');
  rect(p.x - 4, p.y - 1, p.w + 8, p.h + 3, INK);
  for (let i = 0; i < p.h + 3; i += 6) { rect(p.x - 4, p.y + i, 3, 3, '#fbd34a'); rect(p.x + p.w + 1, p.y + i, 3, 3, '#fbd34a'); }
  for (const half of [0, 1]) {
    const x = p.x + half * (p.w / 2);
    box(g, x + 1, p.y + 3, p.w / 2 - 2, p.h - 3, '#4d5a5c', '#8d948c', '#2a2422');
    box(g, x + 5, p.y + 9, p.w / 2 - 10, 10, '#12211a', '#26402f', '#0a120d');
    rect(x + (half ? 3 : p.w / 2 - 6), p.y + 24, 2, 7, '#c9b58f');
  }

  // Cafetera, planta mustia y cajas
  box(g, 20, 146, 14, 12, '#2a2422', '#655d55', '#120b0a'); rect(23, 149, 8, 3, '#b5362b'); rect(24, 153, 6, 4, '#fff3da');
  box(g, 206, 150, 10, 8, '#8a5230', '#b97a4a', '#54301f');
  for (const [dx, dy] of [[-4, -8], [0, -11], [5, -7]]) { line(g, 211, 150, 211 + dx, 150 + dy, '#4e8f2e'); disc(g, 211 + dx, 150 + dy, 2, '#7a8a3a'); }
  cached = c;
  return c;
}

export interface OfficeState {
  /** Cuántas piezas hay en el almacén. */
  stored: number;
  /** Estaciones que piden atención: hay un rescate sin resolver o una mejora que puedes pagar. */
  alerts: StationId[];
}
const SPOT_COLORS = ['#d9cfb4', '#86f3e6', '#fbd34a'];

/** Lo que se mueve: pantallas, luces, el reloj, las cajas del almacén y la infección bajo la puerta. */
export function live(g: G, now: number, state: OfficeState) {
  const rect = painter(g);
  // Luz cálida que parpadea muy de vez en cuando
  const flicker = noise(Math.floor(now / 90), 7) > 0.985 ? 0.04 : 0.1;
  disc(g, 120, 104, 62, `rgba(255,179,71,${flicker})`, 0.7);
  const d = body('desk');
  for (let u = 0; u < 4; u++) rect(d.x + 12, d.y + 1 + u * 2, 3 + Math.floor(noise(Math.floor(now / 400) + u, 2) * 11), 1, u === 1 ? '#fbd34a' : '#a8ec5a');
  if (Math.floor(now / 500) % 2) rect(d.x + 25, d.y + 8, 2, 1, '#a8ec5a');
  // 3:00 en el reloj; los dos puntos parpadean
  const digit = (x: number, rows: string[]) => rows.forEach((r, j) => [...r].forEach((v, i) => { if (v === '1') rect(x + i, d.y - 4 + j, 1, 1, '#ff5a3c'); }));
  digit(d.x + 35, ['111', '001', '111', '001', '111']);
  if (Math.floor(now / 500) % 2) { rect(d.x + 39, d.y - 3, 1, 1, '#ff5a3c'); rect(d.x + 39, d.y - 1, 1, 1, '#ff5a3c'); }
  for (const x of [41, 45]) digit(d.x + x - 0, ['111', '101', '101', '101', '111']);
  // El busca vibra
  const buzz = now % 2600 < 500 ? (Math.floor(now / 40) % 2) : 0;
  box(g, d.x + 2 + buzz, d.y + 15, 6, 5, '#1c1114', '#4a3730', '#120b0a'); rect(d.x + 4 + buzz, d.y + 16, 2, 1, now % 600 < 300 ? '#ff5a3c' : '#4a1a14');

  const t = body('upgrades');
  for (let i = 0; i < 4; i++) {
    const done = (Math.floor(now / 350) % 6) > i;
    rect(t.x + 9 + i * 7, t.y + 8, 5, 5, done ? '#a8ec5a' : '#26402f');
    if (i < 3) rect(t.x + 14 + i * 7, t.y + 10, 2, 1, '#6d716b');
  }
  for (let i = 0; i < 5; i++) if (Math.floor(now / (260 + i * 70)) % 3) rect(t.x + t.w - 8, t.y + 22 + i, 2, 1, i % 2 ? '#ffb02e' : '#a8ec5a');

  // Una caja por cada pieza guardada
  const s = body('stash');
  for (let i = 0; i < Math.min(16, state.stored); i++) {
    const x = s.x + 4 + (i % 2) * 9, y = s.y + 14 + Math.floor(i / 2) % 4 * 19 - Math.floor(i / 8) * 7;
    box(g, x, y - 1, 6, 6, '#a4623a', '#e2b98d', '#6e4433'); rect(x + 2, y + 1, 2, 2, SPOT_COLORS[i % 3]);
  }

  const p = body('server');
  const alarm = Math.floor(now / 700) % 2;
  disc(g, p.x + p.w / 2, p.y + 3, alarm ? 7 : 4, alarm ? 'rgba(255,90,60,.35)' : 'rgba(255,90,60,.18)');
  rect(p.x + p.w / 2 - 3, p.y + 1, 6, 3, INK); rect(p.x + p.w / 2 - 2, p.y + 1, 4, 2, alarm ? '#ff5a3c' : '#8f2a24');
  for (const half of [0, 1]) for (let u = 0; u < 3; u++) {
    const x = p.x + half * (p.w / 2) + 7;
    rect(x, p.y + 11 + u * 3, 4 + Math.floor(noise(Math.floor(now / 220), u + half * 5) * (p.w / 2 - 20)), 1, u === 2 ? '#f2599f' : '#a8ec5a');
  }
  // La infección se cuela por debajo y late
  const foot = p.y + p.h + 1, wob = Math.sin(now / 520) * 1.2;
  for (let i = 0; i < 16; i++) {
    const x = p.x + 3 + noise(i, 61) * (p.w - 6), y = foot + noise(i, 62) ** 2 * 11 - 3;
    disc(g, x, y, 1.5 + noise(i, 63) * 3 + (i % 3 ? 0 : wob * 0.6), i % 3 ? '#8c2468' : '#c93a86', 0.7);
    if (i % 3 === 0) line(g, x, y, x + (noise(i, 64) - 0.5) * 22 + Math.sin(now / 700 + i) * 2, y + noise(i, 65) * 12, '#c93a86');
  }
  for (let i = 0; i < 4; i++) { const k = (now / 1300 + i / 4) % 1; disc(g, p.x + 8 + i * 11 + Math.sin(now / 500 + i) * 3, foot + 4 - k * 22, 1, `rgba(255,190,222,${1 - k})`); }
}

/** Marco en el suelo del puesto que tienes a mano. */
export function highlight(g: G, id: StationId, now: number) {
  const r = body(id), k = Math.floor(now / 300) % 2, x0 = r.x - 3 - k, y0 = Math.max(1, r.y - 4 - k), x1 = r.x + r.w + 2 + k, y1 = r.y + r.h + 3 + k;
  for (const [x, y, sx, sy] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]]) {
    line(g, x, y, x + sx * 6, y, '#ffb347', 2); line(g, x, y, x, y + sy * 6, '#ffb347', 2);
  }
  const spot = STATIONS.find(s => s.id === id)!.spot;
  ring(g, spot.x * ART, spot.y * ART + 6, 9, 'rgba(255,179,71,.55)', 1);
}
