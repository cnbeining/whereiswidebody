import { errorResponse, jsonResponse } from '../_lib/db';
import type { Env } from '../_lib/db';

export const onRequest: PagesFunction<Env> = async ({ request, next }) => {
  if (request.method !== 'POST') return new Response(null, { status: 405, headers: { Allow: 'POST', 'Cache-Control': 'no-store' } });
  return next();
};

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const authorization = request.headers.get('Authorization');
  if (!authorization) return errorResponse(401, 'unauthorized', 'Bearer token required');
  if (!env.INGEST) return errorResponse(503, 'not_configured', 'Ingest service is not configured');
  const headers = new Headers({ Authorization: authorization });
  try {
    const response = await env.INGEST.fetch('https://ingest.internal/api/admin/sync', { method: 'POST', headers });
    return jsonResponse(await response.json(), response.status, 'no-store');
  } catch { return errorResponse(503, 'ingest_unavailable', 'Unable to reach ingest service'); }
};
