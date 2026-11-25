/**
 * Bot sencillo para comparar clases y armas: npm run balance
 * Juega con dos perfiles: «descuidado» ignora los avisos; «atento» reacciona a ellos con retraso y esquiva.
 * Sirve para comparar cambios entre sí. No dice cómo de difícil es el juego para una persona.
 * Variables: RUNS (partidas por arma), REACT (segundos de reacción), KEEP (distancia cuerpo a cuerpo).
 */
import { Game, IDLE } from '../src/engine/game';
import { FLOOR } from '../src/engine/map';
import { enemyZone, radiusOf, touchCircle, touchSegment } from '../src/engine/hitbox';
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
const REACT = Number(process.env.REACT ?? 0.25), BODY = 0.28;
/** Hacia dónde huir si algo está a punto de alcanzar al jugador y ya le ha dado tiempo a verlo. */
function danger(g: Game): Pos | null {
  const p = g.s.player;
  for (const e of g.s.enemies) {
    const act = e.act;
    if (!act || act.age < (act.phase === 'wind' ? REACT : 0)) continue;
    const d = g.enemyDef(e), dir = { x: act.dx, y: act.dy };
    if (act.kind === 'melee' && act.phase === 'wind') {
      const zone = enemyZone(d.melee, e, dir);
      if (zone && touchCircle(zone, zone.r, p, BODY)) return { x: p.x - zone.x, y: p.y - zone.y };
      if (d.melee.kind === 'lunge') {
        const len = d.melee.speed * d.melee.time + 0.4;
        if (touchSegment(e, { x: e.x + dir.x * len, y: e.y + dir.y * len }, g.radius(e) + 0.15, p, BODY)) return sideStep(g, e, dir);
      }
    }
  }
  for (const b of g.s.projectiles) {
    if (b.friendly) continue;
    const v = Math.hypot(b.vx, b.vy) || 1, dir = { x: b.vx / v, y: b.vy / v };
    if (touchSegment(b, { x: b.x + dir.x * 1.6, y: b.y + dir.y * 1.6 }, radiusOf(b), p, BODY)) return sideStep(g, b, dir);
  }
  return null;
}
/** Paso perpendicular a una trayectoria, hacia el lado donde haya más sitio. */
function sideStep(g: Game, from: Pos, dir: Pos): Pos {
  const p = g.s.player;
  let n = { x: -dir.y, y: dir.x };
  if ((p.x - from.x) * n.x + (p.y - from.y) * n.y < 0) n = { x: -n.x, y: -n.y };
  return g.fits(p.x + n.x * 1.2, p.y + n.y * 1.2, 0.2) ? n : { x: -n.x, y: -n.y };
}
function think(g: Game, careful: boolean): Input {
  const w = g.weapon, ranged = w.kind === 'shot';
  const p = g.s.player, near = g.targets(ranged ? 5 : 3.5).filter(e => e.awake);
  const slotOf = (kind: string) => p.inventory.findIndex(i => g.itemDef(i).kind === kind);
  if (p.hp < p.maxHp * 0.45 && slotOf('heal') >= 0) g.use(slotOf('heal'));
  if (p.cls === 'devops' && p.hp < p.maxHp * 0.5) g.skill(1);
  if (p.cpu < 4 && slotOf('energy') >= 0) g.use(slotOf('energy'));
  if (near.length > 2 && slotOf('cleanse') >= 0) g.use(slotOf('cleanse'));
  const flee = careful ? danger(g) : null;
  if (flee) {
    const aim = near[0] ? { x: near[0].x - p.x, y: near[0].y - p.y } : flee;
    return { mx: flee.x, my: flee.y, aim, attack: false, dodge: true };
  }
  if (near.length) {
    if (p.cls === 'sysadmin' && near.length > 1 && !p.shield) g.skill(1);
    if (p.cls !== 'devops' || g.targets(2.6).length > 1) g.skill(0);
    const t = near[0], d = Math.hypot(t.x - p.x, t.y - p.y);
    // Distancia a la que se planta según el arma: la de su alcance, con algo de margen.
    const keep = w.kind === 'shot' ? Math.min(3.5, w.range * 0.75) : w.kind === 'thrust' ? w.reach * 0.8 : Number(process.env.KEEP ?? 1.15);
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
const N = Number(process.env.RUNS ?? 80);
for (const careful of [false, true]) {
  console.log(careful ? `\nAtento (esquiva con ${REACT} s de reacción)` : 'Descuidado (ignora los avisos)');
  for (const c of sysadmin.classes) for (const w of c.weapons) {
    let wins = 0, floors = 0, secs = 0, stuck = 0;
    for (let seed = 1; seed <= N; seed++) {
      const g = Game.create(sysadmin, c.id, seed, w.id);
      for (let t = 0; t < 60 * 420 && g.s.status === 'playing'; t++) { g.step(think(g, careful)); g.events = []; g.fx = []; }
      if (g.s.status === 'won') wins++; if (g.s.status === 'playing') stuck++;
      floors += g.s.floor; secs += g.seconds;
    }
    console.log(' ', c.id.padEnd(10), w.id.padEnd(9), `victorias ${(wins / N * 100).toFixed(0)}%`.padEnd(15), `piso medio ${(floors / N).toFixed(1)}`, `segundos ${(secs / N).toFixed(0)}`, `sin terminar ${stuck}`);
  }
}
