import { canSee, lineOfSight, reveal, tileOf } from './fov';
import { center, FLOOR, generate, WALL } from './map';
import { int, pick, random } from './rng';
import { MELEE_REACH, NOVA_REACH, NOVA_TIME, SWING_TIME, shotRadius, swingArc, touchCircle, touchSector, waveRadius } from './hitbox';
import type { ClassId, Enemy, GameEvent, GameState, Input, Pos, Projectile, Theme } from './types';

export const MAP_W = 40, MAP_H = 26, INVENTORY = 8, HAZARD_DAMAGE = 2;
/** Paso fijo de simulación: mismas entradas y semilla dan la misma partida. */
export const TICK_RATE = 60, DT = 1 / TICK_RATE;
export const PLAYER_R = 0.3, ENEMY_R = 0.32, BOSS_R = 0.45;
/** Radio del cuerpo para recibir golpes. Cubre lo que se ve del sprite; es mayor que el de colisión. */
export const HURT_R = 0.42, BOSS_HURT_R = 0.68;
const HAZARD_CAP = 60, INVULN = 0.8, STRIKE_REACH = 1.9;
const SPEED: Record<string, number> = { sysadmin: 4.6, pentester: 5.2, devops: 4.9 };
export const IDLE: Input = { mx: 0, my: 0, aim: null, attack: false };

const dist = (a: Pos, b: Pos) => Math.hypot(a.x - b.x, a.y - b.y);
const unit = (x: number, y: number): Pos => { const l = Math.hypot(x, y); return l ? { x: x / l, y: y / l } : { x: 0, y: 0 }; };
const mid = (p: Pos): Pos => ({ x: p.x + 0.5, y: p.y + 0.5 });

/** Aviso visual para la interfaz. No forma parte del guardado ni afecta a las reglas. */
export interface Fx {
  kind: 'slash' | 'muzzle' | 'impact' | 'damage' | 'die' | 'hurt' | 'wake' | 'enemyshot' | 'nova' | 'skill' | 'item' | 'text' | 'levelup' | 'wall';
  x: number; y: number; angle?: number; value?: number; text?: string; id?: string; targets?: Pos[];
}

export class Game {
  events: GameEvent[] = [];
  fx: Fx[] = [];
  private flow: { key: string; cost: Int16Array } | null = null;
  constructor(public theme: Theme, public s: GameState) {}

  static create(theme: Theme, cls: ClassId, seed: number): Game {
    const c = theme.classes.find(k => k.id === cls);
    if (!c) throw new Error(`Clase desconocida: ${cls}`);
    const s: GameState = {
      version: 2, seed, rng: seed | 0, floor: 1, ticks: 0, kills: 0, nextUid: 1,
      w: MAP_W, h: MAP_H, tiles: [], seen: [], hazard: [], stairs: null, enemies: [], items: [], projectiles: [],
      player: { cls, x: 0, y: 0, hp: c.hp, maxHp: c.hp, cpu: c.cpu, maxCpu: c.cpu, atk: c.atk, def: c.def,
        level: 1, xp: 0, shield: 0, shieldTurns: 0, armor: null, weapon: null,
        inventory: [theme.items.find(i => i.kind === 'heal')!.id],
        dirX: 1, dirY: 0, attackCd: 0, skillCd: 0, invuln: 0, hazardCd: 0 },
      log: [], status: 'playing', cause: '',
    };
    const g = new Game(theme, s);
    g.buildFloor();
    g.log('Conexión establecida. Limpia el servidor.');
    return g;
  }

  private show(kind: Fx['kind'], at: Pos, extra: Partial<Fx> = {}) {
    this.fx.push({ ...extra, kind, x: at.x, y: at.y });
    if (this.fx.length > 120) this.fx.shift();
  }
  get cls() { return this.theme.classes.find(c => c.id === this.s.player.cls)!; }
  enemyDef(e: Enemy) { return this.theme.enemies.find(d => d.id === e.def)!; }
  itemDef(id: string) { return this.theme.items.find(d => d.id === id)!; }
  radius(e: Enemy) { return this.enemyDef(e).behaviour === 'boss' ? BOSS_R : ENEMY_R; }
  get attackPower() { const w = this.s.player.weapon; return this.s.player.atk + (w ? this.itemDef(w).power : 0); }
  get defense() { const p = this.s.player; return p.def + p.shield + (p.armor ? this.itemDef(p.armor).power : 0); }
  get xpNeeded() { return this.s.player.level * 14; }
  get seconds() { return Math.floor(this.s.ticks / TICK_RATE); }
  get onStairs() { const st = this.s.stairs; return !!st && dist(this.s.player, mid(st)) < 0.7; }
  log(m: string) { if (this.s.log[this.s.log.length - 1] === m) return; this.s.log.push(m); if (this.s.log.length > 30) this.s.log.shift(); }
  private idx(p: Pos) { return Math.floor(p.y) * this.s.w + Math.floor(p.x); }
  isFloor(x: number, y: number) { return x >= 0 && y >= 0 && x < this.s.w && y < this.s.h && this.s.tiles[Math.floor(y) * this.s.w + Math.floor(x)] === FLOOR; }
  /** ¿Cabe un cuerpo de radio r centrado en (x,y) sin tocar paredes? */
  fits(x: number, y: number, r: number) {
    return this.isFloor(x - r, y - r) && this.isFloor(x + r, y - r) && this.isFloor(x - r, y + r) && this.isFloor(x + r, y + r);
  }
  /** Mueve por ejes para poder deslizarse por las paredes. */
  private slide(o: Pos, dx: number, dy: number, r: number) {
    if (dx && this.fits(o.x + dx, o.y, r)) o.x += dx;
    if (dy && this.fits(o.x, o.y + dy, r)) o.y += dy;
  }

  buildFloor() {
    const s = this.s, last = s.floor === this.theme.floors;
    const { tiles, rooms } = generate(s, s.w, s.h);
    s.tiles = tiles; s.seen = tiles.map(() => 0); s.hazard = tiles.map(() => 0);
    s.enemies = []; s.items = []; s.projectiles = []; s.wave = null; s.player.swing = null; this.flow = null;
    Object.assign(s.player, mid(center(rooms[0])));
    s.player.invuln = 1;
    const end = center(rooms[rooms.length - 1]);
    s.stairs = last ? null : end;

    const used = new Set<string>([`${end.x},${end.y}`]);
    const free = (): Pos | null => {
      for (let i = 0; i < 100; i++) {
        const r = pick(s, rooms.slice(1));
        const p = { x: int(s, r.x, r.x + r.w - 1), y: int(s, r.y, r.y + r.h - 1) };
        const key = `${p.x},${p.y}`;
        if (!used.has(key)) { used.add(key); return p; }
      }
      return null;
    };
    if (last) this.spawn(this.theme.bossId, mid(end));
    const pool = this.theme.enemies.filter(e => e.behaviour !== 'boss' && e.minFloor <= s.floor);
    for (let i = 0; i < 5 + s.floor * 2; i++) { const p = free(); if (p) this.spawn(pick(s, pool).id, mid(p)); }

    const loot = this.theme.items.filter(i => i.minFloor <= s.floor);
    const heal = this.theme.items.find(i => i.kind === 'heal')!;
    for (let i = 0; i < 7; i++) { const p = free(); if (p) s.items.push({ ...mid(p), def: i < 2 ? heal.id : pick(s, loot).id }); }
    for (let i = 0; i < s.floor - 1; i++) { const p = free(); if (p) s.hazard[this.idx(p)] = 1; }
    reveal(s);
  }

  spawn(id: string, p: Pos) {
    const d = this.theme.enemies.find(e => e.id === id)!;
    const hp = d.behaviour === 'boss' ? d.hp : Math.round(d.hp * 1.5) + (this.s.floor - 1) * 3;
    this.s.enemies.push({ uid: this.s.nextUid++, def: id, x: p.x, y: p.y, hp, maxHp: hp, awake: false, cooldown: 1, special: 4, stun: 0, flash: 0, kx: 0, ky: 0 });
  }

  /** Avanza un tick. Los eventos se acumulan hasta que la interfaz los vacía. */
  step(input: Input = IDLE) {
    const s = this.s, p = s.player;
    if (s.status !== 'playing') return;
    s.ticks++;
    p.attackCd = Math.max(0, p.attackCd - DT);
    p.skillCd = Math.max(0, p.skillCd - DT);
    p.invuln = Math.max(0, p.invuln - DT);
    p.hazardCd = Math.max(0, p.hazardCd - DT);
    if (p.shieldTurns > 0) { p.shieldTurns = Math.max(0, p.shieldTurns - DT); if (!p.shieldTurns) p.shield = 0; }
    if (s.ticks % (TICK_RATE * 2) === 0 && p.cpu < p.maxCpu) p.cpu++;

    const move = unit(input.mx, input.my);
    if (move.x || move.y) {
      const v = (SPEED[p.cls] ?? 4.8) * DT;
      this.slide(p, move.x * v, move.y * v, PLAYER_R);
      p.dirX = move.x; p.dirY = move.y;
    }
    const aim = input.aim ? unit(input.aim.x, input.aim.y) : null;
    if (aim && (aim.x || aim.y)) { p.dirX = aim.x; p.dirY = aim.y; }
    if (input.attack || aim) this.attack(aim);
    this.updateSwing();
    this.updateWave();

    this.pickup();
    if (this.onStairs && s.ticks % 20 === 0) this.log(`Has encontrado ${this.theme.words.stairs}. Pulsa Enter para bajar.`);

    this.updateProjectiles();
    for (const e of [...s.enemies]) this.updateEnemy(e);
    if (s.ticks % (TICK_RATE * 3) === 0) this.spreadHazard();
    if (s.status === 'playing' && s.hazard[this.idx(p)] && !p.hazardCd) {
      p.hazardCd = 0.8; this.hurt(HAZARD_DAMAGE, this.theme.words.hazard, true);
    }
    if (s.ticks % 6 === 0) reveal(s);
  }

  hurtRadius(e: Enemy) { return this.enemyDef(e).behaviour === 'boss' ? BOSS_HURT_R : HURT_R; }

  /** ¿Se puede ir en línea recta de a hasta b sin cruzar una pared? Una esquina exacta exige las dos casillas libres. */
  clearPath(a: Pos, b: Pos): boolean {
    let x = Math.floor(a.x), y = Math.floor(a.y);
    const dx = b.x - a.x, dy = b.y - a.y, sx = Math.sign(dx), sy = Math.sign(dy);
    const stepX = Math.abs(1 / dx), stepY = Math.abs(1 / dy);
    let tx = dx ? (dx > 0 ? x + 1 - a.x : a.x - x) * stepX : Infinity;
    let ty = dy ? (dy > 0 ? y + 1 - a.y : a.y - y) * stepY : Infinity;
    while (Math.min(tx, ty) <= 1) {
      if (Math.abs(tx - ty) < 1e-9) {
        if (!this.isFloor(x + sx, y) || !this.isFloor(x, y + sy)) return false;
        x += sx; y += sy; tx += stepX; ty += stepY;
      } else if (tx < ty) { x += sx; tx += stepX; } else { y += sy; ty += stepY; }
      if (!this.isFloor(x, y)) return false;
    }
    return true;
  }

  /** Enemigos a tiro y sin paredes por medio, del más cercano al más lejano. */
  targets(range: number): Enemy[] {
    const p = this.s.player;
    return this.s.enemies.filter(e => dist(p, e) <= range && lineOfSight(this.s, p, e))
      .sort((a, b) => dist(p, a) - dist(p, b) || a.hp - b.hp);
  }

  private autoAim(range: number): Pos {
    const t = this.targets(range)[0], p = this.s.player;
    return t ? unit(t.x - p.x, t.y - p.y) : { x: p.dirX, y: p.dirY };
  }

  /** Cuerpo a cuerpo: mira al cuerpo más cercano que se pueda alcanzar sin cruzar paredes. */
  private meleeAim(): Pos {
    const p = this.s.player, gap = (e: Enemy) => dist(p, e) - this.hurtRadius(e);
    const t = this.targets(MELEE_REACH + BOSS_HURT_R + 0.2).filter(e => this.clearPath(p, e)).sort((a, b) => gap(a) - gap(b) || a.hp - b.hp)[0];
    return t ? unit(t.x - p.x, t.y - p.y) : { x: p.dirX, y: p.dirY };
  }

  private shoot(from: Pos, dir: Pos, speed: number, ttl: number, damage: number, friendly: boolean, source: string, pierce = false) {
    this.s.projectiles.push({ uid: this.s.nextUid++, x: from.x, y: from.y, vx: dir.x * speed, vy: dir.y * speed, ttl, damage, friendly, source, pierce, hits: [] });
  }

  /** Con dirección dispara hacia ella; sin dirección apunta solo al enemigo más cercano. */
  private attack(aim: Pos | null) {
    const p = this.s.player;
    if (p.attackCd > 0) return;
    const ranged = this.cls.range > 1;
    const dir = aim ?? (ranged ? this.autoAim(this.cls.range + 1) : this.meleeAim());
    p.dirX = dir.x; p.dirY = dir.y;
    if (ranged) {
      p.attackCd = 0.42;
      this.shoot(p, dir, 11, this.cls.range / 11 + 0.05, this.attackPower, true, this.cls.name);
      this.show('muzzle', p, { angle: Math.atan2(dir.y, dir.x) });
      this.events.push('shoot');
      return;
    }
    p.attackCd = 0.45;
    const angle = Math.atan2(dir.y, dir.x), side = p.swing?.side === -1 ? 1 : -1;
    p.swing = { angle, side, age: 0, hits: [] };
    this.show('slash', p, { angle, value: side });
    this.events.push('swing');
  }

  /** El golpe hiere mientras se ve: en cada tick, lo que toque la media luna, una sola vez por ataque. */
  private updateSwing() {
    const p = this.s.player, w = p.swing;
    if (!w || w.age >= SWING_TIME) return;
    w.age += DT;
    if (w.age >= SWING_TIME) return;
    const { from, to } = swingArc(w.angle, w.side, w.age / SWING_TIME);
    for (const e of [...this.s.enemies]) {
      if (w.hits.includes(e.uid)) continue;
      const at = touchSector(p, from, to, MELEE_REACH, e, this.hurtRadius(e));
      if (!at || !this.clearPath(p, at)) continue;
      w.hits.push(e.uid);
      this.damage(e, this.attackPower, false, { x: Math.cos(w.angle), y: Math.sin(w.angle) });
    }
  }

  /** Onda de área: crece desde donde se lanzó y hiere al llegar a cada cuerpo. */
  private updateWave() {
    const w = this.s.wave;
    if (!w) return;
    w.age += DT;
    const radius = waveRadius(Math.min(1, w.age / NOVA_TIME));
    for (const e of [...this.s.enemies]) {
      if (w.hits.includes(e.uid)) continue;
      const at = touchCircle(w, radius, e, this.hurtRadius(e));
      if (!at || !this.clearPath(w, at)) continue;
      w.hits.push(e.uid);
      this.damage(e, w.damage, false, unit(e.x - w.x, e.y - w.y));
    }
    if (w.age >= NOVA_TIME) this.s.wave = null;
  }

  private damage(e: Enemy, raw: number, pierce = false, push?: Pos) {
    if (!this.s.enemies.includes(e)) return;
    const d = this.enemyDef(e);
    const dmg = Math.max(1, raw + int(this.s, -1, 1) - (pierce ? 0 : d.def));
    e.hp -= dmg; e.awake = true; e.flash = 0.12;
    if (push && d.behaviour !== 'boss') { e.kx = push.x * 5; e.ky = push.y * 5; e.stun = 0.08; }
    this.events.push('hit');
    this.show('damage', e, { value: dmg });
    this.show('impact', e, { id: d.id, angle: push ? Math.atan2(push.y, push.x) : undefined });
    if (e.hp > 0) return;
    this.show('die', e, { id: d.id });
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
      this.show('levelup', p);
    }
  }

  private pickup() {
    const p = this.s.player;
    for (let i = this.s.items.length - 1; i >= 0; i--) {
      if (dist(p, this.s.items[i]) > 0.6) continue;
      const d = this.itemDef(this.s.items[i].def);
      if (d.kind === 'armor' || d.kind === 'weapon') {
        const current = p[d.kind];
        if (current && this.itemDef(current).power >= d.power) { this.log(`${d.name}: lo que llevas es igual o mejor.`); continue; }
        p[d.kind] = d.id;
        this.log(`Equipas ${d.name} (+${d.power} ${d.kind === 'armor' ? 'defensa' : 'ataque'}).`);
        this.show('text', p, { text: `${d.name} +${d.power}` });
      } else {
        if (p.inventory.length >= INVENTORY) { this.log('Inventario lleno.'); continue; }
        p.inventory.push(d.id);
        this.log(`Recoges ${d.name}.`);
        this.show('text', p, { text: d.name });
      }
      this.s.items.splice(i, 1);
      this.events.push('pickup');
    }
  }

  private deny(message: string) { this.log(message); this.events.push('deny'); return false; }

  descend(): boolean {
    const s = this.s, p = s.player;
    if (s.status !== 'playing') return false;
    if (!this.onStairs) return this.deny(`Aquí no hay ${this.theme.words.stairs}.`);
    s.floor++;
    p.hp = Math.min(p.maxHp, p.hp + Math.ceil(p.maxHp * 0.2));
    p.cpu = p.maxCpu;
    this.buildFloor();
    this.log(s.floor === this.theme.floors ? 'Último nivel. Algo está cifrando los discos…' : `Bajas al piso ${s.floor}.`);
    this.events.push('stairs');
    return true;
  }

  skill(slot: 0 | 1, aim: Pos | null = null): boolean {
    const p = this.s.player, k = this.cls.skills[slot];
    if (this.s.status !== 'playing' || p.skillCd > 0) return false;
    if (p.cpu < k.cost) return this.deny(`No tienes suficiente ${this.theme.words.energy}.`);
    let struck: Pos[] = [], angle: number | undefined;
    switch (k.kind) {
      case 'strike': {
        // Alcance propio de 1,9; un cuerpo más grande se alcanza antes.
        const t = this.targets(STRIKE_REACH + BOSS_HURT_R - HURT_R)
          .find(e => dist(p, e) <= STRIKE_REACH + this.hurtRadius(e) - HURT_R && this.clearPath(p, e));
        if (!t) return this.deny('No hay objetivos a tu alcance.');
        struck = [{ x: t.x, y: t.y }];
        angle = Math.atan2(t.y - p.y, t.x - p.x);
        this.damage(t, Math.round(this.attackPower * k.power), false, unit(t.x - p.x, t.y - p.y));
        break;
      }
      case 'pierce': {
        const dir = aim ? unit(aim.x, aim.y) : this.autoAim(8);
        angle = Math.atan2(dir.y, dir.x);
        this.shoot(p, dir, 14, 0.6, Math.round(this.attackPower * k.power), true, k.name, true);
        break;
      }
      case 'nova': {
        const reachable = this.s.enemies.some(e => { const at = touchCircle(p, NOVA_REACH, e, this.hurtRadius(e)); return !!at && this.clearPath(p, at); });
        if (!reachable) return this.deny('No hay objetivos cerca.');
        this.s.wave = { x: p.x, y: p.y, age: 0, damage: Math.round(this.attackPower * k.power), hits: [] };
        break;
      }
      case 'shield': p.shield = k.power; p.shieldTurns = 5; break;
      case 'reveal': this.s.seen.fill(1); this.cleanse(k.power); break;
      case 'heal':
        if (p.hp >= p.maxHp) return this.deny('Ya estás al máximo.');
        p.hp = Math.min(p.maxHp, p.hp + Math.ceil(p.maxHp * k.power));
        break;
    }
    p.cpu -= k.cost; p.skillCd = 0.5;
    this.log(`Ejecutas ${k.name}.`);
    this.show('skill', p, { id: k.kind, text: k.name, targets: struck, angle });
    this.events.push('skill');
    return true;
  }

  /** Devuelve cuántas casillas infectadas ha limpiado. */
  private cleanse(radius: number) {
    const at = tileOf(this.s.player);
    let cleaned = 0;
    for (let i = 0; i < this.s.hazard.length; i++)
      if (this.s.hazard[i] && Math.max(Math.abs(i % this.s.w - at.x), Math.abs(Math.floor(i / this.s.w) - at.y)) <= radius) { this.s.hazard[i] = 0; cleaned++; }
    return cleaned;
  }

  use(slot: number): boolean {
    const p = this.s.player, id = p.inventory[slot];
    if (!id || this.s.status !== 'playing') return false;
    const d = this.itemDef(id);
    if (d.kind === 'heal') {
      if (p.hp >= p.maxHp) return this.deny('Ya estás al máximo.');
      p.hp = Math.min(p.maxHp, p.hp + d.power);
    } else if (d.kind === 'energy') {
      if (p.cpu >= p.maxCpu) return this.deny('Ya estás al máximo.');
      p.cpu = Math.min(p.maxCpu, p.cpu + d.power);
    } else if (d.kind === 'cleanse') {
      const cleaned = this.cleanse(d.power), threats = this.targets(d.power);
      if (!cleaned && !threats.length) return this.deny('No hay nada que limpiar cerca.');
      for (const t of threats) this.damage(t, 6, true);
    } else return false; // Armas y armaduras se equipan al recogerlas: no se consumen.
    this.show('item', p, { id: d.kind, value: d.power });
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
    this.show('hurt', this.s.player, { value: dmg });
    this.log(`${source} te hace ${dmg} de daño.`);
    if (this.s.player.hp <= 0) {
      this.s.player.hp = 0; this.s.status = 'dead'; this.s.cause = source; this.events.push('death');
    }
  }

  /** Golpe de un enemigo: tras recibirlo hay un instante de invulnerabilidad. */
  private hit(raw: number, source: string): boolean {
    const p = this.s.player;
    if (p.invuln > 0) return false;
    p.invuln = INVULN;
    this.hurt(raw, source);
    return true;
  }
  private enemyPower(atk: number) { return atk + int(this.s, -1, 1) + Math.floor((this.s.floor - 1) / 2); }

  private updateProjectiles() {
    const s = this.s, keep: Projectile[] = [];
    for (const b of s.projectiles) {
      const from = { x: b.x, y: b.y };
      b.ttl -= DT; b.x += b.vx * DT; b.y += b.vy * DT;
      if (!this.clearPath(from, b)) { this.show('wall', from, { id: b.friendly ? 'friendly' : 'enemy' }); continue; }
      if (b.ttl <= 0) continue;
      if (b.friendly) {
        const e = s.enemies.find(o => !b.hits.includes(o.uid) && dist(o, b) < this.hurtRadius(o) + shotRadius(b.pierce) && this.clearPath(b, o));
        if (e) {
          b.hits.push(e.uid);
          this.damage(e, b.damage, b.pierce, unit(b.vx, b.vy));
          if (!b.pierce) continue;
        }
      } else if (dist(s.player, b) < PLAYER_R + 0.12) {
        this.hit(b.damage, b.source);
        continue;
      }
      keep.push(b);
    }
    s.projectiles = keep;
  }

  private updateEnemy(e: Enemy) {
    const s = this.s, p = s.player, d = this.enemyDef(e), r = this.radius(e);
    if (s.status !== 'playing' || !s.enemies.includes(e)) return;
    e.flash = Math.max(0, e.flash - DT);
    if (!e.awake) {
      // El emboscador se hace pasar por un objeto hasta que te acercas.
      const wakes = d.behaviour === 'ambush' ? dist(e, p) <= 2 && lineOfSight(s, e, p) : dist(e, p) <= 6.5 && canSee(s, e);
      if (wakes) { e.awake = true; e.stun = 0.3; this.show('wake', e); }
      return;
    }
    if (e.stun > 0) {
      e.stun -= DT;
      this.slide(e, e.kx * DT, e.ky * DT, r);
      e.kx *= 0.85; e.ky *= 0.85;
      return;
    }
    e.cooldown = Math.max(0, e.cooldown - DT);
    const range = dist(e, p), sight = lineOfSight(s, e, p);
    const toPlayer = unit(p.x - e.x, p.y - e.y);

    if (d.behaviour === 'boss') {
      e.special -= DT;
      if (e.special <= 0) {
        e.special = 4.5;
        // Ráfaga en todas direcciones y un proceso hijo.
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2 + random(s);
          this.shoot(e, { x: Math.cos(a), y: Math.sin(a) }, 4.5, 2, this.enemyPower(d.atk - 2), false, d.name);
        }
        if (s.enemies.length < 18) { this.spawn(this.theme.minionId, e); this.log(`${d.name} lanza un proceso hijo.`); }
        s.hazard[this.idx(e)] = 1;
        this.events.push('shoot');
        this.show('nova', e);
      }
    }

    if (range < r + PLAYER_R + 0.12) {
      if (this.hit(this.enemyPower(d.atk), d.name)) {
        if (d.behaviour === 'drainer') p.cpu = Math.max(0, p.cpu - 2);
        e.kx = -toPlayer.x * 6; e.ky = -toPlayer.y * 6; e.stun = 0.25;
      }
      return;
    }

    let dir: Pos | null = null;
    if (d.behaviour === 'shooter' && sight && range <= 6) {
      if (!e.cooldown) { e.cooldown = 1.8; this.shoot(e, toPlayer, 6, 1.4, this.enemyPower(d.atk), false, d.name); this.events.push('shoot'); this.show('enemyshot', e, { angle: Math.atan2(toPlayer.y, toPlayer.x) }); }
      if (range < 3) dir = { x: -toPlayer.x, y: -toPlayer.y };
    } else {
      dir = this.pathTo(e, r);
    }
    if (!dir) return;
    const v = d.speed * DT;
    this.slide(e, dir.x * v, dir.y * v, r);
    // Separación para que no se amontonen en el mismo punto.
    for (const o of s.enemies) {
      const gap = o === e ? 1 : dist(e, o);
      if (gap < 0.5 && gap > 0.001) this.slide(e, ((e.x - o.x) / gap) * v * 0.6, ((e.y - o.y) / gap) * v * 0.6, r);
    }
    if (d.behaviour === 'spreader' && random(s) < 0.12 * DT) s.hazard[this.idx(e)] = 1;
  }

  /** Distancias en casillas hasta el jugador; se recalculan solo cuando cambia de casilla. */
  private flowField(): Int16Array {
    const s = this.s, start = tileOf(s.player), key = `${s.floor}:${start.x},${start.y}`;
    if (this.flow?.key === key) return this.flow.cost;
    const cost = new Int16Array(s.w * s.h).fill(-1), queue = [start.y * s.w + start.x];
    cost[queue[0]] = 0;
    for (let q = 0; q < queue.length; q++) {
      const i = queue[q];
      if (cost[i] >= 24) continue;
      for (const n of [i - 1, i + 1, i - s.w, i + s.w]) if (s.tiles[n] !== WALL && cost[n] < 0) { cost[n] = cost[i] + 1; queue.push(n); }
    }
    this.flow = { key, cost };
    return cost;
  }

  private pathTo(e: Enemy, r: number): Pos | null {
    const s = this.s, p = s.player;
    // En línea recta si el cuerpo entero pasa sin chocar.
    const d = dist(e, p), steps = Math.ceil(d / 0.25);
    let clear = true;
    for (let i = 1; i < steps && clear; i++) clear = this.fits(e.x + ((p.x - e.x) * i) / steps, e.y + ((p.y - e.y) * i) / steps, r * 0.8);
    if (clear) return unit(p.x - e.x, p.y - e.y);
    const cost = this.flowField(), i = this.idx(e);
    if (cost[i] < 0) return null;
    let best = i;
    for (const n of [i - 1, i + 1, i - s.w, i + s.w]) if (cost[n] >= 0 && cost[n] < cost[best]) best = n;
    const goal = mid({ x: best % s.w, y: Math.floor(best / s.w) });
    // Primero se centra en el pasillo para no engancharse en las esquinas.
    const here = mid(tileOf(e));
    const horizontal = Math.abs((best % s.w) - Math.floor(e.x)) > 0;
    const off = horizontal ? Math.abs(e.y - here.y) : Math.abs(e.x - here.x);
    const target = off > 0.5 - r ? (horizontal ? { x: e.x, y: here.y } : { x: here.x, y: e.y }) : goal;
    return unit(target.x - e.x, target.y - e.y);
  }

  private spreadHazard() {
    const s = this.s;
    let count = s.hazard.reduce((a, b) => a + b, 0);
    const sources = s.hazard.flatMap((v, i) => (v ? [i] : []));
    for (const i of sources) {
      if (count >= HAZARD_CAP) return;
      if (random(s) > 0.2) continue;
      const n = pick(s, [i - 1, i + 1, i - s.w, i + s.w]);
      if (s.tiles[n] !== WALL && !s.hazard[n]) { s.hazard[n] = 1; count++; }
    }
  }
}
