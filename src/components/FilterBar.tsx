import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { ArrowLeftRight, CalendarDays, Search, SlidersHorizontal, X } from 'lucide-react';
import { AIRLINES_BY_CODE, AIRPORTS, AIRPORTS_BY_IATA } from '@shared/airports';
import { WIDEBODY_SPECS } from '@shared/aircraft';
import type { RouteQuery, RouteSort, StatsResponse } from '../lib/api';
import { REGIONS, SORTS } from '../lib/filters';

const familyOptions = ['777', '787', '767', 'A350', 'A330', 'A380', '747'];
const countryNames = new Intl.DisplayNames(['en'], { type: 'region' });
const normalize = (value: string) => value.normalize('NFKD').replace(/\p{M}/gu, '').trim().toLowerCase();
const directory = AIRPORTS.map(airport => ({ airport, text: normalize([airport.iata, airport.city, airport.name, ...airport.aliases].join(' ')) }));
const cabinOptions = [
  ['All Cabins', {}], ['Tier S · Suites w/ Doors', { cabinTier: 'S', suiteOnly: true }],
  ['Lie-Flat Only', { lieFlatOnly: true }], ['Tier S & A · 1-2-1 Direct Aisle', { cabinTier: 'S,A', lieFlatOnly: true }],
] as const satisfies ReadonlyArray<readonly [string, Partial<RouteQuery>]>;
const seasons = [ ['Winter 26/27', '2026-10-25', '2027-03-27'], ['Summer 27', '2027-03-28', '2027-10-30'] ] as const;

interface AirportProps { label: string; value?: string; onChange: (value?: string) => void }
function AirportInput({ label, value, onChange }: AirportProps) {
  const id = useId();
  const [draft, setDraft] = useState(value ?? '');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const matches = useMemo(() => {
    const query = normalize(draft);
    return directory.filter(item => item.text.includes(query)).sort((a, b) => Number(normalize(b.airport.iata) === query) - Number(normalize(a.airport.iata) === query)).slice(0, 8);
  }, [draft]);
  useEffect(() => { setDraft(value ?? ''); setOpen(false); setActive(-1); }, [value]);
  const close = () => { setOpen(false); setActive(-1); };
  const choose = (code?: string) => { onChange(code); setDraft(code ?? ''); close(); };
  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Escape' && open) { event.preventDefault(); setDraft(value ?? ''); close(); }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault(); setOpen(true);
      setActive(index => matches.length ? (index < 0 ? (event.key === 'ArrowDown' ? 0 : matches.length - 1) : (index + (event.key === 'ArrowDown' ? 1 : -1) + matches.length) % matches.length) : -1);
    }
    if (event.key === 'Enter' && open) {
      event.preventDefault();
      const code = matches[active]?.airport.iata ?? AIRPORTS_BY_IATA[draft.trim().toUpperCase()]?.iata ?? (matches.length === 1 ? matches[0].airport.iata : undefined);
      if (code) choose(code);
    }
  }
  return <div className="relative min-w-0">
    <label className="mb-1 block text-xs font-semibold" htmlFor={id}>{label}</label>
    <div className="relative">
      <input id={id} className="control w-full pr-8 font-mono" role="combobox" autoComplete="off" aria-autocomplete="list" aria-expanded={open}
        aria-controls={open ? id + '-airports' : undefined} aria-activedescendant={open && active >= 0 ? id + '-' + active : undefined}
        placeholder="IATA or city" value={draft} maxLength={60} onFocus={() => setOpen(true)} onBlur={() => { setDraft(value ?? ''); close(); }}
        onChange={event => { setDraft(event.target.value); setActive(-1); setOpen(true); }} onKeyDown={onKeyDown} />
      {value && <button type="button" aria-label={'Clear ' + label.toLowerCase()} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 muted" onClick={() => choose()}><X size={13}/></button>}
    </div>
    {open && <ul id={id + '-airports'} role="listbox" aria-label={label + ' airports'} className="panel absolute z-20 mt-1 w-64 max-w-[85vw] rounded-lg p-1 shadow-lg">
      {matches.length ? matches.map(({ airport }, index) => <li key={airport.iata} id={id + '-' + index} role="option" aria-selected={active === index}
        className="flex cursor-pointer gap-2 rounded px-2 py-2 text-sm hover:bg-[var(--tint)] aria-selected:bg-[var(--tint)]"
        onPointerDown={event => event.preventDefault()} onClick={() => choose(airport.iata)}>
        <span className="font-mono font-bold">{airport.iata}</span><span>{airport.city}, <span className="muted">{countryNames.of(airport.country)}</span></span>
      </li>) : <li role="option" aria-disabled="true" aria-selected="false" className="px-2 py-2 text-xs muted">No matching airports</li>}
    </ul>}
  </div>;
}

function TextSearch({value, onSearch}: {value: string; onSearch: (value?: string) => void}) {
  const [draft, setDraft] = useState(value);
  const timeout = useRef<number | undefined>(undefined);
  useEffect(() => {
    const reset = () => window.clearTimeout(timeout.current);
    const navigate = () => { reset(); setDraft(new URLSearchParams(window.location.search).get('search')?.trim().slice(0, 80) ?? ''); };
    window.addEventListener('popstate', navigate);
    setDraft(value);
    return () => { reset(); window.removeEventListener('popstate', navigate); };
  }, [value]);
  return <label className="min-w-0 flex-1 text-xs font-semibold">Search forecast
    <span className="relative mt-1 block"><Search size={15} className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 muted" aria-hidden="true" />
      <input type="search" className="control w-full pl-8 font-normal" value={draft} maxLength={80} placeholder="City, airline, equipment or flight number"
        onChange={event => {
          const next = event.target.value;
          setDraft(next);
          window.clearTimeout(timeout.current);
          timeout.current = window.setTimeout(() => onSearch(next.trim() || undefined), 250);
        }} />
    </span>
  </label>;
}

interface Props { filters: RouteQuery; onChange: (patch: Partial<RouteQuery>) => void; onClear: () => void; stats?: StatsResponse }
type FilterProps = Pick<Props, 'filters' | 'onChange'>;
function TravelDates({filters, onChange}: FilterProps) {
  return <fieldset className="space-y-2">
    <legend className="flex items-center gap-1.5 text-xs font-semibold"><CalendarDays size={14} /> Travel dates</legend>
    <div className="flex flex-wrap items-end gap-2">
      <label className="text-xs muted">From<input className="control mt-1 block" type="date" value={filters.dateFrom ?? ''} onChange={event => onChange({ dateFrom: event.target.value || undefined })} /></label>
      <label className="text-xs muted">To<input className="control mt-1 block" type="date" value={filters.dateTo ?? ''} onChange={event => onChange({ dateTo: event.target.value || undefined })} /></label>
      <button type="button" className="button" aria-pressed={!filters.dateFrom && !filters.dateTo && !filters.includeExpired} onClick={() => onChange({ dateFrom: undefined, dateTo: undefined, includeExpired: undefined })}>Active &amp; Upcoming</button>
      {seasons.map(([label, dateFrom, dateTo]) => <button type="button" key={label} className="button" aria-pressed={filters.dateFrom === dateFrom && filters.dateTo === dateTo} onClick={() => onChange({ dateFrom, dateTo, includeExpired: undefined })}>{label}</button>)}
      <button type="button" className="button" aria-pressed={!!filters.includeExpired} onClick={() => onChange({ includeExpired: !filters.includeExpired || undefined })}>Include Past Archive</button>
    </div>
  </fieldset>;
}

function QuickFilters({filters, onChange}: FilterProps) {
  return <div className="grid gap-4 xl:grid-cols-[auto_1fr]">
    <fieldset><legend className="mb-1.5 text-xs font-semibold">Region</legend><div className="flex flex-wrap gap-1.5">
      {[undefined, ...REGIONS].map(region => <button type="button" key={region ?? 'All'} className="button" aria-pressed={filters.region === region} onClick={() => onChange({ region })}>{region ?? 'All'}</button>)}
    </div></fieldset>
    <fieldset><legend className="mb-1.5 text-xs font-semibold">Cabin experience</legend><div className="flex flex-wrap gap-1.5">
      {cabinOptions.map(([label, options]) => {
        const patch = { cabinTier: undefined, suiteOnly: undefined, lieFlatOnly: undefined, ...options } as Partial<RouteQuery>;
        const active = filters.cabinTier === patch.cabinTier && filters.suiteOnly === patch.suiteOnly && filters.lieFlatOnly === patch.lieFlatOnly;
        return <button type="button" key={label} className="button" aria-pressed={active} onClick={() => onChange(patch)}>{label}</button>;
      })}
    </div></fieldset>
  </div>;
}

function FlightSelectors({filters, onChange, stats}: Omit<Props, 'onClear'>) {
  const carriers = new Map(Object.values(AIRLINES_BY_CODE).filter(airline => airline.isNorthAmericaCarrier).map(({code, name}) => [code, name]));
  if (filters.airline && !carriers.has(filters.airline)) carriers.set(filters.airline, AIRLINES_BY_CODE[filters.airline]?.name ?? filters.airline);
  stats?.airlines?.forEach(({code, name}) => carriers.set(code, name));
  return <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-end gap-2 lg:grid-cols-[1fr_auto_1fr_1.15fr_1fr]">
    <AirportInput label="Origin" value={filters.origin} onChange={origin => onChange({ origin })} />
    <button type="button" className="button" aria-label="Swap origin and destination" onClick={() => onChange({ origin: filters.destination, destination: filters.origin })}><ArrowLeftRight size={16} /></button>
    <AirportInput label="Destination" value={filters.destination} onChange={destination => onChange({ destination })} />
    <div className="col-span-3 grid grid-cols-2 gap-2 lg:contents">
      <label className="min-w-0 text-xs font-semibold">Airline<select className="control mt-1 block w-full" value={filters.airline ?? ''} onChange={event => onChange({ airline: event.target.value || undefined })}>
        <option value="">All airlines</option>{[...carriers].sort((a,b) => a[1].localeCompare(b[1])).map(([code, name]) => <option key={code} value={code}>{name} · {code}</option>)}
      </select></label>
      <label className="min-w-0 text-xs font-semibold">Aircraft family<select className="control mt-1 block w-full" value={filters.aircraft ?? ''} onChange={event => onChange({ aircraft: event.target.value || undefined })}>
        <option value="">All widebodies</option>{familyOptions.map(family => <option key={family}>{family}</option>)}
        {filters.aircraft && !familyOptions.includes(filters.aircraft) && <option value={filters.aircraft}>{WIDEBODY_SPECS[filters.aircraft]?.name ?? filters.aircraft}</option>}
      </select></label>
    </div>
  </div>;
}

export function FilterBar({filters, onChange, onClear, stats, spotActive}: Props & {spotActive: boolean}) {
  const [searchKey, resetSearch] = useState(0);
  return <div className="panel space-y-4 rounded-2xl p-4 sm:p-5">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="eyebrow flex items-center gap-2"><SlidersHorizontal size={16} /> Flight filters</h2>
      {(spotActive || Object.values(filters).some(Boolean)) && <button type="button" className="button" onClick={() => { resetSearch(n => n + 1); onClear(); }}><X size={14} /> Clear Filters</button>}
    </div>
    <FlightSelectors filters={filters} onChange={onChange} stats={stats} />
    <QuickFilters filters={filters} onChange={onChange} />
    <TravelDates filters={filters} onChange={onChange} />
    <div className="flex flex-col gap-2 sm:flex-row">
      <TextSearch key={searchKey} value={filters.search ?? ''} onSearch={search => onChange({ search })} />
      <label className="text-xs font-semibold">Sort<select className="control mt-1 block w-full sm:w-48" value={filters.sort ?? 'cabinRating'} onChange={event => onChange({ sort: event.target.value as RouteSort })}>
        {Object.entries(SORTS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select></label>
    </div>
  </div>;
}
