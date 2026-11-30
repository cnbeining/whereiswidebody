import type { CabinTier, Confidence, DatePrecision, RouteFlightDTO, RouteSummaryDTO, SubRegion } from '../../shared/types';

export interface Env { DB: D1Database; CACHE?: KVNamespace; INGEST?: Fetcher }
export const CACHE_VERSION = 'v2';

export function jsonResponse(data: unknown, status = 200, cacheControl = 'public, max-age=60'): Response {
  return Response.json(data, { status, headers: { 'Cache-Control': cacheControl } });
}
export function errorResponse(status: number, code: string, message: string): Response {
  return jsonResponse({ error: { code, message } }, status, 'no-store');
}
export async function withKvCache<T>(env: Env, cacheKey: string, ttlSeconds: number, compute: () => Promise<T>): Promise<T> {
  if (!env.CACHE) return compute();
  try {
    const cached = await env.CACHE.get<T>(cacheKey, 'json');
    if (cached !== null) return cached;
  } catch { /* Cache failures must not prevent reads. */ }
  const result = await compute();
  try { await env.CACHE.put(cacheKey, JSON.stringify(result), { expirationTtl: ttlSeconds }); } catch { /* Best effort. */ }
  return result;
}

export function formatDaysMask(mask: number | null): string {
  if (mask === null) return 'Days unconfirmed';
  if (mask === 127) return 'Daily';
  return ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].filter((_, i) => mask & (1 << i)).join(', ');
}

function firstDate(validFrom: string, validTo: string, dayMask: number | null, dateFrom: string, dateTo: string): string | null {
  const start = validFrom > dateFrom ? validFrom : dateFrom;
  const end = validTo < dateTo ? validTo : dateTo;
  if (start > end) return null;
  if (dayMask === null) return null;
  const date = new Date(`${start}T00:00:00Z`);
  for (let i = 0; i < 7; i++) {
    const iso = date.toISOString().slice(0, 10);
    if (iso > end) return null;
    if (dayMask & (1 << ((date.getUTCDay() + 6) % 7))) return iso;
    date.setUTCDate(date.getUTCDate() + 1);
  }
  return null;
}
export function matchesDateWindow(validFrom: string, validTo: string, dayMask: number | null, dateFrom: string, dateTo: string): boolean {
  return firstDate(validFrom, validTo, dayMask, dateFrom, dateTo) !== null;
}
export function computeNextDeparture(validFrom: string, validTo: string, dayMask: number | null, departureTime: string | null, todayIso: string): string | null {
  const date = firstDate(validFrom, validTo, dayMask, todayIso, validTo);
  return date && departureTime ? `${date}T${departureTime}` : date;
}

export interface FlightRow {
  id: string; route_id: string; article_id: string; canonical_url: string; title: string; article_published_at: string;
  flight_no: string | null; departure_time: string | null; arrival_time: string | null; arrival_day_offset: number | null;
  valid_from: string; valid_to: string; date_precision: DatePrecision; day_mask: number | null; frequency_text: string | null;
  aircraft_code: string; aircraft_name: string; aircraft_family: string; cabin_profile_id: string | null;
  cabin_tier: CabinTier; cabin_rating: number; is_lie_flat: number | null; has_suite_door: number | null;
  confidence: Confidence; evidence: string;
}
export interface RouteRow {
  route_id: string; airline_code: string; airline_name: string; origin: string; destination: string; distance_km: number;
  origin_region: SubRegion; destination_region: SubRegion; is_fifth_freedom: number; updated_at: string;
}
export function enrichRouteFlight(row: FlightRow): RouteFlightDTO & { articleTitle: string } {
  return {
    id: row.id, routeId: row.route_id, articleId: row.article_id, articleUrl: row.canonical_url,
    articlePublishedAt: row.article_published_at, articleTitle: row.title, flightNo: row.flight_no,
    departureTime: row.departure_time, arrivalTime: row.arrival_time, arrivalDayOffset: row.arrival_day_offset,
    validFrom: row.valid_from, validTo: row.valid_to, datePrecision: row.date_precision, dayMask: row.day_mask,
    frequencyText: row.frequency_text, aircraftCode: row.aircraft_code, aircraftName: row.aircraft_name,
    aircraftFamily: row.aircraft_family, cabinProfileId: row.cabin_profile_id, cabinTier: row.cabin_tier,
    cabinRating: row.cabin_rating, isLieFlat: row.is_lie_flat === null ? null : Boolean(row.is_lie_flat),
    hasSuiteDoor: row.has_suite_door === null ? null : Boolean(row.has_suite_door), confidence: row.confidence, evidence: row.evidence,
  };
}
export function routeSummary(route: RouteRow, flight: RouteFlightDTO, nextDeparture: string | null): RouteSummaryDTO {
  return { id: route.route_id, airlineCode: route.airline_code, airlineName: route.airline_name, origin: route.origin,
    destination: route.destination, distanceKm: route.distance_km, originRegion: route.origin_region,
    destinationRegion: route.destination_region, isFifthFreedom: Boolean(route.is_fifth_freedom), updatedAt: route.updated_at,
    flight, nextDeparture };
}
export function validDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}
