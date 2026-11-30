import { runIngestion, startIngestion } from '../../shared/ingest';

interface Env { DB: D1Database; CACHE?: KVNamespace; SYNC_TOKEN?: string }

function error(status: number, code: string, message: string, headers?: Record<string, string>) {
  return Response.json({ error: { code, message } }, { status, headers: { 'Cache-Control': 'no-store', ...headers } });
}

async function authorized(request: Request, token: string) {
  const encoder = new TextEncoder();
  const digest = (value: string) => crypto.subtle.digest('SHA-256', encoder.encode(value));
  const [actual, expected] = await Promise.all([digest(request.headers.get('Authorization') ?? ''), digest(`Bearer ${token}`)]);
  return crypto.subtle.timingSafeEqual(actual, expected);
}

export default {
  scheduled(_event, env, ctx) {
    ctx.waitUntil(runIngestion(env.DB, env.CACHE, { triggerKind: 'cron', maxMainPages: 2, maxTagPages: 1 }));
  },
  async fetch(request, env, ctx) {
    if (new URL(request.url).pathname !== '/api/admin/sync') return error(404, 'not_found', 'Not found');
    if (request.method !== 'POST') return error(405, 'method_not_allowed', 'POST required', { Allow: 'POST' });
    if (!env.SYNC_TOKEN?.trim()) return error(503, 'unavailable', 'Sync is not configured');
    if (!await authorized(request, env.SYNC_TOKEN)) return error(401, 'unauthorized', 'Invalid bearer token', { 'WWW-Authenticate': 'Bearer' });
    try {
      const { completion } = await startIngestion(env.DB, env.CACHE, { triggerKind: 'manual', maxMainPages: 1, maxTagPages: 0 });
      if (!completion) return error(409, 'sync_busy', 'Sync already running');
      ctx.waitUntil(completion);
      return Response.json({ ok: true, status: 'accepted' }, { status: 202, headers: { 'Cache-Control': 'no-store' } });
    } catch {
      return error(503, 'unavailable', 'Could not start sync');
    }
  },
} satisfies ExportedHandler<Env>;
