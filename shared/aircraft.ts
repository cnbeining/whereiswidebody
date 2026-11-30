import type { AircraftSpec, CabinProfile, CabinTag, CabinTier } from './types';

const aircraft: Record<string, [string, string]> = {
  '77W': ['Boeing 777-300ER', 'Boeing 777'], '77L': ['Boeing 777-200LR', 'Boeing 777'],
  '772': ['Boeing 777-200/200ER', 'Boeing 777'], '77E': ['Boeing 777-200ER', 'Boeing 777'],
  '773': ['Boeing 777-300', 'Boeing 777'], '777': ['Boeing 777', 'Boeing 777'],
  '788': ['Boeing 787-8', 'Boeing 787'], '789': ['Boeing 787-9', 'Boeing 787'],
  '781': ['Boeing 787-10', 'Boeing 787'], '787': ['Boeing 787', 'Boeing 787'],
  '763': ['Boeing 767-300ER', 'Boeing 767'], '764': ['Boeing 767-400ER', 'Boeing 767'],
  '762': ['Boeing 767-200', 'Boeing 767'], '767': ['Boeing 767', 'Boeing 767'],
  '744': ['Boeing 747-400', 'Boeing 747'], '748': ['Boeing 747-8I', 'Boeing 747'],
  '747': ['Boeing 747', 'Boeing 747'], '359': ['Airbus A350-900', 'Airbus A350'],
  '35L': ['Airbus A350-900 ex-LATAM', 'Airbus A350'], '351': ['Airbus A350-1000', 'Airbus A350'],
  '350': ['Airbus A350', 'Airbus A350'], '332': ['Airbus A330-200', 'Airbus A330'],
  '333': ['Airbus A330-300', 'Airbus A330'], '338': ['Airbus A330-800neo', 'Airbus A330'],
  '339': ['Airbus A330-900neo', 'Airbus A330'], '330': ['Airbus A330', 'Airbus A330'],
  '343': ['Airbus A340-300', 'Airbus A340'], '346': ['Airbus A340-600', 'Airbus A340'],
  '388': ['Airbus A380-800', 'Airbus A380'], '380': ['Airbus A380', 'Airbus A380'],
};

export const WIDEBODY_SPECS: Record<string, AircraftSpec> = Object.fromEntries(
  Object.entries(aircraft).map(([code, [name, family]]) => [code, { code, name, family, isWidebody: true }]),
);

const freighterPattern = /\b(?:77F|77X|76F|74F|74Y|33F|freighter|cargo|(?:B|BOEING\s+)?(?:777|767|747)[- ]?(?:200|300|400|8)?F|(?:A|AIRBUS\s+A?)330[- ]?200F)\b/i;
const narrowbodyPattern = /\b(?:319|320|321|32N|32Q|32A|32B|221|223|737|738|739|73H|73G|7M8|7M9|752|753|757|717|295|E75|E90|E95|CR9|CRJ|DH4|A22[013]|A31[89]|A32[01](?:NEO)?|737(?:[ -]MAX)?|757[- ](?:200|300)|E(?:MBRAER[ -]?)?195[- ]E2)\b/i;

export function isFreighter(raw: string): boolean { return freighterPattern.test(raw); }
export function isNarrowbody(raw: string): boolean { return narrowbodyPattern.test(raw); }

// Ordered from specific aircraft names to family names; boundaries prevent matches in flight numbers.
const patterns: Array<[RegExp, string]> = [
  [/\b(?:BOEING\s+|B)?777[- ]?300ER\b/gi, '77W'], [/\b(?:BOEING\s+|B)?777[- ]?200LR\b/gi, '77L'],
  [/\b(?:BOEING\s+|B)?777[- ]?200ER\b/gi, '77E'], [/\b(?:BOEING\s+|B)?777[- ]?300\b/gi, '773'],
  [/\b(?:BOEING\s+|B)?777[- ]?200\b/gi, '772'], [/\b(?:BOEING\s+|B)?787[- ]?10\b/gi, '781'],
  [/\b(?:BOEING\s+|B)?787[- ]?0?9\b/gi, '789'], [/\b(?:BOEING\s+|B)?787[- ]?0?8\b/gi, '788'],
  [/\b(?:BOEING\s+|B)?767[- ]?400(?:ER)?\b/gi, '764'], [/\b(?:BOEING\s+|B)?767[- ]?300(?:ER)?\b/gi, '763'],
  [/\b(?:BOEING\s+|B)?767[- ]?200(?:ER)?\b/gi, '762'], [/\b(?:BOEING\s+|B)?747[- ]?400\b/gi, '744'],
  [/\b(?:BOEING\s+|B)?747[- ]?8(?:I)?\b/gi, '748'], [/\b(?:AIRBUS\s+)?A?350[- ]?1000\b/gi, '351'],
  [/\b(?:AIRBUS\s+)?A?350[- ]?900\b/gi, '359'], [/\b(?:AIRBUS\s+)?A?330[- ]?800(?:NEO)?\b/gi, '338'],
  [/\b(?:AIRBUS\s+)?A?330[- ]?900(?:NEO)?\b/gi, '339'], [/\b(?:AIRBUS\s+)?A?330[- ]?200\b/gi, '332'],
  [/\b(?:AIRBUS\s+)?A?330[- ]?300\b/gi, '333'], [/\b(?:AIRBUS\s+)?A?340[- ]?300\b/gi, '343'],
  [/\b(?:AIRBUS\s+)?A?340[- ]?600\b/gi, '346'], [/\b(?:AIRBUS\s+)?A?380[- ]?800\b/gi, '388'],
  ...Object.keys(WIDEBODY_SPECS).map((code): [RegExp, string] => [new RegExp(`\\b${code}\\b`, 'gi'), code]),
  ...Object.entries({ '78J': '781', '78X': '781', '76W': '763', '74H': '748', '35K': '351', B77W: '77W', B77L: '77L', B772: '772', B773: '773', B788: '788', B789: '789', B78X: '781', B763: '763', B764: '764', B744: '744', B748: '748', A359: '359', A35K: '351', A332: '332', A333: '333', A338: '338', A339: '339', A343: '343', A346: '346', A388: '388' }).map(([alias, code]): [RegExp, string] => [new RegExp(`\\b${alias}\\b`, 'gi'), code]),
  ...['777', '787', '767', '747', '350', '330', '380'].map((code): [RegExp, string] => [new RegExp(`\\b(?:BOEING\\s+|AIRBUS\\s+|[AB])${code}\\b`, 'gi'), code]),
];

type AircraftMatch = { spec: AircraftSpec; matched: string; start: number; end: number };
function findAircraft(text: string): AircraftMatch[] {
  const matches: AircraftMatch[] = [];
  for (const [pattern, code] of patterns) {
    for (const match of text.matchAll(pattern)) {
      const start = match.index ?? 0;
      const end = start + match[0].length;
      if (!matches.some((other) => start < other.end && end > other.start)) {
        matches.push({ spec: WIDEBODY_SPECS[code], matched: match[0], start, end });
      }
    }
  }
  return matches.sort((a, b) => a.start - b.start);
}

export function normalizeAircraft(raw: string): (AircraftSpec & { isFreighter: boolean }) | null {
  if (isFreighter(raw) || isNarrowbody(raw)) return null;
  const match = findAircraft(raw)[0];
  return match ? { ...match.spec, isFreighter: false } : null;
}

export function extractWidebodiesFromText(text: string): Array<AircraftSpec & { matched: string }> {
  return findAircraft(text).filter((match) => {
    const line = text.slice(text.lastIndexOf('\n', match.start - 1) + 1, text.indexOf('\n', match.end) < 0 ? text.length : text.indexOf('\n', match.end));
    return !isFreighter(line);
  }).map(({ spec, matched }) => ({ ...spec, matched }));
}

const source = 'docs/sources-and-cabins.md';
const reviewedAt = '2026-11-30';
function profile(airlineCode: string, aircraftCode: string, tier: CabinTier, rating: number, layout: string | null, tags: CabinTag[], pros: string[], warnings: string[] = []): CabinProfile {
  return { id: `${airlineCode}-${aircraftCode}`, airlineCode, aircraftCode, tier, rating, layout,
    isLieFlat: tier === 'unknown' ? null : tags.includes('lie-flat'),
    hasSuiteDoor: tier === 'unknown' ? null : tags.includes('suite-door'),
    tags, pros, warnings, source, reviewedAt };
}

export const CABIN_PROFILES: Record<string, CabinProfile> = {};
function add(airlines: string[], codes: string[], tier: CabinTier, rating: number, layout: string, tags: CabinTag[], pros: string[], warnings: string[] = []): void {
  for (const airline of airlines) for (const code of codes) {
    const value = profile(airline, code, tier, rating, layout, tags, pros, warnings);
    CABIN_PROFILES[value.id] = value;
  }
}
const flat: CabinTag[] = ['lie-flat'];
const aisle: CabinTag[] = ['lie-flat', 'direct-aisle'];
const suite: CabinTag[] = ['lie-flat', 'direct-aisle', 'suite-door'];
add(['UA'], ['788', '789', '781', '77W', '77E'], 'A', 4, '1-2-1', aisle, ['Polaris lie-flat seats with direct aisle access.'], ['Verify the actual configuration; some 787-9 aircraft have Elevated suites.']);
add(['UA'], ['763', '764'], 'A', 4, '1-1-1', aisle, ['Polaris lie-flat seats with direct aisle access.'], ['767-300ER includes high-J configurations; verify the seat map.']);
add(['UA'], ['772', '777'], 'C', 2, '2-4-2 or 1-2-1', ['lie-flat', 'high-density-warn'], ['Lie-flat seats.'], ['Mixed fleet: domestic high-density 2-4-2 or Polaris 1-2-1; check the flight-specific seat map.']);
add(['AA'], ['77W', '772', '77E', '788', '789'], 'A', 4, '1-2-1', aisle, ['Flagship Business lie-flat seats with direct aisle access.'], ['Cabins and retrofits vary; verify the seat map.']);
add(['DL'], ['359', '339'], 'S', 5, '1-2-1', suite, ['Delta One Suites with sliding doors.'], ['Verify the seat map; A350-900 aircraft may be ex-LATAM 35L.']);
add(['DL'], ['35L'], 'B', 3, '2-2-2', flat, ['Legacy ex-LATAM lie-flat seats.'], ['Not every seat has direct aisle access; conversions can change the cabin.']);
add(['DL'], ['332', '333', '764'], 'A', 4, '1-2-1', aisle, ['Delta One lie-flat seats with direct aisle access.']);
add(['DL'], ['763'], 'A', 4, '1-2-1', aisle, ['Delta One lie-flat seats with direct aisle access.'], ['Older, relatively narrow seat.']);
add(['AC'], ['77W', '77L', '788', '789', '333', '777', '787'], 'A', 4, '1-2-1', aisle, ['Signature Class reverse-herringbone lie-flat seats.'], ['Some A330-300 aircraft have a 1-1-1 layout; verify the seat map.']);
add(['HA', 'AS'], ['789'], 'S', 5, '1-2-1', suite, ['Hawaiian Leihōkū Suites with sliding doors.'], ['For AS, this profile applies only when operated by Hawaiian.']);
add(['HA', 'AS'], ['332', '330'], 'B', 3, '2-2-2', flat, ['Lie-flat seats, well suited to couples.'], ['Not every seat has direct aisle access; AS profile applies only when operated by Hawaiian.']);
add(['WS'], ['789', '787'], 'A', 4, '1-2-1', aisle, ['Business reverse-herringbone lie-flat seats.']);
add(['AM'], ['789'], 'A', 4, '1-2-1', aisle, ['Clase Premier lie-flat seats with direct aisle access.']);
add(['AM'], ['788'], 'B', 3, '2-2-2', flat, ['Clase Premier lie-flat seats.'], ['Not every seat has direct aisle access.']);
add(['AM'], ['787'], 'B', 3, '1-2-1 or 2-2-2', flat, ['Clase Premier lie-flat seats.'], ['Mixed 787-8/9 fleet; check the seat map for aisle access.']);
add(['TS'], ['332', '333', '330'], 'C', 1, '2-2-2', ['recliner'], ['Club Class recliner.'], ['Not a lie-flat bed.']);

export function getCabinProfile(airlineCode: string, aircraftCode: string, contextText = ''): CabinProfile {
  const airline = airlineCode.trim().toUpperCase();
  const code = normalizeAircraft(aircraftCode)?.code ?? aircraftCode.trim().toUpperCase();
  const base = CABIN_PROFILES[`${airline}-${code}`];
  if (!base) return profile(airline, code, 'unknown', 0, null, [], [], ['Unknown cabin: verify the operating carrier and flight-specific seat map.']);
  if (airline === 'DL' && code === '359' && /\b35L\b|ex[- ]LATAM/i.test(contextText)) {
    return { ...CABIN_PROFILES['DL-35L'], id: 'DL-359', aircraftCode: '359' };
  }
  if (airline === 'UA' && (code === '772' || code === '777') && /\b364[- ]seater\b|\bdomestic\b|\bhigh[- ]density\b/i.test(contextText)) {
    return { ...base, layout: '2-4-2', warnings: ['Domestic high-density dorm-style lie-flat; check the flight-specific seat map.'] };
  }
  if ((airline === 'AA' && ((code === '77W' && /flagship suite/i.test(contextText)) || (code === '789' && /787[- ]9P|flagship suite/i.test(contextText)))) ||
      (airline === 'UA' && code === '789' && /elevated.{0,30}suite|suite.{0,30}elevated/i.test(contextText))) {
    return { ...base, tier: 'S', rating: 5, layout: '1-2-1', hasSuiteDoor: true, tags: [...suite], pros: [airline === 'UA' ? 'Polaris Elevated suites with doors.' : 'Flagship Suite with doors.'], warnings: ['Verify the flight-specific seat map.'] };
  }
  return { ...base, tags: [...base.tags], pros: [...base.pros], warnings: [...base.warnings] };
}
