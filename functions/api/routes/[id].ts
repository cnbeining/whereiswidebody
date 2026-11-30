import { AIRPORTS_BY_IATA } from '../../../shared/airports';
import { getCabinProfile } from '../../../shared/aircraft';
import { computeNextDeparture, enrichRouteFlight, errorResponse, jsonResponse, routeSummary } from '../../_lib/db';
import type { Env, FlightRow, RouteRow } from '../../_lib/db';

export const onRequestGet: PagesFunction<Env> = async ({ params, env }) => {
  let id: string;
  try { id = decodeURIComponent(String(params.id)); } catch { return errorResponse(400, 'invalid_id', 'Invalid route ID'); }
  try {
    const route = await env.DB.prepare('SELECT *, id AS route_id FROM widebody_routes WHERE id = ?').bind(id).first<RouteRow>();
    if (!route) return errorResponse(404, 'not_found', 'Route not found');
    const rows = await env.DB.prepare(
      'SELECT f.*, a.canonical_url, a.title, a.published_at AS article_published_at FROM route_flights f JOIN articles a ON a.id = f.article_id WHERE f.route_id = ? ORDER BY f.valid_from ASC, f.cabin_rating DESC'
    ).bind(id).all<FlightRow>();
    const flights = rows.results.map(row => ({ ...enrichRouteFlight(row), cabinProfile: getCabinProfile(route.airline_code, row.aircraft_code, row.evidence) }));
    const today = new Date().toISOString().slice(0, 10);
    const departure = (flight: typeof flights[number]) => computeNextDeparture(flight.validFrom, flight.validTo, flight.dayMask, flight.departureTime, today);
    const ranked = [...flights].sort((a, b) => Number(departure(b) !== null) - Number(departure(a) !== null) ||
      b.cabinRating - a.cabinRating || (departure(a) ?? '9999').localeCompare(departure(b) ?? '9999') || a.id.localeCompare(b.id));
    const flight = ranked[0];
    const summary = flight ? routeSummary(route, flight, computeNextDeparture(flight.validFrom, flight.validTo, flight.dayMask, flight.departureTime, today)) : {
      id: route.route_id, airlineCode: route.airline_code, airlineName: route.airline_name, origin: route.origin, destination: route.destination,
      distanceKm: route.distance_km, originRegion: route.origin_region, destinationRegion: route.destination_region,
      isFifthFreedom: Boolean(route.is_fifth_freedom), updatedAt: route.updated_at, nextDeparture: null, flight: null,
    };
    return jsonResponse({ data: { ...summary, originAirport: AIRPORTS_BY_IATA[route.origin] ?? null,
      destinationAirport: AIRPORTS_BY_IATA[route.destination] ?? null, flights }, asOf: new Date().toISOString() });
  } catch { return errorResponse(500, 'database_error', 'Unable to load route'); }
};
