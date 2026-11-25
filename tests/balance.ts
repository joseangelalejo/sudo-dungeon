/** Bot sencillo para comparar clases en tiempo real: npm run balance */
import { Game, IDLE } from '../src/engine/game';
import { FLOOR } from '../src/engine/map';
import type { Input, Pos } from '../src/engine/types';
import { sysadmin } from '../src/themes/sysadmin';

/** Dirección hacia una casilla objetivo siguiendo los pasillos. */
function walk(g: Game, goal: Pos): Pos {
  const s = g.s, gi = Math.floor(goal.y) * s.w + Math.floor(goal.x), cost = new Map([[gi, 0]]), q = [gi];
  for (let i = 0; i < q.length; i++) for (const n of [q[i] - 1, q[i] + 1, q[i] - s.w, q[i] + s.w])
    if (s.tiles[n] === FLOOR && !cost.has(n)) { cost.set(n, cost.get(q[i])! + 1); q.push(n); }
  const p = s.player, here = Math.floor(p.y) * s.w + Math.floor(p.x);
  let best = here;
  for (const n of [here - 1, here + 1, here - s.w, here + s.w]) if ((cost.get(n) ?? 1e9) < (cost.get(best) ?? 1e9)) best = n;
  const cx = Math.floor(p.x) + 0.5, cy = Math.floor(p.y) + 0.5;
  if (best === here) return { x: goal.x - p.x, y: goal.y - p.y };
  const horizontal = Math.abs(best - here) === 1;
  if (horizontal && Math.abs(p.y - cy) > 0.18) return { x: 0, y: cy - p.y };
  if (!horizontal && Math.abs(p.x - cx) > 0.18) return { x: cx - p.x, y: 0 };
  return { x: (best % s.w) + 0.5 - p.x, y: Math.floor(best / s.w) + 0.5 - p.y };
}
function think(g: Game): Input {
  const p = g.s.player, near = g.targets(g.cls.range > 1 ? 5 : 3.5).filter(e => e.awake);
  const slotOf = (kind: string) => p.inventory.findIndex(i => g.itemDef(i).kind === kind);
  if (p.hp < p.maxHp * 0.45 && slotOf('heal') >= 0) g.use(slotOf('heal'));
  if (p.cls === 'devops' && p.hp < p.maxHp * 0.5) g.skill(1);
  if (p.cpu < 4 && slotOf('energy') >= 0) g.use(slotOf('energy'));
  if (near.length > 2 && slotOf('cleanse') >= 0) g.use(slotOf('cleanse'));
  if (near.length) {
    if (p.cls === 'sysadmin' && near.length > 1 && !p.shield) g.skill(1);
    if (p.cls !== 'devops' || g.targets(2.6).length > 1) g.skill(0);
    const t = near[0], d = Math.hypot(t.x - p.x, t.y - p.y), keep = g.cls.range > 1 ? 3.5 : Number(process.env.KEEP ?? 1.15);
    // Si lleva un rato sin acertar (esquinas), se acerca por el pasillo en vez de mantener la distancia.
    const blocked = !Array.from({ length: 12 }, (_, i) => i / 12).every(f => g.fits(p.x + (t.x - p.x) * f, p.y + (t.y - p.y) * f, 0.12));
    const move = d < keep && !blocked ? { x: p.x - t.x, y: p.y - t.y } : walk(g, t);
    return { mx: move.x, my: move.y, aim: { x: t.x - p.x, y: t.y - p.y }, attack: true };
  }
  if (g.onStairs) g.descend();
  const loot = p.inventory.length < 8 ? g.s.items.find(o => g.s.seen[Math.floor(o.y) * g.s.w + Math.floor(o.x)] && !['weapon', 'armor'].includes(g.itemDef(o.def).kind)) : undefined;
  const boss = g.s.enemies.find(e => e.def === 'ransomware');
  const goal = loot ?? boss ?? { x: g.s.stairs!.x + 0.5, y: g.s.stairs!.y + 0.5 };
  const dir = walk(g, goal);
  return { ...IDLE, mx: dir.x, my: dir.y };
}
for (const c of sysadmin.classes) {
  let wins = 0, floors = 0, secs = 0, stuck = 0; const N = Number(process.env.RUNS ?? 80);
  for (let seed = 1; seed <= N; seed++) {
    const g = Game.create(sysadmin, c.id, seed);
    let input = IDLE;
    for (let t = 0; t < 60 * 420 && g.s.status === 'playing'; t++) { input = think(g); g.step(input); g.events = []; }
    if (g.s.status === 'won') wins++; if (g.s.status === 'playing') stuck++;
    floors += g.s.floor; secs += g.seconds;
  }
  console.log(c.id.padEnd(10), `victorias ${(wins / N * 100).toFixed(0)}%`, `piso medio ${(floors / N).toFixed(1)}`, `segundos ${(secs / N).toFixed(0)}`, `sin terminar ${stuck}`);
}
