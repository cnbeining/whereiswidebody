import { WIDEBODY_SPECS } from '@shared/aircraft';
import { AIRPORTS_BY_IATA } from '@shared/airports';
import type { Region, RouteListItem, RouteQuery, RouteSort } from './api';
import { routeCabin } from './format';

export const REGIONS: Region[] = ['US', 'Hawaii', 'Canada', 'Mexico', 'Caribbean', 'Central America'];
export const SORTS: Record<RouteSort, string> = {
  cabinRating: 'Best Biz Cabin', nextDeparture: 'Soonest Planned', distance: 'Longest Flight',
  airline: 'Airline A–Z', newest: 'Newest Intel',
};
const FAMILIES = ['777', '787', '767', '747', 'A330', 'A340', 'A350', 'A380'];

function dateParam(value: string): string | undefined {
  if (!/^d{4}-d{2}-d{2}$/.test(value)) return;
  const parsed = new Date(value + 'T00:00:00Z');
  return Number.isFinite(+parsed) && parsed.toISOString().slice(0, 10) === value ? value : undefined;
}

export function readFilters(params: URLSearchParams): RouteQuery {
  const get = (key: string) => params.get(key)?.trim() ?? '';
  const origin = get('origin').toUpperCase();
  const destination = get('destination').toUpperCase();
  const airline = get('airline').toUpperCase();
  const aircraft = get('aircraft').toUpperCase();
  const sort = get('sort');
  const dateFrom = dateParam(get('dateFrom'));
  const dateTo = dateParam(get('dateTo'));
  const limit = Number(get('limit'));
  return {
    origin: /^[A-Z]{3}$/.test(origin) ? origin : undefined,
    destination: /^[A-Z]{3}$/.test(destination) ? destination : undefined,
    airline: /^[A-Z0-9]{2}$/.test(airline) ? airline : undefined,
    aircraft: /^[A-Z0-9]{3,4}$/.test(aircraft) && (Object.hasOwn(WIDEBODY_SPECS, aircraft) || FAMILIES.includes(aircraft)) ? aircraft : undefined,
    sort: Object.hasOwn(SORTS, sort) ? sort as RouteSort : undefined,
    dateFrom, dateTo,
    region: REGIONS.find(region => region === get('region')),
    cabinTier: [...new Set(get('cabinTier').split(',').map(tier => tier.trim()).filter(tier => ['S', 'A', 'B', 'C', 'unknown'].includes(tier)))].join(',') || undefined,
    lieFlatOnly: get('lieFlatOnly') === 'true' || undefined,
    suiteOnly: get('suiteOnly') === 'true' || undefined,
    includeExpired: get('includeExpired') === 'true' || undefined,
    search: get('search').slice(0, 80) || undefined,
    limit: Number.isInteger(limit) && limit > 0 ? Math.min(250, limit) : undefined,
  };
}

const isHawaii = (code: string) => AIRPORTS_BY_IATA[code]?.state === 'HI';
export const SWEET_SPOTS = {
  suites: { label: 'Suites with Doors', detail: 'Tier S · sliding-door privacy',
    match: route => route.flight.cabinTier === 'S' && route.flight.hasSuiteDoor === true },
  short: { label: 'Shortest Widebody Hops', detail: 'Lie-flat under 2,000 km',
    match: route => route.distanceKm < 2000 && route.flight.isLieFlat === true },
  transcon: { label: 'Transcon Lie-Flat', detail: 'US / Canada · over 3,500 km',
    match: route => route.distanceKm > 3500 && route.flight.isLieFlat === true &&
      [route.originRegion, route.destinationRegion].every(region => region === 'US' || region === 'Canada') &&
      !isHawaii(route.origin) && !isHawaii(route.destination) },
  sun: { label: 'Hawaii & Sun Widebodies', detail: 'Hawaii · Mexico · Caribbean',
    match: route => isHawaii(route.origin) || isHawaii(route.destination) ||
      [route.originRegion, route.destinationRegion].some(region => region === 'Mexico' || region === 'Caribbean') },
  dense: { label: 'Heads Up: Dense / Recliner', detail: 'Know what to look for on the seat map',
    match: route => route.flight.cabinTier === 'C' && routeCabin(route.airlineCode, route.flight).tags
      .some(tag => tag === 'high-density-warn' || tag === 'recliner') },
} satisfies Record<string, { label: string; detail: string; match: (route: RouteListItem) => boolean }>;

export type SweetSpot = keyof typeof SWEET_SPOTS;
export const sweetSpots = Object.keys(SWEET_SPOTS) as SweetSpot[];
