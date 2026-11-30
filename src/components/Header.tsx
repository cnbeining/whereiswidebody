import { Activity, Moon, Plane, Sun } from 'lucide-react';
import type { StatsResponse } from '../lib/api';
import { relativeTime } from '../lib/format';

type View = 'explore' | 'intel';
interface Props {
  stats?: StatsResponse;
  statsError: boolean;
  view: View;
  onView: (view: View) => void;
  theme: 'light' | 'dark';
  onTheme: () => void;
}

export function Header({ stats, statsError, view, onView, theme, onTheme }: Props) {
  const last = stats?.lastSuccessfulSyncAt;
  const status = stats?.latestStatus;
  return <header className="border-b border-[var(--line)] bg-[var(--paper)]">
    <div className="page-shell flex flex-wrap items-center justify-between gap-x-5 gap-y-3 py-3.5">
      <div className="flex min-w-0 items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-[#102242] text-sky-200 dark:bg-[var(--tint)]"><Plane size={21} aria-hidden="true" /></span>
        <div><p className="text-xl font-bold tracking-[-.045em]">WhereIsWidebody</p><p className="text-xs muted">North America Widebody &amp; Lie-Flat Forecast</p></div>
      </div>
      <div className="flex flex-wrap items-center gap-2 lg:order-last">
        <div className="inline-flex flex-wrap items-center gap-1.5 rounded-lg bg-[var(--surface)] px-2.5 py-2 text-xs" title={last ? new Date(last).toUTCString() : undefined}>
          <Activity size={14} aria-hidden="true" className="text-[var(--accent)]" />
          {stats ? <><span className="font-semibold">{last ? <>Last sync · <time dateTime={last}>{relativeTime(last)}</time></> : 'No successful sync yet'}</span>
            <span className="muted">· {stats.parsedArticles.toLocaleString()} articles parsed · {stats.activeRoutes.toLocaleString()} active routes</span>
            {statsError && <span className="text-[var(--advisory)]">· Refresh unavailable</span>}
            {status && !['success', 'running'].includes(status) && <span className="text-[var(--advisory)]">· Latest: {status}</span>}
          </> : <span className="muted">{statsError ? 'Sync status unavailable' : 'Checking sync status…'}</span>}
        </div>
        <button className="button" type="button" aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'} onClick={onTheme}>
          {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
        </button>
      </div>
      <nav className="flex gap-2" aria-label="Primary views">
        <button className="button" type="button" aria-current={view === 'explore' ? 'page' : undefined} onClick={() => onView('explore')}>Explore Routes</button>
        <button className="button" type="button" aria-current={view === 'intel' ? 'page' : undefined} onClick={() => onView('intel')}>AeroRoutes Intel</button>
      </nav>
    </div>
  </header>;
}
