/** Animaciones de combate: armas, ondas, partículas, textos y sacudidas. Solo visual. */
import type { Fx, Game } from '../engine/game';
import { COPY_BORN } from '../engine/game';
import { FIREWALL_R, NOVA_REACH, NOVA_TIME, SWING_TIME, ease, swingArc, waveRadius } from '../engine/hitbox';
import { look, theme } from '../themes/active';
import { ART, disc, line, ring, sprite } from './art';
import { lift, slam } from './doors';
import { eliteColor } from './elite';

type G = CanvasRenderingContext2D;
/** Un efecto se dibuja según su progreso t (0..1). Coordenadas en píxeles de arte del mundo. */
interface Anim { age: number; life: number; follow?: boolean; draw: (g: G, t: number, ox: number, oy: number) => void }
interface Particle { x: number; y: number; vx: number; vy: number; age: number; life: number; color: string; size: number; gravity: number }
export interface Label { x: number; y: number; text: string; color: string; age: number; life: number; size: number }

const CYANISH = '#86f3e6';
let anims: Anim[] = [], particles: Particle[] = [];
export let labels: Label[] = [];
let shake = 0, redness = 0;
/** Dirección y momento del último ataque, para animar el cuerpo y el arma. */
export const attack = { angle: 0, age: 9, side: 1 };
let motionQuery: MediaQueryList | null = null;
/** Se consulta varias veces en cada fotograma: la consulta se crea una vez. */
export const reducedMotion = () => (motionQuery ??= matchMedia('(prefers-reduced-motion: reduce)')).matches;

export function clear() { anims = []; particles = []; labels = []; shake = 0; redness = 0; attack.age = 9; }
export const offset = (now: number) => (shake > 0.05 && !reducedMotion() ? { x: Math.round(Math.sin(now / 17) * shake), y: Math.round(Math.cos(now / 13) * shake) } : { x: 0, y: 0 });
export const damageTint = () => redness;

const add = (life: number, draw: Anim['draw'], follow = false) => anims.push({ age: 0, life, draw, follow });
function burst(x: number, y: number, n: number, colors: string[], speed: number, life = 0.45, gravity = 90, angle?: number, spread = Math.PI * 2) {
  for (let i = 0; i < n; i++) {
    const a = angle === undefined ? Math.random() * Math.PI * 2 : angle + (Math.random() - 0.5) * spread;
    const v = speed * (0.4 + Math.random() * 0.6);
    particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - gravity * 0.15, age: 0, life: life * (0.6 + Math.random() * 0.6), color: colors[i % colors.length], size: Math.random() < 0.35 ? 2 : 1, gravity });
  }
  if (particles.length > 500) particles.splice(0, particles.length - 500);
}
const label = (x: number, y: number, text: string, color: string, size = 1, life = 0.8) => labels.push({ x, y, text, color, size, life, age: 0 });

export function push(game: Game, list: Fx[]) {
  const cls = game.s.player.cls;
  for (const f of list) {
    const x = f.x * ART, y = f.y * ART - 5, a = f.angle ?? 0;
    switch (f.kind) {
      case 'slash': {
        const dir = f.value === 1 ? 1 : -1;
        attack.angle = a; attack.age = 0; attack.side = dir;
        // La estocada y el golpe pesado los pinta el renderizador a partir del estado del motor.
        const held = game.weapon;
        if (held.kind !== 'sweep') break;
        // El mismo alcance que usan las reglas, con las mejoras que lleves.
        const reach = held.reach * ART;
        const edge = cls === 'devops' ? ['#fff3da', '#fbd34a', '#f7922d'] : ['#fff3da', '#86f3e6', '#4796a0'];
        add(SWING_TIME, (g, t, ox, oy) => {
          // Media luna que barre el arco, gruesa delante y deshilachada detrás. Es la misma zona que hiere.
          const arc = swingArc(a, dir, t);
          for (let k = 0; k < 3; k++) {
            const from = arc.from + dir * k * 0.18, to = arc.to;
            if ((to - from) * dir > 0) ring(g, ox, oy, reach - k * 4, edge[k], 3 - k, from, to);
          }
        }, true);
        burst(x + Math.cos(a) * 16, y + Math.sin(a) * 16, 5, edge, 60, 0.2, 0, a, 1.8);
        break;
      }
      case 'muzzle': {
        attack.angle = a; attack.age = 0;
        const burstShot = game.weapon.kind === 'shot' && game.weapon.pellets > 1;
        add(burstShot ? 0.18 : 0.12, (g, t, ox, oy) => {
          const mx = ox + Math.cos(a) * 13, my = oy + Math.sin(a) * 13;
          disc(g, mx, my, (burstShot ? 7 : 5) * (1 - t) + 1, '#9ad94f'); disc(g, mx, my, 3 * (1 - t), '#fff3da');
          for (const s of burstShot ? [-0.9, -0.45, 0, 0.45, 0.9] : [-0.7, 0, 0.7]) line(g, mx, my, mx + Math.cos(a + s) * (burstShot ? 13 : 9), my + Math.sin(a + s) * (burstShot ? 13 : 9), '#e9ffb0');
        }, true);
        if (burstShot) shake = Math.max(shake, 1.2);
        break;
      }
      case 'dodge':
        burst(f.x * ART, f.y * ART + 5, 14, ['#c9a98a', '#fff3da'], 75, 0.35, 30, a + Math.PI, 1.7);
        add(0.2, (g, t) => ring(g, f.x * ART, f.y * ART + 5, 4 + ease(t) * 10, '#c9a98a'));
        break;
      case 'evade': label(x, y - 16, theme.ui.evadeShout, '#86f3e6', 1, 0.7); break;
      case 'interrupt':
        label(x, y - 16, theme.ui.interruptShout, '#f7922d', 1.05, 0.7);
        burst(x, y - 6, 10, ['#fbd34a', '#fff3da'], 70, 0.3, 40);
        break;
      case 'slam': {
        // Grietas y polvo donde cae el golpe pesado. El estallido que hiere lo pinta el renderizador.
        const gy = f.y * ART - 3, r = (f.value ?? 1) * ART;
        add(0.6, (g, t) => {
          for (let i = 0; i < 7; i++) {
            const b = i * 0.9 + 0.4, inner = r * 0.25, outer = r * (0.55 + (i % 3) * 0.17);
            const colour = `rgba(35,20,14,${0.85 * (1 - t)})`;
            const mx = f.x * ART + Math.cos(b + 0.25) * (inner + outer) / 2, my = gy + Math.sin(b + 0.25) * (inner + outer) / 2;
            line(g, f.x * ART + Math.cos(b) * inner, gy + Math.sin(b) * inner, mx, my, colour, 2);
            line(g, mx, my, f.x * ART + Math.cos(b) * outer, gy + Math.sin(b) * outer, colour);
          }
        });
        burst(f.x * ART, gy, 26, ['#c9a98a', '#f7922d', '#fbd34a'], 120, 0.45, 150);
        shake = Math.max(shake, 4);
        break;
      }
      case 'bite': {
        // Dos mandíbulas que se cierran sobre la zona que se había marcado.
        const gx = f.x * ART, gy = f.y * ART - 3, r = (f.value ?? 0.5) * ART;
        add(0.2, (g, t) => {
          const gap = r * (1 - ease(Math.min(1, t * 2)));
          for (const s of [-1, 1]) {
            ring(g, gx, gy + s * gap, r * 0.85, '#fff3da', 2, s < 0 ? Math.PI * 1.1 : Math.PI * 0.1, s < 0 ? Math.PI * 1.9 : Math.PI * 0.9);
            for (let i = -2; i <= 2; i++) line(g, gx + i * r * 0.28, gy + s * (gap + r * 0.7), gx + i * r * 0.28, gy + s * (gap + r * 0.25), '#ff7a5c');
          }
          ring(g, gx, gy, r, `rgba(255,90,60,${1 - t})`);
        });
        break;
      }
      case 'quake': {
        const gx = f.x * ART, gy = f.y * ART - 3, r = (f.value ?? 1) * ART;
        add(0.32, (g, t) => {
          ring(g, gx, gy, r, `rgba(255,90,60,${1 - t})`, t < 0.4 ? 3 : 1);
          ring(g, gx, gy, r * (0.4 + 0.6 * ease(t)), '#fbd34a', t < 0.5 ? 2 : 1);
        });
        burst(gx, gy, 20, ['#c9a98a', '#ff7a5c'], 110, 0.4, 130);
        shake = Math.max(shake, 2.5);
        break;
      }
      case 'wave': { // tres anillos de sonido que se abren hasta el borde del golpe
        const wx = f.x * ART, wy = f.y * ART - 3, r = (f.value ?? 1.5) * ART;
        add(0.4, (g, t) => {
          for (let i = 0; i < 3; i++) { const k = Math.max(0, Math.min(1, t * 1.6 - i * 0.2)); if (k > 0) ring(g, wx, wy, r * ease(k), `rgba(134,243,230,${1 - k * 0.7})`, 2); }
        });
        break;
      }
      case 'lunge':
        add(0.22, (g, t) => { for (const s of [-5, 0, 5]) line(g, x - Math.sin(a) * s, y + Math.cos(a) * s, x - Math.sin(a) * s - Math.cos(a) * 16 * (1 - t), y + Math.cos(a) * s - Math.sin(a) * 16 * (1 - t), '#fff3da'); });
        break;
      case 'damage':
        if (f.id === 'guard') label(x + (Math.random() - 0.5) * 8, y - 8, String(f.value), '#7ab8ff', 1, 0.55);
        else if (f.id === 'crit') label(x, y - 12, `${f.value}!`, '#fbd34a', 1.55, 0.8);
        else label(x + (Math.random() - 0.5) * 8, y - 8, String(f.value), '#fff3da', 1.1, 0.6);
        break;
      case 'chain': {
        // El rayo une, uno a uno, exactamente a los que reciben el daño.
        const points = [{ x, y }, ...(f.targets ?? []).map(t => ({ x: t.x * ART, y: t.y * ART - 5 }))];
        add(0.28, (g, t) => {
          for (let i = 1; i < points.length; i++) {
            const a0 = points[i - 1], b = points[i], dx = b.x - a0.x, dy = b.y - a0.y, len = Math.hypot(dx, dy) || 1;
            let ox = a0.x, oy = a0.y;
            for (let k = 1; k <= 6; k++) {
              const jag = k === 6 ? 0 : Math.sin(k * 7.3 + i * 3 + Math.floor(t * 12) * 2.1) * 4;
              const nx = a0.x + (dx * k) / 6 - (dy / len) * jag, ny = a0.y + (dy * k) / 6 + (dx / len) * jag;
              line(g, ox, oy, nx, ny, `rgba(71,150,160,${1 - t})`, 3); line(g, ox, oy, nx, ny, `rgba(255,243,218,${1 - t})`, 1); ox = nx; oy = ny;
            }
            ring(g, b.x, b.y, 3 + t * 6, `rgba(134,243,230,${1 - t})`);
          }
        });
        break;
      }
      case 'burst':
        // El anillo que hiere lo pinta el renderizador desde el estado; aquí solo la metralla.
        burst(f.x * ART, f.y * ART - 3, f.id === 'thorns' ? 14 : 24, f.id === 'thorns' ? ['#fbd34a', '#fff3da'] : ['#f7922d', '#fbd34a', '#fff3da'], 100, 0.4, 70);
        shake = Math.max(shake, f.id === 'thorns' ? 1.5 : 2.5);
        break;
      case 'chest':
        burst(x, y, 22, ['#fbd34a', '#fff3da', '#c9a98a'], 110, 0.55, 190, -Math.PI / 2, 2.2);
        add(0.4, (g, t) => ring(g, x, y + 3, 4 + ease(t) * 16, '#fbd34a', t < 0.5 ? 2 : 1));
        label(x, y - 22, `+${f.value} ${theme.ui.coins.toLowerCase()}`, '#fbd34a', 0.95, 1.2);
        break;
      case 'block':
        // El disparo se deshace en chispas justo donde toca las llamas.
        burst(f.x * ART, f.y * ART - 3, 12, ['#fbd34a', '#f7922d', '#fff3da'], 75, 0.3, -40, a, 2.4);
        add(0.2, (g, t) => ring(g, f.x * ART, f.y * ART - 3, 2 + ease(t) * 8, `rgba(255,243,218,${1 - t})`, t < 0.5 ? 2 : 1));
        break;
      case 'burn': burst(x, y, 10, ['#fbd34a', '#f7922d', '#c4512a'], 45, 0.45, -120); break;
      case 'elite': { // se presenta: dos anillos de su color que se abren
        const color = eliteColor(f.id);
        add(0.7, (g, t) => { ring(g, x, y + 3, 6 + ease(t) * 26, color, t < 0.5 ? 3 : 1); if (t > 0.18) ring(g, x, y + 3, 4 + ease(t - 0.18) * 22, '#fff3da'); });
        burst(x, y, 18, [color, '#fff3da'], 75, 0.55, -50);
        break;
      }
      case 'spoils':
        label(x, y + 17, `+${f.value} ${theme.ui.shards.toLowerCase()}`, eliteColor(f.id), 1.1, 1.5);
        add(0.55, (g, t) => ring(g, x, y + 3, 5 + ease(t) * 22, '#fbd34a', t < 0.5 ? 3 : 1));
        burst(x, y, 30, [eliteColor(f.id), '#fbd34a', '#fff3da'], 130, 0.65, 150);
        shake = Math.max(shake, 3);
        break;
      case 'guard': // chispas azules donde el golpe rebota en el escudo
        burst(x - Math.cos(a) * 9, y + 2 - Math.sin(a) * 9, 7, ['#7ab8ff', '#fff3da'], 70, 0.28, 30, a + Math.PI, 2);
        add(0.16, (g, t) => ring(g, x, y + 3, 11 + t * 4, `rgba(122,184,255,${1 - t})`, 2));
        break;
      case 'shatter': { // el hexágono salta en pedazos
        label(x, y - 31, theme.ui.shatterShout, '#7ab8ff', 1.05, 0.8);
        add(0.45, (g, t) => {
          for (let i = 0; i < 6; i++) {
            const b = (i * Math.PI) / 3 + 0.5, far = 10 + ease(t) * 20, cxs = x + Math.cos(b) * far, cys = y + 3 + Math.sin(b) * far, turn = b + 1.6 + t * 5;
            line(g, cxs - Math.cos(turn) * 4, cys - Math.sin(turn) * 4, cxs + Math.cos(turn) * 4, cys + Math.sin(turn) * 4, `rgba(122,184,255,${1 - t})`, 2);
          }
        });
        burst(x, y, 22, ['#7ab8ff', '#fff3da'], 110, 0.45, 90);
        shake = Math.max(shake, 2.5);
        break;
      }
      case 'split': { // de él salen dos gotas que van a parar donde aparece cada copia
        const spots = (f.targets ?? []).map(t => ({ x: t.x * ART, y: t.y * ART - 3 }));
        add(COPY_BORN, (g, t) => {
          for (const s of spots) {
            const k = ease(t), bx = x + (s.x - x) * k, by = y + 2 + (s.y - y - 2) * k - Math.sin(t * Math.PI) * 7;
            line(g, x, y + 2, bx, by, `rgba(168,236,90,${0.8 * (1 - t)})`, 3);
            disc(g, bx, by, 4 * (1 - t) + 2, '#a8ec5a'); disc(g, bx, by, 2, '#fff3da');
            ring(g, s.x, s.y, 12 * (1 - t) + 3, '#a8ec5a');
          }
        });
        burst(x, y, 20, ['#a8ec5a', '#fff3da'], 90, 0.4, 100);
        break;
      }
      case 'ooze':
        burst(f.x * ART, f.y * ART, 9, ['#c58cff', '#8c3cbe'], 40, 0.45, 90);
        add(0.4, (g, t) => ring(g, f.x * ART, f.y * ART, 2 + ease(t) * 8, `rgba(197,140,255,${1 - t})`));
        break;
      case 'down': // se desploma: cae lo que lleva y queda el montón
        burst(x, y, 18, look.blood[f.id!] ?? ['#fff3da'], 80, 0.5, 170);
        add(0.3, (g, t) => ring(g, x, y + 5, 13 * (1 - t) + 3, '#9ad94f'));
        break;
      case 'revive': // se levanta: columna verde y anillo que se abre
        burst(x, y + 4, 22, ['#9ad94f', '#fff3da', '#4e8f2e'], 70, 0.6, -60);
        add(0.45, (g, t) => { ring(g, x, y + 5, 3 + ease(t) * 14, '#9ad94f', t < 0.5 ? 2 : 1); for (let i = -1; i <= 1; i++) line(g, x + i * 5, y + 6, x + i * 5, y + 6 - 20 * (1 - t), '#9ad94f'); });
        break;
      case 'land': { // el carrete revienta donde cae, justo en el círculo avisado
        const r = (f.value ?? 1) * ART;
        burst(x, y + 3, 20, ['#8a5230', '#54301f', '#b5ab98'], 80, 0.45, 160);
        add(0.3, (g, t) => {
          ring(g, x, y + 2, r * (0.6 + 0.4 * ease(t)), t < 0.4 ? '#fff3da' : '#8a5230', t < 0.5 ? 2 : 1);
          for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.4, d = r * ease(t); line(g, x, y + 2, x + Math.cos(a) * d, y + 2 + Math.sin(a) * d, `rgba(84,48,31,${1 - t})`, 2); }
        });
        shake = Math.max(shake, 1.5);
        break;
      }
      case 'grow':
        label(x, y - 18, '▲', '#86f3e6', 1.2 + 0.2 * (f.value ?? 0), 0.8);
        add(0.4, (g, t) => { ring(g, x, y + 2, 22 * (1 - ease(t)) + 8, '#86f3e6', 2); });
        burst(x, y, 14, ['#86f3e6', '#fff3da'], 60, 0.4, -40);
        break;
      case 'ward': // el golpe rebota en el escudo del WAF: chispas por el lado que da la cara
        burst(x + Math.cos(a) * 11, y + 2 + Math.sin(a) * 11, 8, ['#fff3da', '#7ab8ff', '#fbd34a'], 80, 0.3, 30, a, 1.6);
        add(0.18, (g, t) => ring(g, x, y + 1, 14, `rgba(255,243,218,${1 - t})`, 2, a - 0.9, a + 0.9));
        break;
      case 'discharge': { // la descarga de la botnet: lo que se ve se extiende hasta el círculo avisado
        const r = (f.value ?? 1.6) * ART;
        for (const t of f.targets ?? []) {
          const tx = t.x * ART, ty = t.y * ART - 5;
          add(0.22, (g, k) => { let ox = tx, oy = ty; for (let i = 1; i <= 5; i++) { const j = i / 5, nx = tx + (x - tx) * j + (Math.random() - 0.5) * 4, ny = ty + (y - ty) * j + (Math.random() - 0.5) * 4; line(g, ox, oy, nx, ny, k < 0.5 ? '#fff3da' : CYANISH, 1); ox = nx; oy = ny; } });
        }
        burst(x, y + 3, 26, ['#fff3da', '#86f3e6', '#ff5a3c'], 130, 0.4, 0);
        add(0.3, (g, t) => { disc(g, x, y + 3, r * (0.7 + 0.3 * ease(t)), `rgba(255,90,60,${0.3 * (1 - t)})`); ring(g, x, y + 3, r, t < 0.4 ? '#fff3da' : '#86f3e6', t < 0.5 ? 2 : 1); });
        shake = Math.max(shake, 2.5);
        break;
      }
      case 'pod': // un pod nace en el círculo avisado
        burst(x, y + 3, 14, ['#f7922d', '#fbd34a', '#fff3da'], 70, 0.4, -20);
        add(0.3, (g, t) => ring(g, x, y + 3, 0.5 * ART * (1 - 0.5 * t), t < 0.5 ? '#fff3da' : '#9ad94f', t < 0.5 ? 2 : 1));
        break;
      case 'zap':
        burst(x, y, 18, ['#fff3da', '#86f3e6', '#fbd34a'], 120, 0.3, 0);
        add(0.25, g => { for (let i = 0; i < 5; i++) { const a = Math.random() * 6.28; line(g, x, y, x + Math.cos(a) * 11, y + Math.sin(a) * 11, '#fff3da'); } });
        break;
      case 'unlink': { // el cable salta hacia el que queda
        const from = f.targets?.[0] ?? f;
        const ax = from.x * ART, ay = from.y * ART - 5;
        add(0.35, (g, t) => {
          const k = ease(t), sx = ax + (x - ax) * k, sy = ay + (y - ay) * k;
          let ox = sx, oy = sy;
          for (let i = 1; i <= 6; i++) { const j = i / 6, nx = sx + (x - sx) * j + (Math.random() - 0.5) * 5, ny = sy + (y - sy) * j + (Math.random() - 0.5) * 5; line(g, ox, oy, nx, ny, i % 2 ? '#fbd34a' : '#fff3da'); ox = nx; oy = ny; }
          ring(g, x, y + 2, 6 + 10 * k, '#fbd34a');
        });
        label(x, y - 16, '▶▶', '#fbd34a', 1.1, 0.9);
        break;
      }
      case 'drain': label(x - 9, y + 4, `-${f.value} ${theme.words.energy}`, '#c58cff', 0.85, 1.1); break;
      case 'coins':
        label(x + 7, y + 2, `+${f.value}`, '#fbd34a', 0.7, 0.55);
        break;
      case 'impact':
        burst(x, y, 7, look.blood[f.id!] ?? ['#fff3da'], 80, 0.35, 120, f.angle, 2.2);
        add(0.14, g => { for (let i = 0; i < 4; i++) { const b = i * 1.571 + 0.78; line(g, x + Math.cos(b) * 3, y + Math.sin(b) * 3, x + Math.cos(b) * 8, y + Math.sin(b) * 8, '#fff3da'); } });
        break;
      case 'die': {
        const big = f.id === theme.bossId || !!theme.acts?.some(a => a.bossId === f.id);
        burst(x, y, big ? 120 : 24, look.blood[f.id!] ?? ['#fff3da'], big ? 170 : 100, 0.7, 160);
        add(0.35, (g, t) => ring(g, x, y, 3 + ease(t) * 15, t < 0.5 ? '#fff3da' : '#c9a98a', t < 0.6 ? 2 : 1));
        if (big) shake = 7;
        break;
      }
      case 'phase': {
        label(x, y - 36, f.text!, '#fff3da', 1.25, 2);
        add(0.9, (g, t) => { ring(g, x, y, 20 + ease(t) * 70, `rgba(255,243,218,${1 - t})`, t < 0.4 ? 4 : 2); ring(g, x, y, 14 + ease(t) * 46, `rgba(251,211,74,${1 - t})`, 2); });
        burst(x, y - 10, 40, ['#fbd34a', '#fff3da', '#86f3e6'], 150, 0.7, 60);
        shake = Math.max(shake, 6);
        break;
      }
      case 'lash': {
        const r = (f.value ?? 2) * ART, gy = f.y * ART - 3;
        add(0.3, (g, t) => {
          for (const [i, color] of ['#e4533f', '#fbd34a', '#4796a0'].entries()) {
            const from = t * 7 + (i * Math.PI * 2) / 3;
            ring(g, x, gy, r - 2 - i * 4, color, 3 - Math.floor(t * 2), from, from + 2.4 * (1 - t) + 0.4);
          }
          ring(g, x, gy, r, `rgba(255,243,218,${1 - t})`, t < 0.4 ? 2 : 1);
        });
        burst(x, gy, 22, ['#fff3da', '#86f3e6'], 140, 0.35, 40);
        shake = Math.max(shake, 3);
        break;
      }
      case 'surge':
        burst(x, y, 20, ['#86f3e6', '#fff3da'], 120, 0.4, 30);
        shake = Math.max(shake, 2.5);
        break;
      case 'slots':
        label(x, y - 36, theme.ui.legacySlots, '#9ad94f', 0.9, 1.1);
        burst(x, y + 8, 18, ['#9ad94f', '#4e8f2e'], 90, 0.5, 80);
        break;
      case 'hang': label(x, y - 40, f.text ?? theme.ui.legacyHang, '#86c4ff', 1.2, 1.6); break;
      case 'shutdown': if (f.id === 'orchestrator') orchShutdown(f, x, f.y * ART - 3); else shutdown(x, f.y * ART - 3); break;
      case 'incident': // la sala se cierra y salta la alarma
        slam(f.targets!, performance.now());
        for (const t of f.targets!) burst(t.x * ART, t.y * ART + 5, 12, ['#ff5a3c', '#fbd34a', '#fff3da'], 60, 0.5, 80);
        label(x, y - 30, f.text!, '#ff5a3c', 1.5, 1.4);
        add(0.7, (g, t) => { for (let k = 0; k < 3; k++) { const u = t * 1.5 - k * 0.22; if (u > 0 && u < 1) ring(g, x, y, ease(u) * 60, '#ff5a3c', 1); } });
        shake = Math.max(shake, 3); redness = Math.max(redness, 0.25);
        break;
      case 'resolved': // las persianas suben y todo se calma
        lift(f.targets!, performance.now());
        for (const t of f.targets!) burst(t.x * ART, t.y * ART, 12, ['#a8ec5a', '#e6ffc4', '#fff3da'], 55, 0.6, -20);
        label(x, y - 30, f.text!, '#a8ec5a', 1.4, 1.5);
        break;
      case 'rest': { // vapor sobre la cafetera y un hilo caliente hasta ti
        const to = f.targets![0], px = to.x * ART, py = to.y * ART - 5;
        burst(x, y - 8, 22, ['#fff3da', '#d9cfb4', '#b5ab98'], 26, 1.1, -60);
        burst(px, py, 20, ['#a8ec5a', '#e6ffc4', '#d9a066'], 45, 0.9, -50);
        label(px, py - 16, `+${f.value}`, '#a8ec5a', 1.3, 1.1);
        break;
      }
      case 'hack': { // la pantalla escupe líneas y sale el resultado: verde si ha ido bien, rojo si no
        const bad = f.id === 'bad', tone = bad ? '#ff5a3c' : '#a8ec5a';
        burst(x, y - 6, 26, [tone, '#fff3da', '#86f3e6'], 60, 0.9, -40);
        for (const t of f.targets!) burst(t.x * ART, t.y * ART - 4, 12, [tone, '#fff3da'], 45, 0.7, -30);
        add(0.8, (g, t) => {
          for (let k = 0; k < 6; k++) {
            const u = t * 1.6 - k * 0.1;
            if (u <= 0 || u >= 1) continue;
            g.globalAlpha = 1 - u; g.fillStyle = tone;
            g.fillRect(Math.round(x) - 12 + (k % 3) * 3, Math.round(y - 10 - u * 26), 8 + ((k * 7) % 12), 2);
            g.globalAlpha = 1;
          }
          if (t < 0.5) ring(g, x, y, ease(t * 2) * 30, tone, 1);
        });
        label(x, y - 30, f.text!, tone, 1.3, 1.2);
        if (bad) { shake = Math.max(shake, 2.5); redness = Math.max(redness, 0.2); }
        break;
      }
      case 'seal': // la persiana baja de golpe y levanta polvo
        slam(f.targets!, performance.now());
        for (const t of f.targets!) burst(t.x * ART, t.y * ART + 5, 14, ['#b5ab98', '#8d8880', '#fff3da'], 55, 0.5, 80);
        break;
      case 'hurt':
        label(x, y - 10, `-${f.value}`, '#ff7a5c', 1.2);
        burst(x, y, 8, ['#e4533f', '#fff3da'], 70, 0.3);
        shake = Math.max(shake, 2.5); redness = 0.45;
        break;
      case 'wake': label(x, y - 14, '!', '#fbd34a', 1.7, 0.55); break;
      case 'enemyshot':
        add(0.25, (g, t) => ring(g, x, y, 11 * (1 - t) + 2, '#f2599f'));
        break;
      case 'nova':
        add(0.5, (g, t) => { ring(g, x, y, ease(t) * 46, '#f2599f', t < 0.5 ? 3 : 1); });
        shake = Math.max(shake, 3);
        break;
      case 'wall': burst(x, y + 5, 5, f.id === 'enemy' ? ['#f2599f', '#fff3da'] : ['#9ad94f', '#fff3da'], 45, 0.25, 60); break;
      case 'text': label(x, y - 12, f.text!, f.id === 'gear' ? ['#fff3da', '#86f3e6', '#fbd34a'][f.value ?? 0] : '#fbd34a', 0.85, f.id === 'gear' ? 1.4 : 1); break;
      case 'levelup':
        label(x, y - 20, theme.ui.levelUpShout, '#fbd34a', 1.2, 1.4);
        add(0.8, (g, t, ox, oy) => { for (let i = 0; i < 7; i++) { const px = ox - 12 + i * 4, h = 18 * Math.sin(Math.min(1, t * 1.4 + i * 0.07) * Math.PI); line(g, px, oy + 10 - t * 12, px, oy + 10 - t * 12 - h, i % 2 ? '#fbd34a' : '#fff3da'); } }, true);
        break;
      case 'item': item(f, x, y); break;
      case 'skill': skill(game, f, x, y); break;
    }
  }
}

/** El Orquestador cae: los cuatro nodos se ponen en rojo uno a uno y el panel acaba en 0/3 réplicas. */
function orchShutdown(f: Fx, x: number, y: number) {
  const LIFE = 4;
  const nodes = (f.targets ?? []).map(n => ({ x: n.x * ART, y: n.y * ART - 3 }));
  add(LIFE, (g, t) => {
    const age = t * LIFE, sink = Math.round(Math.min(1, age / 2) * 3), img = sprite('orch', 0);
    disc(g, x, y + 14, 12, 'rgba(10,18,26,.42)', 0.36);
    g.globalAlpha = Math.max(0.35, 1 - age / 3);
    g.drawImage(img, Math.round(x - img.width / 2), Math.round(y + 8 - img.height) + sink);
    g.globalAlpha = 1;
    nodes.forEach((n, i) => {
      const lit = age > 0.5 + i * 0.5;
      g.fillStyle = lit ? '#5a1d1f' : '#1b3342'; g.fillRect(Math.round(n.x) - 8, Math.round(n.y) - 8, 16, 16);
      g.strokeStyle = lit ? '#ff5a3c' : CYANISH; g.lineWidth = 1; g.strokeRect(Math.round(n.x) - 7.5, Math.round(n.y) - 7.5, 15, 15);
      if (lit) { const k = Math.min(1, (age - 0.5 - i * 0.5) / 0.3); ring(g, n.x, n.y, 4 + 10 * k, `rgba(255,90,60,${1 - k})`, 2); }
    });
    if (age < 3) for (let i = 0; i < 4; i++) { const s = (age * 0.8 + i / 4) % 1; disc(g, x - 9 + i * 6, y - 8 - s * 22, 2 + s * 4, `rgba(190,180,170,${0.3 * (1 - s)})`); }
  });
  label(x, y - 34, theme.ui.orchDown, '#ff5a3c', 1.1, 3);
  for (const n of nodes) burst(n.x, n.y, 10, ['#ff5a3c', '#fff3da', '#fbd34a'], 90, 0.6, 100);
  burst(x, y, 24, ['#86f3e6', '#fff3da', '#fbd34a'], 130, 0.8, 120);
}

/** El jefe se apaga por partes: ventiladores, luces y, al final, el monitor. Se queda ahí, apagado. */
function shutdown(x: number, y: number) {
  const LIFE = 60;
  add(LIFE, (g, t) => {
    const age = t * LIFE, stage = age < 0.7 ? 0 : age < 1.4 ? 1 : 2;
    const img = sprite('legacy_off', stage), sink = Math.round(Math.min(1, age / 2.2) * 2);
    disc(g, x, y + 14, 21, 'rgba(18,9,6,.42)', 0.36);
    g.drawImage(img, Math.round(x - img.width / 2), Math.round(y + 17 - img.height) + sink);
    // El monitor se cierra como una tele vieja: una raya y luego un punto.
    if (age > 1.4 && age < 2.1) {
      const k = (age - 1.4) / 0.7, w = k < 0.5 ? 14 : 14 * (1 - (k - 0.5) * 2);
      g.fillStyle = '#fff3da'; g.fillRect(Math.round(x - w / 2 + 0.5), Math.round(y - 20) + sink, Math.max(1, Math.round(w)), 1);
    }
    if (age < 2.6) for (let i = 0; i < 5; i++) { const s = (age * 0.8 + i / 5) % 1; disc(g, x - 12 + i * 6, y - 16 - s * 22, 2 + s * 4, `rgba(190,180,170,${0.35 * (1 - s) * Math.min(1, age)})`); }
  });
  for (const [dx, dy] of [[-10, 6], [8, 6], [-4, -4]]) burst(x + dx, y + dy, 16, ['#fbd34a', '#fff3da', '#86f3e6'], 100, 0.8, 120);
}

function item(f: Fx, x: number, y: number) {
  if (f.id === 'heal') { label(x, y - 12, `+${f.value}`, '#a8ec5a', 1.2); crosses(['#a8ec5a', '#fff3da']); }
  else if (f.id === 'energy') {
    label(x, y - 12, `+${f.value} ${theme.words.energy}`, '#86f3e6', 1.1);
    add(0.7, (g, t, ox, oy) => { for (let i = 0; i < 4; i++) { const h = ((t * 2 + i / 4) % 1) * 22, px = ox - 9 + i * 6; line(g, px, oy - h, px + 3, oy - h - 4, '#86f3e6'); line(g, px + 3, oy - h - 4, px, oy - h - 7, '#fff3da'); } }, true);
  } else {
    const r = (f.value ?? 4) * ART;
    add(0.6, (g, t) => { ring(g, x, y + 5, ease(t) * r, '#86f3e6', t < 0.6 ? 3 : 1); ring(g, x, y + 5, ease(t) * r * 0.75, '#fff3da'); });
    burst(x, y, 30, ['#86f3e6', '#fff3da'], 120, 0.6, 0);
  }
}
const crosses = (colors: string[]) => add(0.8, (g, t, ox, oy) => {
  for (let i = 0; i < 6; i++) {
    const k = (t * 1.5 + i * 0.17) % 1, px = ox + Math.sin(i * 2.4) * 11, py = oy + 7 - k * 26;
    line(g, px - 2, py, px + 2, py, colors[i % 2]); line(g, px, py - 2, px, py + 2, colors[i % 2]);
  }
}, true);

function skill(game: Game, f: Fx, x: number, y: number) {
  label(x, y - 22, f.text!, f.id === 'strike' || f.id === 'nova' ? '#ff9a5c' : '#86f3e6', 1.35, 1);
  switch (f.id) {
    case 'strike': // dos tajos enormes en cruz sobre el objetivo
      for (const t0 of f.targets ?? []) {
        const tx = t0.x * ART, ty = t0.y * ART - 5;
        add(0.45, (g, t) => {
          for (const [i, s] of [1, -1].entries()) {
            const k = Math.max(0, Math.min(1, t * 3.2 - i * 0.6));
            if (!k || t > 0.8) continue;
            line(g, tx - 14 * s, ty - 14, tx - 14 * s + 28 * s * k, ty - 14 + 28 * k, '#8f2a24', 5);
            line(g, tx - 14 * s, ty - 14, tx - 14 * s + 28 * s * k, ty - 14 + 28 * k, i ? '#ff7a5c' : '#fff3da', 2);
          }
        });
        burst(tx, ty, 26, ['#ff7a5c', '#fff3da', '#8f2a24'], 140, 0.5);
      }
      attack.angle = f.angle ?? attack.angle; attack.age = 0;
      shake = 5;
      break;
    case 'pierce':
      attack.angle = f.angle ?? 0; attack.age = 0; shake = 3;
      add(0.3, (g, t, ox, oy) => {
        for (const s of [-0.35, 0, 0.35]) line(g, ox, oy, ox + Math.cos(attack.angle + s) * 30 * ease(t), oy + Math.sin(attack.angle + s) * 30 * ease(t), '#fbd34a', t < 0.5 ? 2 : 1);
        ring(g, ox, oy, 5 + t * 10, '#fff3da');
      }, true);
      break;
    case 'nova': { // docker prune: onda expansiva que lanza contenedores
      const r = NOVA_REACH * ART;
      add(NOVA_TIME, (g, t) => {
        ring(g, x, y + 5, waveRadius(t) * ART, '#f7922d', t < 0.55 ? 4 : 2); ring(g, x, y + 5, waveRadius(t) * ART * 0.8, '#fbd34a', 2);
        for (let i = 0; i < 8; i++) {
          const b = (i / 8) * Math.PI * 2 + 0.3, d = ease(t) * r * 0.95, bx = Math.round(x + Math.cos(b) * d), by = Math.round(y + Math.sin(b) * d - Math.sin(t * Math.PI) * 10);
          if (t > 0.85) continue;
          g.fillStyle = '#160d10'; g.fillRect(bx - 4, by - 3, 9, 7); g.fillStyle = i % 2 ? '#4796a0' : '#f7922d'; g.fillRect(bx - 3, by - 2, 7, 5);
          g.fillStyle = '#fff3da'; for (let k = -2; k < 4; k += 2) g.fillRect(bx + k, by - 1, 1, 3);
        }
      });
      burst(x, y + 5, 40, ['#c9a98a', '#f7922d', '#fbd34a'], 150, 0.5, 40);
      shake = 5;
      break;
    }
    case 'shield': // el anillo de llamas prende; luego lo pinta el renderizador
      add(0.45, (g, t, ox, oy) => { ring(g, ox, oy, 6 + ease(t) * (FIREWALL_R * ART - 6), '#fbd34a', t < 0.6 ? 3 : 1); }, true);
      burst(x, y, 18, ['#f7922d', '#fbd34a'], 70, 0.5, -60);
      break;
    case 'reveal': // nmap: barrido de radar, y destello en cada casilla que limpia
      for (const c of f.targets ?? []) add(0.9, (g, t) => { ring(g, c.x * ART, c.y * ART - 3, 2 + ease(t) * 7, `rgba(168,236,90,${1 - t})`, 2); });
      add(1.1, (g, t) => {
        const r = 8 + ease(t) * 130, a0 = t * 11;
        ring(g, x, y, r, '#a8ec5a', t < 0.7 ? 2 : 1); ring(g, x, y, r * 0.6, '#4e8f2e');
        for (let k = 0; k < 10; k++) line(g, x, y, x + Math.cos(a0 - k * 0.09) * r, y + Math.sin(a0 - k * 0.09) * r, `rgba(168,236,90,${(1 - k / 10) * (1 - t)})`);
        for (const e of game.s.enemies) if (Math.hypot(e.x * ART - x, e.y * ART - y) < r && t < 0.9) ring(g, e.x * ART, e.y * ART - 5, 9, '#ff7a5c');
      });
      break;
    case 'rewind': { // la cinta va hacia atrás: ecos por el camino de vuelta y flechas girando al llegar
      const path = (f.targets ?? []).map(t => ({ x: t.x * ART, y: t.y * ART })), img = sprite(game.cls.sprite, 0, true);
      add(0.55, (g, t) => {
        for (let i = 0; i < path.length; i++) {
          const head = t * (path.length + 4) - i;
          if (head < 0 || head > 4) continue;
          if (i) line(g, path[i - 1].x, path[i - 1].y + 4, path[i].x, path[i].y + 4, `rgba(134,243,230,${0.7 * (1 - head / 4)})`, 2);
          g.globalAlpha = 0.45 * (1 - head / 4);
          g.drawImage(img, Math.round(path[i].x - img.width / 2), Math.round(path[i].y + 7 - img.height));
          g.globalAlpha = 1;
        }
      });
      add(0.9, (g, t, ox, oy) => {
        for (let k = 0; k < 3; k++) {
          const a0 = -t * 9 + k * 2.1, r = 24 - t * 12;
          ring(g, ox, oy, r, '#86f3e6', 2, a0, a0 + 1.3);
          const hx = ox + Math.cos(a0) * r, hy = oy + Math.sin(a0) * r;
          for (const s of [0.7, 2.4]) line(g, hx, hy, hx + Math.cos(a0 + s) * 5, hy + Math.sin(a0 + s) * 5, '#fff3da');
        }
      }, true);
      if (f.value) label(x, y - 8, `+${f.value}`, '#a8ec5a', 1.2, 1);
      crosses(['#86f3e6', '#a8ec5a']);
      break;
    }
  }
}

export function update(dt: number) {
  attack.age += dt;
  shake *= Math.pow(0.0015, dt); redness = Math.max(0, redness - dt * 1.6);
  anims = anims.filter(a => (a.age += dt) < a.life);
  labels = labels.filter(a => (a.age += dt) < a.life);
  particles = particles.filter(p => {
    p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.gravity * dt; p.vx *= Math.pow(0.1, dt);
    return p.age < p.life;
  });
}
/** px/py: posición en pantalla del jugador; cx/cy: cámara. */
export function render(g: G, cx: number, cy: number, px: number, py: number) {
  for (const a of anims) {
    g.save();
    if (a.follow) a.draw(g, a.age / a.life, px, py);
    else { g.translate(-cx, -cy); a.draw(g, a.age / a.life, 0, 0); }
    g.restore();
  }
  for (const p of particles) { g.fillStyle = p.color; g.fillRect(Math.round(p.x - cx), Math.round(p.y - cy), p.size, p.size); }
}

/** El arma en la mano: en reposo cuelga a un lado y al atacar sigue el movimiento de su golpe. */
export function weapon(g: G, game: Game, x: number, y: number, facing: number) {
  const w = game.weapon, sw = game.s.player.swing, img = sprite(w.held);
  let angle = facing < 0 ? Math.PI - 0.7 : 0.7, reach = 4;
  if (w.kind === 'shot') {
    if (attack.age < 0.5) { angle = attack.angle; reach = 6 - (attack.age < 0.1 ? 3 : 0); }
  } else if (w.kind === 'slam' && sw && sw.age < w.windup + w.time + 0.18) {
    if (sw.age < w.windup) { // se levanta por encima de la cabeza
      const k = ease(sw.age / w.windup);
      angle = sw.angle - Math.sign(Math.cos(sw.angle) || 1) * 2.4 * k; reach = 6 + k * 3;
    } else { angle = sw.angle; reach = 10; }
  } else if (w.kind === 'thrust' && sw && sw.age < w.time) {
    angle = sw.angle; reach = 7;
  } else if (attack.age < 0.26) {
    angle = attack.angle + attack.side * (-1.5 + ease(Math.min(1, attack.age / 0.15)) * 2.9); reach = 9;
  }
  g.save();
  g.translate(Math.round(x + Math.cos(angle) * reach), Math.round(y + Math.sin(angle) * reach * 0.8 + 1));
  g.rotate(angle);
  if (Math.cos(angle) < 0) g.scale(1, -1);
  g.drawImage(img, -2, -img.height / 2);
  g.restore();
}
