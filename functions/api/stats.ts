import { errorResponse, jsonResponse } from '../_lib/db';
import type { Env } from '../_lib/db';

export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  const today = new Date().toISOString().slice(0, 10);
  try {
    const [counts, airlines, families, latest, success] = await Promise.all([
      env.DB.prepare(`SELECT (SELECT COUNT(DISTINCT route_id) FROM route_flights WHERE valid_to >= ?) AS activeRoutes,
        (SELECT COUNT(*) FROM widebody_routes) AS totalRoutes,
        (SELECT COUNT(*) FROM route_flights WHERE valid_to >= ?) AS activeFlights,
        (SELECT COUNT(*) FROM articles a WHERE a.parse_status = 'parsed' OR EXISTS
          (SELECT 1 FROM json_each(a.claims_json) c WHERE json_extract(c.value, '$.isWidebody') = 1)) AS parsedArticles,
        (SELECT COUNT(*) FROM articles) AS totalArticles`).bind(today, today)
        .first<{ activeRoutes: number; totalRoutes: number; activeFlights: number; parsedArticles: number; totalArticles: number }>(),
      env.DB.prepare(`SELECT r.airline_code AS code, r.airline_name AS name, COUNT(DISTINCT r.id) AS routeCount
        FROM widebody_routes r JOIN route_flights f ON f.route_id = r.id WHERE f.valid_to >= ?
        GROUP BY r.airline_code, r.airline_name ORDER BY r.airline_name`).bind(today).all<{ code: string; name: string; routeCount: number }>(),
      env.DB.prepare(`SELECT f.aircraft_family AS family, COUNT(DISTINCT f.route_id) AS routeCount
        FROM route_flights f WHERE f.valid_to >= ? GROUP BY f.aircraft_family ORDER BY f.aircraft_family`)
        .bind(today).all<{ family: string; routeCount: number }>(),
      env.DB.prepare('SELECT started_at, status FROM sync_runs ORDER BY started_at DESC LIMIT 1')
        .first<{ started_at: string; status: string }>(),
      env.DB.prepare("SELECT finished_at, articles_parsed FROM sync_runs WHERE status = 'success' ORDER BY finished_at DESC LIMIT 1")
        .first<{ finished_at: string | null; articles_parsed: number }>(),
    ]);
    if (!counts) throw new Error('Missing counts');
    return jsonResponse({ data: { ...counts, airlines: airlines.results, aircraftFamilies: families.results,
      latestAttemptAt: latest?.started_at ?? null, latestStatus: latest?.status ?? null,
      lastSuccessfulSyncAt: success?.finished_at ?? null, lastSuccessfulArticlesProcessed: success?.articles_parsed ?? 0 },
      asOf: new Date().toISOString() });
  } catch { return errorResponse(500, 'database_error', 'Unable to load statistics'); }
};
