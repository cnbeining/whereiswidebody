# AeroRoutes research: North American widebody operations

**Checked:** 30 Nov 2026. Endpoints and sample records verified against the live site and supplied captures in `/tmp`. AeroRoutes is a Squarespace site; the public collection has 18 items per JSON page. Article body markup is serialized Squarespace HTML, not a stable structured schedule API.

## Working endpoints

| Purpose | Verified URL / behavior | Response |
|---|---|---|
| Latest collection | `https://www.aeroroutes.com/?format=json` | JSON object with `items[]`, `pagination`, `collection`, `website`, and settings. Each item includes `title`, `urlId`, `fullUrl`, `publishOn` (Unix ms), `body` (HTML), `tags[]`, and `categories[]`. |
| Airline tag collection | `https://www.aeroroutes.com/?tag=United&format=json` (same for other exact names below) | Same collection schema plus `tagFilter` containing the requested tag. A valid but unknown tag returns an empty `items` array (e.g. `United Airlines`). |
| Collection pagination | Follow `pagination.nextPageUrl`, e.g. `/?offset=1795795223367`; tag pages include both parameters, e.g. `/?offset=1788174003405&tag=United`. Add `format=json` to request JSON. | `pagination` includes `nextPage`, `nextPageOffset`, `nextPageUrl`, `pageSize` (18); later pages also include `prevPage*`. `offset` is an opaque timestamp-like cursor, not a page number. Follow the returned URL rather than synthesizing offsets. |
| Article | `https://www.aeroroutes.com/eng/241119-ua1q25us?format=json` | JSON envelope with `item`; item carries `title`, `fullUrl`, `publishOn`, `tags`, `categories`, and full `body` HTML. Canonical human URL is `/eng/{urlId}`. |
| Search | `https://www.aeroroutes.com/api/search/GeneralSearch?q=widebody&p=0` | JSON: `query`, `totalCount`, `maxScore`, `queryTime`, `elapsedTime`, `status`, `items[]`. Search items have `title`, `publishOn`, `tags[]`, `body` (plain text), `itemUrl`, `highlight[]`, etc. `p` is zero-based page index; 20 items/page observed (last page may be shorter). |
| RSS | `https://www.aeroroutes.com/?format=rss` (also `/eng?format=rss`) | RSS 2.0 `<channel><item>` records with title, category elements, creator, RFC822 `pubDate`, canonical link, GUID, and HTML description. Current feed contained 20 newest posts, not a complete archive. |

### Search behavior and practical limits

- `GeneralSearch` returns relevance-ranked results, not a dependable newest-first feed. `p=0` and `p=1` return different pages. `sort=recent` and `order=desc` were accepted but did not establish chronological ordering; treat them as unsupported/ignored. Search results can have older relevant items ahead of newer ones.
- Use RSS for the latest 20; use collection pagination for exhaustive collection/tag browsing; use search to find keyword matches, then fetch article JSON for its original HTML.
- Search `body` is flattened text, while article JSON `item.body` retains HTML. Do not assume search pagination is a substitute for tag pagination.

## Verified tag labels

Exact `tag` query values below returned matching `tagFilter` and populated pages. The names are literal labels (spaces URL-encoded by clients as needed).

| Carrier | Tag value |
|---|---|
| United Airlines | `United` |
| American Airlines | `American Airlines` |
| Delta Air Lines | `Delta` |
| Air Canada | `Air Canada` |
| Hawaiian Airlines | `Hawaiian Airlines` |
| WestJet | `WestJet` |
| Aeromexico | `Aeromexico` |
| Air Transat | `Air Transat` |
| Alaska Airlines | `Alaska Airlines` |

`United Airlines` returned no records; use `United`. Alaska and Hawaiian are separate tags even though some current Alaska-marketed operations use Hawaiian aircraft. There is no demonstrated general `5th Freedom` or `Fifth Freedom` tag (both returned empty results). For fifth-freedom cases, find the operating carrier’s own tag (e.g. `British Airways`, `Philippine Airlines`, `Air Tahiti Nui`) and classify by the actual intermediate segment/route; tags alone do not encode fifth-freedom status. Carrier tag results are not a complete route database.

## HTML and schedule text patterns

A representative body has nested Squarespace layout/block HTML and a `.sqs-html-content` region. Parse the content region, decode HTML entities, and convert `<br>`/paragraph boundaries to line breaks before extracting. Route labels are often `<strong>`; effective dates may be separate `<em>` elements. Styles and generated block markup are noise. Samples below are verbatim schedule/body excerpts (minor excerpts only).

1. **Route header followed by prose frequency / aircraft** (sometimes same line):
   - `Dammam – Dhaka </strong>2 weekly 777-200ER`
   - `Denver – Los Angeles 19AUG25 – 24SEP25 1 daily`
   Both en dash `–` and occasional ordinary hyphen/slash spellings can occur; header may include airport/city qualifiers (`Toronto Pearson`, `New York JFK`, `Washington Dulles`, `Dallas/Ft. Worth`). Do not rely on a fixed `<strong>` whitespace pattern.
2. **Header + explicit date interval + aircraft/flight references:**
   - `<strong>Denver – Newark </strong><em>07JAN25 – 12FEB25 </em>787-9 operates UA1505/2151`
   - `Seattle – Osaka Kansai eff 14MAY27 4 weekly A330-200 (Hawaiian)`
   Date labels include `eff DDMMMYY`, `DDMMMYY – DDMMMYY`, bare intervals, and prose such as “from DDMMMYY to DDMMMYY.” Dates may apply only to origin departures or only to the article’s described schedule period.
3. **Flight rows:**
   - `AA3238 JFK0605 – 0904MIA 77W D`
   - `UA1341 SFO2320 – 0733+1MCO 777 D`
   A row commonly has carrier/flight number, origin + HHMM, en-dash, arrival HHMM + optional `+1` + destination, aircraft code, then weekday/frequency token. Tokens include `D`, digit sets (`1357`, `26`), and exclusions such as `x246`. Some rows contain intermediate stop time/airport, e.g. `YYZ0840 – 1415PTY1545 – 1720BOG`.
4. **Equipment formats vary:**
   Numeric IATA codes (`77W`, `772`, `773`, `77L`, `788`, `789`, `781`, `763`, `764`, `76W`, `332`, `333`, `339`, `359`, `351`, `388`, `744`, `748`) and prose aircraft names (`777-200ER`, `787-9`, `A330-300`, `A350-1000`) both appear. Some articles use a generic or nonstandard numeric value (`777` in one United sample); use a maintained equipment mapping and retain source text for review.
5. **One row can be date-specific or a one-way/one-time operation:**
   - `AA302 JFK1730 – 2033LAX 772 D` under separate date-range headings.
   - Rows may end in a concrete date (`... 788 07MAY23`) rather than a weekday code. One-way operations can be described only in prose.
6. **Monthly/date tables and prose-only listings:** Months may be headings followed by day numbers; schedules may summarize route + aircraft + days without flight rows. Prose may describe several routes, frequency changes, or “replacing” aircraft. Preserve route-scoped dates and statuses rather than treating every date/aircraft mention as an active schedule.
7. **Multi-stop routes:** Route header can enumerate several cities (`Toronto Pearson – Panama City – Bogota – San Juan – Toronto Pearson`) while flight lines split operating legs. Determine segment endpoints from flight rows; a route string can include non-North-American destinations.
8. **Statuses/negative evidence matter:** “removed”, “cancelled”, “discontinues”, “last flight”, “instead of”, “replacing”, “reduced from”, and “previously planned” can negate or qualify a schedule. Example actual article excerpt: `The airline has removed 777-200 service on Washington Dulles – San Diego for the period of 21MAY25 – 18AUG25.` A 2026 Delta result says 767 service replaces A321neo for a bounded period; conversely, narrowbody replacing a widebody must remove that widebody from active status for the same period. A schedule article is an update, not a timeless assertion.
9. **Region filter:** For an intra-North-America result, require both segment endpoints to lie in the chosen region (US, Canada, Mexico, Caribbean, Hawaii, Central America). Exclude e.g. Toronto–Amsterdam and Washington–Liberia despite a North American endpoint. Define whether US–Caribbean/Mexico/Central America are included; the prompt’s region includes them. For multi-stop flights, classify individual legs, not the entire marketing route.
10. **Do not infer active service from aircraft mention alone:** narrowbody aircraft and codeshare lists are common in these posts. A widebody in article prose may concern a different season, a proposed/cancelled schedule, cargo, or only one side of a replacement.

## Recent article examples (golden-fixture candidates)

Publication dates are the `publishOn` dates from article JSON; excerpts/routes were checked against each article’s body. Routes are listed as the article discusses them; these are not all necessarily active today. The sample deliberately includes temporary and limited-period service.

| Pub date | Airline | Title | Routes mentioned | Article |
|---|---|---|---|---|
| 2025-03-26 | United | United 364-seater Boeing 777-200 Domestic Network Changes – 23MAR25 | Denver–Los Angeles; Denver–Orlando; Houston–Los Angeles; Washington Dulles–Las Vegas; removed Washington Dulles–San Diego | [link](https://www.aeroroutes.com/eng/250326-uans25777) |
| 2025-08-28 | United | United 1Q26 San Francisco – Orlando Widebody Operation | San Francisco–Orlando | [link](https://www.aeroroutes.com/eng/250828-ua1q26sfomco) |
| 2025-02-16 | American Airlines | American 2Q25 777-300ER New York – Miami Operations | New York JFK–Miami | [link](https://www.aeroroutes.com/eng/250217-aa2q25jfkmia) |
| 2025-03-26 | American Airlines | American 3Q25 Boeing 777-200 New York – Phoenix Operations | New York JFK–Phoenix | [link](https://www.aeroroutes.com/eng/250327-aa3q25phx) |
| 2025-01-13 | American Airlines | American Resumes Boeing 777-200ER Miami – Las Vegas Service in Spring 2025 | Miami–Las Vegas | [link](https://www.aeroroutes.com/eng/250113-aa1q25mialas) |
| 2025-07-29 | American Airlines | American Adds Boeing 777 New York JFK – Los Angeles Service in 4Q25 | New York JFK–Los Angeles | [link](https://www.aeroroutes.com/eng/250729-aa4q25jfklax) |
| 2025-08-28 | American Airlines | American 2025/26 Holidays Boeing 777 Miami – Phoenix Operations | Miami–Phoenix | [link](https://www.aeroroutes.com/eng/250828-aanw25miaphx) |
| 2025-03-26 | Delta | Delta April 2025 767-400ER Atlanta – Las Vegas Operations | Atlanta–Las Vegas | [link](https://www.aeroroutes.com/eng/250327-dlapr25atllas) |
| 2025-01-20 | Delta | Delta March 2025 Domestic 767-400ER Network Additions | Atlanta–Las Vegas; New York JFK–San Diego | [link](https://www.aeroroutes.com/eng/250120-dlmar25764) |
| 2025-09-18 | Delta | Delta Adds Daily 767-400ER Atlanta – Miami Service in NW25 | Atlanta–Miami | [link](https://www.aeroroutes.com/eng/250918-dlnw25atlmia) |
| 2025-07-29 | Delta | Delta Resumes Boeing 767 New York – San Juan Service in NW25 | New York JFK–San Juan | [link](https://www.aeroroutes.com/eng/250729-dlnw25jfksju) |
| 2025-07-17 | Air Canada | Air Canada Sep 2025 Toronto – Los Angeles 777-200LR Operations | Toronto–Los Angeles | [link](https://www.aeroroutes.com/eng/250717-acsep25lax) |
| 2026-06-08 | Air Canada | Air Canada NW26 Boeing 777 Toronto – Punta Cana Operations | Toronto Pearson–Punta Cana | [link](https://www.aeroroutes.com/eng/260608-acnw26puj) |
| 2025-08-27 | Hawaiian Airlines | Hawaiian Airlines NW25 Honolulu – Seattle Aircraft Changes | Honolulu–Seattle | [link](https://www.aeroroutes.com/eng/250827-hanw25hnlsea) |
| 2026-04-09 | Alaska Airlines | Alaska Maintains A330 Honolulu – Oakland Service into 2027 | Honolulu–Oakland | [link](https://www.aeroroutes.com/eng/260409-asnw26oak) |

## Engineering implications

- Store source article URL, publish time, captured time, and verbatim body alongside extracted schedules; articles are retroactively updated and dates/statuses are temporal.
- Model route segments, operating carrier, equipment, service period, operating days, and status separately. Treat code-share/marketing airline and actual operator distinctly.
- Parse strong/emphasis/paragraph/line-break structure, but keep a plain-text fallback. Preserve unknown equipment and schedule tokens instead of dropping records.
- A robust “active widebody” view needs conflict resolution over later reductions/cancellations and replacement equipment, plus a region-aware airport/city resolver. The source does not provide a normalized schedule endpoint.
