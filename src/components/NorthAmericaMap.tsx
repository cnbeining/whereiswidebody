import { useMemo, useState, type KeyboardEvent } from 'react';
import { ChevronDown, Map as MapIcon } from 'lucide-react';
import { AIRPORTS_BY_IATA } from '@shared/airports';
import type { Airport } from '@shared/types';
import type { RouteListItem } from '../lib/api';
import { CABIN_TIERS, cabinProduct, dateRange, routeCabin } from '../lib/format';
import { ALASKA, HAWAII, MAIN, alaskaLand, hawaiiLand, mainLakes, mainLand } from './mapGeography';

interface Props { routes: RouteListItem[]; onOpen: (id: string) => void; onOrigin: (iata: string) => void }
type Point = [number, number];
type Bounds = typeof MAIN | typeof ALASKA | typeof HAWAII;
const degree = Math.PI / 180;

function project(lon: number, lat: number, [west, east, south, north, x, y, w, h]: Bounds): Point {
  return [x + w * (lon - west) / (east - west), y + h * (north - lat) / (north - south)];
}

function boundsFor(airport: Airport): Bounds {
  if (airport.state === 'AK') return ALASKA;
  if (airport.state === 'HI') return HAWAII;
  return MAIN;
}

function center(a: Airport, b: Airport): Point {
  const xyz = ({longitude, latitude}: Airport) => {
    const lon = longitude * degree, lat = latitude * degree;
    return [Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat)];
  };
  const right = xyz(b);
  const [x, y, z] = xyz(a).map((v, i) => v + right[i]);
  return [Math.atan2(y, x) / degree, Math.atan2(z, Math.hypot(x, y)) / degree];
}

function arc(a: Airport, b: Airport, offset: number): string {
  const box = boundsFor(a);
  const otherBox = boundsFor(b);
  const [x1,y1] = project(a.longitude, a.latitude, box);
  const [x2,y2] = project(b.longitude, b.latitude, otherBox);
  const x = (x1 + x2) / 2, y = (y1 + y2) / 2;
  const dist = Math.hypot(x2 - x1, y2 - y1);
  if (dist === 0) return `M${x1 + 3},${y1}a7,7 0 1 0 -6,0`;
  const [mx,my] = box === otherBox ? project(...center(a,b), box) : [x, y - Math.min(70, dist / 5)];
  const cx = 2 * mx - x + (y2 - y1) / dist * offset;
  const cy = 2 * my - y - (x2 - x1) / dist * offset;
  return `M${x1},${y1} Q${cx},${cy} ${x2},${y2}`;
}

function chart(routes: RouteListItem[]) {
  const counts = new Map<Airport, number>();
  const overlap = new Map<string, number>();
  const arcs = routes.flatMap(route => {
    const a = AIRPORTS_BY_IATA[route.origin], b = AIRPORTS_BY_IATA[route.destination];
    if (!a || !b) return [];
    for (const airport of [a,b]) counts.set(airport, (counts.get(airport) ?? 0) + 1);
    const pair = [a.iata, b.iata].sort().join(':');
    const index = overlap.get(pair) ?? 0;
    overlap.set(pair, index + 1);
    const offset = Math.ceil(index / 2) * (index % 2 ? 12 : -12) * (a.iata < b.iata ? 1 : -1);
    const { flight } = route;
    const profile = routeCabin(route.airlineCode, flight);
    const tier = CABIN_TIERS[profile.tier];
    const title = [route.airlineCode, a.iata + ' → ' + b.iata, flight.aircraftCode, cabinProduct(profile), tier.label, dateRange(flight.validFrom, flight.validTo)].join(' · ');
    return [{ id: route.id, path: arc(a,b,offset), color: tier.color, title }];
  });
  const labels: Point[] = [];
  const hubs = [...counts].sort((a,b) => b[1] - a[1]).map(([airport, count]) => {
    const [x,y] = project(airport.longitude, airport.latitude, boundsFor(airport));
    const label = labels.length < 16 && labels.every(([lx,ly]) => Math.abs(lx - x) > 36 || Math.abs(ly - y) > 18);
    if (label) labels.push([x,y]);
    return { airport, x, y, count, label };
  });
  return { arcs, hubs };
}

function Basemap() {
  return <g aria-hidden="true" pointerEvents="none">
    <g className="map-land"><path d={mainLand}/></g>
    <path d={mainLakes} className="map-water" />
    <text className="map-label" x="365" y="101">CANADA</text>
    <text className="map-label" x="397" y="211">UNITED STATES</text>
    <text className="map-label" x="396" y="354">MEXICO</text>
    <text className="map-label" x="661" y="298">CARIBBEAN</text>
    <text className="map-label" x="493" y="424">CENTRAL AMERICA</text>
    <text className="map-label" x="29" y="290">PACIFIC OCEAN</text>
    <text className="map-label" x="731" y="235">ATLANTIC OCEAN</text>
    <rect x="17" y="335" width="144" height="105" rx="7" className="map-inset" />
    <rect x="167" y="335" width="144" height="105" rx="7" className="map-inset" />
    <text className="map-label" x="27" y="351">HAWAII · INSET</text>
    <text className="map-label" x="177" y="351">ALASKA · INSET</text>
    <g className="map-land"><path d={hawaiiLand}/><path d={alaskaLand}/></g>
  </g>;
}

function activate(event: KeyboardEvent<SVGElement>, callback: () => void) {
  if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); callback(); }
}

function RouteChart({routes,onOpen,onOrigin}: Props) {
  const { arcs, hubs } = useMemo(() => chart(routes), [routes]);
  const [hover, setHover] = useState<string>();
  const selected = arcs.find(arc => arc.id === hover);
  return <div className="relative">
    <svg viewBox="0 0 900 460" role="group" aria-label="North America widebody route map" className="map-chart block w-full">
      <Basemap />
      {arcs.map(({id, path, color, title}) => <g key={id} role="button" tabIndex={0} aria-label={'Open route: ' + title} className="map-link"
        onPointerEnter={() => setHover(id)} onPointerLeave={() => setHover(current => current === id ? undefined : current)}
        onFocus={() => setHover(id)} onBlur={() => setHover(current => current === id ? undefined : current)}
        onClick={() => onOpen(id)} onKeyDown={event => activate(event, () => onOpen(id))}>
        <path d={path} fill="none" stroke={color} strokeWidth="1.8" opacity={hover && hover !== id ? .23 : .77} pointerEvents="none" vectorEffect="non-scaling-stroke" />
        <path d={path} fill="none" stroke="transparent" strokeWidth="10" vectorEffect="non-scaling-stroke" />
      </g>)}
      {selected && <path d={selected.path} fill="none" stroke={selected.color} strokeWidth="3" pointerEvents="none" vectorEffect="non-scaling-stroke" />}
      {hubs.map(({airport,x,y,count,label}) => <g key={airport.iata} transform={`translate(${x},${y})`} role={label ? 'button' : undefined} tabIndex={label ? 0 : undefined}
        aria-label={label ? `Filter origin to ${airport.iata}, ${airport.city}` : undefined} pointerEvents={label ? undefined : 'none'} className={label ? 'map-link' : undefined}
        onClick={label ? () => onOrigin(airport.iata) : undefined} onKeyDown={label ? event => activate(event, () => onOrigin(airport.iata)) : undefined}>
        <circle r={Math.min(7.3,2.8 + Math.sqrt(count))} fill="var(--ink)" stroke="var(--paper)" strokeWidth="1.2" />
        {label && <text x="7" y="-6" className="map-iata">{airport.iata}</text>}
      </g>)}
    </svg>
    {selected && <div aria-hidden="true" className="panel pointer-events-none absolute top-2 right-2 max-w-[min(90%,28rem)] rounded-lg p-2 text-xs font-semibold shadow-md">{selected.title}</div>}
    {!arcs.length && <p className="p-3 text-sm muted">No airport coordinates for these routes. See the route list below.</p>}
  </div>;
}

export default function NorthAmericaMap(props: Props) {
  const [open, setOpen] = useState(() => !window.matchMedia('(max-width: 639px)').matches);
  return <section aria-labelledby="map-title" className="panel overflow-hidden rounded-2xl">
    <div className="flex flex-wrap items-center justify-between gap-2 p-4 sm:px-5">
      <div><p className="eyebrow mb-1 flex items-center gap-2"><MapIcon size={14} /> Network chart</p><h2 id="map-title" className="section-title">North America route map</h2></div>
      <button className="button" type="button" aria-expanded={open} aria-controls="route-chart" onClick={() => setOpen(v => !v)}><ChevronDown size={16} className={open ? 'rotate-180' : ''} /> {open ? 'Hide map' : 'Show map'}</button>
    </div>
    <div id="route-chart" hidden={!open}>
      {open && <RouteChart {...props} />}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--line)] px-4 py-3 text-xs sm:px-5">
        <div className="flex flex-wrap gap-x-3 gap-y-1" aria-label="Cabin tier legend">{Object.values(CABIN_TIERS).map(tier => <span key={tier.label} className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full" style={{backgroundColor: tier.color}} />{tier.label}</span>)}</div>
        <p className="muted">Select an arc for details or a hub to set origin. Insets not to scale · Natural Earth.</p>
      </div>
    </div>
  </section>;
}
