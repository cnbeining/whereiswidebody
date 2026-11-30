/// <reference types="node" />
import { execFileSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, rename, writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { articleRow, flightRow, routeRow } from '../shared/ingest';
import { PARSER_VERSION, parseAeroRoutesArticle, reconcileClaims } from '../shared/parser';
import {
  CARRIER_TAGS, fetchArticleJson, fetchCollectionPage, fetchRssFeed, searchAeroRoutes,
  type RawAeroRoutesArticle,
} from '../shared/sources/aeroroutes';
import type { ArticleRecord } from '../shared/types';

const feed = 'https://www.aeroroutes.com/?format=json';
const seedPath = '.local/seed.sql';

async function* collection(start: string, pages: number) {
  const seen = new Set<string>();
  let url: string | null = start;
  while (url && seen.size < pages) {
    if (seen.has(url)) throw new Error(`Repeated collection cursor: ${url}`);
    seen.add(url);
    const page: Awaited<ReturnType<typeof fetchCollectionPage>> = await fetchCollectionPage(url);
    if (!page.articles.length && seen.size === 1) throw new Error(`Empty AeroRoutes collection: ${url}`);
    yield* page.articles;
    url = page.nextPageUrl;
  }
}

async function discover() {
  const articles = new Map<string, RawAeroRoutesArticle>();
  function keep(article: RawAeroRoutesArticle) {
    const previous = articles.get(article.url);
    // At equal revisions prefer collection JSON over the earlier RSS description.
    if (!previous || article.revisedAt >= previous.revisedAt) articles.set(article.url, article);
  }
  const rss = await fetchRssFeed();
  if (!rss.length) throw new Error('Empty AeroRoutes RSS feed');
  for (const article of rss) keep(article);
  for await (const article of collection(feed, 3)) keep(article);
  for (const tag of CARRIER_TAGS) {
    const url = new URL(feed);
    url.searchParams.set('tag', tag);
    for await (const article of collection(url.href, 4)) keep(article);
  }
  for (let page = 0; page < 3; page++) {
    const hits = await searchAeroRoutes('widebody', page);
    if (!hits.length) break;
    for (const hit of hits) {
      if (hit.publishOn < Date.UTC(2025, 0, 1) || articles.has(hit.url)) continue;
      const article = await fetchArticleJson(hit.url);
      if (!article) throw new Error(`Missing article JSON: ${hit.url}`);
      keep(article);
    }
  }
  return articles;
}

const sha256 = (text: string) => createHash('sha256').update(text).digest('hex');

function record(raw: RawAeroRoutesArticle, fetchedAt: string): ArticleRecord {
  const claims = parseAeroRoutesArticle(raw);
  return {
    id: sha256(raw.url), canonicalUrl: raw.url, source: raw.source, title: raw.title,
    airlineTag: CARRIER_TAGS.find(tag => raw.tags.includes(tag)) ?? null,
    publishedAt: raw.publishedAt, revisedAt: raw.revisedAt, fetchedAt,
    bodyHash: sha256(raw.htmlBody), parserVersion: PARSER_VERSION,
    parseStatus: claims.length ? 'parsed' : 'irrelevant',
    season: raw.title.match(/\b(?:NS|NW)\d{2}\b/i)?.[0].toUpperCase() ?? null, claims,
  };
}

type SqlValue = string | number | null;
function literal(value: SqlValue): string {
  if (value === null) return 'NULL';
  if (typeof value === 'string' && !value.includes('\0')) return `'${value.replaceAll("'", "''")}'`;
  if (Number.isFinite(value)) return String(value);
  throw new Error('Invalid seed SQL value');
}

function insert(table: string, row: Record<string, SqlValue>) {
  const columns = Object.keys(row);
  const values = Object.values(row).map(literal);
  // Replacing a route deletes even flights from articles outside this crawl via ON DELETE CASCADE.
  if (table === 'widebody_routes') {
    const updates = columns.filter(c => c !== 'id').map(c => `${c}=excluded.${c}`);
    return `INSERT INTO ${table} (${columns}) VALUES (${values}) ON CONFLICT(id) DO UPDATE SET ${updates};`;
  }
  return `INSERT OR REPLACE INTO ${table} (${columns}) VALUES (${values});`;
}

async function main() {
  const { values: { local } } = parseArgs({ options: { local: { type: 'boolean' } } });
  const startedAt = new Date().toISOString();
  const raw = await discover();
  const fetchedAt = new Date().toISOString();
  const articles = Array.from(raw.values(), a => record(a, fetchedAt));
  const { routes, flights } = reconcileClaims(articles);
  const finishedAt = new Date().toISOString();
  const current = flights.filter(f => f.validTo >= finishedAt.slice(0, 10));
  const activeRoutes = new Set(current.map(f => f.routeId)).size;
  const withClaims = articles.filter(a => a.claims.length).length;
  const id = randomUUID();
  const sync = insert('sync_runs', {
    id, trigger_kind: 'backfill', started_at: startedAt, lease_until: finishedAt, finished_at: finishedAt,
    status: 'success', articles_fetched: raw.size, articles_parsed: articles.length, routes_active: activeRoutes,
    summary_json: JSON.stringify({ articlesWithClaims: withClaims, flightSlices: flights.length }),
  });
  const statements = [
    ...articles.map(a => insert('articles', articleRow(a))), ...routes.map(r => insert('widebody_routes', routeRow(r))),
    ...flights.map(f => insert('route_flights', flightRow(f))),
    'DELETE FROM widebody_routes WHERE NOT EXISTS (SELECT 1 FROM route_flights WHERE route_id = widebody_routes.id);', sync,
  ];
  await mkdir('.local', { recursive: true });
  const temp = `${seedPath}.${id}.tmp`;
  await writeFile(temp, statements.join('\n') + '\n');
  await rename(temp, seedPath);
  console.log(`${seedPath}: ${raw.size} unique articles fetched, ${withClaims} with NA widebody claims, ` +
    `${activeRoutes} active/planned routes, ${flights.length} total flight slices.`);
  const sampled = new Set<string>();
  if (!current.length && flights.length) console.log('Historical samples (no active/planned routes):');
  for (const f of current.length ? current : flights) {
    if (sampled.has(f.routeId)) continue;
    console.log(`  ${f.routeId} | ${f.validFrom} to ${f.validTo} | ${f.aircraftCode} | cabin ${f.cabinTier} | ${f.articleUrl}`);
    sampled.add(f.routeId);
    if (sampled.size === 5) break;
  }
  if (local) execFileSync('wrangler', ['d1', 'execute', 'DB', '--local', '--persist-to', '.wrangler/state', '--file', seedPath], { stdio: 'inherit' });
}

main().catch(error => {
  console.error('Backfill failed:', error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
