/**
 * Salas y rutas del acto: el trazado de los pisos con bifurcaciones y el estado de sus puertas.
 *
 * El mapa se reparte en 4×3 celdas con una sala como mucho en cada una, y solo se unen celdas vecinas.
 * Así dos pasillos no pueden cruzarse. Cada bifurcación es un cuadrado de 2×2: se entra por una esquina,
 * se sale por la opuesta y las otras dos son las salas entre las que eliges. El resto de salas cuelga en
 * ramas sin salida, que no crean ningún otro camino. La partida clásica usa `generate`, que no se toca.
 *
 * Las puertas no se escriben en el mapa como paredes: viven en `GameState.routes`, con el piso al que
 * pertenecen. Una versión anterior del juego no las conoce y por eso nunca se queda encerrada.
 */
import { FLOOR, WALL, type Room } from './map';
import { int, pick, random } from './rng';
import type { Door, GameState, Pos } from './types';

const COLS = 4, ROWS = 3;
/** Casillas que puede ocupar una sala en cada columna y fila: las lindes quedan siempre separadas por una pared. */
const SPAN_X: [number, number][] = [[1, 8], [12, 18], [22, 28], [32, 38]];
const SPAN_Y: [number, number][] = [[1, 6], [10, 15], [19, 24]];
/** La línea por la que gira un pasillo entre dos celdas: delante de la segunda columna o fila. */
const LINE_X = [0, 10, 20, 30], LINE_Y = [0, 8, 17];
/** Salas normales (sin contar la de salida) que se intenta tener en un piso sin sala final. */
const NORMAL_ROOMS = 7;

type Cell = number;
const at = (col: number, row: number): Cell => row * COLS + col;
const colOf = (c: Cell) => c % COLS, rowOf = (c: Cell) => Math.floor(c / COLS);
const neighbours = (c: Cell): Cell[] => [
  ...(colOf(c) > 0 ? [c - 1] : []), ...(colOf(c) < COLS - 1 ? [c + 1] : []),
  ...(rowOf(c) > 0 ? [c - COLS] : []), ...(rowOf(c) < ROWS - 1 ? [c + COLS] : []),
];

interface Block { a: Cell; c: Cell; branches: [Cell, Cell] }
/** Todos los cuadrados de 2×2, entrando por cada una de sus esquinas. */
const BLOCKS: Block[] = [];
for (let row = 0; row < ROWS - 1; row++) for (let col = 0; col < COLS - 1; col++) {
  const corner = [at(col, row), at(col + 1, row), at(col, row + 1), at(col + 1, row + 1)];
  for (let k = 0; k < 4; k++) {
    const others = corner.filter((_, i) => i !== k && i !== 3 - k) as [Cell, Cell];
    BLOCKS.push({ a: corner[k], c: corner[3 - k], branches: others });
  }
}
const cellsOf = (b: Block) => [b.a, ...b.branches, b.c];

/** Un reparto posible: las bifurcaciones en orden y la celda en la que empiezas. */
interface Plan { blocks: Block[]; start: Cell; boss?: { top: number; cells: Cell[] } }

function plans(forks: number, final: boolean): Plan[] {
  const out: Plan[] = [];
  const startFor = (first: Block, used: Set<Cell>) => neighbours(first.a).filter(n => !used.has(n));
  if (final) {
    // La sala final ocupa las dos columnas del fondo en dos filas: la bifurcación va en las otras dos.
    for (const top of [0, 1]) {
      const taken = [at(2, top), at(3, top), at(2, top + 1), at(3, top + 1)];
      for (const b of BLOCKS) {
        const rows = [top, top + 1];
        if (cellsOf(b).some(c => colOf(c) > 1) || colOf(b.c) !== 1 || !rows.includes(rowOf(b.c))) continue;
        for (const start of startFor(b, new Set([...cellsOf(b), ...taken]))) out.push({ blocks: [b], start, boss: { top, cells: taken } });
      }
    }
    return out;
  }
  for (const first of BLOCKS) {
    if (forks === 1) {
      for (const start of startFor(first, new Set(cellsOf(first)))) out.push({ blocks: [first], start });
      continue;
    }
    for (const second of BLOCKS) {
      // La salida de la primera es la entrada de la segunda, o están pared con pared.
      const shared = second.a === first.c;
      if (!shared && !neighbours(first.c).includes(second.a)) continue;
      const cells = [...cellsOf(first), ...cellsOf(second)];
      if (new Set(cells).size !== cells.length - (shared ? 1 : 0)) continue;
      for (const start of startFor(first, new Set(cells))) out.push({ blocks: [first, second], start });
    }
  }
  return out;
}
const CACHE = new Map<string, Plan[]>();

export interface RouteLayout {
  tiles: number[];
  /** Las salas normales: la primera es donde empiezas y la última, la de la salida (o la del jefe). */
  rooms: Room[];
  /** Por cada bifurcación, sus dos salas y las dos casillas de pasillo donde se cierra cada una. */
  forks: { room: Room; gates: number[] }[][];
}

/** Un piso con `count` bifurcaciones (una o dos). Con `final`, termina en una sala grande de al menos ese tamaño. */
export function generateRoutes(s: { rng: number }, w: number, h: number, count: number, final?: { w: number; h: number }): RouteLayout {
  const wanted = final ? 1 : Math.max(1, Math.min(2, count)), key = `${wanted}:${!!final}`;
  let options = CACHE.get(key);
  if (!options) CACHE.set(key, (options = plans(wanted, !!final)));
  const plan = pick(s, options);

  const tiles = new Array<number>(w * h).fill(WALL);
  const carve = (x: number, y: number) => { tiles[y * w + x] = FLOOR; };
  const rooms = new Map<Cell, Room>();
  /** Una sala dentro de su celda, de entre `minW` casillas de ancho y lo que quepa. */
  const place = (cell: Cell, minW = 5): Room => {
    const [x0, x1] = SPAN_X[colOf(cell)], [y0, y1] = SPAN_Y[rowOf(cell)];
    const rw = int(s, minW, x1 - x0 + 1), rh = int(s, 4, y1 - y0 + 1);
    const room = { x: int(s, x0, x1 - rw + 1), y: int(s, y0, y1 - rh + 1), w: rw, h: rh };
    for (let y = room.y; y < room.y + room.h; y++) for (let x = room.x; x < room.x + room.w; x++) carve(x, y);
    rooms.set(cell, room);
    return room;
  };
  /** Una fila (o columna) que sirva a las dos salas; si no la hay, cada una la suya. */
  const lanes = (a: number, aSize: number, b: number, bSize: number): [number, number] => {
    const from = Math.max(a, b), to = Math.min(a + aSize, b + bSize) - 1;
    if (from <= to) { const v = int(s, from, to); return [v, v]; }
    return [int(s, a, a + aSize - 1), int(s, b, b + bSize - 1)];
  };
  const run = (x0: number, y0: number, x1: number, y1: number) => {
    for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) carve(x, y);
  };
  /** Pasillo entre dos celdas vecinas. Devuelve, para cada extremo, la primera casilla fuera de su sala. */
  const join = (from: Cell, to: Cell): Map<Cell, number> => {
    const [first, second] = from < to ? [from, to] : [to, from], p = rooms.get(first)!, q = rooms.get(second)!;
    if (rowOf(first) === rowOf(second)) {
      const [py, qy] = lanes(p.y, p.h, q.y, q.h), turn = LINE_X[colOf(second)];
      run(p.x + p.w - 1, py, turn, py); run(turn, py, turn, qy); run(turn, qy, q.x, qy);
      return new Map([[first, py * w + p.x + p.w], [second, qy * w + q.x - 1]]);
    }
    const [px, qx] = lanes(p.x, p.w, q.x, q.w), turn = LINE_Y[rowOf(second)];
    run(px, p.y + p.h - 1, px, turn); run(px, turn, qx, turn); run(qx, turn, qx, q.y);
    return new Map([[first, (p.y + p.h) * w + px], [second, (q.y - 1) * w + qx]]);
  };

  const branchCells = new Set(plan.blocks.flatMap(b => b.branches));
  const mainCells = [plan.start, ...new Set(plan.blocks.flatMap(b => [b.a, b.c]))];
  for (const cell of mainCells) place(cell);
  // Las salas de las bifurcaciones son algo más anchas: la máquina no se alcanza desde fuera.
  for (const cell of branchCells) place(cell, 6);
  join(plan.start, plan.blocks[0].a);
  const forks = plan.blocks.map(b => b.branches.map(cell => {
    // La compuerta está junto a la sala común: las dos señales se ven desde el mismo sitio.
    const entry = join(b.a, cell).get(b.a)!, exit = join(cell, b.c).get(b.c)!;
    return { room: rooms.get(cell)!, gates: [entry, exit] };
  }));
  for (let i = 1; i < plan.blocks.length; i++) if (plan.blocks[i].a !== plan.blocks[i - 1].c) join(plan.blocks[i - 1].c, plan.blocks[i].a);

  const taken = new Set<Cell>([plan.start, ...plan.blocks.flatMap(cellsOf), ...(plan.boss?.cells ?? [])]);
  const lastC = plan.blocks[plan.blocks.length - 1].c;
  const extras: Cell[] = [];
  const grow = (parents: Cell[]): Cell | null => {
    const choices = parents.flatMap(p => neighbours(p).filter(n => !taken.has(n)).map(n => [p, n] as const));
    if (!choices.length) return null;
    const [parent, cell] = pick(s, choices);
    taken.add(cell); place(cell); join(parent, cell); extras.push(cell);
    return cell;
  };

  let end: Room;
  if (plan.boss) {
    const top = plan.boss.top, y0 = SPAN_Y[top][0], y1 = SPAN_Y[top + 1][1];
    const rw = int(s, final!.w, final!.w + 2), rh = int(s, final!.h, final!.h + 1);
    end = { x: w - rw - 1, y: int(s, y0, y1 - rh + 1), w: rw, h: rh };
    for (let y = end.y; y < end.y + end.h; y++) for (let x = end.x; x < end.x + end.w; x++) carve(x, y);
    const from = rooms.get(lastC)!, [py, qy] = lanes(from.y, from.h, end.y, end.h), turn = LINE_X[2];
    run(from.x + from.w - 1, py, turn, py); run(turn, py, turn, qy); run(turn, qy, end.x, qy);
  } else {
    // Si se puede, la salida queda una sala más allá de la última bifurcación.
    const beyond = grow([lastC]);
    end = rooms.get(beyond ?? lastC)!;
  }
  const normal = () => [...new Set(plan.blocks.flatMap(b => [b.a, b.c])), ...extras];
  while (plan.boss || normal().length < NORMAL_ROOMS) if (grow([plan.start, ...normal()]) === null) break;

  const start = rooms.get(plan.start)!;
  const middle = normal().map(c => rooms.get(c)!).filter(r => r !== end);
  const layout: RouteLayout = { tiles, rooms: [start, ...middle, end], forks };
  return random(s) < 0.5 ? mirror(layout, w) : layout;
}

/** Del revés de izquierda a derecha, para que no se empiece siempre por el mismo lado. */
function mirror({ tiles, rooms, forks }: RouteLayout, w: number): RouteLayout {
  const flip = (r: Room): Room => ({ ...r, x: w - r.x - r.w });
  const index = (i: number) => i - (i % w) + (w - 1 - (i % w));
  return {
    tiles: tiles.map((_, i) => tiles[index(i)]),
    rooms: rooms.map(flip),
    forks: forks.map(f => f.map(o => ({ room: flip(o.room), gates: o.gates.map(index) }))),
  };
}

export const inRoom = (r: Room, p: Pos) => p.x >= r.x && p.x < r.x + r.w && p.y >= r.y && p.y < r.y + r.h;

/** Las puertas del piso en el que estás. Las de otro piso (si una versión anterior bajó) no cuentan. */
export const forksOf = (s: GameState) => (s.routes && s.routes.floor === s.floor ? s.routes.forks : []);

/** ¿Hay una compuerta cerrada en la casilla `i`? */
export function isShut(s: GameState, i: number): boolean {
  for (const f of forksOf(s)) {
    if (f.chosen === undefined) continue;
    for (let k = 0; k < f.options.length; k++) if ((k !== f.chosen || f.locked) && f.options[k].gates.includes(i)) return true;
  }
  return false;
}

export interface GateView extends Pos {
  door: Door; fork: number; option: number;
  /** La de entrada lleva el cartel. */
  entry: boolean;
  shut: boolean;
}
/** Todas las compuertas del piso, para dibujarlas. `x` e `y` son su casilla. */
export function gatesOf(s: GameState): GateView[] {
  return forksOf(s).flatMap((f, fork) => f.options.flatMap((door, option) => door.gates.map((i, k) => ({
    x: i % s.w, y: Math.floor(i / s.w), door, fork, option, entry: k === 0, shut: f.chosen !== undefined && (f.chosen !== option || !!f.locked),
  }))));
}
