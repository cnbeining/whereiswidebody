# North American widebody sources and business-class cabins

Research and live checks: **30 November 2026**. This is a research reference, not a live timetable or a guarantee of a particular seat. Aircraft, routes, traffic rights and cabin retrofits change. The useful unit is an **operating flight on a particular date**, not just an airline and aircraft family. Check the operating carrier's flight-specific seat map and sale terms before booking. A premium seat on a domestic flight may be sold as first class even though it is physically an international business-class seat; international amenities and lounge access are not implied.

## 1. Source strategy

### Source A — scheduled and forward-looking: AeroRoutes

[AeroRoutes](https://www.aeroroutes.com/about) reports announced or filed schedule changes, including seasonal date ranges, flight numbers, frequencies and equipment changes. This is the most useful of the three layers for **finding something to book in advance**, but it is a news feed of changes, not a complete or authoritative inventory of all flights. Information is correct as of publication and can be superseded. Independently confirm a candidate with the airline's booking engine.

- RSS: `https://www.aeroroutes.com/eng?format=rss`
- Squarespace JSON archive: `https://www.aeroroutes.com/eng?format=json` — use its pagination metadata as returned; archive format and availability are not a contractual API.
- Poll RSS conservatively and backfill the archive incrementally. Preserve article URL, title, publication time, quoted effective dates, flight numbers, route, equipment and an extraction confidence. An article can describe several flights and several date ranges; do not turn a date range into daily service without the stated days of operation. Keep updates and cancellations as separate evidence.
- Both URLs returned HTTP 200 on the check date. Respect robots, rate limits, copyright and site terms; the site's fair-use statement is not a blanket license to republish its articles or build a commercial dataset. Link and attribute; obtain permission where needed.

### Source B — optional periodic live observation

These endpoints are usable with ordinary server-side HTTPS fetches from a Worker in principle; the tests below were made from a local machine, **not** from Cloudflare's network. IP restrictions, Cloudflare egress sharing, quotas, terms, response formats and service availability may differ in production. No paid key was used.

| Source | Example request and local result | Useful fields and limitations |
|---|---|---|
| [airplanes.live](https://airplanes.live/api-guide/) | `https://api.airplanes.live/v2/point/40/-100/250` — HTTP 200, JSON, 317,313 bytes | `ac` objects may include `hex`, `flight`, `t` (ICAO type), position, altitude and registration. Point/radius is in nautical miles, with a maximum of 250 NM. Community coverage and metadata are incomplete. Check current API rules and commercial-use permission. |
| [adsb.lol](https://adsb.lol/) | `https://api.adsb.lol/v2/point/40/-100/250` — HTTP 200, JSON, 273,077 bytes | Similar readsb-style `ac` objects; community coverage is not independent merely because the endpoint differs. Review [API documentation](https://api.adsb.lol/docs) and licensing/attribution obligations before redistribution. |
| [OpenSky Network REST](https://openskynetwork.github.io/opensky-api/rest.html) | `https://opensky-network.org/api/states/all?lamin=30&lomin=-110&lamax=45&lomax=-90` — HTTP 200, JSON, 274,369 bytes, anonymously | State vectors include ICAO24, callsign, position and airborne status, **not aircraft type, origin or destination**. Join a separately licensed, up-to-date aircraft registration/type database by ICAO24; missing or stale joins remain unknown. Anonymous access/credits can change; optional free account OAuth client credentials give a higher allowance. Check OpenSky terms: free access does not imply unrestricted commercial use. |

At approximately 17:51 UTC, separate repeat requests to each readsb-style endpoint found 18 airborne **widebody-type candidates** in that 250-NM circle. Examples included `UAL1777` / `B772`, `AAL1` / `B772`, and `UAL2692` / `B78X`. The set also included cargo/private candidates. These are real snapshot observations, **not proof** that any particular flight had both endpoints in North America, had a passenger cabin, or offered seats for sale. The OpenSky response contained state vectors but we did not join type metadata, so no OpenSky widebody identification was verified. A single central-US circle is not North America-wide coverage; use a deliberately limited set of tiles, respecting per-provider radius and quotas.

A position and callsign alone do **not** establish a route, booked flight number, origin/destination, upcoming recurrence, cabin layout or whether an aircraft was swapped. Matching a snapshot to a dated scheduled leg requires independent schedule/flight-status data, normalized callsign/operator, service date and time-window, with ambiguity handled explicitly. Only show **Observed today** for a confidently matched operating leg; otherwise present an unmatched sighting for review. Label timestamp and source, expire the badge at the relevant local service-day boundary, and never let one snapshot overwrite a schedule. A missing aircraft is not evidence of cancellation. Even an observed equipment mismatch is a *possible* swap unless independently matched and confirmed.

**Operational approach:** make radar opt-in, cache results, limit concurrency, obey `Retry-After` and back off on 429/5xx; use last successful timestamp and hide or mark stale observations after failure. Continue serving schedule and baseline records if a provider fails. Track request budgets across shared Worker egress. Do not continuously poll for an entire continent by default. A user-supplied-key adapter may optionally add a licensed schedule/flight-status provider, such as [AeroDataBox](https://aerodatabox.com/) or [FlightAware AeroAPI](https://www.flightaware.com/commercial/aeroapi/): evaluate current pricing, quota, geographic coverage, permitted storage and redistribution first; a key or free trial is not assumed to supply a free production service. Keep credentials in Worker secrets, never client-side.

### Source C — curated evergreen corridor leads

A small hand-reviewed list helps discover regular patterns when no recent article exists. It is **not** a statement that every departure or any particular date is widebody. Suggested leads to periodically validate against operating-carrier seat maps and schedules:

| Corridor / operator | Why included | Confidence |
|---|---|---|
| United EWR–SFO and EWR–LAX | Premium transcontinental hub corridors with widebody service among mixed equipment | `curated_baseline`, low until flight/date confirmed |
| American JFK–LAX and JFK–MIA | Major trunk corridors where widebody assignments can appear | `curated_baseline`, low; do not assume all flights are widebody |
| Delta JFK–LAX and ATL–LAX | Premium/hub trunk corridors with possible widebody assignments | `curated_baseline`, low; mixed equipment |
| Air Canada YYZ–YVR and YUL–YVR | Long domestic trunk corridors with widebody opportunities | `curated_baseline`, low; seasonal and mixed equipment |
| Hawaiian HNL–US mainland gateways, e.g. HNL–LAX | Long overwater trunk with A330/787 and narrowbody alternatives | `curated_baseline`, low; Hawaii is included as a US market, not geographically on the North American continent |
| British Airways ANU–SKB; BGI–GND or BGI–TAB | Caribbean tag-sector leads reported as fifth-freedom services; [route list](https://cloud9club.net/fifth-freedom-routes), [ANU–SKB discussion](https://boltflight.com/british-airways-most-unexpected-fifth-freedom-routes-beyond-the-uk) | `curated_baseline`, low: check date, widebody and whether local-sector tickets are actually sold. Caribbean included in the geographic scope. |

Scope needs an explicit product setting: contiguous US/Canada/Mexico alone excludes Hawaii and the Caribbean; a broader North America market may include both. Use airport ISO country/region plus an explicit territory and Hawaii policy rather than assuming a latitude/longitude rectangle decides membership. Both origin **and** destination must meet the chosen policy.

Fifth freedom means a foreign airline may carry local traffic between two countries other than its home country; a stop alone does not establish the right or that a ticket is sold. **Historical, not current baseline:** Cathay Pacific YVR–JFK ended in 2020 ([report](https://simpleflying.com/cathay-pacific-fifth-freedom-new-york)); Philippine Airlines previously operated the same sector ([2015 report](https://www.airlinereporter.com/2015/03/philippine-airlines-makes-triumphant-return-new-york/)). Do not advertise either as currently bookable. Ethiopian's IAD–Lomé or JFK–Abidjan fifth freedoms cross to Africa, not within North America. Korean, Turkish and other foreign airlines should be added only after a current two-endpoint route, local traffic rights, actual seat sale and widebody cabin are verified. Do not infer them from a long-haul through-flight.

### Reconciliation and confidence

Store individual evidence records with `source_type` (`aeroroutes_article`, `live_adsb`, `curated_baseline`), URL/provider, retrieval/publication/observation timestamps, operating carrier, direction, origin, destination, flight number, local service date or effective range, type/subtype and extraction/matching confidence. Unknowns stay null. A useful identity is operating carrier + flight number + local departure date + origin + destination; do not merge opposite directions or codeshares solely by marketed flight number. Map the article's dates and weekdays to candidate instances; no schedule generation from a live track or baseline alone.

Keep the source label **separate** from confidence: high = unambiguous flight/date/type independently verified; medium = explicit current article or confidently matched live sighting; low = unverified extraction or baseline lead. A current airline schedule can contradict an older article; retain both with timestamps and show the conflict, not a fabricated winner. A live sighting supports that specific past/current operation, not future availability. The score below rates a cabin's physical experience, not the evidence confidence.

### Airport metadata and other free references

| Source | Check / use | Caveat |
|---|---|---|
| [OurAirports `airports.csv`](https://raw.githubusercontent.com/davidmegginson/ourairports-data/main/airports.csv) | HTTP 200; 12,765,214 bytes. Has IATA/ICAO identifiers, latitude/longitude, `iso_country`, `iso_region`, municipality and airport type. | [Data is public domain](https://ourairports.com/data/); identifiers can be blank, duplicated or change. Refresh periodically, cache a version and validate joins. |
| [OpenFlights `airports.dat`](https://raw.githubusercontent.com/jpatokal/openflights/master/data/airports.dat) | HTTP 200; 1,127,225 bytes. Airport codes, coordinates, country, timezone and type. | Country names are not ISO country/region codes; use a separate mapping. Dataset may be dated; check [data documentation and license](https://openflights.org/data.php), including upstream attribution, before use. |
| [Wikipedia US airports list](https://en.wikipedia.org/wiki/List_of_airports_in_the_United_States) | HTTP 200; 380,173 bytes HTML. Useful human cross-check and links. | Not a stable structured API; page scope is US only. Reuse is subject to Wikipedia's attribution/share-alike terms; use [Wikidata SPARQL](https://query.wikidata.org/) if structured cross-checks are needed, subject to its service limits. |

These static sources describe airports, **not current flight schedules**. Filter out closed/non-airport records where appropriate and retain historical code mappings when needed. Large CSVs should be fetched infrequently and preprocessed/cached rather than downloaded per user request.

## 2. Business-class experience rating

This is an editorial **hard-product** score, not an airline service, fare, lounge, availability or safety ranking. Always score the identified configuration, not an ambiguous aircraft code. `direct-aisle` means every seat has access without climbing over another passenger; a 2-2-2 cabin does not qualify even though some seats are on an aisle.

| Rating | Tier | Rule of thumb |
|---|---|---|
| 5 | S | Lie-flat, every seat direct-aisle, individual sliding privacy door. |
| 4 | A | Lie-flat and every seat direct-aisle, no individual door; mature/open pods included. |
| 3 | B | Lie-flat but not every seat has direct aisle access, e.g. 2-2-2. Couples may prefer it. |
| 2 | C | Lie-flat but particularly dense 2-4-2 and limited privacy/access, e.g. United domestic HD. |
| 1 | C | Recliner rather than a lie-flat bed. |

Tags: `lie-flat`, `direct-aisle`, `suite-door`, `recliner`, `high-density-warn`. A 767-300ER Delta One gets **4/A** because it meets the same direct-aisle rule, but is lower than a door-equipped **5/S** suite; its older, narrower seat merits an explanatory note. Preferences are subjective. Seat layout and amenities can vary within the same aircraft type.

## 3. Cabin matrix

A score applies only to the configuration described. On routes without the carrier's international business branding, the same seat may be sold as domestic first/business with a different service. Codes such as B772 may not distinguish ER from non-ER or identify the cabin; never assume a B772 is Polaris.

### United Airlines

| Aircraft / configuration | Seat and notes | Rating | Tags |
|---|---|---|---|
| 787-8, 787-9, 787-10 | Classic Polaris 1-2-1 staggered. Some new 787-9 Elevated aircraft have suites with doors: score those 5/S only when verified. | 4/A; verified door suite 5/S | `lie-flat`, `direct-aisle`; add `suite-door` for verified suite |
| 777-300ER | Polaris 1-2-1 staggered | 4/A | `lie-flat`, `direct-aisle` |
| 777-200ER, Polaris configuration | Polaris 1-2-1; verify seat map rather than inferring from B772/ER alone | 4/A | `lie-flat`, `direct-aisle` |
| 767-300ER | Polaris 1-1-1; includes high-J 46-seat layout as well as other configurations | 4/A | `lie-flat`, `direct-aisle` |
| 767-400ER | Polaris 1-1-1 staggered, **not 1-2-1**; verify the seat map | 4/A | `lie-flat`, `direct-aisle` |
| 777-200 domestic high-density | 2-4-2 forward/backward dorm-style lie-flat; not Polaris 1-2-1, many passengers lack direct aisle access | 2/C | `lie-flat`, `high-density-warn` |

The 767-400ER correction follows the [United fleet configuration reference](https://flightsmilesandpoints.com/airline-fleets/united-airlines) and [Polaris configuration guide](https://www.businessclasstravel.us/united-polaris-review); confirm the actual carrier seat map. Polaris describes the seat here, not a promise of Polaris-branded service on a domestic leg.

### American Airlines

| Aircraft / configuration | Seat and notes | Rating | Tags |
|---|---|---|---|
| 777-300ER, original | Flagship Business 1-2-1 lie-flat; original aircraft also had separate Flagship First. First sale/availability is being phased out, not guaranteed. | 4/A | `lie-flat`, `direct-aisle` |
| 777-300ER, retrofitted | Flagship Suite 1-2-1 with doors; retrofit replaces separate First, so do not assume all aircraft retain it | 5/S | `lie-flat`, `direct-aisle`, `suite-door` |
| 777-200ER | Existing Flagship Business 1-2-1 lie-flat; seat designs vary and some face backward. Flagship Suite retrofit is planned; verify actual aircraft. | 4/A; verified door suite 5/S | `lie-flat`, `direct-aisle`; `suite-door` only if verified |
| 787-8 | Existing Flagship Business 1-2-1 lie-flat; designs vary. Retrofit plans do not mean every aircraft has suites. | 4/A; verified door suite 5/S | `lie-flat`, `direct-aisle`; `suite-door` only if verified |
| 787-9, original | Flagship Business 1-2-1 lie-flat | 4/A | `lie-flat`, `direct-aisle` |
| 787-9P premium configuration | Flagship Suite 1-2-1 with doors | 5/S | `lie-flat`, `direct-aisle`, `suite-door` |

See [777 retrofit report](https://viewfromthewing.com/exclusive-first-video-inside-americans-retrofitted-777-300er-70-business-suites-with-doors-but-no-first-class) and [Flagship Suite overview](https://cloud9club.net/american-airlines-flagship-suite). A subtype label in a search result is not a guarantee of the specific airframe.

### Delta Air Lines

| Aircraft / configuration | Seat and notes | Rating | Tags |
|---|---|---|---|
| A350-900, Delta One Suite | 1-2-1 lie-flat with doors on suite-equipped aircraft | 5/S | `lie-flat`, `direct-aisle`, `suite-door` |
| A350-900 ex-LATAM 35L | Some legacy 2-2-2 lie-flat, without universal aisle access or suite doors; conversions can change this. Confirm map. | 3/B | `lie-flat` |
| A330-900neo | Delta One Suites 1-2-1 with doors | 5/S | `lie-flat`, `direct-aisle`, `suite-door` |
| A330-200, A330-300 | Delta One 1-2-1 reverse herringbone, no door | 4/A | `lie-flat`, `direct-aisle` |
| 767-400ER | Refreshed Delta One 1-2-1 staggered, no door | 4/A | `lie-flat`, `direct-aisle` |
| 767-300ER | Older, relatively narrow Delta One 1-2-1 staggered, no door; below suites, but all seats reach an aisle | 4/A | `lie-flat`, `direct-aisle` |

[Delta A330-900 seat map](https://www.delta.com/us/en/aircraft/airbus/a330-900); [Delta aircraft-by-aircraft comparison](https://withautopilot.com/blog/delta-one-seats-by-aircraft). Do not infer Suite doors from the A350 name alone.

### Other North American carriers

| Carrier / aircraft | Seat and notes | Rating | Tags |
|---|---|---|---|
| Air Canada 777-300ER, 777-200LR, 787-8, 787-9 | Signature-class 1-2-1 reverse-herringbone lie-flat pods; branding/service depends on route | 4/A | `lie-flat`, `direct-aisle` |
| Air Canada A330-300 | Usually 1-2-1 reverse herringbone; some aircraft have had older 1-1-1 direct-aisle pods. Check actual layout. | 4/A | `lie-flat`, `direct-aisle` |
| Hawaiian 787-9 | Leihōkū Suites 1-2-1 with sliding doors; Hawaiian is part of Alaska Air Group | 5/S | `lie-flat`, `direct-aisle`, `suite-door` |
| Hawaiian A330-200 | 2-2-2 lie-flat; good for couples, less privacy/aisle access for solo window passengers | 3/B | `lie-flat` |
| WestJet 787-9 | Business 1-2-1 reverse-herringbone lie-flat | 4/A | `lie-flat`, `direct-aisle` |
| Aeromexico 787-9 | Clase Premier 1-2-1 reverse-herringbone lie-flat | 4/A | `lie-flat`, `direct-aisle` |
| Aeromexico 787-8 | Clase Premier 2-2-2 lie-flat, not every seat direct-aisle | 3/B | `lie-flat` |
| Air Transat A330-200, A330-300 | Club Class 2-2-2 **recliner**, not a lie-flat business bed | 1/C | `recliner` |

References: [Air Canada configuration comparison](https://princeoftravel.com/guides/air-canada-signature-class-which-seat-should-you-choose), [Aeromexico cabin comparison](https://www.businessclass.com/airlines/reviews/aeromexico-business-class), [Air Transat A330 configurations](https://seatcompare.ai/insights/air-transat-a330-seat-selection-guide-2026), [Hawaiian aircraft](https://www.hawaiianairlines.com/our-services/our-aircraft), [WestJet 787](https://www.westjet.com/en-ca/aircraft/boeing-787). Recheck aircraft-specific seat maps, particularly when fleets are retrofitted or leased.

### Foreign-carrier / fifth-freedom cabins

For an independently verified intra-region local sector, score its **actual aircraft and cabin map** with the same rubric: a 1-2-1 door suite is 5/S, open 1-2-1 lie-flat is 4/A, 2-2-2 lie-flat is 3/B, and a recliner is 1/C. For example, British Airways Caribbean tag-sector 777 configurations can vary between older Club World and newer Club Suite; check the exact map before assigning a tier. Ethiopian, Korean, Cathay Pacific, Philippine Airlines and Turkish operate multiple widebody configurations: a carrier or type name alone is insufficient to assert a score or a currently bookable intra-North-America fifth-freedom leg. Show `unknown` rather than guessing.
