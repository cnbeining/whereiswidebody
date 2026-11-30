import { errorResponse, jsonResponse } from '../_lib/db';
import type { Env } from '../_lib/db';

interface ArticleRow {
  id: string; title: string; canonical_url: string; source: string; published_at: string; revised_at: string;
  parse_status: string; airline_tag: string | null; season: string | null; matched_route_count: number;
}
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const p = new URL(request.url).searchParams;
  const limit = p.has('limit') ? Number(p.get('limit')) : 30;
  if (!Number.isInteger(limit) || limit < 1 || (p.has('onlyMatched') && !['true', 'false'].includes(p.get('onlyMatched') ?? ''))) {
    return errorResponse(400, 'invalid_parameter', 'Invalid query parameter');
  }
  try {
    const rows = await env.DB.prepare(`SELECT a.id, a.title, a.canonical_url, a.source, a.published_at, a.revised_at,
      a.parse_status, a.airline_tag, a.season, COUNT(DISTINCT f.route_id) AS matched_route_count
      FROM articles a LEFT JOIN route_flights f ON f.article_id = a.id
      WHERE a.parse_status = 'parsed' GROUP BY a.id
      HAVING (? = 0 OR COUNT(DISTINCT f.route_id) > 0) ORDER BY a.published_at DESC, a.id LIMIT ?`)
      .bind(p.get('onlyMatched') === 'true' ? 1 : 0, Math.min(limit, 100)).all<ArticleRow>();
    const data = rows.results.map(a => ({ id: a.id, title: a.title, canonicalUrl: a.canonical_url, source: a.source,
      publishedAt: a.published_at, revisedAt: a.revised_at, parseStatus: a.parse_status, airlineTag: a.airline_tag,
      season: a.season, matchedRouteCount: a.matched_route_count }));
    return jsonResponse({ data, nextCursor: null, asOf: new Date().toISOString() });
  } catch { return errorResponse(500, 'database_error', 'Unable to load articles'); }
};
