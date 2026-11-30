import { getCabinProfile } from '@shared/aircraft';
import type { CabinProfile, CabinTier, DatePrecision, RouteFlightDTO } from '@shared/types';

const dates = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const number = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const relative = new Intl.RelativeTimeFormat('en-US', { numeric: 'auto' });
const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function formatDate(value: string | null): string {
  const time = value ? Date.parse(value) : NaN;
  return Number.isNaN(time) ? 'Date unconfirmed' : dates.format(time);
}

export function dateRange(from: string | null, to: string | null): string {
  if (!from) return to ? 'Through ' + formatDate(to) : 'Dates unconfirmed';
  if (!to) return 'From ' + formatDate(from);
  return from === to ? formatDate(from) : formatDate(from) + ' – ' + formatDate(to);
}

export function formatDays(mask: number | null): string {
  if (!mask) return 'Check dates';
  return mask === 127 ? 'Daily' : days.filter((_, i) => mask & (1 << i)).join(' · ');
}

export function formatFrequency(flight: RouteFlightDTO): string {
  if (flight.dayMask === 127) return 'Daily';
  if (flight.frequencyText) return flight.frequencyText;
  const count = days.filter((_, i) => (flight.dayMask ?? 0) & (1 << i)).length;
  return count ? count + '× weekly' : 'Check dates';
}

export function formatDistance(km: number): string {
  return number.format(km) + ' km · ' + number.format(km * 0.621371) + ' mi';
}

export function relativeTime(value: string | null): string {
  const minutes = (Date.parse(value ?? '') - Date.now()) / 60_000;
  if (!Number.isFinite(minutes)) return 'No successful sync yet';
  if (Math.abs(minutes) < 1) return 'Just now';
  if (Math.abs(minutes) < 60) return relative.format(Math.round(minutes), 'minute');
  if (Math.abs(minutes) < 1440) return relative.format(Math.round(minutes / 60), 'hour');
  return relative.format(Math.round(minutes / 1440), 'day');
}

export function datePrecision(value: DatePrecision): string {
  return { exact: 'Exact', season: 'Season', approximate: 'Approx.' }[value];
}

export const CABIN_TIERS = {
  S: { label: 'Tier S', description: 'Suites with doors', color: 'var(--tier-s)' },
  A: { label: 'Tier A', description: 'Direct aisle lie-flat', color: 'var(--tier-a)' },
  B: { label: 'Tier B', description: 'Shared aisle lie-flat', color: 'var(--tier-b)' },
  C: { label: 'Tier C', description: 'Dense / recliner', color: 'var(--tier-c)' },
  unknown: { label: 'Unknown', description: 'Cabin unconfirmed', color: 'var(--muted)' },
} satisfies Record<CabinTier, { label: string; description: string; color: string }>;

export function cabinProduct(profile: CabinProfile): string {
  if (profile.hasSuiteDoor) return 'Suites with doors';
  if (profile.tags.includes('high-density-warn')) return 'High-density warning';
  if (profile.tags.includes('recliner')) return 'Recliner';
  if (profile.isLieFlat) return [profile.layout, 'Lie-Flat'].filter(Boolean).join(' ');
  return CABIN_TIERS[profile.tier].description;
}

export function routeCabin(airlineCode: string, flight: RouteFlightDTO): CabinProfile {
  const profile = getCabinProfile(airlineCode, flight.aircraftCode, flight.evidence);
  if (!flight.cabinProfileId && flight.cabinTier === 'unknown' && flight.isLieFlat == null && flight.hasSuiteDoor == null) return profile;
  return { ...profile, tier: flight.cabinTier, rating: flight.cabinRating,
    isLieFlat: flight.isLieFlat, hasSuiteDoor: flight.hasSuiteDoor };
}

export function sourceUrl(value: string): string | undefined {
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' && ['aeroroutes.com', 'www.aeroroutes.com'].includes(url.hostname) && !url.username && !url.password && !url.port) return url.href;
  } catch { return undefined; }
}
