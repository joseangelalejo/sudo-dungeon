/**
 * Las pistas de lo que se puede usar: una flecha pequeña que bota encima y un rótulo corto que dice qué hay
 * que hacer. La escalera, la tienda y la cafetera se usan con una tecla o un botón; los cofres y lo que hay en el suelo,
 * acercándose. Qué se puede hacer y cuándo lo decide el motor; aquí solo se enseña.
 */
import { canSee } from '../engine/fov';
import type { Game } from '../engine/game';
import { BAG, MODULE_SLOTS, hasRoom } from '../engine/gear';
import type { Gear, Pos } from '../engine/types';
import { ART, ring } from './art';

/** A cuántas casillas empieza a explicarse cada cosa. */
const NEAR = 3.5, PICKUP = 2.2;
/** Con un enemigo despierto a esta distancia, lo del suelo no distrae del combate. */
const DANGER = 5;
const INK = '#160d10', GOLD = '#fbd34a', GO = '#a8ec5a', SHOP = '#86f3e6', PAPER = '#fff3da', COFFEE = '#d9a066', TERMINAL = '#a8ec5a';

export interface Cue {
  kind: 'stairs' | 'shop' | 'coffee' | 'terminal' | 'chest' | 'item';
  at: Pos; text: string; color: string;
  /** Se puede usar desde donde estás. */
  ready: boolean;
  /** A qué altura queda la punta de la flecha, en píxeles de dibujo sobre el objeto. */
  lift: number;
}

const away = (a: Pos, b: Pos) => Math.hypot(a.x - b.x, a.y - b.y);
/** Si una pieza de equipo cabe puesta o en la mochila. */
function fits(game: Game, g: Gear) {
  const worn = game.gear;
  if (g.slot === 'armor' && !worn.armor) return true;
  if (g.slot === 'module' && !worn.modules.some(m => m?.effect === g.effect) && Array.from({ length: MODULE_SLOTS }, (_, i) => worn.modules[i]).some(m => !m)) return true;
  return game.bag.length < BAG;
}

export function cuesFor(game: Game, touch: boolean): Cue[] {
  const s = game.s, p = s.player, cues: Cue[] = [];
  if (s.status !== 'playing') return cues;
  const shop = s.shop;
  if (s.stairs && s.seen[s.stairs.y * s.w + s.stairs.x]) {
    const at = { x: s.stairs.x + 0.5, y: s.stairs.y + 0.5 }, on = game.onStairs;
    // Junto a la máquina, Enter abre la tienda.
    const text = on ? (touch ? 'Toca «Bajar de piso»' : game.nearShop ? 'Botón «Bajar»' : 'Enter · Bajar') : away(at, p) < NEAR ? 'Ponte encima' : 'SALIDA';
    cues.push({ kind: 'stairs', at, text, color: on ? GO : GOLD, ready: on, lift: 22 });
  }
  if (shop && canSee(s, shop) && away(shop, p) < NEAR) {
    const ready = game.nearShop;
    cues.push({ kind: 'shop', at: shop, text: ready ? (touch ? 'Toca 🛒' : 'Enter · Tienda') : 'Tienda: acércate', color: ready ? GO : SHOP, ready, lift: 20 });
  }
  const coffee = game.coffee;
  if (coffee && !coffee.door.done && canSee(s, coffee) && away(coffee, p) < NEAR) {
    const ready = game.nearCoffee;
    cues.push({ kind: 'coffee', at: coffee, text: ready ? (touch ? 'Toca «Sala del café»' : 'Enter · Descanso') : 'Cafetera: acércate', color: ready ? GO : COFFEE, ready, lift: 20 });
  }
  const terminal = game.terminal;
  if (terminal && !terminal.door.done && !terminal.door.running && canSee(s, terminal) && away(terminal, p) < NEAR) {
    const ready = game.nearTerminal;
    cues.push({ kind: 'terminal', at: terminal, text: ready ? (touch ? 'Toca «Usar terminal»' : 'Enter · Usar') : game.terminal!.def.id === 'pipeline' ? 'Pipeline: acércate' : 'Terminal: acércate', color: ready ? GO : TERMINAL, ready, lift: 20 });
  }
  if (s.enemies.some(e => e.awake && away(e, p) < DANGER)) return cues;
  // De lo que hay en el suelo solo se explica lo más cercano, para no llenar la pantalla.
  const near: (Cue & { far: number })[] = [];
  const add = (kind: 'chest' | 'item', at: Pos, text: string, color: string) => {
    const far = away(at, p);
    if (far < PICKUP && canSee(s, at)) near.push({ kind, at, text, color, ready: false, lift: kind === 'chest' ? 12 : 11, far });
  };
  for (const c of s.chests ?? []) if (!c.open) add('chest', c, 'Acércate para abrir', GOLD);
  const item = (at: Pos, def: string) => {
    const d = game.itemDef(def), room = d.kind === 'armor' || d.kind === 'weapon' || hasRoom(p.inventory, d.id);
    add('item', at, room ? 'Pisa para coger' : 'Sin hueco', room ? PAPER : GOLD);
  };
  for (const o of s.items) item(o, o.def);
  for (const o of s.loot ?? []) add('item', o, fits(game, o.gear) ? 'Pisa para coger' : 'Mochila llena', fits(game, o.gear) ? PAPER : GOLD);
  // Un enemigo disfrazado de objeto lleva la misma pista: si no, se delataría solo.
  for (const e of s.enemies) {
    const d = game.enemyDef(e);
    if (d.behaviour === 'ambush' && !e.awake && d.disguise && game.theme.items.some(i => i.id === d.disguise)) item(e, d.disguise);
  }
  const first = near.sort((a, b) => a.far - b.far)[0];
  if (first) { const { far: _, ...cue } = first; cues.push(cue); }
  return cues;
}

export interface CueTag { x: number; y: number; text: string; color: string; size: number; keep: true }
/** Dibuja las flechas por encima de la niebla y devuelve los rótulos, para escribirlos a resolución completa. */
export function drawCues(g: CanvasRenderingContext2D, game: Game, cx: number, cy: number, now: number, still: boolean, touch: boolean): CueTag[] {
  return cuesFor(game, touch).map(cue => {
    const x = cue.at.x * ART - cx, y = cue.at.y * ART - cy;
    const tip = y - cue.lift - (still ? 0 : Math.round(Math.abs(Math.sin(now / 240)) * 3));
    // Una flecha pequeña hacia abajo, con borde oscuro para que se lea sobre cualquier suelo.
    for (const [fill, grow] of [[INK, 1], [cue.color, 0]] as const) {
      g.fillStyle = fill;
      for (let i = 0; i < 4; i++) g.fillRect(Math.round(x) - 4 + i - grow, Math.round(tip) - 4 + i - grow, 8 - i * 2 + grow * 2, 1 + grow * 2);
    }
    // El personaje tapa la trampilla: un aro que se abre dice que sigue ahí.
    if (cue.kind === 'stairs') {
      const k = still ? 0.4 : (now / 1100) % 1;
      g.globalAlpha = 1 - k; ring(g, x, y + 2, 9 + k * 6, cue.color, 1); g.globalAlpha = 1;
    }
    return { x, y: tip - 11, text: cue.text, color: cue.color, size: 13, keep: true };
  });
}
