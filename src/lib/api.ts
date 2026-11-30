import type { Airport, ArticleListItemDTO, CabinProfile, RouteDetailDTO, RouteFlightDTO, RouteSummaryDTO, StatsDTO, SubRegion } from '@shared/types';

export type Region = SubRegion | 'Hawaii';
export type RouteSort = 'cabinRating' | 'nextDeparture' | 'distance' | 'airline' | 'newest';
export interface RouteQuery {
  origin?: string;
  destination?: string;
  airline?: string;
  aircraft?: string;
  cabinTier?: string;
  lieFlatOnly?: boolean;
  suiteOnly?: boolean;
  region?: Region;
  dateFrom?: string;
  dateTo?: string;
  includeExpired?: boolean;
  search?: string;
  sort?: RouteSort;
  limit?: number;
}

export interface RouteListItem extends RouteSummaryDTO {
  flightCount?: number;
  aircraftCodes?: string[];
  earliestValidFrom?: string;
  latestValidTo?: string;
}

export interface DetailFlight extends RouteFlightDTO {
  articleTitle?: string;
  cabinProfile?: CabinProfile;
}

export interface RouteDetailResponse extends Omit<RouteDetailDTO, 'flight' | 'flights'> {
  flight: RouteFlightDTO | null;
  flights: DetailFlight[];
  originAirport?: Airport | null;
  destinationAirport?: Airport | null;
}

export interface StatsResponse extends StatsDTO {
  totalRoutes?: number;
  activeFlights?: number;
  totalArticles?: number;
  airlines?: Array<{ code: string; name: string; routeCount: number }>;
  aircraftFamilies?: Array<{ family: string; routeCount: number }>;
}

export interface ArticleListItem extends ArticleListItemDTO {
  airlineTag?: string | null;
  season?: string | null;
  matchedRouteCount?: number;
}

interface Envelope<T> { data: T; asOf: string }
interface RouteListResponse extends Envelope<RouteListItem[]> { total: number; nextCursor: string | null }

async function request<T extends Envelope<unknown>>(path: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(path, { signal, headers: { Accept: 'application/json' } });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    const message: unknown = body?.error?.message;
    throw new Error(typeof message === 'string' ? message : `Schedule service unavailable (HTTP ${response.status}).`);
  }
  const body = await response.json().catch(() => null);
  if (body?.data == null || typeof body.asOf !== 'string') {
    throw new Error('The schedule service returned an invalid response.');
  }
  return body;
}

export function routeParams(query: RouteQuery): URLSearchParams {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value != null && value !== '' && value !== false) params.set(key, String(value));
  }
  params.sort();
  return params;
}

export async function fetchRoutes(query: RouteQuery, signal?: AbortSignal): Promise<RouteListResponse> {
  const result = await request<RouteListResponse>(`/api/routes?${routeParams(query)}`, signal);
  if (!Array.isArray(result.data) || !Number.isFinite(result.total)) throw new Error('Invalid routes response.');
  return result;
}

export async function fetchRouteDetail(id: string, signal?: AbortSignal): Promise<Envelope<RouteDetailResponse>> {
  const result = await request<Envelope<RouteDetailResponse>>(`/api/routes/${encodeURIComponent(id)}`, signal);
  if (!Array.isArray(result.data.flights)) throw new Error('Invalid route detail response.');
  return result;
}

export function fetchStats(signal?: AbortSignal): Promise<Envelope<StatsResponse>> {
  return request('/api/stats', signal);
}

export async function fetchArticles(onlyMatched: boolean, signal?: AbortSignal): Promise<Envelope<ArticleListItem[]>> {
  const result = await request<Envelope<ArticleListItem[]>>(`/api/articles?onlyMatched=${onlyMatched}&limit=30`, signal);
  if (!Array.isArray(result.data)) throw new Error('Invalid articles response.');
  return result;
}
