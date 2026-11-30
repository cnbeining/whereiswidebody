import { useEffect, useRef } from 'react';
import { ArrowRight, ArrowUpRight, Armchair, CalendarDays, ChevronRight, CircleAlert, X } from 'lucide-react';
import { AIRPORTS_BY_IATA } from '@shared/airports';
import type { CabinProfile } from '@shared/types';
import { fetchRouteDetail, type DetailFlight, type RouteDetailResponse } from '../lib/api';
import { formatDate, formatDays, formatDistance, routeCabin, sourceUrl } from '../lib/format';
import { useApi } from '../lib/useApi';
import { CabinBadge, FifthFreedom, RoutePair, ScheduleSummary } from './RouteCard';

const advisory = "Planned schedule forecast from AeroRoutes. Always confirm operating aircraft and seat map on the airline's booking page before purchasing.";

function CabinIntelligence({profile, aircraft}: {profile: CabinProfile; aircraft: string}) {
  const flags = [
    ['Lie-flat', profile.isLieFlat],
    ['Direct aisle', profile.tags.includes('direct-aisle') ? true : profile.tier === 'unknown' || profile.tags.includes('high-density-warn') ? null : false],
    ['Sliding door', profile.hasSuiteDoor],
  ] as const;
  return <section aria-labelledby="seat-intel" className="panel space-y-3 rounded-xl p-4 sm:p-5">
    <div><p className="eyebrow mb-1 flex items-center gap-1.5"><Armchair size={14} /> {aircraft}</p><h3 id="seat-intel" className="section-title">Business Class Seat Intelligence</h3></div>
    <CabinBadge profile={profile} />
    <p className="text-sm muted">Cabin layout: <strong className="font-mono">{profile.layout ?? 'Unconfirmed'}</strong></p>
    <ul className="flex flex-wrap gap-2" aria-label="Cabin amenities">
      {flags.map(([label, value]) => <li key={label} className="rounded border border-[var(--line)] px-2 py-1 text-xs font-semibold">{label} · {value === null ? 'Unconfirmed' : value ? 'Yes' : 'No'}</li>)}
    </ul>
    {profile.pros.length > 0 && <div><p className="text-sm font-semibold">What to look forward to</p><ul className="mt-1 list-disc space-y-1 pl-5 text-sm muted">{profile.pros.map(pro => <li key={pro}>{pro}</li>)}</ul></div>}
    {profile.warnings.length > 0 && <div><p className="text-sm font-semibold text-[var(--advisory)]">What to check</p><ul className="mt-1 list-disc space-y-1 pl-5 text-sm muted">{profile.warnings.map(warning => <li key={warning}>{warning}</li>)}</ul></div>}
  </section>;
}

function Slice({flight, airline}: {flight: DetailFlight; airline: string}) {
  const url = sourceUrl(flight.articleUrl);
  const dayOffset = flight.arrivalTime && flight.arrivalDayOffset ? (flight.arrivalDayOffset > 0 ? '+' : '') + flight.arrivalDayOffset : '';
  return <li className="panel space-y-2.5 rounded-xl p-4 sm:p-5">
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div><p className="font-mono text-lg font-bold">{flight.flightNo ?? 'Flight no. unconfirmed'}</p><p className="mt-0.5 text-xs muted"><span className="font-mono font-bold">{flight.aircraftCode}</span> · {flight.aircraftName}</p></div>
      <CabinBadge profile={flight.cabinProfile ?? routeCabin(airline, flight)} />
    </div>
    <p className="flex flex-wrap items-center gap-2 font-mono text-sm" title="Departure and arrival are local airport times">
      <span>{flight.departureTime ?? '—'}</span><ArrowRight size={14} aria-label="to" /><span>{flight.arrivalTime ?? '—'}{dayOffset && <sup className="ml-0.5 text-[var(--accent)]">{dayOffset}</sup>}</span><span className="font-sans text-xs muted">local · {formatDays(flight.dayMask)}</span>
    </p>
    <ScheduleSummary flight={flight} />
    {flight.evidence && <blockquote className="border-l-2 border-[var(--line)] pl-3 text-sm break-words whitespace-pre-wrap muted">{flight.evidence}</blockquote>}
    {url ? <a href={url} target="_blank" rel="noreferrer" className="inline-flex flex-wrap items-center gap-1 text-sm font-semibold text-[var(--accent)] hover:underline">
      {flight.articleTitle ?? 'Read AeroRoutes article'} <ArrowUpRight size={14} aria-hidden="true" />
    </a> : <span className="text-xs muted">AeroRoutes link unavailable</span>}
    <p className="text-xs muted">AeroRoutes · {formatDate(flight.articlePublishedAt)}</p>
  </li>;
}

function RouteIntel({route, selectedFlightId}: {route: RouteDetailResponse; selectedFlightId?: string}) {
  const primary: DetailFlight | undefined = route.flights.find(flight => flight.id === selectedFlightId) ??
    route.flights.find(flight => flight.id === route.flight?.id) ?? route.flight ?? route.flights[0];
  const profile = primary ? primary.cabinProfile ?? routeCabin(route.airlineCode, primary) : null;
  const from = route.originAirport ?? AIRPORTS_BY_IATA[route.origin];
  const to = route.destinationAirport ?? AIRPORTS_BY_IATA[route.destination];
  const minutes = Math.round(route.distanceKm / 820 * 60 + 30);
  const lookup = 'https://www.google.com/travel/flights?q=' + encodeURIComponent('Business class flights from ' + route.origin + ' to ' + route.destination + ' on ' + route.airlineName);
  return <div className="space-y-4 p-4 sm:p-6">
    <div>
      <p className="text-3xl"><RoutePair route={route} /></p>
      <p className="text-sm muted">{from?.city ?? route.origin} → {to?.city ?? route.destination}</p>
      <p className="mt-2 flex flex-wrap items-center gap-2 text-sm font-semibold">{route.airlineName} {route.isFifthFreedom && <FifthFreedom />}</p>
      <p className="mt-1 text-sm muted">{formatDistance(route.distanceKm)} · approx. {Math.floor(minutes / 60)}h {minutes % 60}m</p>
      <a className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-[var(--accent)] hover:underline" href={lookup} target="_blank" rel="noreferrer">Search Google Flights <ArrowUpRight size={14} /></a>
    </div>
    <div className="flex items-start gap-2 rounded-xl border border-[var(--line)] bg-[var(--paper)] p-3 text-sm text-[var(--advisory)]">
      <CircleAlert size={18} className="mt-0.5 shrink-0" aria-hidden="true" /><p>{advisory}</p>
    </div>
    {profile && primary && <CabinIntelligence profile={profile} aircraft={primary.aircraftName} />}
    <section aria-labelledby="schedule-slices">
      <p className="eyebrow mb-1 flex items-center gap-1.5"><CalendarDays size={14} /> AeroRoutes evidence</p>
      <h3 id="schedule-slices" className="section-title mb-2">Planned Schedule Slices</h3>
      <p className="mb-3 text-sm muted">All extracted dates for this corridor, including other equipment or archived periods. Times are local.</p>
      {route.flights.length ? <ol className="space-y-3">{route.flights.map(flight => <Slice key={flight.id} flight={flight} airline={route.airlineCode} />)}</ol> : <p className="text-sm muted">No extracted schedule slices are available.</p>}
    </section>
  </div>;
}

export function RouteDetailDrawer({id, onClose, selectedFlightId}: {id: string; onClose: () => void; selectedFlightId?: string}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const { data, error, retry } = useApi(fetchRouteDetail, id);
  useEffect(() => {
    const modal = dialog.current;
    if (!modal) return;
    const opener = document.activeElement;
    const overflow = document.body.style.overflow;
    modal.showModal();
    closeButton.current?.focus();
    document.body.style.overflow = 'hidden';
    return () => { modal.close(); document.body.style.overflow = overflow; if (opener instanceof HTMLElement || opener instanceof SVGElement) opener.focus(); };
  }, []);
  return <dialog ref={dialog} className="route-drawer" aria-labelledby="drawer-title"
    onCancel={event => { event.preventDefault(); onClose(); }} onClick={event => { if (event.target === dialog.current) onClose(); }}>
    <div className="min-h-full">
      <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-[var(--line)] bg-[var(--paper)] px-4 py-3 sm:px-6">
        <h2 id="drawer-title" className="eyebrow flex items-center gap-1.5">Forecast <ChevronRight size={14} aria-hidden="true" /> Route briefing</h2>
        <button ref={closeButton} type="button" className="button" aria-label="Close route briefing" onClick={onClose}><X size={18} /></button>
      </header>
      {data ? <RouteIntel route={data.data} selectedFlightId={selectedFlightId} /> : error ? <div className="p-5" role="alert"><p className="mb-3 text-sm">{error}</p><button type="button" className="button" onClick={retry}>Retry</button></div> :
        <div className="space-y-3 p-5" role="status" aria-busy="true"><p className="sr-only">Loading route briefing…</p><div className="skeleton h-24 rounded-lg" /><div className="skeleton h-48 rounded-xl" /></div>}
    </div>
  </dialog>;
}
