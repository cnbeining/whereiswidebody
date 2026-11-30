import { ArrowDown, ArrowDownAZ } from 'lucide-react';
import type { RouteListItem, RouteSort } from '../lib/api';
import { SORTS } from '../lib/filters';
import { formatDistance, routeCabin } from '../lib/format';
import { AircraftSummary, CabinBadge, FifthFreedom, RouteCities, RoutePair, ScheduleSummary, SourceLink } from './RouteCard';

interface Props { routes: RouteListItem[]; sort: RouteSort; onSort: (sort: RouteSort) => void; onOpen: (id: string) => void }
const columns: Array<{ title: string; sort?: RouteSort; ascending?: boolean }> = [
  { title: 'Route / distance', sort: 'distance' }, { title: 'Operating airline', sort: 'airline', ascending: true },
  { title: 'Aircraft' }, { title: 'Business cabin', sort: 'cabinRating' },
  { title: 'Planned dates', sort: 'nextDeparture', ascending: true }, { title: 'Source', sort: 'newest' },
];

function RouteRow({route, onOpen}: {route: RouteListItem; onOpen: Props['onOpen']}) {
  return <tr className="cursor-pointer border-b border-[var(--line)] last:border-0 hover:bg-[var(--tint)] focus-within:bg-[var(--tint)]"
    onClick={event => { if (!(event.target instanceof Element && event.target.closest('a, button'))) onOpen(route.id); }}>
    <td className="min-w-40 px-3 py-3"><button type="button" className="rounded text-base text-[var(--accent)]" onClick={() => onOpen(route.id)}><span className="sr-only">Open {route.airlineName} route </span><RoutePair route={route} /></button>
      <p className="text-xs muted"><RouteCities route={route} /></p><p className="mt-0.5 text-xs muted">{formatDistance(route.distanceKm)}</p>{route.isFifthFreedom && <FifthFreedom />}
    </td>
    <td className="min-w-32 px-3 py-3"><span className="rounded-md bg-[var(--tint)] px-1.5 py-0.5 font-mono text-xs font-bold text-[var(--accent)]">{route.airlineCode}</span><p className="mt-1 text-sm font-semibold">{route.airlineName}</p></td>
    <td className="min-w-36 px-3 py-3"><AircraftSummary route={route} /></td>
    <td className="min-w-32 px-3 py-3"><CabinBadge profile={routeCabin(route.airlineCode, route.flight)} /></td>
    <td className="min-w-48 px-3 py-3"><ScheduleSummary flight={route.flight} /></td>
    <td className="min-w-32 px-3 py-3"><SourceLink flight={route.flight} /></td>
  </tr>;
}

export function RouteTable({routes, sort, onSort, onOpen}: Props) {
  return <div className="panel overflow-x-auto rounded-xl" tabIndex={0} role="region" aria-label="Widebody route comparison, scroll for more columns">
    <table className="w-full text-left">
      <caption className="sr-only">Planned widebody route comparison</caption>
      <thead className="border-b border-[var(--line)] bg-[var(--surface)]">
        <tr>{columns.map(column => {
          const key = column.sort;
          const selected = key === sort;
          const Icon = column.ascending ? ArrowDownAZ : ArrowDown;
          return <th key={column.title} scope="col" aria-sort={selected ? column.ascending ? 'ascending' : 'descending' : undefined} className="px-3 py-2 text-xs whitespace-nowrap">
            {key ? <button type="button" className="inline-flex items-center gap-1 rounded py-1 font-bold hover:text-[var(--accent)]" title={SORTS[key]} onClick={() => onSort(key)}>{column.title} {selected && <Icon size={14} aria-hidden="true" />}</button> : column.title}
          </th>;
        })}</tr>
      </thead>
      <tbody className="align-top">{routes.map(route => <RouteRow key={route.id} route={route} onOpen={onOpen} />)}</tbody>
    </table>
  </div>;
}
