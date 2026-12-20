/**
 * Tickets: las misiones de la campaña. Sin DOM y deterministas. Las definiciones viven en el tema; aquí solo
 * están las reglas y el estado, que cuelga del perfil en un campo opcional que una versión anterior ignora.
 */
import type { Profile } from './save';
import type { GameState, Theme } from './types';

/** Cuántos tickets se pueden tener aceptados a la vez. */
export const MAX_ACCEPTED = 3;

/** Lo que hay que conseguir: llegar a un piso de un acto, ganarlo, o una cuenta dentro de un solo intento. */
export type Goal =
  | { type: 'deepest'; act: number; floor: number }
  | { type: 'wins'; act: number }
  | { type: 'run'; stat: RunStat; n: number };
export type RunStat = 'kills' | 'stages' | 'chests';
export type TicketKind = 'story' | 'guard' | 'daily';

export interface TicketDef {
  id: string; title: string; kind: TicketKind;
  /** Quién lo pide y de qué va. */
  from: string; text: string; goal: Goal;
  /** Commits que da al resolverse. */
  reward: number;
  /** Frase al resolverlo. */
  done: string;
  /** Ticket que hay que haber resuelto antes. */
  after?: string;
  /** Acto que tiene que estar abierto. */
  act?: number;
}

/** Estado en el perfil. `day` es el ticket del día: cambia en cada bajada y se resuelve una vez por bajada. */
export interface StoryState { accepted: string[]; done: string[]; day?: { night: number; done: boolean }; seen: string[]; wake?: number }

export const storyOf = (p: Profile): StoryState => {
  const raw = (p as { story?: Partial<StoryState> }).story;
  const list = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
  return {
    accepted: list(raw?.accepted), done: list(raw?.done), seen: list(raw?.seen),
    day: raw?.day && Number.isFinite(raw.day.night) ? { night: raw.day.night, done: !!raw.day.done } : undefined,
    wake: Number.isFinite(raw?.wake) ? raw!.wake : undefined,
  };
};
export const keep = (p: Profile, s: StoryState) => { (p as { story?: StoryState }).story = s; };

const tickets = (theme: Theme) => theme.story?.tickets ?? [];
export const ticketOf = (theme: Theme, id: string) => tickets(theme).find(t => t.id === id);
const actOpen = (p: Profile, act?: number) => act === undefined || act === 1 || (p.acts?.[act - 1]?.wins ?? 0) > 0;

/** El ticket del día: uno por bajada al servidor, rotando. */
export function dailyOf(theme: Theme, p: Profile): TicketDef | null {
  const list = tickets(theme).filter(t => t.kind === 'daily');
  return list.length ? list[(p.nights ?? 0) % list.length] : null;
}

/** ¿Ya se puede aceptar? Aún no resuelto ni aceptado, con su requisito cumplido y su acto abierto. */
export function available(theme: Theme, p: Profile): TicketDef[] {
  const s = storyOf(p);
  return tickets(theme).filter(t => t.kind !== 'daily' && !s.done.includes(t.id) && !s.accepted.includes(t.id)
    && (!t.after || s.done.includes(t.after)) && actOpen(p, t.act));
}
export const acceptedOf = (theme: Theme, p: Profile): TicketDef[] => storyOf(p).accepted.map(id => ticketOf(theme, id)).filter((t): t is TicketDef => !!t);
export const doneOf = (theme: Theme, p: Profile): TicketDef[] => storyOf(p).done.map(id => ticketOf(theme, id)).filter((t): t is TicketDef => !!t);

export function accept(theme: Theme, p: Profile, id: string): boolean {
  const s = storyOf(p);
  if (s.accepted.length >= MAX_ACCEPTED || !available(theme, p).some(t => t.id === id)) return false;
  keep(p, { ...s, accepted: [...s.accepted, id] });
  return true;
}
export function drop(p: Profile, id: string): boolean {
  const s = storyOf(p);
  if (!s.accepted.includes(id)) return false;
  keep(p, { ...s, accepted: s.accepted.filter(x => x !== id) });
  return true;
}

/** Lo que lleva el intento de cada cuenta. */
export function runStat(run: GameState | null | undefined, stat: RunStat): number {
  if (!run) return 0;
  return stat === 'kills' ? run.kills : stat === 'stages' ? run.tally?.stages ?? 0 : run.tally?.chests ?? 0;
}

/** Cuánto lleva el ticket, de 0 a su meta. Los de un intento solo cuentan con el intento delante. */
export function progress(t: TicketDef, p: Profile, run?: GameState | null): { have: number; need: number } {
  const g = t.goal;
  if (g.type === 'wins') return { have: Math.min(1, p.acts?.[g.act]?.wins ?? 0), need: 1 };
  if (g.type === 'deepest') return { have: Math.min(g.floor, p.acts?.[g.act]?.deepest ?? 0), need: g.floor };
  return { have: Math.min(g.n, runStat(run, g.stat)), need: g.n };
}

/**
 * Revisa los tickets aceptados (y el del día) y resuelve los cumplidos: da los commits al perfil.
 * Devuelve los que se acaban de resolver. Se puede llamar a menudo.
 */
export function evaluate(theme: Theme, p: Profile, run?: GameState | null): TicketDef[] {
  const s = storyOf(p), out: TicketDef[] = [];
  const met = (t: TicketDef) => { const x = progress(t, p, run); return x.have >= x.need; };
  const pay = (t: TicketDef) => { p.shards = (p.shards ?? 0) + t.reward; out.push(t); };
  for (const t of acceptedOf(theme, p)) {
    if (!met(t)) continue;
    s.accepted = s.accepted.filter(x => x !== t.id); s.done = [...s.done, t.id]; pay(t);
  }
  const day = dailyOf(theme, p), night = p.nights ?? 0;
  if (day && run && run.mode === 'campaign' && !(s.day?.night === night && s.day.done) && met(day)) { s.day = { night, done: true }; pay(day); }
  if (out.length) keep(p, s);
  return out;
}
