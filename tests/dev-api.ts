/** Servidor local para probar la build con la API real sobre Postgres en memoria: npm run local */
import { PGlite } from '@electric-sql/pglite';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { auth, preflight, save, type Query } from '../api/_core';

const port = Number(process.env.PORT) || 4173;
const db = new PGlite();
const q: Query = async (t, p = []) => (await db.query(t, p)).rows as any[];
const types: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
createServer(async (req, res) => {
  const url = new URL(req.url!, 'http://localhost');
  if (url.pathname.startsWith('/api/')) {
    const chunks: Buffer[] = []; for await (const c of req) chunks.push(c);
    const body = Buffer.concat(chunks);
    const r = new Request(url, { method: req.method, headers: req.headers as Record<string, string>, body: body.length ? body : undefined });
    const out = r.method === 'OPTIONS' ? preflight() : await (url.pathname === '/api/auth' ? auth : save)(q, r);
    res.writeHead(out.status, Object.fromEntries(out.headers)); res.end(await out.text()); return;
  }
  try {
    const file = join('dist', normalize(url.pathname === '/' ? '/index.html' : url.pathname));
    const content = await readFile(file);
    res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream' }); res.end(content);
  } catch { res.writeHead(404); res.end(); }
}).listen(port, () => console.log(`http://localhost:${port}`));
