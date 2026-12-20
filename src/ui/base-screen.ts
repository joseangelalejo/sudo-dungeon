/** La base: la sala que se recorre andando. Las reglas están en el motor (base.ts y meta.ts). */
import { BASE_H, BASE_START, BASE_W, ARRIVED, STATIONS, clampToFloor, nearStation, stationAt, walk, walkTo, type StationId } from '../engine/base';
import { stashOf, upgradeCost, UPGRADE_KINDS } from '../engine/meta';
import type { SaveData } from '../engine/save';
import type { ClassDef, GameState, Pos } from '../engine/types';
import { markSeen, markWoke, memberOf, nextLine, wakeLine } from '../engine/dialogue';
import { look, theme } from '../themes/active';
import { ART, makeCanvas, sprite } from './art';
import { basePanel, rescueDraft, type BasePanel } from './base-panels';
import * as controls from './controls';
import { vignette } from './chat';
import { h } from './dom';
import { TILE } from './render';

export interface BaseHost {
  data: () => SaveData;
  /** Guarda los cambios del perfil. */
  persist: () => void;
  button: (label: string, onclick: () => void, className?: string, title?: string) => HTMLButtonElement;
  muteButton: (after: () => void) => HTMLElement;
  /** Los intentos a medias (de campaña o clásico). Casi siempre uno como mucho. */
  runs: () => GameState[];
  /** Baja al servidor: empieza un intento de campaña. */
  start: (act?: number) => void;
  resume: (run: GameState) => void;
  /** Cierra los intentos a medias sin empezar otro. */
  abandon: () => void;
  /** Hay un intento del acto que esta versión no sabe continuar; solo se borra si el jugador lo pide. */
  blockedAct: () => boolean;
  discardAct: () => void;
  menu: () => void;
  syncStatus: () => string;
}
export interface BaseScreen {
  root: HTMLElement;
  frame: (now: number, elapsed: number) => void;
  key: (key: string, ev: KeyboardEvent) => void;
  /** Vuelve a pintar los textos sin mover al personaje ni cerrar nada. */
  refresh: () => void;
}

export const classOf = (data: SaveData): ClassDef => theme.classes.find(c => c.id === data.profile.cls) ?? theme.classes[0];

export function baseScreen(host: BaseHost): BaseScreen {
  const texts = theme.ui.base;
  const coarse = matchMedia('(pointer: coarse), (max-width: 700px)'), still = matchMedia('(prefers-reduced-motion: reduce)');
  const at: Pos = { ...BASE_START };
  /** A dónde vas andando solo y qué puesto se abre al llegar. */
  let target: Pos | null = null, goal: StationId | null = null;
  let open: BasePanel | null = null, near: StationId | null = null, facing = 1, moving = false;

  const canvas = h('canvas', { width: BASE_W * TILE, height: BASE_H * TILE, className: 'board baseboard' });
  canvas.setAttribute('aria-label', 'Sala de guardia. Muévete con WASD o tocando el suelo, o usa los botones de los puestos.');
  const buffer = makeCanvas(BASE_W * ART, BASE_H * ART);
  const overlay = h('div', { className: 'overlay modal', hidden: true });
  const top = h('header', { className: 'basehead' }), greeting = h('p', { className: 'greeting' }), prompt = h('div', { className: 'baseprompt' });
  const nav = h('nav', { className: 'basenav' }, ...STATIONS.map(s => host.button(texts.stations[s.id].name, () => go(s.id), 'station', texts.stations[s.id].hint)));
  nav.setAttribute('aria-label', 'Puestos');
  const stage = h('div', { className: 'stage' }, canvas);
  const root = h('main', { className: 'base' }, top, greeting, stage, prompt, nav, overlay);

  /** Al llegar: la línea de las 3:00 si vienes de un KERNEL PANIC; si no, la siguiente viñeta sin ver. Se salta con «Vale». */
  function intro() {
    if (!theme.story) return;
    const p = host.data().profile, woke = wakeLine(theme, p), line = woke ?? nextLine(theme, p, 'arrive'), who = line && memberOf(theme, line.who);
    if (!line || !who) return;
    const close = () => { if (woke) markWoke(p); else markSeen(p, line.id); host.persist(); el.remove(); };
    const el = vignette(who, line, close, (label, onclick, cls) => host.button(label, onclick, cls));
    stage.append(el);
  }
  intro();

  function arriveText() {
    const p = host.data().profile, climbing = host.runs().some(r => r.mode === 'campaign');
    return texts.arrive((p.nights ?? 0) + 1, !p.nights ? 'first' : climbing || !p.last ? 'idle' : p.last);
  }
  function paintHead() {
    const data = host.data();
    top.replaceChildren(h('h2', { className: 'dymo' }, texts.title), h('p', { className: 'purse' }, `${theme.ui.shards}: `, h('b', {}, String(data.profile.shards ?? 0))),
      h('p', { className: 'sync' }, host.syncStatus()), host.button('☰ Menú', host.menu), host.muteButton(paintHead));
    greeting.textContent = arriveText();
  }
  function paintPrompt() {
    if (!near) { prompt.replaceChildren(h('p', {}, 'Anda hasta un puesto, o tócalo.')); return; }
    const id = near, b = host.button('', () => use(id), 'primary');
    b.append(h('kbd', {}, 'Enter'), ` ${texts.stations[id].name}: ${texts.stations[id].hint}`);
    prompt.replaceChildren(b);
  }

  function show(panel: BasePanel | null) {
    open = panel; target = goal = null; controls.reset();
    paint(true);
  }
  function paint(fresh = false) {
    overlay.hidden = !open;
    const scroll = fresh ? 0 : overlay.scrollTop;
    overlay.replaceChildren(...(open ? [basePanel(open, {
      data: host.data, runs: host.runs, blockedAct: host.blockedAct, discardAct: () => { host.discardAct(); paint(); }, button: host.button, start: host.start, resume: host.resume,
      abandon: () => { host.abandon(); if (host.data().profile.pending) { rescueDraft.reset(); show('rescue'); } else paint(); paintHead(); },
      open: p => show(p), close: () => { show(null); paintHead(); },
      /** Algo del perfil ha cambiado: se guarda y se repinta. */
      changed: () => { host.persist(); paint(); paintHead(); },
      redraw: () => paint(),
    })] : []));
    overlay.scrollTop = scroll;
  }
  /** Con un rescate sin resolver, el almacén y el servidor lo enseñan primero. */
  function use(id: StationId) {
    const pending = !!host.data().profile.pending && (id === 'stash' || id === 'server');
    if (pending) rescueDraft.reset();
    show(pending ? 'rescue' : id);
  }
  /** Camina hasta un puesto y lo abre al llegar. */
  function go(id: StationId) {
    if (open) return;
    if (near === id) return use(id);
    target = { ...STATIONS.find(s => s.id === id)!.spot }; goal = id;
  }

  let holding: number | null = null;
  const world = (ev: PointerEvent): Pos => {
    const r = canvas.getBoundingClientRect();
    return { x: ((ev.clientX - r.left) / r.width) * BASE_W, y: ((ev.clientY - r.top) / r.height) * BASE_H };
  };
  canvas.addEventListener('pointerdown', ev => {
    if (ev.button !== 0 || open) return;
    ev.preventDefault();
    const p = world(ev), station = stationAt(p.x, p.y);
    if (station) return go(station.id);
    holding = ev.pointerId; target = clampToFloor(p.x, p.y); goal = null;
    canvas.setPointerCapture(ev.pointerId);
  });
  canvas.addEventListener('pointermove', ev => { if (ev.pointerId === holding && !open) { const p = world(ev); target = clampToFloor(p.x, p.y); } });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) canvas.addEventListener(type, () => { holding = null; });
  canvas.addEventListener('contextmenu', ev => ev.preventDefault());

  function step(elapsed: number) {
    moving = false;
    if (open) return;
    const keys = controls.move();
    let { x, y } = keys;
    if (x || y) target = goal = null;
    else if (target) {
      if (Math.hypot(target.x - at.x, target.y - at.y) < ARRIVED) { const arrived = goal; target = goal = null; if (arrived) use(arrived); return; }
      const from = at.x;
      moving = walkTo(at, target, elapsed);
      if (at.x < from - 0.005) facing = -1; else if (at.x > from + 0.005) facing = 1;
      // Si algo le impide llegar, no se queda empujando.
      if (!moving) target = goal = null;
      return;
    }
    if (x < -0.1) facing = -1; else if (x > 0.1) facing = 1;
    moving = walk(at, x, y, elapsed);
  }

  function draw(now: number) {
    const data = host.data(), cls = classOf(data);
    const g = buffer.getContext('2d')!;
    g.imageSmoothingEnabled = false;
    g.drawImage(look.office.room(), 0, 0);
    const alerts: StationId[] = [];
    if (data.profile.pending) alerts.push('stash');
    if (UPGRADE_KINDS.some(k => { const c = upgradeCost(data.profile, k); return c !== null && c <= (data.profile.shards ?? 0); })) alerts.push('upgrades');
    if (host.runs().some(r => r.mode === 'campaign')) alerts.push('server');
    look.office.live(g, now, { stored: stashOf(data.profile).length, alerts });
    if (near) look.office.highlight(g, near, now);
    const x = Math.round(at.x * ART), y = Math.round(at.y * ART);
    g.fillStyle = 'rgba(15,8,6,.4)'; g.beginPath(); g.ellipse(x, y + 6, 6, 2.5, 0, 0, Math.PI * 2); g.fill();
    const img = sprite(cls.sprite, moving ? [1, 0, 2, 0][Math.floor(now / 100) % 4] : 0);
    const bob = moving ? (Math.floor(now / 100) % 2 ? 1 : 0) : Math.sin(now / 450) > 0.5 ? 1 : 0;
    g.save(); g.translate(x, y + 7 - bob); g.scale(facing, 1); g.drawImage(img, -Math.floor(img.width / 2), -img.height); g.restore();

    const c = canvas.getContext('2d')!;
    c.imageSmoothingEnabled = false;
    c.drawImage(buffer, 0, 0, canvas.width, canvas.height);
    // Junto a un puesto, un aviso pequeño sobre el personaje dice cómo usarlo.
    if (near && !open) {
      const text = coarse.matches ? 'Toca abajo' : 'Enter';
      c.font = '700 13px "Pixelify Sans", monospace'; c.textAlign = 'center'; c.textBaseline = 'middle';
      const w = c.measureText(text).width + 10, px = Math.max(w / 2 + 3, Math.min(canvas.width - w / 2 - 3, at.x * TILE));
      const py = Math.max(10, (y - img.height + 1) * (TILE / ART) - (still.matches ? 0 : Math.round(Math.abs(Math.sin(now / 240)) * 3)));
      c.fillStyle = '#170d0b'; c.fillRect(px - w / 2 - 1, py - 10, w + 2, 18);
      c.fillStyle = '#a8ec5a'; c.fillRect(px - w / 2, py - 9, w, 16);
      c.beginPath(); c.moveTo(px - 4, py + 8); c.lineTo(px + 4, py + 8); c.lineTo(px, py + 12); c.fill();
      c.fillStyle = '#1d140c'; c.fillText(text, px, py);
    }
    // Rótulos de los puestos, a la resolución de la pantalla para que se lean.
    c.font = '700 15px "Courier Prime", monospace'; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (const s of STATIONS) {
      const name = texts.stations[s.id].name, w = c.measureText(name).width + 14;
      const cx = Math.max(w / 2 + 4, Math.min(canvas.width - w / 2 - 4, (s.body.x + s.body.w / 2) * TILE));
      const cy = s.id === 'server' ? (s.body.y + s.body.h + 0.28) * TILE : (s.body.y - (s.id === 'desk' ? 0.72 : 0.42)) * TILE;
      c.fillStyle = s.id === near ? '#ffb347' : '#170d0bd9'; c.fillRect(cx - w / 2, cy - 11, w, 21);
      c.fillStyle = s.id === near ? '#2b1d17' : '#fff6e2'; c.fillText(name, cx, cy);
      if (alerts.includes(s.id)) {
        const ay = cy + (s.id === 'server' ? 23 : -23) + Math.sin(now / 220) * 3;
        c.fillStyle = '#170d0b'; c.fillRect(cx - 9, ay - 11, 18, 21); c.fillStyle = '#fbd34a'; c.fillRect(cx - 7, ay - 9, 14, 17);
        c.fillStyle = '#2b1d17'; c.fillText('!', cx, ay);
      }
    }
  }

  paintHead(); paintPrompt();
  if (host.data().profile.pending) { rescueDraft.reset(); show('rescue'); }
  return {
    root,
    refresh: paintHead,
    frame(now, elapsed) {
      step(elapsed);
      const found = nearStation(at)?.id ?? null;
      if (found !== near) { near = found; paintPrompt(); }
      draw(now);
    },
    key(k, ev) {
      if (open) { if (k === 'escape') { show(null); paintHead(); } return; }
      // Con un botón enfocado, Enter y Espacio ya lo pulsan.
      if ((k === 'enter' || k === ' ') && ev.target instanceof HTMLButtonElement) return;
      if ((k === 'enter' || k === ' ' || k === 'e') && near) use(near);
    },
  };
}
