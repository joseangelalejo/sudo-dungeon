import { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';
import { auth, save, type Query } from '../api/_core';

let q: Query;
beforeAll(async () => { const db = new PGlite(); q = async (t, p = []) => (await db.query(t, p)).rows as any[]; });
const req = (method: string, body?: unknown, token?: string, ip = '1.1.1.1') => new Request('http://x/api', {
  method, body: body ? JSON.stringify(body) : undefined,
  headers: { 'x-forwarded-for': ip, ...(token ? { authorization: `Bearer ${token}` } : {}) },
});
const creds = { username: 'tester', password: 'clave-de-prueba' };

describe('api contra Postgres real (PGlite)', () => {
  it('registro, login, guardado, logout y borrado', async () => {
    const reg = await auth(q, req('POST', { action: 'register', ...creds }));
    expect(reg.status).toBe(201);
    const { token } = await reg.json();
    expect((await auth(q, req('POST', { action: 'register', ...creds }))).status).toBe(409);
    const [row] = await q('SELECT pass_hash FROM users');
    expect(row.pass_hash).not.toContain(creds.password);
    expect((await (await save(q, req('GET', undefined, token))).json()).save).toBeNull();
    const data = { updatedAt: 1, meta: { runs: 1 }, run: null };
    expect((await save(q, req('PUT', { save: data }, token))).status).toBe(200);
    expect((await save(q, req('PUT', { save: { ...data, updatedAt: 2 } }, token))).status).toBe(200);
    expect((await (await save(q, req('GET', undefined, token))).json()).save.updatedAt).toBe(2);
    expect((await save(q, req('PUT', { save: 'x' }, token))).status).toBe(400);
    expect((await save(q, req('GET'))).status).toBe(401);
    await auth(q, req('POST', { action: 'logout' }, token));
    expect((await save(q, req('GET', undefined, token))).status).toBe(401);
    const t2 = (await (await auth(q, req('POST', { action: 'login', ...creds }))).json()).token;
    expect((await save(q, req('DELETE', undefined, t2))).status).toBe(200);
    expect(await q('SELECT * FROM saves')).toHaveLength(0);
  });
  it('un guardado de una versión anterior no borra el intento del acto', async () => {
    const reg = await auth(q, req('POST', { action: 'register', username: 'actos', password: 'clave-de-prueba' }, undefined, '2.2.2.2'));
    const { token } = await reg.json();
    const put = async (data: object) => expect((await save(q, req('PUT', { save: { meta: {}, ...data } }, token))).status).toBe(200);
    const get = async () => (await (await save(q, req('GET', undefined, token))).json()).save;
    // Sin nada que conservar, no se inventa el campo.
    await put({ updatedAt: 1, run: null });
    expect('actRun' in await get()).toBe(false);
    await put({ updatedAt: 2, run: null, actRun: { act: 1, floor: 3 } });
    // Una versión que no conoce el campo guarda sin él: se mantiene.
    await put({ updatedAt: 3, run: { floor: 1 } });
    expect(await get()).toEqual({ meta: {}, updatedAt: 3, run: { floor: 1 }, actRun: { act: 1, floor: 3 } });
    // Quien sí lo conoce puede cerrarlo mandándolo vacío.
    await put({ updatedAt: 4, run: null, actRun: null });
    expect((await get()).actRun).toBeNull();
    await put({ updatedAt: 5, run: null });
    expect((await get()).actRun).toBeUndefined();
  });
  it('valida entradas y frena la fuerza bruta', async () => {
    expect((await auth(q, req('POST', { action: 'register', username: "a'; drop", password: 'xxxxxxxxxx' }))).status).toBe(400);
    expect((await auth(q, req('POST', { action: 'register', username: 'abc', password: 'corta' }))).status).toBe(400);
    let last = 0;
    for (let i = 0; i < 10; i++) last = (await auth(q, req('POST', { action: 'login', username: 'nadie', password: 'incorrecta1' }, undefined, '9.9.9.9'))).status;
    expect(last).toBe(429);
  });
});
