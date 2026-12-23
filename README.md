# Pickly

Group polls by link: make a poll, share it, watch the results come in.
Voters don't need an account.

> **Status: archived.** Pickly was a hosted service at usepickly.com. It has
> been shut down and this code is no longer maintained. It's released under
> the [MIT license](LICENSE) so you can run it yourself, fork it or learn from
> it. There's no support and no hosted version.

[![Pickly in 27 seconds: a group chat can't pick a restaurant, one poll link settles it](docs/demo/pickly-demo.jpg)](docs/demo/pickly-demo.mp4)

Click the image to play the 27-second demo, or get the
[vertical version](docs/demo/pickly-demo-vertical.mp4) for Stories and Reels.

## Running your own

This is not a one-click app. It targets Cloudflare Workers, so a deployment
needs these, all created under your own accounts:

- **Required:** a Postgres database (any provider; the app reads
  `DATABASE_URL` locally and a Hyperdrive binding on the Worker), a Cloudflare
  Worker with KV namespaces, an R2 bucket, a Hyperdrive config and a Durable
  Object. `wrangler.jsonc` has `<PLACEHOLDER>` IDs you must replace with your
  own, and `NEXT_PUBLIC_SITE_URL` must be set to your own domain.
- **Optional:** Upstash Redis (rate limits; off without it), Neon Realtime
  (live results; polling without it), Cloudflare Email Service, Turnstile,
  OpenAI moderation, Google sign-in. `.env.example` explains each one.
- **Write your own legal pages.** The privacy and terms pages
  (`src/app/[lang]/privacy`, `terms`) contain `[placeholders]` where the
  operator's name, country and domain go. They describe how the original
  service handled data. Rewrite them for your own deployment and your own
  jurisdiction before you put it online; they aren't legal advice.
- The MCP connector (`/mcp`) and the `/.well-known/mcp-registry-auth` route
  were tied to the original domain. Remove or rework them for your own
  deployment.

## Stack

- Next.js 16 on Cloudflare Workers via OpenNext (`wrangler.jsonc`, `worker.ts`)
- Postgres on Neon through Hyperdrive, Drizzle for schema and migrations
- Better Auth: email + password, Google (Microsoft built, not turned on)
- Cloudflare R2 (images), KV (cache, app state), Email Service, Cron Triggers
- Neon Realtime for live results, Upstash Redis for rate limits
- Tailwind CSS v4 on Base UI (see `DESIGN.md`), Framer Motion, MapLibre

## Setup

```bash
npm install

# local Postgres (any Docker runtime)
docker run -d --name pickly-postgres -e POSTGRES_USER=pickly \
  -e POSTGRES_PASSWORD=pickly -e POSTGRES_DB=pickly -p 54330:5432 \
  -v pickly-postgres-data:/var/lib/postgresql/data postgres:17
npm run db:migrate

cp .env.example .env.local
```

In `.env.local`, set `BETTER_AUTH_SECRET`, `VOTE_HASH_SECRET` and
`CRON_SECRET` to any long random strings. `DATABASE_URL` already points at
the container. Everything else is optional and explained in `.env.example`.
Without it, that feature is off: no rate limits, no image checks, no social
sign-in, and results poll every few seconds instead of updating live.
Emails are only sent from the Worker; locally they're printed to the console.

```bash
npm run dev          # Next.js dev server
npm run preview:cf   # the real Worker locally (R2, KV, email simulated)
npm run test:e2e     # end-to-end tests
```

- `npm run db:generate` after changing `src/db/schema.ts`. A push to `main`
  applies new migrations to production.
- Place search works without it, but to get Overture places locally:
  `pip install duckdb && python3 scripts/load-places.py BE` (with
  `DATABASE_URL` set; about a minute). Production refreshes monthly through
  the "Load places" workflow.
- To test Pro locally:
  `insert into subscriptions (user_id) select id from users where email = '…';`

## How it works

**Polls.** Five voting styles: ranked, score, swipe, multi-select and "who
can make it". Options are text, dates, times, places or images, 2 to 20 per
poll. Polls can open later, close at a set time, have a password, and let
voters suggest options for the creator to approve. Each poll chooses
anonymous ballots or showing who voted what: then the creator lists the names,
voters pick theirs (or ask to be added), and the results show initials on
every option. Created at `/create` or from a template.

**Voting** (`/p/[pollId]`). A cookie gives each browser a voter token, so
coming back shows your ballot to change. Signed-in voters keep one ballot
across devices.

**Results** (`/p/[pollId]/results`). Ranked polls use instant runoff, with a
Borda count for the bars. New votes arrive through Neon Realtime, or by
polling if it isn't set up. Results can be shared as text or an image.

**Places.** OpenStreetMap misses a lot of restaurants and gyms, so we keep
a copy of [Overture Maps](https://overturemaps.org) places in the `places`
table (Belgium for now). Search and "Pick on a map" look there first, then
fall back to OpenStreetMap through Photon and Overpass. The map itself is
MapLibre with OpenFreeMap tiles; MapLibre stays on v5, see
`src/lib/maplibre.ts`.

**Images.** Shrunk to WebP in the browser, checked and stored in R2 by
`/api/uploads`, served from `/i/<key>`. OpenAI's moderation model flags
unsafe ones. A daily cron deletes unused uploads.

**Emails and cron.** Closing reminders and invites go out through the
Worker's `EMAIL` binding. The Worker's cron runs every minute but only hits
the database when KV says a reminder is due (`src/lib/reminders.ts`).

**MCP** (`/mcp`). Stateless JSON-RPC in `src/app/mcp/route.ts`, tools
`create_poll` and `get_results` in `src/lib/mcp/tools.ts`. Polls made there
are anonymous and can't use Pro features. In Cloudflare, the WAF rule that
lets `/mcp` and `/.well-known/` through must stay above the scraper and
datacenter rules, or Claude's connector check fails with a 403.

**Analytics.** Cookieless page views and events in Postgres
(`src/lib/analytics.ts`), visible at `/stats` to accounts in `ADMIN_EMAILS`.

## Anti-abuse

Voting has no accounts, so the protection is layered:

- One vote per voter token per poll (a database constraint). The token is
  hashed; no IP or user agent is stored.
- Votes only go through the `submitVote` server action, which can only
  replace your own ballot.
- Rate limits on creating polls, voting, uploads, place search, suggestions
  and MCP.
- Caps on voter suggestions so a poll can't be flooded; suggestions can't
  carry links or images.
- Zod validation on every input; option links must be `http(s)`.
- The browser never talks to the database. Plan limits are also enforced by
  database triggers (`drizzle/0001_plan_functions.sql`).

## Not done yet

- Paying for Pro (Stripe). Pro is a `subscriptions` row, added by hand for
  now. See `ROADMAP.md`.
- Microsoft sign-in is built but has no keys yet.
