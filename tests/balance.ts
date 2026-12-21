/**
 * Bot sencillo para comparar clases y armas: npm run balance
 * Juega con dos perfiles: «descuidado» ignora los avisos; «atento» reacciona a ellos con retraso y esquiva.
 * Sirve para comparar cambios entre sí. No dice cómo de difícil es el juego para una persona.
 * Variables: RUNS (partidas por arma), REACT (segundos de reacción), KEEP (distancia cuerpo a cuerpo).
 * CAMPAIGN=1 juega la campaña con todas las mejoras y una armadura y un módulo épicos del almacén.
 * ACT=1 baja al acto 1 (ACT=2, al acto 2) (se combina con CAMPAIGN=1; sin él, sin mejoras).
 * ROUTES=1 (con ACT=1) añade las bifurcaciones. El bot va a la máquina si le faltan backups y puede pagar uno;
 * si no, al armario. DOOR=stash (o cualquier otra sala) le obliga a elegirla siempre que esté.
 * En las terminales acepta según cómo va; EVENTS=all lo acepta todo y EVENTS=none nada.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { BAG, Game, IDLE } from '../src/engine/game';
import { armorPower, hasRoom } from '../src/engine/gear';
import { FLOOR } from '../src/engine/map';
import { forksOf, isShut } from '../src/engine/routes';
import { UPGRADE_COSTS, UPGRADE_KINDS, type Campaign } from '../src/engine/meta';
import { enemyZone, inGap, radiusOf, ringRadius, stripBands, touchCircle, touchRect, touchSegment } from '../src/engine/hitbox';
import type { Input, Pos } from '../src/engine/types';
import { sysadmin } from '../src/themes/sysadmin';

/** Dirección hacia una casilla objetivo siguiendo los pasillos. */
function walk(g: Game, goal: Pos): Pos {
  const s = g.s, gi = Math.floor(goal.y) * s.w + Math.floor(goal.x), cost = new Map([[gi, 0]]), q = [gi];
  for (let i = 0; i < q.length; i++) for (const n of [q[i] - 1, q[i] + 1, q[i] - s.w, q[i] + s.w])
    if (s.tiles[n] === FLOOR && !isShut(s, n) && !cost.has(n)) { cost.set(n, cost.get(q[i])! + 1); q.push(n); }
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
  for (const l of g.s.lobs ?? []) {
    const at = { x: l.tx, y: l.ty };
    if (l.age >= REACT && touchCircle(at, l.r, p, BODY)) return away(g, at);
  }
  for (const c of g.cables()) {
    if (c.phase === 'rest' || !c.connected || (c.phase === 'warn' && c.k < 0.4) || !touchSegment(c.a, c.b, c.width + 0.15, p, BODY)) continue;
    const dx = c.b.x - c.a.x, dy = c.b.y - c.a.y, len = Math.hypot(dx, dy) || 1;
    return sideStep(g, c.a, { x: dx / len, y: dy / len });
  }
  for (const e of g.s.enemies) {
    const m = e.boss?.move, d = g.enemyDef(e).legacy;
    if (!m || !d || m.age < REACT) continue;
    if (m.kind === 'tray' && m.age < d.tray.aim + d.tray.out && touchSegment(e, { x: e.x + m.dx * (m.length ?? 0), y: e.y + m.dy * (m.length ?? 0) }, d.tray.width / 2 + 0.15, p, BODY))
      return sideStep(g, e, { x: m.dx, y: m.dy });
    if (m.kind === 'whip' && touchCircle(e, d.whip.radius + 0.1, p, BODY)) return away(g, e);
    if (m.kind === 'strips') {
      const bands = stripBands(d, e.boss!.area, m), on = (at: Pos) => bands.some(q => touchRect(q, at, BODY * 0.7));
      // Al hueco más cercano, a lo largo del eje que cruza las franjas.
      if (on(p)) for (let step = 0.2; step < 3; step += 0.2) for (const side of [1, -1]) {
        const v = m.axis === 'y' ? { x: 0, y: side } : { x: side, y: 0 }, at = { x: p.x + v.x * step, y: p.y + v.y * step };
        if (!on(at) && g.fits(at.x, at.y, 0.25)) return v;
      }
    }
    if (m.kind === 'ring' && !m.hit) {
      const r = ringRadius(d, m), dist = Math.hypot(p.x - e.x, p.y - e.y);
      if (r && dist > r && dist - r < 0.6 && !inGap(Math.atan2(p.y - e.y, p.x - e.x), m.angle!, d.ring.gap)) return { x: e.x - p.x, y: e.y - p.y };
    }
  }
  for (const e of g.s.enemies) {
    const act = e.act;
    if (!act || act.age < (act.phase === 'wind' ? REACT : 0)) continue;
    const d = g.enemyDef(e), dir = { x: act.dx, y: act.dy };
    if (act.kind === 'melee' && act.phase === 'wind') {
      const zone = enemyZone(g.meleeOf(e), e, dir);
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
/** Salir de un círculo: hacia fuera y, si hay pared, de lado. */
function away(g: Game, from: Pos): Pos {
  const p = g.s.player, dx = p.x - from.x, dy = p.y - from.y, len = Math.hypot(dx, dy);
  const out = len > 0.05 ? { x: dx / len, y: dy / len } : { x: 1, y: 0 };
  return [out, { x: -out.y, y: out.x }, { x: out.y, y: -out.x }, { x: -out.x, y: -out.y }].find(v => g.fits(p.x + v.x * 1.2, p.y + v.y * 1.2, 0.2)) ?? out;
}
/** Paso perpendicular a una trayectoria, hacia el lado donde haya más sitio. */
function sideStep(g: Game, from: Pos, dir: Pos): Pos {
  const p = g.s.player;
  let n = { x: -dir.y, y: dir.x };
  if ((p.x - from.x) * n.x + (p.y - from.y) * n.y < 0) n = { x: -n.x, y: -n.y };
  return g.fits(p.x + n.x * 1.2, p.y + n.y * 1.2, 0.2) ? n : { x: -n.x, y: -n.y };
}
/** Lo que el bot hace con el equipo: elige parche, se pone las mejoras (sin cambiar de estilo de arma) y repone backups. */
const PREFERRED = ['vigor', 'power', 'vampire', 'haste', 'crit', 'cascade', 'thrifty', 'energy', 'sprint', 'reach', 'pierce', 'relay', 'critPower'];
function manage(g: Game) {
  if (g.choosing) {
    const rank = (id: string) => { const i = PREFERRED.indexOf(g.patchDef(id).kind); return i < 0 ? 99 : i; };
    const offer = g.s.offer!;
    g.choose(offer.indexOf([...offer].sort((a, b) => rank(a) - rank(b))[0]));
  }
  for (let i = 0; i < g.bag.length; i++) {
    const x = g.bag[i], now = g.gear;
    const worth = (y: typeof x | null) => (y ? (x.slot === 'weapon' ? y.bonus : x.slot === 'armor' ? armorPower(sysadmin, y) : 0) * 3 + y.rarity : -1);
    if (x.slot === 'weapon' && x.base === now.weapon.base && worth(x) > worth(now.weapon)) g.equip(i);
    else if (x.slot === 'armor' && worth(x) > worth(now.armor)) g.equip(i);
  }
  // Lo que sobra se vende cuando pasa junto a la máquina, y con el dinero repone backups.
  if (g.nearShop) {
    while (g.bag.length > 2 && g.sell('gear', 0));
    g.s.shop!.stock.forEach((e, i) => {
      if (!e.sold && e.item && g.itemDef(e.item).kind === 'heal') g.buy(i);
      else if (!e.sold && e.gear?.slot === 'armor' && armorPower(sysadmin, e.gear) > armorPower(sysadmin, g.gear.armor)) g.buy(i);
    });
  }
}
function think(g: Game, careful: boolean): Input {
  manage(g);
  const w = g.weapon, ranged = w.kind === 'shot';
  const p = g.s.player, near = g.targets(ranged ? 5 : 3.5).filter(e => e.awake);
  const slotOf = (kind: string) => g.stacks.findIndex(k => g.itemDef(k.id).kind === kind);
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
    // Los restos que se pueden rematar van primero.
    near.sort((a, b) => Number(b.down !== undefined) - Number(a.down !== undefined));
    if (p.cls === 'sysadmin' && near.length > 1 && !p.shield) g.skill(1);
    if (p.cls !== 'devops' || g.targets(2.6).length > 1) g.skill(0);
    // A un jefe enorme se le mide desde su borde.
    const t = near[0], d = Math.hypot(t.x - p.x, t.y - p.y) - (t.boss ? g.hurtRadius(t) - 0.42 : 0);
    // Distancia a la que se planta según el arma: la de su alcance, con algo de margen.
    const keep = w.kind === 'shot' ? Math.min(3.5, w.range * 0.75) : w.kind === 'thrust' ? w.reach * 0.8 : Number(process.env.KEEP ?? 1.15);
    // Si lleva un rato sin acertar (esquinas), se acerca por el pasillo en vez de mantener la distancia.
    const blocked = !Array.from({ length: 12 }, (_, i) => i / 12).every(f => g.fits(p.x + (t.x - p.x) * f, p.y + (t.y - p.y) * f, 0.12));
    const move = d < keep && !blocked ? { x: p.x - t.x, y: p.y - t.y } : walk(g, t);
    return { mx: move.x, my: move.y, aim: { x: t.x - p.x, y: t.y - p.y }, attack: true };
  }
  if (g.s.mode === 'waves') {
    // Oleadas: a por lo que queda y, si no hay nadie, a recoger la cura o a esperar en el centro.
    const foe = [...g.s.enemies].sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
    const cure = g.s.items.find(o => hasRoom(p.inventory, o.def));
    const goal = foe ?? cure ?? { x: g.s.w / 2, y: g.s.h / 2 };
    const dir = walk(g, goal);
    return { ...IDLE, mx: dir.x, my: dir.y };
  }
  if (g.onStairs) g.descend();
  // En la sala del café: si le falta integridad, café; si no, documentación.
  const coffee = g.coffee, inCoffee = !!coffee && !coffee.door.done && forksOf(g.s).some(f => f.chosen !== undefined && f.options[f.chosen] === coffee.door);
  if (inCoffee && g.nearCoffee) { const hurt = p.hp < p.maxHp * 0.75; if (!g.takeBreak(hurt ? 'drink' : 'read')) g.takeBreak(hurt ? 'read' : 'drink'); }
  // La terminal: acepta lo que le compensa tal como va; lo demás lo deja.
  const found = g.terminal;
  const terminal = found && !found.door.done && forksOf(g.s).some(f => f.chosen !== undefined && f.options[f.chosen] === found.door)
    && !g.eventBlocked(found.def.id) && wantsEvent(g, found.def.id) ? found : null;
  if (terminal && g.nearTerminal) g.useTerminal();
  const seen = (o: Pos) => !!g.s.seen[Math.floor(o.y) * g.s.w + Math.floor(o.x)];
  const shop = g.s.shop;
  const wantsShop = shop && seen(shop) && !g.nearShop && shop.stock.some(e => !e.sold && e.item && g.itemDef(e.item).kind === 'heal' && g.s.coins! >= e.price);
  const loot = g.s.items.find(o => seen(o) && hasRoom(p.inventory, o.def))
    ?? (g.bag.length < BAG ? g.s.loot?.find(seen) : undefined)
    ?? g.s.chests?.find(c => !c.open && seen(c))
    ?? (wantsShop ? shop : undefined)
    ?? (inCoffee && !coffee!.door.done ? coffee! : undefined)
    ?? (terminal && !terminal.door.done ? terminal : undefined);
  const door = loot ? undefined : chooseDoor(g);
  const boss = g.s.enemies.find(e => g.enemyDef(e).behaviour === 'boss');
  // Con un incidente abierto no hay otro sitio al que ir que a por lo que queda de él.
  const wave = g.s.enemies.find(e => e.incident);
  const goal = wave ?? loot ?? door ?? boss ?? { x: g.s.stairs!.x + 0.5, y: g.s.stairs!.y + 0.5 };
  const dir = walk(g, goal);
  return { ...IDLE, mx: dir.x, my: dir.y };
}
/** Con EVENTS=all acepta todo y con EVENTS=none nada, para medir cuánto pesa cada decisión. */
function wantsEvent(g: Game, id: string) {
  if (process.env.EVENTS) return process.env.EVENTS === 'all';
  const health = g.s.player.hp / g.s.player.maxHp;
  return id === 'backup' ? health < 0.5 : id === 'port' ? health > 0.65 : id === 'disk' || id === 'script' ? health > 0.55 : health > 0.4;
}
/** En una bifurcación que ya ha visto, el centro de la sala en la que va a entrar. */
function chooseDoor(g: Game): Pos | undefined {
  const fork = forksOf(g.s).find(f => f.chosen === undefined && f.seen);
  if (!fork) return;
  const backups = g.s.player.inventory.filter(id => g.itemDef(id).kind === 'heal').length;
  const health = g.s.player.hp / g.s.player.maxHp;
  // De más a menos apetecible según cómo va. Con DOOR se fuerza una sala siempre que esté.
  const order = [process.env.DOOR, health < 0.55 ? 'coffee' : '', backups < 2 && g.s.coins! >= 15 ? 'shop' : '', health > 0.75 ? 'incident' : '', health > 0.6 ? 'event' : '', 'stash', 'coffee', 'shop', 'event'];
  const kind = order.find(k => fork.options.some(o => o.kind === k));
  const { room } = (fork.options.find(o => o.kind === kind) ?? fork.options[0]);
  return { x: room.x + (room.w >> 1) + 0.5, y: room.y + (room.h >> 1) + 0.5 };
}
const N = Number(process.env.RUNS ?? 80);
/** DUMP=carpeta guarda estados de partida interesantes (mucha acción, jefe) para las capturas de la tienda. */
const dumped = new Set<string>();
function snap(g: Game, tag: string) {
  const dir = process.env.DUMP;
  if (!dir || g.s.status !== 'playing') return;
  const s = g.s, awake = s.enemies.filter(e => e.hp > 0).length, boss = s.enemies.some(e => g.enemyDef(e).behaviour === 'boss' && e.hp > 0);
  const kind = boss ? 'jefe' : awake >= 5 && s.player.hp > s.player.maxHp * 0.5 ? 'accion' : '';
  const key = `${tag}-${s.arena ? Math.floor(s.arena.n / 3) : s.floor}-${kind}`;
  if (!kind || dumped.has(key)) return;
  dumped.add(key);
  mkdirSync(dir, { recursive: true });
  writeFileSync(`${dir}/${key}.json`, JSON.stringify(s));
}
const ACT = process.env.ACT ? sysadmin.acts![Math.max(0, Number(process.env.ACT) - 1)].id : undefined;
const perks: Campaign | undefined = process.env.CAMPAIGN ? {
  levels: Object.fromEntries(UPGRADE_KINDS.map(k => [k, UPGRADE_COSTS[k].length])),
  carry: [{ uid: 1, slot: 'armor', base: 'zerotrust', rarity: 2, bonus: 0, effect: 'honeypot' }, { uid: 2, slot: 'module', base: 'gc', rarity: 2, bonus: 0, effect: 'gc' }],
} : undefined;
const campaign: Campaign | undefined = ACT === undefined ? perks : { ...(perks ?? { levels: {}, carry: [] }), act: ACT, routes: !!process.env.ROUTES };
if (process.env.WAVES) {
  // WAVES=1: Guardia 24/7. Cuenta las oleadas superadas antes de caer (tope: MINUTES minutos de juego, 20 por defecto).
  const LIMIT = 60 * Number(process.env.MINUTES ?? 20) * 60;
  for (const careful of [false, true]) {
    console.log(careful ? `\nAtento (esquiva con ${REACT} s de reacción)` : 'Descuidado (ignora los avisos)');
    for (const c of sysadmin.classes) for (const w of c.weapons) {
      const cleared: number[] = []; let secs = 0, alive = 0;
      for (let seed = 1; seed <= N; seed++) {
        const g = Game.create(sysadmin, c.id, seed, w.id, undefined, true);
        let last = '', since = 0;
        for (let t = 0; t < LIMIT && g.s.status === 'playing'; t++) {
          g.step(think(g, careful)); g.events = []; g.fx = []; if (seed === 1 && t % 15 === 0) snap(g, `oleadas-${c.id}`);
          // Detector de atascos: la misma oleada y fase más de 3 minutos, o un descanso que no termina.
          const a = g.s.arena!, key = `${a.n}:${a.phase}`;
          if (key !== last) { last = key; since = t; } else if (t - since === 60 * (a.phase === 'rest' ? 20 : 180)) console.log(`  ATASCO ${c.id}/${w.id} semilla ${seed}: oleada ${a.n} ${a.phase}, todo ${a.todo}, elige ${g.s.offer?.length ?? 0}, quedan ${g.s.enemies.map(e => `${e.def}${e.born ? '(nace)' : ''}${e.awake ? '' : '(dormido)'}@${e.x.toFixed(0)},${e.y.toFixed(0)}`).join(' ')}`);
        }
        if (g.s.status === 'playing') alive++;
        cleared.push(g.s.arena!.cleared); secs += g.seconds;
      }
      cleared.sort((a, b) => a - b);
      console.log(' ', c.id.padEnd(10), w.id.padEnd(9), `oleadas: mediana ${cleared[cleared.length >> 1]}`.padEnd(22), `media ${(cleared.reduce((a, b) => a + b, 0) / N).toFixed(1)}`.padEnd(11), `mín ${cleared[0]} máx ${cleared[cleared.length - 1]}`.padEnd(14), `segundos ${(secs / N).toFixed(0)}`, `vivos al límite ${alive}`);
    }
  }
  process.exit(0);
}
for (const careful of [false, true]) {
  console.log(careful ? `\nAtento (esquiva con ${REACT} s de reacción)` : 'Descuidado (ignora los avisos)');
  for (const c of sysadmin.classes) for (const w of c.weapons) {
    let wins = 0, floors = 0, secs = 0, stuck = 0;
    for (let seed = 1; seed <= N; seed++) {
      const g = Game.create(sysadmin, c.id, seed, w.id, campaign);
      for (let t = 0; t < 60 * 420 && g.s.status === 'playing'; t++) { g.step(think(g, careful)); g.events = []; g.fx = []; if (seed === 1 && t % 15 === 0) snap(g, `${ACT ?? 'clasico'}-${c.id}`); }
      if (g.s.status === 'won') wins++; if (g.s.status === 'playing') stuck++;
      floors += g.s.floor; secs += g.seconds;
    }
    console.log(' ', c.id.padEnd(10), w.id.padEnd(9), `victorias ${(wins / N * 100).toFixed(0)}%`.padEnd(15), `piso medio ${(floors / N).toFixed(1)}`, `segundos ${(secs / N).toFixed(0)}`, `sin terminar ${stuck}`);
  }
}
