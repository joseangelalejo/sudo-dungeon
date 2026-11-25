import { canSee, lineOfSight, reveal } from './fov';
import { center, FLOOR, generate, WALL } from './map';
import { int, pick, random } from './rng';
import type { ClassId, Enemy, GameEvent, GameState, Pos, Theme } from './types';

export const MAP_W = 40, MAP_H = 26, INVENTORY = 8, HAZARD_DAMAGE = 2;
const HAZARD_CAP = 60;
export type Action =
  | { type: 'move'; dx: number; dy: number } | { type: 'wait' } | { type: 'attack' }
  | { type: 'skill'; slot: 0 | 1 } | { type: 'use'; slot: number } | { type: 'drop'; slot: number } | { type: 'descend' };

const dist = (a: Pos, b: Pos) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const manhattan = (a: Pos, b: Pos) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export class Game {
  events: GameEvent[] = [];
  constructor(public theme: Theme, public s: GameState) {}

  static create(theme: Theme, cls: ClassId, seed: number): Game {
    const c = theme.classes.find(k => k.id === cls);
    if (!c) throw new Error(`Clase desconocida: ${cls}`);
    const s: GameState = {
      version: 1, seed, rng: seed | 0, floor: 1, turn: 0, kills: 0, nextUid: 1,
      w: MAP_W, h: MAP_H, tiles: [], seen: [], hazard: [], stairs: null, enemies: [], items: [],
      player: { cls, x: 0, y: 0, hp: c.hp, maxHp: c.hp, cpu: c.cpu, maxCpu: c.cpu, atk: c.atk, def: c.def,
        level: 1, xp: 0, shield: 0, shieldTurns: 0, armor: null, weapon: null,
        inventory: [theme.items.find(i => i.kind === 'heal')!.id] },
      log: [], status: 'playing', cause: '',
    };
    const g = new Game(theme, s);
    g.buildFloor();
    g.log('Conexión establecida. Limpia el servidor.');
    return g;
  }

  get cls() { return this.theme.classes.find(c => c.id === this.s.player.cls)!; }
  enemyDef(e: Enemy) { return this.theme.enemies.find(d => d.id === e.def)!; }
  itemDef(id: string) { return this.theme.items.find(d => d.id === id)!; }
  get attackPower() { const w = this.s.player.weapon; return this.s.player.atk + (w ? this.itemDef(w).power : 0); }
  get defense() { const p = this.s.player; return p.def + p.shield + (p.armor ? this.itemDef(p.armor).power : 0); }
  get xpNeeded() { return this.s.player.level * 14; }
  log(m: string) { this.s.log.push(m); if (this.s.log.length > 30) this.s.log.shift(); }
  private idx(p: Pos) { return p.y * this.s.w + p.x; }
  walkable(p: Pos) { return p.x >= 0 && p.y >= 0 && p.x < this.s.w && p.y < this.s.h && this.s.tiles[this.idx(p)] === FLOOR; }
  enemyAt(p: Pos) { return this.s.enemies.find(e => e.x === p.x && e.y === p.y); }

  buildFloor() {
    const s = this.s, last = s.floor === this.theme.floors;
    const { tiles, rooms } = generate(s, s.w, s.h);
    s.tiles = tiles; s.seen = tiles.map(() => 0); s.hazard = tiles.map(() => 0);
    s.enemies = []; s.items = [];
    Object.assign(s.player, center(rooms[0]));
    const end = center(rooms[rooms.length - 1]);
    s.stairs = last ? null : end;

    const free = (): Pos | null => {
      for (let i = 0; i < 100; i++) {
        const r = pick(s, rooms.slice(1));
        const p = { x: int(s, r.x, r.x + r.w - 1), y: int(s, r.y, r.y + r.h - 1) };
        if (!this.enemyAt(p) && !s.items.some(o => o.x === p.x && o.y === p.y) && !(p.x === end.x && p.y === end.y)) return p;
      }
      return null;
    };
    if (last) this.spawn(this.theme.bossId, end);
    const pool = this.theme.enemies.filter(e => e.behaviour !== 'boss' && e.minFloor <= s.floor);
    for (let i = 0; i < 5 + s.floor * 2; i++) { const p = free(); if (p) this.spawn(pick(s, pool).id, p); }

    const loot = this.theme.items.filter(i => i.minFloor <= s.floor);
    const heal = this.theme.items.find(i => i.kind === 'heal')!;
    for (let i = 0; i < 7; i++) { const p = free(); if (p) s.items.push({ ...p, def: i < 2 ? heal.id : pick(s, loot).id }); }
    for (let i = 0; i < s.floor - 1; i++) { const p = free(); if (p) s.hazard[this.idx(p)] = 1; }
    reveal(s);
  }

  spawn(id: string, p: Pos) {
    const d = this.theme.enemies.find(e => e.id === id)!;
    const hp = d.behaviour === 'boss' ? d.hp : d.hp + (this.s.floor - 1) * 2;
    this.s.enemies.push({ uid: this.s.nextUid++, def: id, x: p.x, y: p.y, hp, maxHp: hp, awake: false, cooldown: 3 });
  }

  /** Ejecuta una acción. Devuelve true si ha consumido turno. */
  act(a: Action): boolean {
    this.events = [];
    if (this.s.status !== 'playing') return false;
    if (a.type === 'drop') {
      const [id] = this.s.player.inventory.splice(a.slot, 1);
      if (id) this.log(`Descartas ${this.itemDef(id).name}.`);
      return false;
    }
    if (a.type === 'descend') return this.descend();
    const spent =
      a.type === 'move' ? this.move(a.dx, a.dy) :
      a.type === 'attack' ? this.basicAttack() :
      a.type === 'skill' ? this.skill(a.slot) :
      a.type === 'use' ? this.use(a.slot) : true;
    if (spent) this.endTurn(); else this.events.push('deny');
    return spent;
  }

  private descend(): boolean {
    const { stairs, player } = this.s;
    if (!stairs || stairs.x !== player.x || stairs.y !== player.y) {
      this.log(`Aquí no hay ${this.theme.words.stairs}.`); this.events.push('deny'); return false;
    }
    this.s.floor++;
    player.hp = Math.min(player.maxHp, player.hp + Math.ceil(player.maxHp * 0.2));
    player.cpu = player.maxCpu;
    this.buildFloor();
    this.log(this.s.floor === this.theme.floors ? 'Último nivel. Algo está cifrando los discos…' : `Bajas al piso ${this.s.floor}.`);
    this.events.push('stairs');
    return true;
  }

  private move(dx: number, dy: number): boolean {
    const p = this.s.player, to = { x: p.x + dx, y: p.y + dy };
    if (Math.abs(dx) + Math.abs(dy) !== 1) return false;
    const foe = this.enemyAt(to);
    if (foe) {
      // Las clases a distancia pegan más flojo cuerpo a cuerpo.
      this.damage(foe, this.cls.range > 1 ? Math.ceil(this.attackPower * 0.7) : this.attackPower);
      return true;
    }
    if (!this.walkable(to)) return false;
    p.x = to.x; p.y = to.y;
    this.events.push('step');
    this.pickup();
    if (this.s.stairs && this.s.stairs.x === p.x && this.s.stairs.y === p.y) this.log(`Has encontrado ${this.theme.words.stairs}. Pulsa Enter para bajar.`);
    return true;
  }

  private pickup() {
    const p = this.s.player, i = this.s.items.findIndex(o => o.x === p.x && o.y === p.y);
    if (i < 0) return;
    const d = this.itemDef(this.s.items[i].def);
    if (d.kind === 'armor' || d.kind === 'weapon') {
      const current = p[d.kind];
      if (current && this.itemDef(current).power >= d.power) { this.log(`${d.name}: lo que llevas es igual o mejor.`); return; }
      p[d.kind] = d.id;
      this.log(`Equipas ${d.name} (+${d.power} ${d.kind === 'armor' ? 'defensa' : 'ataque'}).`);
    } else {
      if (p.inventory.length >= INVENTORY) { this.log('Inventario lleno.'); return; }
      p.inventory.push(d.id);
      this.log(`Recoges ${d.name}.`);
    }
    this.s.items.splice(i, 1);
    this.events.push('pickup');
  }

  targets(range: number): Enemy[] {
    const p = this.s.player;
    return this.s.enemies.filter(e => dist(p, e) <= range && lineOfSight(this.s, p, e))
      .sort((a, b) => dist(p, a) - dist(p, b) || a.hp - b.hp);
  }

  private basicAttack(): boolean {
    const t = this.targets(this.cls.range)[0];
    if (!t) { this.log('No hay objetivos a tu alcance.'); return false; }
    this.damage(t, this.attackPower);
    return true;
  }

  private damage(e: Enemy, raw: number, pierce = false) {
    const d = this.enemyDef(e);
    const dmg = Math.max(1, raw + int(this.s, -1, 1) - (pierce ? 0 : d.def));
    e.hp -= dmg; e.awake = true;
    this.events.push('hit');
    this.log(`Golpeas a ${d.name}: -${dmg}.`);
    if (e.hp > 0) return;
    this.s.enemies = this.s.enemies.filter(o => o !== e);
    this.s.kills++;
    this.events.push('kill');
    this.log(`${d.name} eliminado.`);
    this.gainXp(d.xp);
    if (d.behaviour === 'boss') { this.s.status = 'won'; this.events.push('win'); }
  }

  private gainXp(n: number) {
    const p = this.s.player;
    p.xp += n;
    while (p.xp >= this.xpNeeded) {
      p.xp -= this.xpNeeded; p.level++;
      p.maxHp += 4; p.maxCpu += 1; p.atk += 1; if (p.level % 3 === 0) p.def += 1;
      p.hp = Math.min(p.maxHp, p.hp + 10);
      this.log(`¡Subes a nivel ${p.level}!`);
      this.events.push('levelup');
    }
  }

  private skill(slot: 0 | 1): boolean {
    const p = this.s.player, k = this.cls.skills[slot];
    if (p.cpu < k.cost) { this.log(`No tienes suficiente ${this.theme.words.energy}.`); return false; }
    switch (k.kind) {
      case 'strike': case 'pierce': {
        const t = this.targets(k.kind === 'strike' ? 1 : this.cls.range)[0];
        if (!t) { this.log('No hay objetivos a tu alcance.'); return false; }
        this.damage(t, Math.round(this.attackPower * k.power), k.kind === 'pierce');
        break;
      }
      case 'nova': {
        const ts = this.targets(2);
        if (!ts.length) { this.log('No hay objetivos cerca.'); return false; }
        for (const t of ts) this.damage(t, Math.round(this.attackPower * k.power));
        break;
      }
      case 'shield': p.shield = k.power; p.shieldTurns = 4; break;
      case 'reveal':
        this.s.seen.fill(1);
        this.cleanse(k.power);
        break;
      case 'heal':
        if (p.hp >= p.maxHp) { this.log('Ya estás al máximo.'); return false; }
        p.hp = Math.min(p.maxHp, p.hp + Math.ceil(p.maxHp * k.power));
        break;
    }
    p.cpu -= k.cost;
    this.log(`Ejecutas ${k.name}.`);
    this.events.push('skill');
    return true;
  }

  private cleanse(radius: number) {
    const p = this.s.player;
    for (let i = 0; i < this.s.hazard.length; i++)
      if (this.s.hazard[i] && dist(p, { x: i % this.s.w, y: Math.floor(i / this.s.w) }) <= radius) this.s.hazard[i] = 0;
  }

  private use(slot: number): boolean {
    const p = this.s.player, id = p.inventory[slot];
    if (!id) return false;
    const d = this.itemDef(id);
    if (d.kind === 'heal') {
      if (p.hp >= p.maxHp) { this.log('Ya estás al máximo.'); return false; }
      p.hp = Math.min(p.maxHp, p.hp + d.power);
    } else if (d.kind === 'energy') {
      if (p.cpu >= p.maxCpu) { this.log('Ya estás al máximo.'); return false; }
      p.cpu = Math.min(p.maxCpu, p.cpu + d.power);
    } else if (d.kind === 'cleanse') {
      this.cleanse(d.power);
      for (const t of this.targets(d.power)) this.damage(t, 6, true);
    }
    p.inventory.splice(slot, 1);
    this.log(`Usas ${d.name}.`);
    this.events.push('use');
    return true;
  }

  private hurt(raw: number, source: string, ignoreDefense = false) {
    if (this.s.status !== 'playing') return;
    const dmg = Math.max(1, raw - (ignoreDefense ? 0 : this.defense));
    this.s.player.hp -= dmg;
    this.events.push('hurt');
    this.log(`${source} te hace ${dmg} de daño.`);
    if (this.s.player.hp <= 0) {
      this.s.player.hp = 0; this.s.status = 'dead'; this.s.cause = source; this.events.push('death');
    }
  }

  private endTurn() {
    const s = this.s;
    s.turn++;
    if (s.status !== 'playing') return;
    for (const e of [...s.enemies]) this.enemyTurn(e);
    if (s.turn % 6 === 0) this.spreadHazard();
    if (s.hazard[this.idx(s.player)]) this.hurt(HAZARD_DAMAGE, this.theme.words.hazard, true);
    const p = s.player;
    if (s.turn % 3 === 0 && p.cpu < p.maxCpu) p.cpu++;
    if (p.shieldTurns > 0 && --p.shieldTurns === 0) p.shield = 0;
    reveal(s);
  }

  private enemyTurn(e: Enemy) {
    const s = this.s, p = s.player, d = this.enemyDef(e);
    if (s.status !== 'playing') return;
    const adjacent = manhattan(e, p) === 1;
    if (!e.awake) {
      // El emboscador se hace pasar por un objeto hasta que te acercas.
      const wakes = d.behaviour === 'ambush' ? manhattan(e, p) <= 2 : canSee(s, e);
      if (!wakes) return;
      e.awake = true;
      return;
    }
    if (d.behaviour === 'boss' && --e.cooldown <= 0) {
      e.cooldown = 7;
      const spot = this.neighbours(e).find(n => this.walkable(n) && !this.enemyAt(n) && !(n.x === p.x && n.y === p.y));
      if (spot && s.enemies.length < 25) { this.spawn(this.theme.minionId, spot); this.log(`${d.name} lanza un proceso hijo.`); }
      s.hazard[this.idx(e)] = 1;
    }
    if (adjacent) {
      this.hurt(d.atk + int(s, -1, 1) + Math.floor((s.floor - 1) / 2), d.name);
      if (d.behaviour === 'drainer') p.cpu = Math.max(0, p.cpu - 2);
      return;
    }
    if (d.behaviour === 'shooter' && dist(e, p) <= 4 && lineOfSight(s, e, p)) {
      if (e.cooldown-- <= 0) { e.cooldown = 1; this.hurt(d.atk, d.name); }
      return;
    }
    const next = this.nextStep(e);
    if (!next) return;
    if (d.behaviour === 'spreader' && random(s) < 0.3) s.hazard[this.idx(e)] = 1;
    e.x = next.x; e.y = next.y;
  }

  private neighbours(p: Pos): Pos[] {
    return [{ x: p.x + 1, y: p.y }, { x: p.x - 1, y: p.y }, { x: p.x, y: p.y + 1 }, { x: p.x, y: p.y - 1 }];
  }

  /** Búsqueda en anchura desde el jugador, limitada a 20 pasos. */
  private nextStep(e: Enemy): Pos | null {
    const s = this.s, cost = new Map<number, number>([[this.idx(s.player), 0]]);
    const queue: Pos[] = [s.player];
    for (let q = 0; q < queue.length; q++) {
      const c = queue[q], cc = cost.get(this.idx(c))!;
      if (cc >= 20) continue;
      for (const n of this.neighbours(c)) {
        if (!this.walkable(n) || cost.has(this.idx(n))) continue;
        cost.set(this.idx(n), cc + 1); queue.push(n);
      }
    }
    const options = this.neighbours(e)
      .filter(n => cost.has(this.idx(n)) && !this.enemyAt(n) && !(n.x === s.player.x && n.y === s.player.y))
      .sort((a, b) => cost.get(this.idx(a))! - cost.get(this.idx(b))!);
    const here = cost.get(this.idx(e));
    return options[0] && here !== undefined && cost.get(this.idx(options[0]))! < here ? options[0] : null;
  }

  private spreadHazard() {
    const s = this.s;
    let count = s.hazard.reduce((a, b) => a + b, 0);
    const sources = s.hazard.flatMap((v, i) => (v ? [i] : []));
    for (const i of sources) {
      if (count >= HAZARD_CAP) return;
      if (random(s) > 0.25) continue;
      const n = pick(s, this.neighbours({ x: i % s.w, y: Math.floor(i / s.w) }));
      if (s.tiles[this.idx(n)] !== WALL && !s.hazard[this.idx(n)]) { s.hazard[this.idx(n)] = 1; count++; }
    }
  }
}
