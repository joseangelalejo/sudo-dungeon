import { neon } from '@neondatabase/serverless';
import type { Query } from './_core.js';

let query: Query | null = null;
export async function withDb(req: Request, fn: (q: Query, r: Request) => Promise<Response>): Promise<Response> {
  const fail = (status: number, error: string) =>
    new Response(JSON.stringify({ error }), { status, headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' } });
  const url = process.env.DATABASE_URL ?? process.env.POSTGRES_URL;
  if (!url) return fail(503, 'Las cuentas todavía no están activadas.');
  if (!query) { const sql = neon(url); query = (text, params = []) => sql.query(text, params) as Promise<any[]>; }
  try { return await fn(query, req); }
  catch (e) { console.error(e); return fail(500, 'Error del servidor.'); }
}
