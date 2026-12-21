import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

/** Consulta parametrizada ($1, $2…). Se inyecta para poder testear sin Neon. */
export type Query = (text: string, params?: unknown[]) => Promise<any[]>;

const SESSION_DAYS = 30, MAX_BODY = 100_000, WINDOW_MIN = 15;
const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (id SERIAL PRIMARY KEY, username TEXT NOT NULL UNIQUE, pass_hash TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`,
  `CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at TIMESTAMPTZ NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS saves (user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, data TEXT NOT NULL, updated_at TIMESTAMPTZ NOT NULL DEFAULT now())`,
  `CREATE TABLE IF NOT EXISTS attempts (key TEXT NOT NULL, at TIMESTAMPTZ NOT NULL DEFAULT now())`,
  `CREATE INDEX IF NOT EXISTS attempts_key_at ON attempts (key, at)`,
];
const ready = new WeakMap<Query, Promise<void>>();
function migrate(q: Query) {
  let p = ready.get(q);
  if (!p) {
    p = (async () => { for (const s of SCHEMA) await q(s); })();
    ready.set(q, p);
    p.catch(() => ready.delete(q));
  }
  return p;
}

const CORS = {
  // Sin cookies (token Bearer), así la build de itch.io puede usar la misma API.
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
export const preflight = () => new Response(null, { status: 204, headers: CORS });
const sha256 = (v: string) => createHash('sha256').update(v).digest('hex');

const derive = (password: string, salt: Buffer) => new Promise<Buffer>((ok, ko) =>
  scrypt(password, salt, 64, (e, k) => (e ? ko(e) : ok(k))));
export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  return `${salt.toString('hex')}:${(await derive(password, salt)).toString('hex')}`;
}
export async function verifyPassword(password: string, stored: string) {
  const [salt, hash] = stored.split(':');
  return timingSafeEqual(await derive(password, Buffer.from(salt, 'hex')), Buffer.from(hash, 'hex'));
}

async function readJson(req: Request): Promise<any> {
  const text = await req.text();
  if (text.length > MAX_BODY) return null;
  try { return JSON.parse(text); } catch { return null; }
}

async function limited(q: Query, key: string, max: number) {
  await q(`DELETE FROM attempts WHERE at < now() - interval '1 day'`);
  const [r] = await q(`SELECT count(*)::int AS n FROM attempts WHERE key = $1 AND at > now() - ($2::int * interval '1 minute')`, [key, WINDOW_MIN]);
  return r.n >= max;
}
const record = (q: Query, key: string) => q(`INSERT INTO attempts (key) VALUES ($1)`, [key]);

async function createSession(q: Query, userId: number) {
  const token = randomBytes(32).toString('hex');
  await q(`DELETE FROM sessions WHERE expires_at < now()`);
  await q(`INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, now() + ($3::int * interval '1 day'))`, [sha256(token), userId, SESSION_DAYS]);
  return token;
}
const bearer = (req: Request) => req.headers.get('authorization')?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
async function currentUser(q: Query, req: Request): Promise<{ id: number; username: string } | null> {
  const t = bearer(req);
  if (!t) return null;
  const [u] = await q(`SELECT u.id, u.username FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = $1 AND s.expires_at > now()`, [sha256(t)]);
  return u ?? null;
}

export async function auth(q: Query, req: Request): Promise<Response> {
  await migrate(q);
  const body = await readJson(req);
  const action = body?.action;
  if (action === 'logout') {
    const t = bearer(req);
    if (t) await q(`DELETE FROM sessions WHERE token_hash = $1`, [sha256(t)]);
    return json({ ok: true });
  }
  if (action !== 'login' && action !== 'register') return json({ error: 'Petición no válida.' }, 400);
  const username = typeof body.username === 'string' ? body.username.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  if (!/^[a-z0-9_-]{3,20}$/.test(username)) return json({ error: 'Usuario: 3-20 caracteres (letras, números, _ o -).' }, 400);
  if (password.length < 8 || password.length > 128) return json({ error: 'La contraseña debe tener entre 8 y 128 caracteres.' }, 400);
  // En Vercel esta cabecera la fija la plataforma.
  const ip = sha256(req.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? 'local');

  if (action === 'register') {
    if (await limited(q, `reg:${ip}`, 5)) return json({ error: 'Demasiados registros. Prueba más tarde.' }, 429);
    await record(q, `reg:${ip}`);
    const [u] = await q(`INSERT INTO users (username, pass_hash) VALUES ($1, $2) ON CONFLICT (username) DO NOTHING RETURNING id`, [username, await hashPassword(password)]);
    if (!u) return json({ error: 'Ese usuario ya existe.' }, 409);
    return json({ token: await createSession(q, u.id), username }, 201);
  }
  const key = `login:${ip}:${username}`;
  if (await limited(q, key, 8)) return json({ error: 'Demasiados intentos. Espera 15 minutos.' }, 429);
  const [u] = await q(`SELECT id, pass_hash FROM users WHERE username = $1`, [username]);
  if (!u || !(await verifyPassword(password, u.pass_hash))) {
    await record(q, key);
    return json({ error: 'Usuario o contraseña incorrectos.' }, 401);
  }
  return json({ token: await createSession(q, u.id), username });
}

export async function save(q: Query, req: Request): Promise<Response> {
  await migrate(q);
  const user = await currentUser(q, req);
  if (!user) return json({ error: 'Sesión caducada. Vuelve a entrar.' }, 401);
  if (req.method === 'GET') {
    const [row] = await q(`SELECT data FROM saves WHERE user_id = $1`, [user.id]);
    return json({ save: row ? JSON.parse(row.data) : null });
  }
  if (req.method === 'DELETE') {
    await q(`DELETE FROM users WHERE id = $1`, [user.id]);
    return json({ ok: true });
  }
  const body = await readJson(req);
  const s = body?.save;
  if (!s || typeof s !== 'object' || typeof s.updatedAt !== 'number' || typeof s.meta !== 'object') return json({ error: 'Partida no válida.' }, 400);
  // El intento de un acto va en `actRun`. Una pestaña con una versión anterior puede enviar un guardado
  // que no lo trae porque nunca lo conoció: en ese caso se conserva el que había. `null` sí lo borra.
  // Lo mismo vale para `waveRun`, el intento de Guardia 24/7.
  for (const slot of ['actRun', 'waveRun'] as const) {
    if (slot in s) continue;
    const [row] = await q(`SELECT data FROM saves WHERE user_id = $1`, [user.id]);
    const kept = row ? JSON.parse(row.data)?.[slot] : undefined;
    if (kept) s[slot] = kept;
  }
  await q(`INSERT INTO saves (user_id, data) VALUES ($1, $2) ON CONFLICT (user_id) DO UPDATE SET data = $2, updated_at = now()`, [user.id, JSON.stringify(s)]);
  return json({ ok: true });
}
