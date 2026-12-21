import { emptySave, loadSave, type Loaded, type SaveData } from '../engine/save';
import { theme } from '../themes/active';
import { ACT_ENABLED, DESKTOP } from './flags';
import { rawGet, rawSet, steamUnlock } from './desktop-bridge';
import { achievedOf, award, type AchievementDef } from '../engine/achievements';
export interface Session { token: string; username: string }

const API = (import.meta.env.VITE_API_BASE ?? '') + '/api';
function read<T>(key: string): T | null { try { return JSON.parse(rawGet(key) ?? 'null'); } catch { return null; } }
function write(key: string, value: unknown) {
  try { rawSet(key, value === null ? null : JSON.stringify(value)); } catch { /* sin almacenamiento */ }
}
export let session: Session | null = read<Session>('sd-session');
export let data: SaveData = emptySave();
/** El guardado es de una versión más nueva: se juega, pero no se escribe nada encima. */
export let locked = false;
export const LOCKED_MESSAGE = 'Tu partida es de una versión más nueva del juego. Actualízalo: aquí no se guardará nada.';
export let syncStatus = '';
let listener = () => {};
export const onSync = (fn: () => void) => { listener = fn; };
const status = (s: string) => { syncStatus = s; listener(); };
const localKey = () => `sd-save:${session?.username ?? '~guest'}`;

class ApiError extends Error { constructor(message: string, public status: number) { super(message); } }
async function api(path: string, method: string, body?: unknown, keepalive = false): Promise<any> {
  const res = await fetch(`${API}/${path}`, {
    method, keepalive, body: body ? JSON.stringify(body) : undefined,
    headers: { 'Content-Type': 'application/json', ...(session ? { Authorization: `Bearer ${session.token}` } : {}) },
  });
  const out = await res.json().catch(() => null);
  if (!res.ok || !out) throw new ApiError(out?.error ?? 'No se puede conectar con el servidor.', res.status);
  return out;
}
/** Antes de convertir un guardado antiguo se conserva una copia del original en el navegador. */
function adopt(raw: unknown): Loaded {
  const loaded = loadSave(raw, theme);
  const backup = `sd-backup:${session?.username ?? '~guest'}`;
  if (raw && (loaded.converted || loaded.dropped) && read(backup) === null) write(backup, raw);
  data = loaded.save; locked = loaded.newer;
  return loaded;
}
function expire(e: unknown) {
  if (e instanceof ApiError && e.status === 401) { session = null; write('sd-session', null); adopt(read(localKey())); }
}

let timer: number | undefined, queue: Promise<unknown> = Promise.resolve();
/** Envía en serie para que una petición antigua no pise a otra nueva. */
export function flush(keepalive = false) {
  window.clearTimeout(timer); timer = undefined;
  if (!session || locked) return queue;
  const token = session.token;
  const send = () => {
    if (session?.token !== token) return Promise.resolve();
    return api('save', 'PUT', { save: data }, keepalive).then(() => status('Guardado en la nube'))
      .catch(e => { expire(e); status(`Sin sincronizar: ${(e as Error).message}`); });
  };
  queue = keepalive ? send() : queue.then(send);
  return queue;
}
let onAchieved: (defs: AchievementDef[]) => void = () => {};
export const onAchievement = (fn: (defs: AchievementDef[]) => void) => { onAchieved = fn; };
/** Apunta los logros nuevos, los avisa en pantalla y se los pasa a Steam. */
function grant() {
  const fresh = award(theme.achievements ?? [], data.meta, data.profile);
  for (const d of fresh) steamUnlock(d.id);
  if (fresh.length) onAchieved(fresh);
}
export function persist(now = false) {
  if (locked) return status(LOCKED_MESSAGE);
  grant();
  data.updatedAt = Date.now();
  write(localKey(), data);
  if (!session) return status(DESKTOP ? 'Guardado en este equipo' : 'Guardado en este navegador');
  if (now) void flush();
  else timer ??= window.setTimeout(() => void flush(), 4000);
}
export const hasPending = () => timer !== undefined;

export async function load() {
  adopt(read(localKey()));
  if (locked) status(LOCKED_MESSAGE);
  else { for (const id of achievedOf(data.profile)) steamUnlock(id); }
  if (!session) return;
  try {
    const { save } = await api('save', 'GET');
    if (save && save.updatedAt >= data.updatedAt) { adopt(save); if (!locked) write(localKey(), data); }
    else {
      // Si en este navegador se jugó con una versión anterior, su copia no sabe del intento del acto que
      // hay en la nube. Se recupera antes de subir la local.
      if (ACT_ENABLED && save && 'actRun' in save && !('actRun' in data) && !locked) { data.actRun = save.actRun; write(localKey(), data); }
      if (data.updatedAt) await flush();
    }
    status(locked ? LOCKED_MESSAGE : 'Sincronizado');
  } catch (e) { expire(e); status((e as Error).message); }
}
export async function signIn(action: 'login' | 'register', username: string, password: string) {
  const guest = read<SaveData>('sd-save:~guest');
  const out = await api('auth', 'POST', { action, username, password });
  session = { token: out.token, username: out.username };
  write('sd-session', session);
  // Una cuenta recién creada hereda el progreso de invitado.
  if (action === 'register' && guest) { write(localKey(), guest); write('sd-save:~guest', null); }
  await load();
}
export async function signOut() {
  await flush();
  await api('auth', 'POST', { action: 'logout' }).catch(() => {});
  write(localKey(), null); session = null; write('sd-session', null);
  await load(); status('');
}
export async function deleteAccount() {
  window.clearTimeout(timer); timer = undefined;
  await queue;
  await api('save', 'DELETE');
  write(localKey(), null); session = null; write('sd-session', null);
  await load(); status('Cuenta borrada');
}
