import type { D1Database, D1PreparedStatement, KVNamespace } from '@cloudflare/workers-types';
import { parseAeroRoutesArticle, PARSER_VERSION, reconcileClaims } from './parser';
import { CARRIER_TAGS, fetchArticleJson, fetchCollectionPage, fetchRssFeed, searchAeroRoutes } from './sources/aeroroutes';
import type { RawAeroRoutesArticle } from './sources/aeroroutes';
import type { ArticleRecord, RouteFlightDTO, RouteSummaryDTO, SyncRunResult } from './types';

type Options = {
  triggerKind: 'cron' | 'manual' | 'backfill'; maxTagPages?: number; maxMainPages?: number;
  includeSearch?: boolean; carrierTags?: string[]; sinceDate?: string;
};
type Row = Record<string, string | number | null>;
const sourceUrl = 'https://www.aeroroutes.com/';
const rotationLane = 'aeroroutes:carrier-rotation';
const leaseMs = 10 * 60_000;

// SQL-ready records shared with the offline seed writer. Keep unknown seat flags NULL.
export function articleRow(a: ArticleRecord) {
  return { id: a.id, canonical_url: a.canonicalUrl, source: a.source, title: a.title, airline_tag: a.airlineTag,
    published_at: a.publishedAt, revised_at: a.revisedAt, fetched_at: a.fetchedAt, body_hash: a.bodyHash,
    parser_version: a.parserVersion, parse_status: a.parseStatus, season: a.season, claims_json: JSON.stringify(a.claims) };
}

export function routeRow(r: Omit<RouteSummaryDTO, 'flight' | 'nextDeparture'>) {
  return { id: r.id, airline_code: r.airlineCode, airline_name: r.airlineName, origin: r.origin,
    destination: r.destination, distance_km: r.distanceKm, origin_region: r.originRegion,
    destination_region: r.destinationRegion, is_fifth_freedom: Number(r.isFifthFreedom), updated_at: r.updatedAt };
}

export function flightRow(f: RouteFlightDTO) {
  return { id: f.id, route_id: f.routeId, article_id: f.articleId, flight_no: f.flightNo,
    departure_time: f.departureTime, arrival_time: f.arrivalTime, arrival_day_offset: f.arrivalDayOffset,
    valid_from: f.validFrom, valid_to: f.validTo, date_precision: f.datePrecision, day_mask: f.dayMask,
    frequency_text: f.frequencyText, aircraft_code: f.aircraftCode, aircraft_name: f.aircraftName,
    aircraft_family: f.aircraftFamily, cabin_profile_id: f.cabinProfileId, cabin_tier: f.cabinTier,
    cabin_rating: f.cabinRating, is_lie_flat: f.isLieFlat === null ? null : Number(f.isLieFlat),
    has_suite_door: f.hasSuiteDoor === null ? null : Number(f.hasSuiteDoor), confidence: f.confidence,
    evidence: f.evidence, article_published_at: f.articlePublishedAt };
}

function readArticle(a: ReturnType<typeof articleRow>): ArticleRecord {
  return { id: a.id, canonicalUrl: a.canonical_url, source: a.source, title: a.title, airlineTag: a.airline_tag,
    publishedAt: a.published_at, revisedAt: a.revised_at, fetchedAt: a.fetched_at, bodyHash: a.body_hash,
    parserVersion: a.parser_version, parseStatus: a.parse_status, season: a.season, claims: JSON.parse(a.claims_json) };
}

async function sha256(text: string) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('');
}

async function changedArticle(raw: RawAeroRoutesArticle, fetchedAt: string, old?: ArticleRecord) {
  if (old && old.revisedAt > raw.revisedAt) return null;
  const bodyHash = await sha256(raw.htmlBody);
  const airlineTag = CARRIER_TAGS.find(tag => raw.tags.includes(tag)) ?? null;
  if (old && old.bodyHash === bodyHash && old.parserVersion === PARSER_VERSION && old.title === raw.title &&
      old.revisedAt === raw.revisedAt && old.publishedAt === raw.publishedAt && old.airlineTag === airlineTag) return null;
  const claims = parseAeroRoutesArticle(raw);
  return { id: old?.id ?? await sha256(raw.url), canonicalUrl: raw.url, source: raw.source, title: raw.title,
    airlineTag, publishedAt: raw.publishedAt, revisedAt: raw.revisedAt, fetchedAt, bodyHash,
    parserVersion: PARSER_VERSION, parseStatus: claims.length ? 'parsed' : 'irrelevant',
    season: raw.title.match(/\b(?:NS|NW)\d{2}\b/i)?.[0].toUpperCase() ?? null, claims } satisfies ArticleRecord;
}

async function acquireLease(db: D1Database, triggerKind: Options['triggerKind']) {
  const now = new Date(), startedAt = now.toISOString(), id = crypto.randomUUID();
  const leaseUntil = new Date(now.getTime() + leaseMs).toISOString();
  const [, , current] = await db.batch([
    db.prepare(`UPDATE sync_runs SET status='failed', finished_at=?, summary_json='{"error":"lease expired"}'
      WHERE status='running' AND lease_until<=?`).bind(startedAt, startedAt),
    db.prepare(`INSERT INTO sync_runs(id,trigger_kind,started_at,lease_until,status) VALUES(?,?,?,?,'running')
      ON CONFLICT(status) WHERE status='running' DO NOTHING`).bind(id, triggerKind, startedAt, leaseUntil),
    db.prepare(`SELECT id, trigger_kind AS triggerKind, started_at AS startedAt, lease_until AS leaseUntil
      FROM sync_runs WHERE status='running'`),
  ]);
  const owner = current.results[0] as Pick<SyncRunResult, 'id' | 'triggerKind' | 'startedAt' | 'leaseUntil'>;
  const run: SyncRunResult = { ...owner, finishedAt: null, status: 'running', articlesFetched: 0,
    articlesParsed: 0, routesActive: 0, summary: {} };
  return { run, acquired: owner.id === id };
}

async function collection(tag: string | null, pages: number) {
  const first = new URL(sourceUrl);
  first.searchParams.set('format', 'json');
  if (tag !== null) first.searchParams.set('tag', tag);
  const seen = new Set<string>(), articles: RawAeroRoutesArticle[] = [];
  let url: string | null = first.href;
  while (url && seen.size < pages && !seen.has(url)) {
    seen.add(url);
    const page: Awaited<ReturnType<typeof fetchCollectionPage>> = await fetchCollectionPage(url);
    articles.push(...page.articles);
    url = page.nextPageUrl;
  }
  return articles;
}

function pageLimit(value: number, max: number) {
  if (!Number.isSafeInteger(value) || value < 0) throw new Error('Invalid page count');
  return Math.min(value, max);
}

async function discover(db: D1Database, options: Options) {
  const since = options.sinceDate === undefined ? -Infinity : Date.parse(options.sinceDate);
  if (Number.isNaN(since)) throw new Error('Invalid sinceDate');
  const main = pageLimit(options.maxMainPages ?? 2, 3), tags = pageLimit(options.maxTagPages ?? 1, 3);
  const lanes = new Map<string, Promise<RawAeroRoutesArticle[]>>();
  let carriers = [...new Set(options.carrierTags ?? CARRIER_TAGS)], nextOffset: number | null = null;
  if (tags && !options.carrierTags) {
    const stored = await db.prepare('SELECT cursor_json FROM source_cursors WHERE lane=?').bind(rotationLane).first<string>('cursor_json');
    const offset = stored === null ? 0 : JSON.parse(stored);
    if (!Number.isSafeInteger(offset) || offset < 0) throw new Error('Invalid carrier cursor');
    carriers = [0, 1, 2].map(i => CARRIER_TAGS[(offset + i) % CARRIER_TAGS.length]);
    nextOffset = (offset + 3) % CARRIER_TAGS.length;
  }
  if (carriers.length > 9 || carriers.some(tag => !tag.trim())) throw new Error('Invalid carrier list');
  lanes.set('rss', fetchRssFeed());
  if (main) lanes.set('main', collection(null, main));
  if (tags) for (const tag of carriers) lanes.set(`tag:${tag}`, collection(tag, tags));
  if (options.includeSearch) lanes.set('search', (async () => {
    const hits = (await searchAeroRoutes('widebody')).filter(hit => hit.publishOn >= since).slice(0, 5);
    const full = await Promise.all(hits.map(hit => fetchArticleJson(hit.url)));
    return full.filter((article): article is RawAeroRoutesArticle => article !== null);
  })());
  const results = await Promise.allSettled(lanes.values()), names = [...lanes.keys()];
  const articles = new Map<string, RawAeroRoutesArticle>(), failedLanes: string[] = [];
  let received = 0;
  for (const [i, result] of results.entries()) {
    if (result.status === 'rejected' || (!result.value.length && names[i] !== 'search')) {
      failedLanes.push(names[i]);
      if (names[i].startsWith('tag:')) nextOffset = null;
      continue;
    }
    received += result.value.length;
    for (const article of result.value) {
      if (Date.parse(article.publishedAt) < since) continue;
      const old = articles.get(article.url);
      if (!old || old.revisedAt <= article.revisedAt) articles.set(article.url, article);
    }
  }
  return { articles, failedLanes, nextOffset, received };
}

// Bulk bindings keep a full refresh below D1's per-invocation query limit.
function inserts(db: D1Database, table: 'articles' | 'widebody_routes' | 'route_flights', rows: Row[]) {
  if (!rows.length) return [];
  const keys = Object.keys(rows[0]), fields = keys.map(k => `json_extract(value,'$.${k}')`);
  const update = table !== 'articles' ? '' : ' WHERE true ON CONFLICT(id) DO UPDATE SET ' +
    keys.filter(k => k !== 'id').map(k => `${k}=excluded.${k}`).join(',');
  const sql = `INSERT INTO ${table}(${keys}) SELECT ${fields} FROM json_each(?)${update}`;
  const batches: D1PreparedStatement[] = [];
  let group: string[] = [], size = 0;
  for (const row of rows) {
    const json = JSON.stringify(row);
    if (group.length && size + json.length > 256_000) {
      batches.push(db.prepare(sql).bind(`[${group.join(',')}]`));
      group = []; size = 0;
    }
    group.push(json); size += json.length + 1;
  }
  batches.push(db.prepare(sql).bind(`[${group.join(',')}]`));
  return batches;
}

function finish(db: D1Database, run: SyncRunResult) {
  return db.prepare(`UPDATE sync_runs SET finished_at=?, status=?, articles_fetched=?, articles_parsed=?,
    routes_active=?, summary_json=? WHERE id=? AND status='running'`)
    .bind(run.finishedAt, run.status, run.articlesFetched, run.articlesParsed, run.routesActive, JSON.stringify(run.summary), run.id);
}

async function ingest(db: D1Database, options: Options, run: SyncRunResult): Promise<SyncRunResult> {
  try {
    const { articles, failedLanes, nextOffset, received } = await discover(db, options);
    run.articlesFetched = articles.size;
    run.summary = { failedLanes };
    if (!received) throw new Error('No source articles received');
    const saved = await db.prepare(`SELECT * FROM articles WHERE json_array_length(claims_json)>0
      OR canonical_url IN (SELECT value FROM json_each(?))`).bind(JSON.stringify([...articles.keys()])).all<ReturnType<typeof articleRow>>();
    const history = new Map(saved.results.map(row => [row.canonical_url, readArticle(row)]));
    const changed = [];
    for (const raw of articles.values()) {
      const article = await changedArticle(raw, run.startedAt, history.get(raw.url));
      if (article) { history.set(raw.url, article); changed.push(articleRow(article)); }
    }
    const { routes, flights } = reconcileClaims([...history.values()].filter(a => a.claims.length));
    run.finishedAt = new Date().toISOString();
    run.articlesParsed = changed.length;
    const today = run.finishedAt.slice(0, 10);
    run.routesActive = new Set(flights.filter(f => f.validTo >= today).map(f => f.routeId)).size;
    run.status = failedLanes.length ? 'partial' : 'success';
    run.summary.flightSlices = flights.length;
    // A lost lease violates lease_until NOT NULL, rolling back the entire publication batch.
    await db.batch([
      db.prepare(`UPDATE sync_runs SET lease_until=CASE WHEN status='running' AND lease_until>strftime('%Y-%m-%dT%H:%M:%fZ','now')
        THEN lease_until END WHERE id=?`).bind(run.id),
      ...inserts(db, 'articles', changed), db.prepare('DELETE FROM route_flights'), db.prepare('DELETE FROM widebody_routes'),
      ...inserts(db, 'widebody_routes', routes.map(routeRow)), ...inserts(db, 'route_flights', flights.map(flightRow)),
      ...(nextOffset === null ? [] : [db.prepare(`INSERT OR REPLACE INTO source_cursors(lane,cursor_json,updated_at) VALUES(?,?,?)`)
        .bind(rotationLane, JSON.stringify(nextOffset), run.finishedAt)]), finish(db, run),
    ]);
  } catch (error) {
    console.error('Ingestion failed', run.id, error instanceof Error ? error.name : 'unknown error');
    run.status = 'failed'; run.finishedAt = new Date().toISOString(); run.routesActive = 0;
    run.summary.error = 'Ingestion failed before publishing';
    await finish(db, run).run();
  }
  return run;
}

// Split admission from completion so HTTP never acknowledges a run it did not acquire.
export async function startIngestion(db: D1Database, _cache: KVNamespace | undefined, options: Options) {
  const { run, acquired } = await acquireLease(db, options.triggerKind);
  return { run, completion: acquired ? ingest(db, options, run) : null };
}

export async function runIngestion(db: D1Database, cache: KVNamespace | undefined, options: Options): Promise<SyncRunResult> {
  const { run, completion } = await startIngestion(db, cache, options);
  return completion ?? run;
}
