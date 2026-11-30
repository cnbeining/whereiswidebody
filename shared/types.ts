export type SubRegion = 'US' | 'Canada' | 'Mexico' | 'Caribbean' | 'Central America';
export type CabinTier = 'S' | 'A' | 'B' | 'C' | 'unknown';
export type CabinTag = 'lie-flat' | 'direct-aisle' | 'suite-door' | 'recliner' | 'high-density-warn';
export type DatePrecision = 'exact' | 'approximate' | 'season';
export type Confidence = 'high' | 'medium' | 'low';

export interface Airport {
  iata: string;
  name: string;
  city: string;
  state: string | null;
  country: string;
  region: SubRegion;
  latitude: number;
  longitude: number;
  timezone: string;
  aliases: string[];
}

export interface CabinProfile {
  id: string;
  airlineCode: string;
  aircraftCode: string;
  tier: CabinTier;
  rating: number;
  layout: string | null;
  isLieFlat: boolean | null;
  hasSuiteDoor: boolean | null;
  tags: CabinTag[];
  pros: string[];
  warnings: string[];
  source: string;
  reviewedAt: string;
}

export interface AircraftSpec {
  code: string;
  name: string;
  family: string;
  isWidebody: boolean;
}

export interface ParsedClaim {
  action: 'add' | 'replace' | 'withdraw';
  airlineCode: string;
  airlineName: string;
  origin: string;
  destination: string;
  flightNo: string | null;
  departureTime: string | null;
  arrivalTime: string | null;
  arrivalDayOffset: number | null;
  validFrom: string | null;
  validTo: string | null;
  datePrecision: DatePrecision;
  dayMask: number | null;
  frequencyText: string | null;
  aircraftCode: string | null;
  aircraftRaw: string | null;
  isWidebody: boolean | null;
  confidence: Confidence;
  evidence: string;
}

export interface ArticleRecord {
  id: string;
  canonicalUrl: string;
  source: string;
  title: string;
  airlineTag: string | null;
  publishedAt: string;
  revisedAt: string;
  fetchedAt: string;
  bodyHash: string;
  parserVersion: string;
  parseStatus: string;
  season: string | null;
  claims: ParsedClaim[];
}

export interface RouteFlightDTO {
  id: string;
  routeId: string;
  articleId: string;
  articleUrl: string;
  articlePublishedAt: string;
  flightNo: string | null;
  departureTime: string | null;
  arrivalTime: string | null;
  arrivalDayOffset: number | null;
  validFrom: string;
  validTo: string;
  datePrecision: DatePrecision;
  dayMask: number | null;
  frequencyText: string | null;
  aircraftCode: string;
  aircraftName: string;
  aircraftFamily: string;
  cabinProfileId: string | null;
  cabinTier: CabinTier;
  cabinRating: number;
  isLieFlat: boolean | null;
  hasSuiteDoor: boolean | null;
  confidence: Confidence;
  evidence: string;
}

export interface RouteSummaryDTO {
  id: string;
  airlineCode: string;
  airlineName: string;
  origin: string;
  destination: string;
  distanceKm: number;
  originRegion: SubRegion;
  destinationRegion: SubRegion;
  isFifthFreedom: boolean;
  updatedAt: string;
  nextDeparture: string | null;
  flight: RouteFlightDTO;
}

export interface RouteDetailDTO extends RouteSummaryDTO {
  flights: RouteFlightDTO[];
}

export interface StatsDTO {
  activeRoutes: number;
  parsedArticles: number;
  latestAttemptAt: string | null;
  latestStatus: string | null;
  lastSuccessfulSyncAt: string | null;
  lastSuccessfulArticlesProcessed: number;
}

export interface ArticleListItemDTO {
  id: string;
  title: string;
  canonicalUrl: string;
  source: string;
  publishedAt: string;
  revisedAt: string;
  parseStatus: string;
}

export interface SyncRunResult {
  id: string;
  triggerKind: string;
  startedAt: string;
  leaseUntil: string;
  finishedAt: string | null;
  status: 'running' | 'success' | 'partial' | 'failed';
  articlesFetched: number;
  articlesParsed: number;
  routesActive: number;
  summary: Record<string, unknown>;
}
