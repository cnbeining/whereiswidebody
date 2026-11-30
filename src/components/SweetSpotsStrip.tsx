import { Armchair, Crown, PlaneTakeoff, Route, Sun } from 'lucide-react';
import { SWEET_SPOTS, sweetSpots, type SweetSpot } from '../lib/filters';

const icons = { suites: Crown, short: PlaneTakeoff, transcon: Route, sun: Sun, dense: Armchair };
const colors = { suites: 'var(--tier-s)', short: 'var(--accent)', transcon: 'var(--tier-a)', sun: 'var(--tier-b)', dense: 'var(--tier-c)' };
interface Props { counts: Record<SweetSpot, number>; selected?: SweetSpot; onSelect: (spot: SweetSpot) => void }

export function SweetSpotsStrip({ counts, selected, onSelect }: Props) {
  return <section aria-labelledby="sweet-spots" className="space-y-3">
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <h2 id="sweet-spots" className="section-title">Biz Class Sweet Spots</h2>
      <p className="text-xs muted">Based on the loaded route summaries</p>
    </div>
    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
      {sweetSpots.map(spot => {
        const Icon = icons[spot];
        return <button key={spot} type="button" className="button !flex-col !items-stretch !justify-start !rounded-xl !p-3 !text-left disabled:opacity-65"
          aria-pressed={selected === spot} disabled={!counts[spot] && selected !== spot} onClick={() => onSelect(spot)}>
          <span className="flex items-center justify-between" style={{ color: colors[spot] }}><Icon size={18} aria-hidden="true" /><span className="font-mono text-sm">{counts[spot]}</span></span>
          <span className="font-semibold">{SWEET_SPOTS[spot].label}</span>
          <span className="text-xs font-normal muted">{SWEET_SPOTS[spot].detail}</span>
        </button>;
      })}
    </div>
  </section>;
}
