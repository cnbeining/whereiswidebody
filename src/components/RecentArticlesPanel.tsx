import { ArrowUpRight, Newspaper } from 'lucide-react';
import { fetchArticles, type ArticleListItem } from '../lib/api';
import { formatDate, sourceUrl } from '../lib/format';
import { useApi } from '../lib/useApi';
import { useState } from 'react';

function Article({article}: {article: ArticleListItem}) {
  const url = sourceUrl(article.canonicalUrl);
  const count = article.matchedRouteCount;
  return <li className="panel flex flex-col gap-2 rounded-xl p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
    <div className="min-w-0">
      <p className="eyebrow mb-1">AeroRoutes · {formatDate(article.publishedAt)}</p>
      <h2 className="text-lg font-semibold leading-tight">{url ? <a href={url} className="hover:text-[var(--accent)] hover:underline" target="_blank" rel="noreferrer">
        {article.title} <ArrowUpRight size={16} className="inline-block text-[var(--accent)]" aria-hidden="true" />
      </a> : article.title}</h2>
      <div className="mt-2 flex flex-wrap gap-2 text-xs muted">{[article.airlineTag, article.season].filter(Boolean).map((label, i) => <span key={i} className="rounded border border-[var(--line)] px-2 py-0.5">{label}</span>)}</div>
    </div>
    <p className="shrink-0 font-mono text-xs muted">{typeof count === 'number' ? count + (count === 1 ? ' matched route' : ' matched routes') : 'Match count unavailable'}</p>
  </li>;
}

export function RecentArticlesPanel() {
  const [matched, setMatched] = useState(true);
  const { data, error, retry } = useApi(fetchArticles, matched);
  return <section className="space-y-4" aria-labelledby="intel-title">
    <header className="panel rounded-2xl p-5 sm:p-8">
      <p className="eyebrow mb-2 flex items-center gap-2"><Newspaper size={16} /> Source desk</p>
      <h1 id="intel-title" className="text-3xl font-bold tracking-tight sm:text-4xl">AeroRoutes Intel</h1>
      <p className="mt-2 max-w-xl text-sm muted">Read the original airline schedule updates and see which articles contributed to the North American widebody forecast.</p>
      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Article match filter">
        <button type="button" className="button" aria-pressed={matched} onClick={() => setMatched(true)}>Matched North America Widebody</button>
        <button type="button" className="button" aria-pressed={!matched} onClick={() => setMatched(false)}>All Recent AeroRoutes</button>
      </div>
    </header>
    {error ? <div className="panel rounded-xl p-5" role="alert"><p className="mb-3 text-sm">{error}</p><button type="button" className="button" onClick={retry}>Retry</button></div> :
      data?.data.length ? <ul className="space-y-2">{data.data.map(article => <Article key={article.id} article={article} />)}</ul> : data ?
        <p role="status" className="panel rounded-xl p-5 text-sm muted">{matched ? 'No recent articles match North American widebody routes. Try All Recent AeroRoutes.' : 'No recent articles are available.'}</p> :
        <div role="status" aria-busy="true" className="space-y-2"><p className="sr-only">Loading AeroRoutes articles…</p>{[1,2,3].map(key => <div key={key} className="skeleton h-24 rounded-xl" />)}</div>}
  </section>;
}
