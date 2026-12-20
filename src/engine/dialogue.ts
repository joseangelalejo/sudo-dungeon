/**
 * Diálogos de la historia: quién habla, cuándo y qué dice. Sin DOM y deterministas.
 * Las líneas viven en el tema; el estado (qué se ha visto) cuelga de `profile.story`, que una versión anterior ignora.
 */
import { keep, storyOf } from './story';
import type { Profile } from './save';
import type { Theme } from './types';

/** Un personaje. `portrait` es el nombre del sprite del retrato. */
export interface Member { id: string; name: string; role: string; portrait: string }

/**
 * Cuándo sale una línea:
 * - `arrive`: viñeta al entrar en la base (una vez cada una).
 * - `floor`: chat de guardia al entrar en un piso de un acto (una vez cada una).
 * - `wake`: la línea de las 3:00 tras un KERNEL PANIC; rotan, una por muerte.
 */
export type When = 'arrive' | 'floor' | 'wake';
export interface LineDef {
  id: string; who: string; text: string; on: When;
  /** Acto y piso exactos (para `floor`). */
  act?: number; floor?: number;
  /** Ticket que tiene que estar resuelto. */
  after?: string;
  /** Acto que tiene que estar abierto (ganado el anterior). */
  open?: number;
  /** Bajadas mínimas hechas. */
  nights?: number;
}
export interface Ctx { act?: number; floor?: number }

const lines = (theme: Theme) => theme.story?.lines ?? [];
export const memberOf = (theme: Theme, id: string): Member | undefined => theme.story?.cast[id];

export const memberByName = (theme: Theme, name: string): Member | undefined => Object.values(theme.story?.cast ?? {}).find(m => m.name === name);

const fits = (theme: Theme, p: Profile, l: LineDef, ctx: Ctx) => {
  const s = storyOf(p);
  return (l.act === undefined || l.act === ctx.act) && (l.floor === undefined || l.floor === ctx.floor)
    && (!l.after || s.done.includes(l.after)) && (!l.open || l.open === 1 || (p.acts?.[l.open - 1]?.wins ?? 0) > 0)
    && (l.nights === undefined || (p.nights ?? 0) >= l.nights) && !!memberOf(theme, l.who);
};

/** La siguiente línea sin ver para ese momento, o null. Las de despertar no usan esto: ver `wakeLine`. */
export function nextLine(theme: Theme, p: Profile, on: 'arrive' | 'floor', ctx: Ctx = {}): LineDef | null {
  const seen = storyOf(p).seen;
  return lines(theme).find(l => l.on === on && !seen.includes(l.id) && fits(theme, p, l, ctx)) ?? null;
}
export function markSeen(p: Profile, id: string) {
  const s = storyOf(p);
  if (!s.seen.includes(id)) keep(p, { ...s, seen: [...s.seen, id] });
}

/**
 * La línea de las 3:00: solo si el último intento acabó en KERNEL PANIC y esta bajada no la ha oído ya.
 * Rotan por número de bajada, así que cada muerte suena distinta.
 */
export function wakeLine(theme: Theme, p: Profile): LineDef | null {
  const s = storyOf(p), night = p.nights ?? 0;
  if (p.last !== 'dead' || s.wake === night) return null;
  const pool = lines(theme).filter(l => l.on === 'wake' && fits(theme, p, l, {}));
  return pool.length ? pool[night % pool.length] : null;
}
export function markWoke(p: Profile) { const s = storyOf(p); keep(p, { ...s, wake: p.nights ?? 0 }); }
