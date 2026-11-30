import { ArrowRight, ArrowUpRight, CalendarDays, Plane } from 'lucide-react';
import { AIRPORTS_BY_IATA } from '@shared/airports';
import type { CabinProfile, RouteFlightDTO } from '@shared/types';
import type { RouteListItem } from '../lib/api';
import { CABIN_TIERS, cabinProduct, datePrecision, dateRange, formatDate, formatDistance, formatFrequency, routeCabin, sourceUrl } from '../lib/format';

export function CabinBadge({profile}: {profile: CabinProfile}) {
  const tier = CABIN_TIERS[profile.tier];
  return <span className="inline-flex max-w-full flex-wrap items-center gap-x-2 gap-y-1 text-sm">
    <span className="rounded border px-1.5 py-0.5 font-mono text-[.66rem] font-bold uppercase tracking-wide"
      style={{ color: tier.color, borderColor: 'color-mix(in srgb, ' + tier.color + ' 35%, transparent)', backgroundColor: 'color-mix(in srgb, ' + tier.color + ' 9%, transparent)' }}>
      {tier.label}
    </span>
    <span className="font-semibold">{cabinProduct(profile)}</span>
  </span>;
}

export function RoutePair({route}: {route: Pick<RouteListItem, 'origin' | 'destination'>}) {
  return <span className="inline-flex items-center gap-1.5 font-mono font-bold tracking-tight"><span>{route.origin}</span><ArrowRight size={17} aria-label="to" /><span>{route.destination}</span></span>;
}

export function RouteCities({route}: {route: RouteListItem}) {
  const city = (code: string) => AIRPORTS_BY_IATA[code]?.city ?? code;
  return <>{city(route.origin)} → {city(route.destination)}</>;
}

export function AircraftSummary({route}: {route: RouteListItem}) {
  const extraModels = (route.aircraftCodes ?? []).filter(code => code !== route.flight.aircraftCode);
  const extraFlights = (route.flightCount ?? 1) - 1;
  return <>
    <p className="text-sm"><span className="font-mono font-bold">{route.flight.aircraftCode}</span> · {route.flight.aircraftName}</p>
    {(extraModels.length > 0 || extraFlights > 0) && <p className="mt-0.5 text-xs muted">
      {[extraModels.length > 0 && '+' + extraModels.length + ' aircraft ' + (extraModels.length === 1 ? 'type' : 'types'), extraFlights > 0 && '+' + extraFlights + ' schedule ' + (extraFlights === 1 ? 'slice' : 'slices')].filter(Boolean).join(' · ')}
    </p>}
  </>;
}

export function ScheduleSummary({flight}: {flight: RouteFlightDTO}) {
  return <>
    <p className="text-sm font-semibold">{dateRange(flight.validFrom, flight.validTo)}</p>
    <p className="mt-1 flex flex-wrap items-center gap-2 text-xs muted">{formatFrequency(flight)}
      <span className="rounded border border-[var(--line)] px-1.5 py-0.5 font-mono text-[.65rem] uppercase">{datePrecision(flight.datePrecision)}</span>
    </p>
  </>;
}

export function SourceLink({flight}: {flight: RouteFlightDTO}) {
  const url = sourceUrl(flight.articleUrl);
  return url ? <a href={url} target="_blank" rel="noreferrer" className="relative z-[1] inline-flex flex-wrap items-center gap-1 text-xs font-semibold text-[var(--accent)] underline-offset-3 hover:underline">
    AeroRoutes <ArrowUpRight size={13} aria-hidden="true" /> · {formatDate(flight.articlePublishedAt)}
  </a> : <span className="text-xs muted">AeroRoutes link unavailable</span>;
}

export function FifthFreedom() {
  return <span className="inline-block rounded border border-[var(--line)] px-1.5 py-0.5 text-[.65rem] font-semibold muted" title="Check local traffic rights and booking availability">Fifth Freedom</span>;
}

export function RouteCard({route, onOpen}: {route: RouteListItem; onOpen: (id: string) => void}) {
  const { flight } = route;
  return <article className="panel group relative flex min-w-0 flex-col gap-3 rounded-xl p-4 hover:border-[var(--accent)] sm:p-5">
    <div className="flex flex-wrap justify-between gap-1">
      <span className="inline-flex items-center gap-1.5 rounded bg-[var(--tint)] px-2 py-1 text-xs font-semibold text-[var(--accent)]"><Plane size={13} aria-hidden="true" /> {route.airlineName}</span>
      {route.isFifthFreedom && <FifthFreedom />}
    </div>
    <div>
      <h3><button type="button" className="rounded text-2xl after:absolute after:inset-0 after:rounded-xl group-hover:text-[var(--accent)]" onClick={() => onOpen(route.id)}>
        <span className="sr-only">Open {route.airlineName} route </span><RoutePair route={route} />
      </button></h3>
      <p className="text-xs muted"><RouteCities route={route} /> · {formatDistance(route.distanceKm)}</p>
    </div>
    <div><AircraftSummary route={route} /></div>
    <div className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2"><CabinBadge profile={routeCabin(route.airlineCode, flight)} /></div>
    <div className="flex items-start gap-2"><CalendarDays size={15} className="mt-0.5 shrink-0 muted" aria-hidden="true" /><div>
      <p className="eyebrow mb-0.5">Planned dates</p><ScheduleSummary flight={flight} />
    </div></div>
    <div className="mt-auto border-t border-[var(--line)] pt-2"><SourceLink flight={flight} /></div>
  </article>;
}
