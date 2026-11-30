import { jsonResponse } from '../_lib/db';
import type { Env } from '../_lib/db';

export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  try {
    await env.DB.prepare('SELECT 1').first();
    const run = await env.DB.prepare("SELECT finished_at FROM sync_runs WHERE status = 'success' ORDER BY finished_at DESC LIMIT 1")
      .first<{ finished_at: string | null }>();
    const lastSuccessfulSyncAt = run?.finished_at ?? null;
    const age = lastSuccessfulSyncAt ? Date.now() - Date.parse(lastSuccessfulSyncAt) : Infinity;
    return jsonResponse({ status: Number.isFinite(age) && age <= 12 * 60 * 60 * 1000 ? 'ok' : 'stale',
      db: 'ok', lastSuccessfulSyncAt, asOf: new Date().toISOString() }, 200, 'no-store');
  } catch { return jsonResponse({ status: 'unavailable', db: 'error' }, 503, 'no-store'); }
};
