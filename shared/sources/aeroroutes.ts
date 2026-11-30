const origin = 'https://www.aeroroutes.com';
const source = 'AeroRoutes';

export const CARRIER_TAGS = [
  'United', 'American Airlines', 'Delta', 'Air Canada', 'Hawaiian Airlines',
  'Alaska Airlines', 'WestJet', 'Aeromexico', 'Air Transat',
] as const;

export interface RawAeroRoutesArticle {
  url: string;
  title: string;
  htmlBody: string;
  publishedAt: string;
  revisedAt: string;
  tags: string[];
  categories: string[];
  source: string;
}

function required(value: unknown, field: string): string {
  if (typeof value !== 'string' || !value.trim()) throw new Error(`Missing AeroRoutes ${field}`);
  return value;
}

function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid AeroRoutes object');
  return value as Record<string, unknown>;
}

function labels(value: unknown): string[] {
  if (value == null) return [];
  if (!Array.isArray(value) || !value.every(label => typeof label === 'string')) throw new Error('Invalid AeroRoutes labels');
  return value;
}

function timestamp(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(new Date(value).getTime())) throw new Error('Invalid AeroRoutes timestamp');
  return value;
}

function siteUrl(value: unknown, path: RegExp): URL {
  const url = new URL(required(value, 'URL'), origin);
  if (url.origin !== origin || url.username || url.password || !path.test(url.pathname)) {
    throw new Error('Unexpected AeroRoutes URL');
  }
  url.hash = '';
  return url;
}

function articleUrl(value: unknown): string {
  const url = siteUrl(value, /^\/eng\/[^/]+\/?$/);
  return origin + url.pathname.replace(/\/$/, '');
}

function collectionUrl(value: unknown): URL {
  const url = siteUrl(value, /^\/(?:eng(?:\/tag\/[^/]+)?\/?)?$/);
  url.searchParams.set('format', 'json');
  return url;
}

async function request(url: URL, fetcher: typeof fetch, allowMissing = false): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);
  try {
    const response = await fetcher(url.href, {
      headers: { 'User-Agent': 'WhereIsWidebody/1.0 (+https://github.com/cnbeining/whereiswidebody)' },
      signal: controller.signal, redirect: 'error',
    });
    if (allowMissing && response.status === 404) return null;
    if (!response.ok) throw new Error(`AeroRoutes HTTP ${response.status}: ${url.href}`);
    return await response.text();
  } finally {
    clearTimeout(timer);
  }
}

function article(value: unknown): RawAeroRoutesArticle {
  const item = object(value);
  const publishedAt = new Date(timestamp(item.publishOn)).toISOString();
  return {
    url: articleUrl(item.fullUrl), title: required(item.title, 'title'), htmlBody: required(item.body, 'body'),
    publishedAt, revisedAt: item.updatedOn == null ? publishedAt : new Date(timestamp(item.updatedOn)).toISOString(),
    tags: labels(item.tags), categories: labels(item.categories), source,
  };
}

const entities: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
function xmlText(raw: string): string {
  // CDATA is already unescaped; its HTML entities belong to the article parser.
  return raw.replace(/<!\[CDATA\[([\s\S]*?)\]\]>|&(amp|lt|gt|quot|apos|#\d+|#x[\da-fA-F]+);/g,
    (_, cdata: string | undefined, entity: string) => {
      if (cdata !== undefined) return cdata;
      if (entity in entities) return entities[entity];
      const code = entity.startsWith('#x') ? parseInt(entity.slice(2), 16) : Number(entity.slice(1));
      return String.fromCodePoint(code);
    }).trim();
}

function rssArticle(item: string): RawAeroRoutesArticle {
  const field = (name: string) => xmlText(required(item.match(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`, 'i'))?.[1], name));
  const publishedAt = new Date(timestamp(Date.parse(field('pubDate')))).toISOString();
  return {
    url: articleUrl(field('link')), title: field('title'), htmlBody: field('description'),
    publishedAt, revisedAt: publishedAt, tags: [],
    categories: Array.from(item.matchAll(/<category(?:\s[^>]*)?>([\s\S]*?)<\/category>/gi), m => xmlText(m[1])), source,
  };
}

export async function fetchRssFeed(fetcher = fetch): Promise<RawAeroRoutesArticle[]> {
  const xml = required(await request(new URL('/?format=rss', origin), fetcher), 'RSS feed');
  if (!/<channel\b[^>]*>/i.test(xml) || !/<\/rss>/i.test(xml)) throw new Error('Invalid AeroRoutes RSS feed');
  return Array.from(xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi), match => rssArticle(match[1]));
}

export async function fetchCollectionPage(url: string, fetcher = fetch): Promise<{
  articles: RawAeroRoutesArticle[]; nextPageUrl: string | null;
}> {
  const page = object(JSON.parse(required(await request(collectionUrl(url), fetcher), 'collection')));
  const items: unknown = page.items ?? (page.empty === true ? [] : undefined);
  if (!Array.isArray(items)) throw new Error('Missing AeroRoutes collection items');
  const pagination = object(page.pagination ?? {});
  const next = pagination.nextPageUrl;
  return {
    articles: items.map(article),
    nextPageUrl: next || pagination.nextPage === true ? collectionUrl(next).href : null,
  };
}

export async function fetchArticleJson(articlePathOrUrl: string, fetcher = fetch): Promise<RawAeroRoutesArticle | null> {
  const url = new URL(articleUrl(articlePathOrUrl));
  url.searchParams.set('format', 'json');
  const text = await request(url, fetcher, true);
  if (text === null) return null;
  const { item } = object(JSON.parse(text));
  return item === null ? null : article(item);
}

export async function searchAeroRoutes(query: string, page = 0, fetcher = fetch): Promise<Array<{
  url: string; title: string; publishOn: number; tags: string[];
}>> {
  if (!Number.isSafeInteger(page) || page < 0) throw new Error('Invalid AeroRoutes search page');
  const url = new URL('/api/search/GeneralSearch', origin);
  url.searchParams.set('q', required(query, 'search query').trim());
  url.searchParams.set('p', String(page));
  const { items } = object(JSON.parse(required(await request(url, fetcher), 'search response')));
  if (!Array.isArray(items)) throw new Error('Missing AeroRoutes search items');
  return items.map(value => {
    const item = object(value);
    return { url: articleUrl(item.itemUrl), title: required(item.title, 'title'), publishOn: timestamp(item.publishOn), tags: labels(item.tags) };
  });
}
