import { AIRPORTS_BY_IATA } from '../../../shared/airports';
import { WIDEBODY_SPECS } from '../../../shared/aircraft';
import { CACHE_VERSION, computeNextDeparture, enrichRouteFlight, errorResponse, jsonResponse, matchesDateWindow, routeSummary, validDate, withKvCache } from '../../_lib/db';
import type { Env, FlightRow, RouteRow } from '../../_lib/db';
import type { RouteSummaryDTO } from '../../../shared/types';

type JoinedRow = FlightRow & RouteRow;
type Summary = RouteSummaryDTO & { flightCount: number; aircraftCodes: string[]; earliestValidFrom: string; latestValidTo: string };
const regions = ['US', 'Canada', 'Mexico', 'Caribbean', 'Central America', 'Hawaii'];
const sorts = ['cabinRating', 'nextDeparture', 'distance', 'airline', 'newest'];
const families = ['777', '787', '767', '747', 'A330', 'A340', 'A350', 'A380'];
const storedFamilies = [...new Set(Object.values(WIDEBODY_SPECS).map(spec => spec.family.toUpperCase()))];

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const p = new URL(request.url).searchParams;
  const origin = (p.get('origin') ?? '').trim().toUpperCase();
  const destination = (p.get('destination') ?? '').trim().toUpperCase();
  const airline = (p.get('airline') ?? '').trim().toUpperCase();
  const aircraft = (p.get('aircraft') ?? '').trim().toUpperCase();
  const tiers = (p.get('cabinTier') ?? '').split(',').map(x => x.trim()).filter(Boolean);
  const region = (p.get('region') ?? '').trim();
  const search = (p.get('search') ?? '').trim().toLowerCase();
  const sort = p.get('sort') || 'cabinRating';
  const dateFrom = p.get('dateFrom') || '';
  const dateTo = p.get('dateTo') || '';
  const limitParam = p.get('limit');
  const limit = limitParam === null ? 100 : Number(limitParam);
  const booleans = ['lieFlatOnly', 'suiteOnly', 'includeExpired'];
  if ((origin && !/^[A-Z]{3}$/.test(origin)) || (destination && !/^[A-Z]{3}$/.test(destination)) ||
      (airline && !/^[A-Z0-9]{2}$/.test(airline)) || (aircraft && !WIDEBODY_SPECS[aircraft] && !families.includes(aircraft) && !storedFamilies.includes(aircraft)) ||
      tiers.some(x => !['S', 'A', 'B', 'C', 'unknown'].includes(x)) || (region && !regions.includes(region)) ||
      !sorts.includes(sort) || search.length > 80 || (dateFrom && !validDate(dateFrom)) || (dateTo && !validDate(dateTo)) ||
      (dateFrom && dateTo && dateFrom > dateTo) || !Number.isInteger(limit) || limit < 1 ||
      booleans.some(key => p.has(key) && !['true', 'false'].includes(p.get(key) ?? ''))) {
    return errorResponse(400, 'invalid_parameter', 'Invalid query parameter');
  }
  const today = new Date().toISOString().slice(0, 10);
  const start = dateFrom || (p.get('includeExpired') === 'true' ? '0000-01-01' : today);
  const end = dateTo || '9999-12-31';
  const cacheKey = `${CACHE_VERSION}:routes:${today}:${p.toString()}`;
  const compute = async () => {
    const rows = await env.DB.prepare(`SELECT f.*, a.canonical_url, a.title, a.published_at AS article_published_at, r.airline_code, r.airline_name,
      r.origin, r.destination, r.distance_km, r.origin_region, r.destination_region, r.is_fifth_freedom, r.updated_at
      FROM route_flights f JOIN widebody_routes r ON r.id = f.route_id JOIN articles a ON a.id = f.article_id
      WHERE f.valid_to >= ? AND f.valid_from <= ?`).bind(start, end).all<JoinedRow>();
    const groups = new Map<string, JoinedRow[]>();
    for (const row of rows.results) {
      const oa = AIRPORTS_BY_IATA[row.origin], da = AIRPORTS_BY_IATA[row.destination];
      const matchesRegion = (airport: typeof oa) => region === 'Hawaii' ? airport?.state === 'HI' : airport?.region === region;
      const text = [row.origin, row.destination, oa?.name, oa?.city, da?.name, da?.city, row.airline_code, row.airline_name,
        row.aircraft_code, row.aircraft_name, row.aircraft_family, row.flight_no].join(' ').toLowerCase();
      if ((origin && row.origin !== origin) || (destination && row.destination !== destination) || (airline && row.airline_code !== airline) ||
          (aircraft && (families.includes(aircraft) ? !row.aircraft_family.toUpperCase().endsWith(aircraft) :
            storedFamilies.includes(aircraft) ? row.aircraft_family.toUpperCase() !== aircraft : row.aircraft_code !== aircraft)) ||
          (tiers.length && !tiers.includes(row.cabin_tier)) || (p.get('lieFlatOnly') === 'true' && row.is_lie_flat !== 1) ||
          (p.get('suiteOnly') === 'true' && row.has_suite_door !== 1) || (region && !matchesRegion(oa) && !matchesRegion(da)) ||
          (search && !text.includes(search)) || (row.day_mask === null ? !!(dateFrom || dateTo) :
            !matchesDateWindow(row.valid_from, row.valid_to, row.day_mask, start, end))) continue;
      const group = groups.get(row.route_id) ?? [];
      group.push(row); groups.set(row.route_id, group);
    }
    const next = (row: JoinedRow) => {
      const date = computeNextDeparture(row.valid_from, row.valid_to, row.day_mask, row.departure_time, start > today ? start : today);
      return date && date.slice(0, 10) <= end ? date : null;
    };
    const data: Summary[] = [...groups.values()].map(group => {
      group.sort((a, b) => b.cabin_rating - a.cabin_rating || (next(a) ?? '9999').localeCompare(next(b) ?? '9999') || a.id.localeCompare(b.id));
      const row = group[0];
      return { ...routeSummary(row, enrichRouteFlight(row), next(row)), flightCount: group.length,
        aircraftCodes: [...new Set(group.map(f => f.aircraft_code))].sort(),
        earliestValidFrom: group.map(f => f.valid_from).sort()[0], latestValidTo: group.map(f => f.valid_to).sort().at(-1)! };
    });
    data.sort((a, b) => {
      const primary = sort === 'nextDeparture' ? (a.nextDeparture ?? '9999').localeCompare(b.nextDeparture ?? '9999') :
        sort === 'distance' ? b.distanceKm - a.distanceKm : sort === 'airline' ? a.airlineName.localeCompare(b.airlineName) :
        sort === 'newest' ? b.updatedAt.localeCompare(a.updatedAt) : b.flight.cabinRating - a.flight.cabinRating;
      return primary || a.id.localeCompare(b.id);
    });
    return { data: data.slice(0, Math.min(limit, 250)), total: data.length, nextCursor: null, asOf: new Date().toISOString() };
  };
  try { return jsonResponse(search ? await compute() : await withKvCache(env, cacheKey, 120, compute)); }
  catch { return errorResponse(500, 'database_error', 'Unable to load routes'); }
};
