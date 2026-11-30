import { AIRPORTS } from '../../shared/airports';
import { errorResponse, jsonResponse } from '../_lib/db';
import type { Env } from '../_lib/db';

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const p = new URL(request.url).searchParams;
  const search = (p.get('search') ?? '').trim().toLowerCase();
  if (search.length > 80 || (p.has('onlyActive') && !['true', 'false'].includes(p.get('onlyActive') ?? ''))) {
    return errorResponse(400, 'invalid_parameter', 'Invalid query parameter');
  }
  try {
    const rows = await env.DB.prepare(`SELECT r.origin, r.destination FROM widebody_routes r
      WHERE EXISTS (SELECT 1 FROM route_flights f WHERE f.route_id = r.id AND f.valid_to >= ?)`)
      .bind(new Date().toISOString().slice(0, 10)).all<{ origin: string; destination: string }>();
    const counts = new Map<string, number>();
    for (const row of rows.results) for (const code of [row.origin, row.destination]) counts.set(code, (counts.get(code) ?? 0) + 1);
    const data = AIRPORTS.map(airport => ({ ...airport, activeRouteCount: counts.get(airport.iata) ?? 0 }))
      .filter(airport => (p.get('onlyActive') !== 'true' || airport.activeRouteCount > 0) &&
        (!search || [airport.iata, airport.name, airport.city, ...airport.aliases].join(' ').toLowerCase().includes(search)));
    return jsonResponse({ data, asOf: new Date().toISOString() });
  } catch { return errorResponse(500, 'database_error', 'Unable to load airports'); }
};
