import type { GameState } from '../engine/types';
export interface Meta { runs: number; wins: number; kills: number; bestFloor: number }
export interface SaveData { updatedAt: number; meta: Meta; run: GameState | null }
export interface Session { token: string; username: string }

const API = (import.meta.env.VITE_API_BASE ?? '') + '/api';
const emptySave = (): SaveData => ({ updatedAt: 0, meta: { runs: 0, wins: 0, kills: 0, bestFloor: 0 }, run: null });
function read<T>(key: string): T | null { try { return JSON.parse(localStorage.getItem(key) ?? 'null'); } catch { return null; } }
function write(key: string, value: unknown) {
  try { value === null ? localStorage.removeItem(key) : localStorage.setItem(key, JSON.stringify(value)); } catch { /* sin almacenamiento */ }
}
export let session: Session | null = read<Session>('sd-session');
export let data: SaveData = emptySave();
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
function expire(e: unknown) {
  if (e instanceof ApiError && e.status === 401) { session = null; write('sd-session', null); data = read<SaveData>(localKey()) ?? emptySave(); }
}

let timer: number | undefined, queue: Promise<unknown> = Promise.resolve();
/** Envía en serie para que una petición antigua no pise a otra nueva. */
export function flush(keepalive = false) {
  window.clearTimeout(timer); timer = undefined;
  if (!session) return queue;
  const token = session.token;
  const send = () => {
    if (session?.token !== token) return Promise.resolve();
    return api('save', 'PUT', { save: data }, keepalive).then(() => status('Guardado en la nube'))
      .catch(e => { expire(e); status(`Sin sincronizar: ${(e as Error).message}`); });
  };
  queue = keepalive ? send() : queue.then(send);
  return queue;
}
export function persist(now = false) {
  data.updatedAt = Date.now();
  write(localKey(), data);
  if (!session) return status('Guardado en este navegador');
  if (now) void flush();
  else timer ??= window.setTimeout(() => void flush(), 4000);
}
export const hasPending = () => timer !== undefined;

export async function load() {
  data = read<SaveData>(localKey()) ?? emptySave();
  if (!session) return;
  try {
    const { save } = await api('save', 'GET');
    if (save && save.updatedAt >= data.updatedAt) { data = save; write(localKey(), data); }
    else if (data.updatedAt) await flush();
    status('Sincronizado');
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
