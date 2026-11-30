# WhereIsWidebody

Find planned widebody aircraft operations within North America—US (including Hawaii and Alaska), Canada, Mexico, the Caribbean, and Central America—to help choose a better Business Class experience, from lie-flat seats to suites. Schedule data is powered 100% by ingested AeroRoutes announcements; it is not a complete live timetable or a guarantee of the aircraft that will operate.

> Aircraft assignments and cabin layouts can change. Confirm the operating aircraft and its seat map with the airline before booking.

## Cloudflare-native stack

- **Cloudflare Pages:** React 19, Vite, TypeScript, Tailwind CSS v4, and a zero-dependency SVG North America route map.
- **Pages Functions:** `functions/api/*` endpoints backed by D1, with KV edge caching for public reads.
- **Cloudflare D1:** SQLite at the edge; schema managed by `migrations/0001_init.sql`.
- **Cloudflare Workers Cron Trigger:** the separate `worker/` ingestion Worker polls AeroRoutes RSS, its JSON archive, and North American carrier tags every six hours (`0 */6 * * *`).

AeroRoutes articles are schedule-change announcements, not a guarantee of service. Individual displayed routes should link to their source evidence.

### Reading the schedule

- A route is a planned operation supported by an ingested AeroRoutes announcement, not proof of a live flight or a complete listing of every flight on a corridor.
- Effective dates, operating days, direction, and aircraft type matter. A route in one direction does not imply a return flight, and an announced date range does not necessarily mean daily service.
- Aircraft families can have different subtypes and cabin configurations. A family name by itself does not prove a particular seat, suite, or door.
- Schedules and aircraft assignments can be updated or swapped after publication. Use the source article and the airline's current booking information to verify details.
- A missing route does not mean no widebody service exists; the announcement may not be present in the ingested sources.
- Cabin tiers are a practical comparison aid, not a prediction of service quality or a recommendation to purchase a fare.

## Business Class cabin rating rubric

Ratings describe the seat configuration, not service, fare, availability, or lounge access. Aircraft families can contain multiple cabin layouts.

| Tier | Configuration | What to expect |
|---|---|---|
| **S — Suites with doors** | Lie-flat, direct aisle access, individual privacy door | Best privacy; verify the specific aircraft has the suite configuration. |
| **A — Direct-aisle lie-flat** | 1-2-1 or 1-1-1 lie-flat | Every seat has direct aisle access; doors are not implied. |
| **B — 2-2-2 lie-flat** | Lie-flat, but some seats lack direct aisle access | Often a good choice for couples; window passengers may need to step over a neighbor. |
| **C — High-density / recliner** | High-density 2-4-2 lie-flat warning, or recliner rather than lie-flat | Check the layout carefully; recliners are not lie-flat beds. |

**Before booking, confirm the operating aircraft and seat map with the airline.** Equipment swaps and subfleet differences can change the experience.

## Local development quickstart

From the repository root, with Node.js and npm installed:

```sh
npm ci
npm run db:migrate:local
npm run backfill -- --local
npm run build
npm run pages:dev
```

In a second terminal, run the Vite development server if you want hot reload:

```sh
npm run dev
```

Run the test suite with:

```sh
npm test
```

`pages:dev` serves the built site and Pages Functions locally. Run `npm run build` again after frontend changes before checking them through Pages dev. `npm run dev` starts Vite for frontend hot reload; it is separate from the local Pages runtime.

## Deploy to Cloudflare

1. **Provision resources.** Create a Cloudflare D1 database, KV namespace, and Pages project. Paste the D1 database ID and KV namespace ID into both `wrangler.toml` and `worker/wrangler.toml`; the Pages and Worker configurations must use the same production resources.

2. **Migrate, seed if desired, and deploy ingestion.** Apply the remote migration, optionally execute an initial seed SQL file, deploy the Cron Worker, and set its secret:

   ```sh
   npm run db:migrate:remote
   # Optional: run only if the reviewed seed file exists.
   npx wrangler d1 execute DB --remote --file .local/seed.sql
   npm run deploy:worker
   npx wrangler secret put SYNC_TOKEN -c worker/wrangler.toml
   ```

   The seed command is optional; run it only when `.local/seed.sql` exists and has been reviewed. Keep `SYNC_TOKEN` private.

3. **Deploy Pages.** Deploy from the command line, or connect the GitHub repository in Cloudflare Pages with build command `npm run build` and output directory `dist`:

   ```sh
   npm run deploy:pages
   ```

## API endpoints

| Endpoint | Purpose |
|---|---|
| `GET /api/routes` | Browse and filter planned widebody routes. |
| `GET /api/routes/:id` | View a route's schedule details and source evidence. |
| `GET /api/airports` | Airport data for search and route display. |
| `GET /api/stats` | Route and ingestion summary statistics. |
| `GET /api/articles` | Browse ingested source articles. |
| `GET /api/health` | Check API and database health. |
| `POST /api/sync` | Trigger an authenticated ingestion run. |
