# Did Troy Play?

A Next.js site that tracks whether Troy Parrott played in his latest match, and provides information about his upcoming fixtures.

This repository is the standalone source for [didtroyplay.com](https://didtroyplay.com). Match data is cached in Supabase and refreshed by the Did Hamza Play workers. Odds and competition details come from the protected Hamza match-data proxy.

## Environment variables

Required in Vercel and in local `.env.local`:

```env
TROY_DATA_PROXY_TOKEN=
TROY_ARCHIVE_WRITER_TOKEN=
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
```

Optional:

```env
CRON_SECRET=
SITE_URL=https://didtroyplay.com
NEXT_PUBLIC_SITE_URL=https://didtroyplay.com
NEXT_PUBLIC_GA_MEASUREMENT_ID=
TROY_FACEBOOK_PUBLISH_SECRET=
FACEBOOK_PAGE_ID=
FACEBOOK_PAGE_ACCESS_TOKEN=
```

- `TROY_DATA_PROXY_TOKEN` authenticates requests to `https://www.didhamzaplay.com/api/troy-match-data`.
- `TROY_ARCHIVE_WRITER_TOKEN` authorizes writes to `public.troy_match_archive` through `upsert_troy_match_archive`. Store only its SHA-256 hex digest in Supabase.
- `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` read the cached Troy page, lineup and match-archive tables. The live project host is `https://fsqqngkdwkhkfswgbtyz.supabase.co`.
- `CRON_SECRET` or `SUPABASE_CRON_SECRET` can also authorize `GET /api/match-archive-backfill`. Vercel Cron sends `CRON_SECRET` when that variable is set.
- `SITE_URL` or `NEXT_PUBLIC_SITE_URL` override the default canonical site URL.
- `NEXT_PUBLIC_GA_MEASUREMENT_ID` enables Google Analytics when set.
- Facebook publishing uses `TROY_FACEBOOK_PUBLISH_SECRET`, `FACEBOOK_PAGE_ID` and `FACEBOOK_PAGE_ACCESS_TOKEN`. The Hamza site calls `/api/facebook/auto-publish` with the same publish secret.

`SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are referenced by an unused admin helper and are not required for the current site.

Club friendlies, preseason games and exhibition matches are excluded from the archive, match list, stats and sitemap. Senior international matches, including Ireland friendlies, stay published. Old club-friendly match URLs 301 to `/matches`.

Season match pages are stored in `public.troy_match_archive`. Run the single script `supabase/setup-troy-archive.sql` in the Troy Supabase SQL editor after replacing `__WRITER_TOKEN_SHA256__` with the SHA-256 hex digest of `TROY_ARCHIVE_WRITER_TOKEN`. The secured backfill route is `GET /api/match-archive-backfill`. It accepts `Authorization: Bearer $TROY_ARCHIVE_WRITER_TOKEN`, or `CRON_SECRET` / `SUPABASE_CRON_SECRET` when those are set. After deploy, the GitHub Action `.github/workflows/match-archive-backfill.yml` runs the backfill when `TROY_ARCHIVE_WRITER_TOKEN` is also stored as a GitHub Actions secret. Vercel Cron also calls `/api/match-archive-backfill?full=1` once a day. Visitor page renders do not start archive backfill or uncached Hamza season lookups.

Never commit API keys, Supabase keys or publish secrets.

## Local development

```bash
npm install
cp .env.example .env.local
npm run dev
```

## Production build

```bash
npm ci
npm run build
```

`npm run build` runs the logic tests first, then `next build`.

## Caching

Hamza `/api/troy-match-data` responses are cached for 90 seconds while Troy is idle, and for 20 seconds during a live match or the homepage kick-off / team-sheet window. Archive backfill still bypasses that cache, and it runs only from the secured backfill route, not from static or ISR page renders. Visitor pages use ISR on the same windows: `/`, `/schedule` and `/ireland` revalidate every 20 seconds so scores and the Next Match box stay fresh; `/matches`, `/stats`, match pages, `/about`, `/faq`, `/privacy` and the sitemap revalidate every 90 seconds. `/api/lineup-status` stays uncached for live team sheets.
