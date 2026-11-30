import { describe, expect, it } from 'vitest';
import { parseAeroRoutesArticle, reconcileClaims } from '../shared/parser';
import type { ArticleRecord, ParsedClaim } from '../shared/types';

function parse(title: string, htmlBody: string, options: Partial<Parameters<typeof parseAeroRoutesArticle>[0]> = {}) {
  return parseAeroRoutesArticle({ url: 'https://www.aeroroutes.com/', publishedAt: '2026-06-08T09:00:00Z', title, htmlBody, ...options });
}

// Order isn't significant, but extra inferred flights, reverse legs or duplicates are failures.
function expectClaims(actual: ParsedClaim[], expected: Partial<ParsedClaim>[]) {
  expect(actual).toHaveLength(expected.length);
  expect(actual).toEqual(expect.arrayContaining(expected.map(claim => expect.objectContaining(claim))));
}

function roundTrip(origin: string, destination: string, fields: Partial<ParsedClaim>) {
  return [{ ...fields, origin, destination }, { ...fields, origin: destination, destination: origin }];
}

// Timetable excerpts from the article slugs in docs/aeroroutes-research.md; no live fetches.
describe('AeroRoutes article excerpts', () => {
  it('separates four UA 364-seater additions from the IAD–SAN withdrawal (250326-uans25777)', () => {
    const claims = parse('United 364-seater Boeing 777-200 Domestic Network Changes – 23MAR25', `<p>
      <strong>Denver – Los Angeles </strong><em>19AUG25 – 24SEP25 </em>1 daily<br>
      <strong>Denver – Orlando </strong><em>19AUG25 – 24SEP25 </em>1 daily<br>
      <strong>Houston – Los Angeles </strong><em>22MAY25 – 18AUG25 </em>1 daily<br>
      <strong>Washington Dulles – Las Vegas </strong><em>22MAY25 – 18AUG25 </em>1 daily<br><br>
      The airline has removed 777-200 service on <strong>Washington Dulles – San Diego </strong>for the period of 21MAY25 – 18AUG25.</p>`,
      { tags: ['United'], publishedAt: '2025-03-26T12:00:00Z' });
    const addition = { airlineCode: 'UA', aircraftCode: '772', action: 'add', datePrecision: 'exact', dayMask: 127 } as const;
    const august = { ...addition, validFrom: '2025-08-19', validTo: '2025-09-24' };
    const may = { ...addition, validFrom: '2025-05-22', validTo: '2025-08-18' };
    expectClaims(claims, [
      ...roundTrip('DEN', 'LAX', august), ...roundTrip('DEN', 'MCO', august),
      ...roundTrip('IAH', 'LAX', may), ...roundTrip('IAD', 'LAS', may),
      ...roundTrip('IAD', 'SAN', { ...may, action: 'withdraw', validFrom: '2025-05-21', dayMask: null }),
    ]);
  });

  it('uses the stated interval, not the quarter or publication stamp, for AA rows (250217-aa2q25jfkmia)', () => {
    const claims = parse('American 2Q25 777-300ER New York – Miami Operations', `<p><em>Published at 0200GMT 17FEB25</em></p>
      <p>American Airlines in the second quarter of 2025 schedules Boeing 777-300ER aircraft on <strong>New York JFK – Miami </strong>route.
      Scheduled from 05MAY25 to 04JUN25, the -300ER variant will operate this route once a day during this period.<br><br>
      AA3238 JFK0605 – 0904MIA 77W D<br>AA683 MIA1030 – 1346JFK 77W D</p>`, { publishedAt: '2025-02-16T00:00:00Z' });
    const common = { action: 'add', airlineCode: 'AA', aircraftCode: '77W', arrivalDayOffset: 0, dayMask: 127,
      validFrom: '2025-05-05', validTo: '2025-06-04', datePrecision: 'exact' } as const;
    expectClaims(claims, [
      { ...common, origin: 'JFK', destination: 'MIA', flightNo: 'AA3238', departureTime: '06:05', arrivalTime: '09:04' },
      { ...common, origin: 'MIA', destination: 'JFK', flightNo: 'AA683', departureTime: '10:30', arrivalTime: '13:46' },
    ]);
  });

  it('keeps overnight arrival local without moving the departure window (250828-ua1q26sfomco)', () => {
    expectClaims(parse('United 1Q26 San Francisco – Orlando Widebody Operation', `<p><strong>San Francisco – Orlando</strong> route.
      From 06JAN26 to 11FEB26, 1 of 3 daily flight to be operated by the 364-seater aircraft.<br><br>
      UA1341 SFO2320 – 0733+1MCO 777 D</p>`, { publishedAt: '2025-08-28T08:00:00Z' }), [
      { action: 'add', airlineCode: 'UA', origin: 'SFO', destination: 'MCO', flightNo: 'UA1341', aircraftCode: '777',
        departureTime: '23:20', arrivalTime: '07:33', arrivalDayOffset: 1, dayMask: 127,
        validFrom: '2026-01-06', validTo: '2026-02-11', datePrecision: 'exact' },
    ]);
  });

  it('reads Delta’s ATL–MIA period as bidirectional daily 764 prose (250918-dlnw25atlmia)', () => {
    const claims = parse('Delta Adds Daily 767-400ER Atlanta – Miami Service in NW25', `<p>Delta in recent weeks filed aircraft changes on
      <strong>Atlanta – Miami</strong> route, which sees the 767-400ER aircraft scheduled regularly on daily basis.
      The 767-400ER will operate 1 daily round-trip from 09NOV25. Schedule below focuses on the period of 06JAN26 – 07MAR26.</p>`,
      { publishedAt: '2025-09-18T11:00:00Z' });
    expectClaims(claims, roundTrip('ATL', 'MIA', { airlineCode: 'DL', aircraftCode: '764', action: 'add', dayMask: 127,
      validFrom: '2026-01-06', validTo: '2026-03-07', datePrecision: 'exact' }));
  });

  it('keeps AC Caribbean service and its cross-year window (260608-acnw26puj)', () => {
    const claims = parse('Air Canada NW26 Boeing 777 Toronto – Punta Cana Operations', `<p>Air Canada during Northern winter 2026/27 season
      once again schedules 400-seater Boeing 777-300ER aircraft on <strong>Toronto Pearson – Punta Cana </strong>route, scheduled on daily basis
      from 01DEC26 to 28FEB27.<br><br>AC1410 YYZ0830 – 1350PUJ 77W D<br>AC1411 PUJ1535 – 1915YYZ 77W D</p>`);
    const common = { action: 'add', airlineCode: 'AC', aircraftCode: '77W', validFrom: '2026-12-01', validTo: '2027-02-28',
      datePrecision: 'exact', dayMask: 127 } as const;
    expectClaims(claims, [{ ...common, origin: 'YYZ', destination: 'PUJ', flightNo: 'AC1410' },
      { ...common, origin: 'PUJ', destination: 'YYZ', flightNo: 'AC1411' }]);
  });

  it('uses the explicit Hawaiian operator note on an Alaska timetable (rows from 260409-asnw26oak)', () => {
    const claims = parse('Alaska Maintains A330 Honolulu – Oakland Service into 2027', `<p><strong>Honolulu – Oakland</strong>
      A330-200 operated by Hawaiian. Schedule below focuses on the period of 02OCT26 – 30OCT26.<br><br>
      AS848 HNL1225 – 2040OAK 332 D<br>AS847 OAK0835 – 1120HNL 332 D</p>`, { tags: ['Alaska Airlines'], publishedAt: '2026-04-09T13:00:00Z' });
    const common = { airlineCode: 'HA', aircraftCode: '332', validFrom: '2026-10-02', validTo: '2026-10-30', action: 'add' } as const;
    expectClaims(claims, [{ ...common, origin: 'HNL', destination: 'OAK', flightNo: 'AS848' },
      { ...common, origin: 'OAK', destination: 'HNL', flightNo: 'AS847' }]);
  });
});

describe('route and section boundaries', () => {
  it('uses only the explicit North American leg of a multi-stop row', () => {
    expectClaims(parse('Copa Airlines NS27', '<p>CM123 YYZ0840 – 1415PTY1545 – 1720BOG 789 135</p>'), [
      { action: 'add', origin: 'YYZ', destination: 'PTY', airlineCode: 'CM', flightNo: 'CM123', aircraftCode: '789',
        departureTime: '08:40', arrivalTime: '14:15', dayMask: 21 },
    ]);
  });

  it('keeps prose and timetable sections independent; neither supplies equipment to a narrowbody section', () => {
    const claims = parse('United domestic schedule changes NS27', `<p><strong>Denver &ndash; Newark </strong><em>20MAY27 – 31AUG27 </em>4 weekly 787-9</p>
      <p><strong>San Francisco – Orlando</strong> <em>01JUN27 – 30JUN27</em><br>UA1341 SFO2320 – 0733+1MCO 777 x246</p>
      <p><strong>Washington Dulles – San Diego</strong> <em>01JUL27 – 31JUL27</em>1 daily A321neo</p>`);
    expectClaims(claims, [...roundTrip('DEN', 'EWR', { action: 'add', aircraftCode: '789', dayMask: null, frequencyText: '4 weekly',
      validFrom: '2027-05-20', validTo: '2027-08-31', datePrecision: 'exact' }),
      { action: 'add', origin: 'SFO', destination: 'MCO', flightNo: 'UA1341', aircraftCode: '777', dayMask: 85,
        validFrom: '2027-06-01', validTo: '2027-06-30', datePrecision: 'exact' }]);
  });

  it('does not read traffic counts as equipment (260427-uamay26ord)', () => {
    expect(parse('United May 2026 Chicago Domestic Service Reductions',
      "<p>Chicago O'Hare – Los Angeles Reduce from 332 to 302 flights</p>")).toEqual([]);
  });

  it('treats a narrowbody replacement row as a withdrawal on its days only (260615-acapr27yvrewr)', () => {
    const claims = parse('Air Canada April 2027 Vancouver – Newark Aircraft Changes',
      '<p>Vancouver – Newark From 28MAR27 to 30APR27, 3 of 7 weekly flights to be operated by Airbus A321, instead of 787-9.<br>AC548 YVR0820 – 1630EWR 789 x136<br>AC548 YVR0820 – 1651EWR 321 136</p>');
    expectClaims(claims, [{ action: 'add', aircraftCode: '789', dayMask: 90 }, { action: 'withdraw', aircraftCode: '789', dayMask: 37 }]);
  });

  it('keeps December daily Hawaii service without borrowing January row times (260217-dlnw26hi)', () => {
    const claims = parse('Delta NW26 Hawaii Network Additions', '<p>Boston – Honolulu eff 19DEC26 1 daily A330-300 (4 weekly from 05JAN27; Last served until April 2025)<br>DL527 BOS0900 – 1540HNL 333 x146<br>DL543 HNL1640 – 0735+1BOS 333 x146</p>');
    expectClaims(claims, [
      ...roundTrip('BOS','HNL',{ validFrom:'2026-12-19', validTo:'2027-01-04', dayMask:127, departureTime:null }),
      ...roundTrip('BOS','HNL',{ validFrom:'2027-01-05', validTo:'2027-03-27', dayMask:86 }),
    ]);
  });

  it('does not fill the gaps between numbered days under a month heading', () => {
    const claims = parse('American NW26 JFK – Miami', '<p>December 2026<br>12, 18, 24<br>AA3238 JFK0605 – 0904MIA 77W</p>');
    expectClaims(claims, ['12','18','24'].map(d => ({ validFrom:`2026-12-${d}`, validTo:`2026-12-${d}`, datePrecision:'exact' })));
  });

  it('withdraws the replaced widebody, not the incoming narrowbody', () => {
    expectClaims(parse('United NS27 aircraft changes', '<p><strong>Denver – Newark </strong><em>20MAY27 – 31AUG27 </em>A321neo replaces 787-9</p>'),
      roundTrip('DEN', 'EWR', { action: 'withdraw', aircraftCode: '789', validFrom: '2027-05-20', validTo: '2027-08-31' }));
  });

  it.each([
    ['freighter', 'United NS27', 'UA1341 SFO2320 – 0733+1MCO 77F D', []],
    ['codeshare category', 'United NS27', 'UA1341 SFO2320 – 0733+1MCO 777 D', ['Codeshare']],
    ['codeshare title', 'United NS27 Codeshare', 'UA1341 SFO2320 – 0733+1MCO 777 D', []],
  ] as const)('rejects %s', (_, title, row, categories) => {
    expect(parse(title, `<p>${row}</p>`, { categories: [...categories] })).toEqual([]);
  });
});

describe('date precedence and precision', () => {
  it.each([
    ['NW26', '2026-10-25', '2027-03-27'], ['NS27', '2027-03-28', '2027-10-30'], ['NW27', '2027-10-31', '2028-03-25'],
    ['1Q27', '2027-01-01', '2027-03-31'], ['Dec 2026', '2026-12-01', '2026-12-31'], ['Feb 2028', '2028-02-01', '2028-02-29'],
  ])('uses the full %s title window only as a fallback', (period, validFrom, validTo) => {
    const claims = parse(`American ${period} operations`, '<p>AA3238 JFK0605 – 0904MIA 77W D</p>');
    expectClaims(claims, [{ validFrom, validTo }]);
    if (/^N[WS]/.test(period)) expect(claims[0].datePrecision).toBe('season');
    else expect(['season', 'approximate']).toContain(claims[0].datePrecision);
  });

  it.each([
    ['eff 15DEC26', '2026-12-15', '2027-03-27', 'approximate'],
    ['from 15DEC26', '2026-12-15', '2027-03-27', 'approximate'],
    ['until 15DEC26', '2026-06-08', '2026-12-15', undefined],
    ['on 24DEC26', '2026-12-24', '2026-12-24', 'exact'],
    ['15DEC26 &ndash; 04JAN27', '2026-12-15', '2027-01-04', 'exact'],
  ] as const)('resolves %s without broadening it to the title season', (dates, validFrom, validTo, precision) => {
    const claims = parse('Air Canada NW26', `<p><strong>Toronto Pearson – Punta Cana </strong><em>${dates} </em>1 daily 777-300ER</p>`);
    expectClaims(claims, roundTrip('YYZ', 'PUJ', { validFrom, validTo, ...(precision && { datePrecision: precision }) }));
  });

  it('a bare row date overrides the range for that row only', () => {
    const claims = parse('American NW26', `<p><strong>New York JFK – Miami</strong> <em>15DEC26 – 04JAN27</em><br>
      AA3238 JFK0605 – 0904MIA 77W 24DEC26<br>AA683 MIA1030 – 1346JFK 77W 1357</p>`);
    expectClaims(claims, [
      { flightNo: 'AA3238', validFrom: '2026-12-24', validTo: '2026-12-24', datePrecision: 'exact' },
      { flightNo: 'AA683', validFrom: '2026-12-15', validTo: '2027-01-04', datePrecision: 'exact', dayMask: 85 },
    ]);
  });
});

// Controlled replay inputs isolate withdrawal handling from article parsing.
const scheduled: ParsedClaim = {
  action: 'add', airlineCode: 'AA', airlineName: 'American Airlines', origin: 'JFK', destination: 'MIA', flightNo: 'AA3238',
  departureTime: '06:05', arrivalTime: '09:04', arrivalDayOffset: 0, aircraftCode: '77W', aircraftRaw: '77W', isWidebody: true,
  validFrom: '2027-05-01', validTo: '2027-05-31', datePrecision: 'exact', dayMask: 127, frequencyText: 'daily',
  confidence: 'high', evidence: 'AA3238 JFK0605 – 0904MIA 77W D',
};

function record(date: string, ...claims: ParsedClaim[]): ArticleRecord {
  const publishedAt = `${date}T12:00:00Z`;
  return { id: date, canonicalUrl: `https://example.test/${date}`, title: 'Timetable change', source: 'AeroRoutes', airlineTag: 'American Airlines',
    publishedAt, revisedAt: publishedAt, fetchedAt: publishedAt, bodyHash: date, parserVersion: '1.0.0', parseStatus: 'parsed', season: null, claims };
}

describe('chronological withdrawal replay', () => {
  it('a later full withdrawal removes the flight and its now-empty route even in reverse input order', () => {
    const earlier = record('2027-03-01', scheduled);
    const later = record('2027-03-02', { ...scheduled, action: 'withdraw' });
    const before = reconcileClaims([earlier]);
    expect(before.flights).toHaveLength(1);
    expect(before.routes).toHaveLength(1);
    expect(reconcileClaims([later, earlier])).toMatchObject({ routes: [], flights: [] });
  });

  it('a newer daily timetable supersedes the previous partial-week times', () => {
    const older = record('2027-03-01', { ...scheduled, dayMask:90, departureTime:'06:00' });
    const newer = record('2027-03-02', scheduled);
    expect(reconcileClaims([newer,older]).flights).toMatchObject([{ articleId:newer.id, dayMask:127, departureTime:'06:05' }]);
  });

  it('withdrawing Mondays does not cancel other operating days in the same window', () => {
    const earlier = record('2027-03-01', scheduled);
    const later = record('2027-03-02', { ...scheduled, action: 'withdraw', dayMask: 1, frequencyText: null });
    const { flights } = reconcileClaims([earlier, later]);
    // May 3–9 is a complete Monday–Sunday week. Check service, not the choice of slice representation.
    const active = ['03', '04', '05', '06', '07', '08', '09'].map((day, i) => {
      const date = `2027-05-${day}`;
      return flights.some(f => f.validFrom <= date && date <= f.validTo && ((f.dayMask ?? 0) & (1 << i)) !== 0);
    });
    expect(active).toEqual([false, true, true, true, true, true, true]);
  });

  it('a partial withdrawal splits only the named flight and retains both inclusive boundary dates outside the cut', () => {
    const earlier = record('2027-03-01', scheduled, { ...scheduled, flightNo: 'AA999', departureTime: '10:00' });
    const later = record('2027-03-02', { ...scheduled, action: 'withdraw', validFrom: '2027-05-10', validTo: '2027-05-20' });
    const { routes, flights } = reconcileClaims([later, earlier]);
    expect(routes).toHaveLength(1);
    expect(flights.map(({ flightNo, validFrom, validTo }) => [flightNo, validFrom, validTo]).sort()).toEqual([
      ['AA3238', '2027-05-01', '2027-05-09'], ['AA3238', '2027-05-21', '2027-05-31'], ['AA999', '2027-05-01', '2027-05-31'],
    ]);
  });
});
