import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUpRight, Compass, Grid2X2, List, Plane } from 'lucide-react';
import { FilterBar } from './components/FilterBar';
import { Header } from './components/Header';
import { RecentArticlesPanel } from './components/RecentArticlesPanel';
import { RouteCard } from './components/RouteCard';
import { RouteDetailDrawer } from './components/RouteDetailDrawer';
import { RouteTable } from './components/RouteTable';
import { SweetSpotsStrip } from './components/SweetSpotsStrip';
import { fetchRoutes, fetchStats, routeParams, type RouteQuery } from './lib/api';
import { readFilters, SWEET_SPOTS, sweetSpots, type SweetSpot } from './lib/filters';
import { useApi } from './lib/useApi';

const NorthAmericaMap = lazy(() => import('./components/NorthAmericaMap'));
const THEME_KEY = 'whereiswidebody-theme';
type Theme = 'light' | 'dark';
type Browse = { filters: RouteQuery; view: 'explore' | 'intel'; spot?: SweetSpot; layout: 'cards' | 'table' };

function readBrowse(): Browse {
  const params = new URLSearchParams(window.location.search);
  return { filters: readFilters(params), view: params.get('view') === 'intel' ? 'intel' : 'explore',
    spot: sweetSpots.find(spot => spot === params.get('spot')), layout: params.get('layout') === 'table' ? 'table' : 'cards' };
}

function useBrowse() {
  const [browse, setBrowse] = useState(readBrowse);
  useEffect(() => {
    const sync = () => setBrowse(readBrowse());
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, []);

  function update(patch: Partial<Browse>, replace = false) {
    const next = { ...readBrowse(), ...patch };
    const params = routeParams(next.filters);
    if (next.view === 'intel') params.set('view', 'intel');
    if (next.layout === 'table') params.set('layout', 'table');
    if (next.spot) params.set('spot', next.spot);
    const url = new URL(window.location.href);
    url.search = params.toString();
    if (url.href === window.location.href) return;
    if (replace) window.history.replaceState(null, '', url);
    else window.history.pushState(null, '', url);
    setBrowse(readBrowse());
  }

  function changeFilters(patch: Partial<RouteQuery>) {
    update({ filters: { ...readBrowse().filters, ...patch } }, Object.keys(patch).length === 1 && 'search' in patch);
  }
  return { browse, update, changeFilters };
}

function savedTheme(): Theme | undefined {
  try {
    const value = window.localStorage.getItem(THEME_KEY);
    if (value === 'dark' || value === 'light') return value;
  } catch { /* The theme still works when storage is blocked. */ }
}

function useTheme() {
  const [system, setSystem] = useState(() => window.matchMedia('(prefers-color-scheme: dark)').matches);
  const [saved, setSaved] = useState(savedTheme);
  const theme = saved ?? (system ? 'dark' : 'light');
  useEffect(() => {
    const preference = window.matchMedia('(prefers-color-scheme: dark)');
    const sync = () => setSystem(preference.matches);
    preference.addEventListener('change', sync);
    return () => preference.removeEventListener('change', sync);
  }, []);
  useEffect(() => { document.documentElement.dataset.theme = theme; }, [theme]);
  return { theme, toggle: () => {
    const next = theme === 'light' ? 'dark' : 'light';
    try { window.localStorage.setItem(THEME_KEY, next); } catch { /* Keep this session's override. */ }
    setSaved(next);
  } };
}

const loadRoutes = (query: string, signal: AbortSignal) => fetchRoutes(readFilters(new URLSearchParams(query)), signal);

function useStats() {
  const [stats, setStats] = useState<Awaited<ReturnType<typeof fetchStats>>['data']>();
  const [statsError, setError] = useState(false);
  useEffect(() => {
    let controller: AbortController | undefined;
    function refresh() {
      controller?.abort();
      controller = new AbortController();
      const { signal } = controller;
      fetchStats(signal).then(({ data }) => {
        if (!signal.aborted) { setStats(data); setError(false); }
      }).catch(() => { if (!signal.aborted) setError(true); });
    }
    refresh();
    const timer = window.setInterval(refresh, 60_000);
    return () => { window.clearInterval(timer); controller?.abort(); };
  }, []);
  return { stats, statsError };
}

function Intro() {
  return (
    <section className="intro relative isolate overflow-hidden rounded-2xl px-6 py-8 sm:px-10 sm:py-11" aria-labelledby="title">
      <div className="intro-art" aria-hidden="true">
        <svg viewBox="0 0 470 280" fill="none">
          <path d="M12 234Q186 17 401 57M81 249Q232 107 429 172M160 252Q288 149 401 57" stroke="currentColor" strokeWidth="1.5" strokeDasharray="4 6"/>
          <path d="M84 248Q239 10 401 57" stroke="currentColor" strokeWidth="2"/>
          <circle cx="84" cy="248" r="5" fill="currentColor"/><circle cx="401" cy="57" r="5" fill="currentColor"/>
          <circle cx="401" cy="57" r="13" stroke="currentColor"/><circle cx="429" cy="172" r="4" fill="currentColor"/>
          <text x="345" y="40" fill="currentColor" fontSize="11" fontFamily="monospace">NORTH AMERICA</text>
        </svg>
      </div>
      <div className="relative max-w-[38rem]">
        <p className="mb-3 inline-flex items-center gap-2 font-mono text-xs font-semibold tracking-[.16em] text-sky-300 uppercase"><Compass size={15} /> Schedule intelligence</p>
        <h1 id="title" className="text-4xl leading-[1.02] font-semibold tracking-[-.055em] sm:text-5xl xl:text-6xl">Find the widebody.<br /><span className="text-sky-200">Know the seat.</span></h1>
        <p className="mt-4 max-w-md text-sm leading-6 text-slate-200 sm:text-base">Explore planned widebody flights within North America, from quick hops to transcons. Compare the aircraft, travel dates and business-class seats before booking.</p>
        <a href="#filter-routes" className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-white underline-offset-4 hover:underline">Explore the forecast <ArrowDown size={15} /></a>
      </div>
    </section>
  );
}

function RouteLoading() {
  return <section aria-label="Loading planned schedules" aria-busy="true" role="status" className="space-y-4">
    <span className="sr-only">Loading planned schedules…</span>
    <div className="skeleton h-56 rounded-2xl" />
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{[1, 2, 3].map(key => <div key={key} className="skeleton h-48 rounded-xl" />)}</div>
  </section>;
}

function Notice({heading, body, action, onAction}: {heading: string; body: string; action: string; onAction: () => void}) {
  return <section className="panel grid justify-items-center rounded-xl p-8 text-center sm:p-12">
    <Plane size={24} className="mb-3 muted" aria-hidden="true" />
    <h2 className="text-lg font-semibold">{heading}</h2>
    <p className="my-3 max-w-md text-sm muted">{body}</p>
    <button type="button" className="button" onClick={onAction}>{action}</button>
  </section>;
}

export function App() {
  const { browse, update, changeFilters } = useBrowse();
  const { stats, statsError } = useStats();
  const { theme, toggle } = useTheme();
  const [id, setId] = useState<string>();
  const { filters, spot, view, layout } = browse;
  const invalidDates = filters.dateFrom && filters.dateTo && filters.dateFrom > filters.dateTo;
  const key = view === 'explore' && !invalidDates ? routeParams({ ...filters, limit: filters.limit ?? 250, sort: filters.sort ?? 'cabinRating' }).toString() : null;
  const { data, error, retry } = useApi(loadRoutes, key);
  const counts = useMemo(() => Object.fromEntries(sweetSpots.map(spot => [spot, data?.data.filter(SWEET_SPOTS[spot].match).length ?? 0])) as Record<SweetSpot, number>, [data]);
  const routes = spot ? data?.data.filter(SWEET_SPOTS[spot].match) : data?.data;
  const clear = () => update({ filters: {}, spot: undefined });
  return <>
    <a className="sr-only focus:not-sr-only focus:absolute focus:z-20 focus:p-3 focus:bg-[var(--paper)]" href="#main-content">Skip to content</a>
    <Header stats={stats} statsError={statsError} view={view} onView={view => update({ view })} theme={theme} onTheme={toggle} />
    <main id="main-content" className="page-shell space-y-5 py-5 sm:space-y-6 sm:py-7">
      {view === 'intel' ? <RecentArticlesPanel /> : <>
        <Intro />
        <section id="filter-routes" aria-label="Route filters" className="scroll-mt-4">
          <FilterBar filters={filters} spotActive={!!spot} onChange={changeFilters} onClear={clear} stats={stats} />
        </section>
        {invalidDates ? <Notice heading="Check your travel dates" body="The To date must be on or after the From date." action="Clear travel dates" onAction={() => changeFilters({dateFrom: undefined, dateTo: undefined})} /> :
          error ? <Notice heading="Couldn’t load the forecast" body={error} action="Retry" onAction={retry} /> :
          data && routes ? <>
            <SweetSpotsStrip counts={counts} selected={spot} onSelect={value => update({ spot: spot === value ? undefined : value })} />
            {routes.length > 0 && <Suspense fallback={<div role="status" aria-label="Loading route map" className="skeleton h-56 rounded-2xl" />}>
              <NorthAmericaMap routes={routes} onOpen={setId} onOrigin={origin => changeFilters({ origin, search: undefined })} />
            </Suspense>}
            <section aria-labelledby="routes-title" className="space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div><p className="eyebrow mb-1">Flight deck</p><h2 id="routes-title" className="section-title">Planned routes</h2>
                  <p className="mt-1 text-sm muted" aria-live="polite">{routes.length.toLocaleString()} {routes.length === 1 ? 'route' : 'routes'} shown{data.total > data.data.length && ` · ${data.total.toLocaleString()} match base filters (narrow filters to see more)`}</p>
                </div>
                <div className="inline-flex gap-1" role="group" aria-label="Result layout">
                  <button className="button" aria-pressed={layout === 'cards'} onClick={() => update({ layout: 'cards' })}><Grid2X2 size={15} /> Cards</button>
                  <button className="button" aria-pressed={layout === 'table'} onClick={() => update({ layout: 'table' })}><List size={16} /> Table</button>
                </div>
              </div>
              {routes.length === 0 ? <Notice heading="No planned widebody routes match these filters" body="Try clearing filters or toggling ‘Include Past Archive’." action="Clear filters" onAction={clear} /> :
                layout === 'table' ? <RouteTable routes={routes} sort={filters.sort ?? 'cabinRating'} onSort={sort => changeFilters({ sort })} onOpen={setId} /> :
                  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{routes.map(route => <RouteCard key={route.id} route={route} onOpen={setId} />)}</div>}
            </section>
          </> : <RouteLoading />}
      </>}
    </main>
    <footer className="mt-4 border-t border-[var(--line)]">
      <div className="page-shell flex flex-wrap items-center justify-between gap-3 py-5 text-xs muted">
        <p>Forecasts are not guarantees. Confirm the operating aircraft and seat map before booking.</p>
        <a className="inline-flex items-center gap-1 font-semibold hover:underline" href="https://www.aeroroutes.com/" target="_blank" rel="noreferrer">Source: AeroRoutes <ArrowUpRight size={13} /></a>
      </div>
    </footer>
    {id && <RouteDetailDrawer key={id} id={id} selectedFlightId={routes?.find(route => route.id === id)?.flight.id} onClose={() => setId(undefined)} />}
  </>;
}
