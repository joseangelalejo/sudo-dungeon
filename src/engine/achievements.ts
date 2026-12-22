/**
 * Logros. Puros y deterministas: se calculan solo a partir de lo que ya guarda la partida (`meta` y
 * `profile`), sin relojes ni azar. Lo conseguido se apunta como lista de ids en `profile.achievements`; un
 * guardado sin el campo es un perfil sin logros, y una versión antigua del juego lo conserva sin tocarlo.
 */
import type { Meta, Profile } from './save';

export interface AchievementCtx { meta: Meta; profile: Profile }
export interface AchievementDef {
  /** Estable: es también el nombre del logro en Steamworks. No cambiar una vez publicado. */
  id: string;
  name: string;
  desc: string;
  /** Oculto hasta conseguirlo (la descripción puede destripar la historia). */
  secret?: boolean;
  /** Solo existe si el acto 2 / la historia están compilados. */
  act2?: boolean;
  act3?: boolean;
  act4?: boolean;
  story?: boolean;
  done(c: AchievementCtx): boolean;
}

export const achievedOf = (p: Profile): string[] => {
  const raw: unknown = p.achievements;
  return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string') : [];
};

/** Apunta los logros nuevos que cumple el perfil y devuelve cuáles son. No quita ninguno. */
export function award(defs: AchievementDef[], meta: Meta, profile: Profile): AchievementDef[] {
  const have = new Set(achievedOf(profile));
  const fresh = defs.filter(d => !have.has(d.id) && d.done({ meta, profile }));
  if (fresh.length) profile.achievements = [...achievedOf(profile), ...fresh.map(d => d.id)];
  return fresh;
}
