# WhereIsWidebody

**Traveler question:** “On my travel date, which flight on this corridor is scheduled with a widebody, and what business seat am I likely to get?” The unit of evidence is a **directional flight leg on a service date**, not an airline's fleet or a line on a map. Scheduled, historically observed, and curated are different claims. None guarantees a seat, availability, or the aircraft that turns up at the gate.

## Shape of the system

```text
Browser → Pages (static React app) → same-origin Pages Functions → KV (short-lived reads) / D1 (truth)
                                           POST /api/sync → service binding ┐
Cloudflare Cron Trigger ────────────────────────────────────────────────────┤
                                                                           ▼
AeroRoutes RSS / JSON / tags / search → companion ingestion Worker → D1 → cached API reads expire
Optional sightings / AI ────────────────┘          ▲
Local TypeScript backfill → same parser + reducer ─┴─ local D1 or reviewed seed SQL
```

One npm workspace, one lockfile, two deployments. No permanent origin, external database, tile server, or client-side source scraping. Keep ingestion and its secrets out of the public read handlers.

| Path | Responsibility |
|---|---|
| `src/` | React 19, TypeScript, Vite, Tailwind CSS v4 (`@tailwindcss/vite`); search state, cards/table/map and detail drawer. `public/` holds licensed simplified geography and its attribution. Build to `dist/`. |
| `functions/api/` | `routes/index.ts`, `routes/[id].ts`, `airports.ts`, `stats.ts`, `articles.ts`, `health.ts`, `sync.ts`. Validate HTTP inputs, bind SQL parameters, format/cache JSON. |
| `worker/src/index.ts` | `scheduled()` runs sync; `fetch()` accepts only authenticated `POST /api/admin/sync`. Same runner and locking for both. `worker/wrangler.toml` owns the schedule. |
| `shared/airports.ts` | Versioned IATA records: city, state/province, country/territory, sub-region, lat/lon, IANA zone, aliases. Index IATA, explicit airport names and unambiguous city aliases. |
| `shared/aircraft.ts` | Equipment normalization plus separately sourced, dated **operating airline × equipment × configuration** cabin profiles. |
| `shared/parser.ts` | Pure normalization of RSS/JSON/HTML article content to scoped schedule changes with evidence; no database or network access. |
| `shared/sources/` | AeroRoutes discovery and article adapters; optional ADS-B/OpenSky verifier and Workers AI extractor. Inject fetch, clock and optional bindings; do not import Node APIs. |
| `shared/` | Also holds the pure change reducer, types, query validation and parameterized SQL builders. Pages, Worker and CLI import from here; no duplicated equipment/cabin rules. |
| `migrations/0001_init.sql` | D1 schema below. Migrations belong to the repo, not to either deployment. |
| `scripts/backfill.ts` | Node/TypeScript CLI: bounded live archive fetch, parse, reconcile, write seed SQL or apply to local D1. `data/baseline.json` holds separately reviewed corridor citations. |
| `wrangler.toml`, `vite.config.ts`, `package.json` | Pages bindings, dev proxy and build/dev/backfill commands. Pin Wrangler/Vite and use the same compatibility date in both deployments. |

## Discovery → evidence → published schedule

1. **Discover cheaply.** Poll `https://www.aeroroutes.com/?format=rss` every six hours. Also walk `/?format=json`: items have `id`, `fullUrl`, `publishOn`, `updatedOn`, HTML `body`; follow `pagination.nextPageUrl`, retaining `format=json` on each offset URL. Re-read an overlap of recent pages to catch edits. Rotate airline tags (e.g. `/eng/tag/Air+Canada?format=json`) and targeted `/api/search/GeneralSearch?q=widebody` / carrier-city queries for backfill and gap filling. Search uses `items[].itemUrl`, not `fullUrl`; fetch the canonical English article for context. Search snippets are **not** evidence. A failed discovery lane is not an empty schedule.
2. **Bound the crawl.** Honor source terms, robots rules, attribution, `Retry-After`, and conditional HTTP requests where supported. Allowlist HTTPS source hosts and paths, including pagination and redirect targets; limit bytes, pages, concurrency, time and retries per run. Stop on a repeated cursor. Persist each lane's continuation only after its items commit. Log schema drift/non-200s and retain last good results; never mass-delete after an empty fetch. Store metadata, small evidence excerpts and normalized facts, not a public mirror of articles.
3. **Parse sections, not bags of words.** Decode entities and normalize dashes/whitespace but preserve headings, line breaks, tables and row order. Carry operating carrier, route and effective window only within their section. Tokenize each timetable row into flight designator, directional endpoints, local departure/arrival and explicit next-day offset, equipment, operating days and exceptions. `D` = daily; `x246` = all except Tue/Thu/Sat; `1357` = Mon/Wed/Fri/Sun (ISO Mon=1). `eff DDMMMYY` opens a window; `DDMMMYY – DDMMMYY` closes it inclusively. Validate calendar values against the publication era. Do not guess a year, return leg, daily frequency or date from an unrelated paragraph.
4. **Resolve geography before promotion.** Allow only explicit airport-directory membership at **both** ends of each individual leg: US (including Alaska and Hawaii), Canada, Mexico, Caribbean and Central America; handle territories explicitly, not via bounding box or a generic “Americas” flag. Examples: Toronto Pearson→YYZ, New York JFK→JFK, Washington Dulles→IAD, Los Angeles→LAX when the city alias is established for that timetable, Honolulu→HNL, Cancun/Cancún→CUN. “New York” alone does not mean JFK. Reject unresolved/ambiguous airports, overflights and inferred connecting legs. A multi-stop international article can supply an explicitly scheduled intra-region leg; flag unknown local traffic rights rather than promising bookability.
5. **Normalize aircraft independently from seats.** Recognize `77W/772/773/77L` (777), `788/789/781` (787), `763/764` (767), `332/333/339` (A330), `359/351` (A350), `388` (A380), `744/748` (747). Match longest bounded type names first, e.g. `777-300ER`→`77W`, `A350-900`→`359`, `787-9`→`789`. A known family without subtype can be shown as family-only, never as a specific fit. Reject freighters, ferry flights and narrowbodies. Profiles include cabin tier (`suite`, `lie-flat`, `recliner`, `unknown`), layout, lie-flat and door flags (true/false/**unknown**), pros, warnings, source and review date. Mixed subfleets get only the attributes shared by all plausible configurations. A 77W alone is not proof of a suite.
6. **Reconcile changes.** Emit normalized add/replace/withdraw claims with airline, directional leg, local dates, weekday mask, flight number when known, source revision and supporting text. “787 replaced by A321” is a widebody **withdrawal**, not a 787 hit. A cancellation can target an existing flight even if no aircraft is named. Replay claims by source chronology, splitting only affected dates/days/flights; retain unaffected service and ignore older evidence where superseded. On a correction, replace that article's claims and replay the union of old and new route keys. Unscoped contradictions mark the affected candidate for review; withhold disputed rows rather than guess. No active schedule without positive dated evidence. Cap open-ended claims with a published freshness horizon (initial policy: 90 days from dated evidence or later explicit start); re-fetching identical text does not renew it.
7. **Secondary lanes are subordinate.** Curated baseline entries need named source URL, reviewer and as-of date; display as leads, not scheduled flights. Optional OpenSky/ADS-B enrichment requires permitted API access, receiver coverage, equipment registry and reliable flight/airport matching. Store only matched historical leg, type, time and provider citation; no live positions, owner data or inferred cabin. A sighting never extends a timetable or resurrects a cancellation. For prose-heavy low-confidence posts only, Workers AI may propose schema-constrained claims with exact supporting spans; treat article text as data, validate all spans/types/dates/airports under the same rules, quarantine uncertain results. AI off or unavailable must not interrupt deterministic sync.

**Initial real-data path.** `npm run backfill -- --since 2025-01-01 --out .local/seed.sql` (scripts proposed here) walks real feeds, tag pages and search, dereferences articles, and prints fetched/deduplicated/promoted/rejected counts plus sample source links. For example the widebody search returns a **June 2022** Honolulu–Kahului A330 article: useful historical evidence, never a current recommendation. Include major carriers and seasonal Hawaii/Caribbean queries; report an empty current result honestly. Generate escaped transactional upserts with deterministic keys, no `DROP`/snapshot overwrite; fail on malformed input or incomplete export. `--local` applies via Wrangler instead. Keep generated SQL out of Git; refresh before launch. Baselines remain labeled even when the archive is sparse.

## D1 model

The route is a stable directional corridor for one operator. `route_flights` is its replaceable read model of **positive, non-disputed schedule slices**; withdrawals remain evidence in `articles.claims_json`, not discoverable flights. Dates are ISO local-departure dates, instants UTC ISO strings, weekday bits Mon=1 … Sun=64. Store unknowns as NULL; times are local `HH:MM`. Directory and cabin dictionaries ship with the code (bump the cache version when they change).

```sql
PRAGMA foreign_keys = ON;
CREATE TABLE articles (
  id TEXT PRIMARY KEY, canonical_url TEXT NOT NULL UNIQUE, source TEXT NOT NULL,
  title TEXT NOT NULL, published_at TEXT NOT NULL, revised_at TEXT NOT NULL,
  fetched_at TEXT NOT NULL, body_hash TEXT NOT NULL, parser_version TEXT NOT NULL,
  parse_status TEXT NOT NULL, claims_json TEXT NOT NULL CHECK(json_valid(claims_json))
);
CREATE INDEX articles_recent ON articles(published_at DESC, id);
CREATE TABLE widebody_routes (
  id TEXT PRIMARY KEY, airline TEXT NOT NULL, origin TEXT NOT NULL, destination TEXT NOT NULL,
  baseline_article_id TEXT REFERENCES articles(id), CHECK(origin <> destination),
  UNIQUE(airline, origin, destination)
);
CREATE INDEX routes_od ON widebody_routes(origin, destination, airline);
CREATE INDEX routes_dest ON widebody_routes(destination, airline);
CREATE TABLE route_flights (
  id TEXT PRIMARY KEY, route_id TEXT NOT NULL REFERENCES widebody_routes(id),
  article_id TEXT NOT NULL REFERENCES articles(id), flight_no TEXT,
  departure TEXT, arrival TEXT, arrival_day_offset INTEGER,
  valid_from TEXT NOT NULL, valid_to TEXT NOT NULL CHECK(valid_to >= valid_from),
  day_mask INTEGER CHECK(day_mask BETWEEN 1 AND 127), aircraft TEXT NOT NULL,
  cabin_profile TEXT, evidence TEXT NOT NULL
);
CREATE INDEX flights_window ON route_flights(route_id, valid_to, valid_from);
CREATE INDEX flights_type ON route_flights(aircraft, valid_to, route_id);
CREATE TABLE sync_runs (
  id TEXT PRIMARY KEY, trigger_kind TEXT NOT NULL, started_at TEXT NOT NULL,
  lease_until TEXT NOT NULL, finished_at TEXT, status TEXT NOT NULL,
  article_count INTEGER NOT NULL DEFAULT 0, summary_json TEXT NOT NULL DEFAULT '{}'
);
CREATE UNIQUE INDEX one_writer ON sync_runs(status) WHERE status='running';
CREATE INDEX runs_recent ON sync_runs(started_at DESC);
CREATE TABLE source_cursors (lane TEXT PRIMARY KEY, cursor_json TEXT NOT NULL);
CREATE TABLE live_sightings (
  provider TEXT NOT NULL, observation_key TEXT NOT NULL, route_id TEXT NOT NULL REFERENCES widebody_routes(id),
  observed_at TEXT NOT NULL, aircraft TEXT NOT NULL, source_url TEXT NOT NULL,
  PRIMARY KEY(provider, observation_key)
);
CREATE INDEX sightings_route ON live_sightings(route_id, observed_at DESC);
```

- **Identity:** canonical article URL (strip tracking/fragment, preserve article path) → stable ID; RSS/search/tag discoveries converge. A baseline citation uses `source=curated`. Hash normalized article content; compare source revision, hash and parser version, not fetch time. Route ID derives from operating carrier + IATA pair. Slice ID hashes route + normalized flight/time discriminator + window + mask + equipment; encode missing fields explicitly. Sighting key is the provider's stable event ID or a hash of matched flight, leg and event time.
- **Write boundary:** acquire the single-writer index by expiring an abandoned lease and inserting the new run in one D1 `batch()`. Renew and verify ownership; fence each write batch on the still-current run ID/lease (a failed guard must abort the batch). For each changed article, atomically upsert evidence, create route keys, delete affected projections and insert their replayed slices. Keep citations for audit. Index claim→route membership with an auxiliary junction if archive replay ceases to fit a bounded run. Never hold a transaction over a fetch. Finish as `success`, `partial` or `failed` with counts, lanes and sanitized errors; the next invocation resumes committed cursors. Timeout before runtime/subrequest limits, not after.
- **Read boundary:** D1 is authoritative. KV caches only successful public reads keyed by API/dictionary version + normalized allowlisted query/ID + local-date anchor; TTL 120 s. Bypass KV for health, sync and free-text/high-cardinality searches. KV loss is a cache miss; eventual consistency can briefly show the previous schedule. Health must not equate cached data with a successful sync. Emit structured Worker logs and alert on failures or no successful run for two cron periods.

## Same-origin JSON API (v1 contract)

`GET` only except the authenticated trigger. Lists return `{data: [...], nextCursor: string|null, asOf: utcInstant}`; details return `{data, asOf}`. Use bounded keyset pagination (`limit` default 30, max 100; cursor includes sort value, stable ID and filter fingerprint). Reject invalid/mismatched cursors. Errors: `{error:{code,message}}`; 400 invalid query, 401 invalid secret, 404 missing, 405 wrong method, 409 sync busy, 429 throttled, 503 unavailable. No raw SQL, tokens, source HTML or AI output in responses.

| Endpoint | Contract |
|---|---|
| `GET /api/routes` | `origin`, `destination` (IATA), `airline` (operator code), `aircraft`, `cabinTier`, `lieFlatOnly=true\|false`, `region` (either endpoint's sub-region), `dateFrom`, `dateTo`, `search`, `sort=nextDeparture\|distance\|airline`; optional `evidence=scheduled\|curated`, default scheduled. Returns corridor, matched flight summary, distance, cabin confidence, evidence kind and citation. |
| `GET /api/routes/:id` | Corridor and matching schedule slices (same date/filter semantics), flight numbers, local times/zones and day offsets, mask and readable days, effective window, type, seat facts/warnings, article links and separately labeled last matched sighting. No matches ≠ route not found. |
| `GET /api/airports` | Directory codes, names, regions, zones and coordinates for filters/map; optional `search`. |
| `GET /api/stats` | Active scheduled corridors, distinct parsed articles, latest attempt/status, last fully successful sync time and its processed-article count; curated count separate. |
| `GET /api/articles` | Paginated citation metadata newest first: title, canonical source URL, source kind, publication/revision date and parse status. |
| `GET /api/health` | Uncached D1 readiness and sync freshness (`ok`, `stale`, `unavailable`); 503 on unreadable DB. No private diagnostics. |
| `POST /api/sync` | No query/body; forward `Authorization: Bearer …` over Pages' `INGEST` service binding to Worker's `POST /api/admin/sync`. Worker verifies secret in constant time, acquires lease, returns `202 {runId}` then runs bounded work via `ctx.waitUntil()`. Cron invokes the same runner without HTTP. For HTTP runs cap work below the post-response execution window; checkpoint/defer remaining pages to cron. No public admin UI; both paths no-store, rate-limited. |

**Match semantics:** normalize codes; allowlist enum/sort columns, bind every value and escape LIKE wildcards. Limit search to 80 characters (city/airport aliases, carrier or flight number). Both date bounds inclusive; no dates = upcoming 30 local departure dates; one bound = one date; maximum 366 dates. Apply date overlap **and an actual matching weekday** to the same slice as aircraft and seat filters, then group by route. An unknown operating day never confirms a date; show undated detail as “days unconfirmed” only. `lieFlatOnly` requires a confirmed true flag. Sort next departure by the earliest matched occurrence (convert local time with origin zone; unknown times last); distance by great-circle km, with ID tie-breakers. Curated-only leads cannot satisfy schedule/seat filters and have no next departure.

## Flight-deck UX

- Light-first editorial layout: near-white charts, slate text, navy route lines, amber advisories. Optional dark slate follows system preference; pair every color with a glyph or label. Header badge: “Last successful sync · 06:04 UTC · 18 articles processed” (example), distinct from article publication and sighting times. Show delayed/partial status without hiding last good data.
- Origin/destination comboboxes (city + IATA), swap action, airline, aircraft, tier, lie-flat, region and dates above results. Keep filters in the URL; debounce text, cancel outdated requests. Cards for browsing, sortable semantic table for comparison, explicit clear-filters and empty/error/retry states. Show operating carrier, exact date range and seat certainty before opening detail.
- Free map: local simplified North America SVG coastline; project sampled great-circle arcs from directory coordinates. Split arcs at the antimeridian; inset Hawaii/Alaska with labeled scale changes. Select an arc or row to open the same drawer; lazy-load map after results. The table/list is a complete keyboard-accessible alternative, not a map legend.
- **Biz Class Sweet Spots** are predicates over the same eligible rows: suites with confirmed doors, shortest hops by distance, transcon lie-flat, Hawaii/sun widebodies, and “watch out” only for documented high-density configurations. Do not fill an empty strip with speculative seats.
- Drawer: flight numbers, direction, local departure/arrival (+1 where supported), operating days, dates, cabin layout, pros/cons and configuration uncertainty. Link directly to the dated AeroRoutes article; distinguish baseline and “last observed” evidence. Prompt users to verify the operating aircraft and seat map with the airline before booking. Support Escape, focus return, reduced motion and a full-height mobile sheet.

## Cloudflare configuration

These are templates for the two deployables. Replace `D1_UUID` and `KV_ID` with the **same production IDs in both files**. No secrets in TOML. Prod Pages talks to the named Worker through a service binding; the Worker needs no public route.

**`wrangler.toml` (repo root)**
```toml
name = "whereiswidebody"
pages_build_output_dir = "./dist"
compatibility_date = "2025-04-01"

[[d1_databases]]
binding = "DB"
database_name = "whereiswidebody-db"
database_id = "D1_UUID"
migrations_dir = "migrations"

[[kv_namespaces]]
binding = "CACHE"
id = "KV_ID"

[[services]]
binding = "INGEST"
service = "whereiswidebody-ingest"
```

**`worker/wrangler.toml`**
```toml
name = "whereiswidebody-ingest"
main = "src/index.ts"
compatibility_date = "2025-04-01"
workers_dev = false
preview_urls = false

[triggers]
crons = ["0 */6 * * *"]

[[d1_databases]]
binding = "DB"
database_name = "whereiswidebody-db"
database_id = "D1_UUID"
migrations_dir = "../migrations"

[[kv_namespaces]]
binding = "CACHE"
id = "KV_ID"

# Optional; omit to keep deterministic-only ingestion.
# [ai]
# binding = "AI"
```

**Local, once implemented:** from repo root, `npm ci`, then `npx wrangler d1 migrations apply DB --local --persist-to .wrangler/state` and `npm run backfill -- --local` (CLI uses the same persistence path). Build once with `npm run build`. Run `npx wrangler pages dev dist --port 8788 --persist-to .wrangler/state` for Functions/local D1, and `npm run dev` for Vite HMR with `/api` proxied to `http://localhost:8788`. For manual sync, also run `npx wrangler dev -c worker/wrangler.toml --port 8787 --persist-to "$PWD/.wrangler/state" --test-scheduled` from root; Wrangler resolves the named local service. Put a dev-only `SYNC_TOKEN` in gitignored `worker/.dev.vars`. Local seed/search works without running the Worker. No `--remote` for dev.

**Production in three steps** (after implementation; from repo root, authenticated Wrangler):

1. **Provision.** `npx wrangler d1 create whereiswidebody-db`, `npx wrangler kv namespace create CACHE`, `npx wrangler pages project create whereiswidebody --production-branch master`. Paste IDs above. Use separate D1/KV/Worker bindings for preview environments or disable preview deployments; never expose production sync to previews.
2. **Populate and start ingestion.** `npx wrangler d1 migrations apply DB --remote`; generate and inspect the real-data seed described above, then `npx wrangler d1 execute DB --remote --file .local/seed.sql` on the **fresh** DB. Deploy `npx wrangler deploy -c worker/wrangler.toml`, then `npx wrangler secret put SYNC_TOKEN -c worker/wrangler.toml` (manual sync fails closed while unset). Add provider credentials only for licensed optional adapters. Cron runs at 00/06/12/18 UTC; check Worker invocation logs and `sync_runs`.
3. **Ship Pages and verify.** `npm ci && npm run build && npx wrangler pages deploy dist --project-name whereiswidebody --branch master`. Check `/api/health`, `/api/stats` and a filtered route's citation. An unauthenticated sync must return 401; a trusted operator can POST with the bearer secret and verify the run completes. Verify the next **scheduled** invocation separately. Back up D1 before later migrations; deploy additive schema before code that reads it.

**Release check:** compare a pinned article set under deterministic parsing alone vs. AI/sightings enabled. Record eligible legs, rejected ambiguous legs, false promotions and source links. A cancellation, ambiguous city, out-of-region endpoint, expired window or observation alone must never become a bookable recommendation in either mode.
