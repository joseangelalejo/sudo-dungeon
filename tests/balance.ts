/** Bot sencillo para medir el equilibrio: npm run balance */
import { Game } from '../src/engine/game';
import { sysadmin } from '../src/themes/sysadmin';
import type { Pos } from '../src/engine/types';

function path(g: Game, goal: (p: Pos) => boolean): [number, number] | null {
  const q: { p: Pos; first: [number, number] | null }[] = [{ p: g.s.player, first: null }], seen = new Set<number>();
  for (let i = 0; i < q.length; i++) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as [number, number][]) {
    const n = { x: q[i].p.x + dx, y: q[i].p.y + dy }, k = n.y * g.s.w + n.x;
    if (!g.walkable(n) || seen.has(k)) continue;
    seen.add(k);
    const first = q[i].first ?? [dx, dy];
    if (goal(n)) return first;
    q.push({ p: n, first });
  }
  return null;
}
function step(g: Game) {
  const p = g.s.player, near = g.targets(g.cls.range).filter(e => e.awake);
  const heal = p.inventory.findIndex(i => g.itemDef(i).kind === 'heal');
  const energy = p.inventory.findIndex(i => g.itemDef(i).kind === 'energy');
  const av = p.inventory.findIndex(i => g.itemDef(i).kind === 'cleanse');
  if (p.hp < p.maxHp * 0.45 && heal >= 0 && g.act({ type: 'use', slot: heal })) return;
  if (p.cls === 'devops' && p.hp < p.maxHp * 0.5 && g.act({ type: 'skill', slot: 1 })) return;
  if (p.cpu < 4 && energy >= 0 && g.act({ type: 'use', slot: energy })) return;
  if (av >= 0 && near.length > 1 && g.act({ type: 'use', slot: av })) return;
  if (near.length) {
    if (p.cls === 'sysadmin' && near.length > 1 && !p.shield && g.act({ type: 'skill', slot: 1 })) return;
    if ((p.cls !== 'devops' || g.targets(2).length > 1) && g.act({ type: 'skill', slot: 0 })) return;
    if (g.act({ type: 'attack' })) return;
  }
  if (g.s.stairs && p.x === g.s.stairs.x && p.y === g.s.stairs.y) { g.act({ type: 'descend' }); return; }
  const loot = p.inventory.length < 8 ? path(g, n => g.s.items.some(o => o.x === n.x && o.y === n.y && g.s.seen[n.y * g.s.w + n.x] === 1 && !['weapon', 'armor'].includes(g.itemDef(o.def).kind))) : null;
  const boss = g.s.enemies.find(e => e.def === 'ransomware');
  const goal = loot ?? path(g, n => (boss ? n.x === boss.x && n.y === boss.y : n.x === g.s.stairs!.x && n.y === g.s.stairs!.y));
  if (!goal || !g.act({ type: 'move', dx: goal[0], dy: goal[1] })) g.act({ type: 'wait' });
}
for (const c of sysadmin.classes) {
  let wins = 0, floors = 0, turns = 0, stuck = 0; const N = 400;
  for (let seed = 1; seed <= N; seed++) {
    const g = Game.create(sysadmin, c.id, seed);
    for (let i = 0; i < 2000 && g.s.status === 'playing'; i++) step(g);
    if (g.s.status === 'won') wins++; if (g.s.status === 'playing') stuck++;
    floors += g.s.floor; turns += g.s.turn;
  }
  console.log(c.id.padEnd(10), `victorias ${(wins / N * 100).toFixed(0)}%`, `piso medio ${(floors / N).toFixed(1)}`, `turnos ${(turns / N).toFixed(0)}`, `sin terminar ${stuck}`);
}
