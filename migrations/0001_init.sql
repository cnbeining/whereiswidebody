PRAGMA foreign_keys = ON;

CREATE TABLE articles (
  id TEXT PRIMARY KEY,
  canonical_url TEXT NOT NULL UNIQUE,
  source TEXT NOT NULL,
  title TEXT NOT NULL,
  airline_tag TEXT,
  published_at TEXT NOT NULL,
  revised_at TEXT NOT NULL,
  fetched_at TEXT NOT NULL,
  body_hash TEXT NOT NULL,
  parser_version TEXT NOT NULL,
  parse_status TEXT NOT NULL,
  season TEXT,
  claims_json TEXT NOT NULL CHECK(json_valid(claims_json))
);
CREATE INDEX articles_recent ON articles(published_at DESC);

CREATE TABLE widebody_routes (
  id TEXT PRIMARY KEY,
  airline_code TEXT NOT NULL,
  airline_name TEXT NOT NULL,
  origin TEXT NOT NULL,
  destination TEXT NOT NULL,
  distance_km INTEGER NOT NULL,
  origin_region TEXT NOT NULL,
  destination_region TEXT NOT NULL,
  is_fifth_freedom INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  CHECK(origin <> destination),
  UNIQUE(airline_code, origin, destination)
);
CREATE INDEX routes_od ON widebody_routes(origin, destination);
CREATE INDEX routes_airline ON widebody_routes(airline_code);

CREATE TABLE route_flights (
  id TEXT PRIMARY KEY,
  route_id TEXT NOT NULL REFERENCES widebody_routes(id) ON DELETE CASCADE,
  article_id TEXT NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
  flight_no TEXT,
  departure_time TEXT,
  arrival_time TEXT,
  arrival_day_offset INTEGER,
  valid_from TEXT NOT NULL,
  valid_to TEXT NOT NULL CHECK(valid_to >= valid_from),
  date_precision TEXT NOT NULL DEFAULT 'exact',
  day_mask INTEGER CHECK(day_mask IS NULL OR (day_mask BETWEEN 1 AND 127)),
  frequency_text TEXT,
  aircraft_code TEXT NOT NULL,
  aircraft_name TEXT NOT NULL,
  aircraft_family TEXT NOT NULL,
  cabin_profile_id TEXT,
  cabin_tier TEXT NOT NULL,
  cabin_rating INTEGER NOT NULL,
  is_lie_flat INTEGER,
  has_suite_door INTEGER,
  confidence TEXT NOT NULL DEFAULT 'medium',
  evidence TEXT NOT NULL,
  article_published_at TEXT NOT NULL
);
CREATE INDEX flights_window ON route_flights(route_id, valid_to, valid_from);
CREATE INDEX flights_type ON route_flights(aircraft_code, valid_to);
CREATE INDEX flights_cabin ON route_flights(cabin_tier, valid_to);

CREATE TABLE sync_runs (
  id TEXT PRIMARY KEY,
  trigger_kind TEXT NOT NULL,
  started_at TEXT NOT NULL,
  lease_until TEXT NOT NULL,
  finished_at TEXT,
  status TEXT NOT NULL,
  articles_fetched INTEGER NOT NULL DEFAULT 0,
  articles_parsed INTEGER NOT NULL DEFAULT 0,
  routes_active INTEGER NOT NULL DEFAULT 0,
  summary_json TEXT NOT NULL DEFAULT '{}'
);
CREATE INDEX runs_recent ON sync_runs(started_at DESC);
CREATE UNIQUE INDEX one_running_sync ON sync_runs(status) WHERE status = 'running';

CREATE TABLE source_cursors (
  lane TEXT PRIMARY KEY,
  cursor_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
