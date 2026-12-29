# Did Troy Play?

A Next.js site that tracks whether Troy Parrott played in his latest match, and provides information about his upcoming fixtures.

This repository is the standalone source for [didtroyplay.com](https://didtroyplay.com). Match data is cached in Supabase and refreshed by the Did Hamza Play workers. Odds and competition details come from the protected Hamza match-data proxy.

## Environment variables

Required in Vercel and in local `.env.local`:

```env
TROY_DATA_PROXY_TOKEN=
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
```

Optional:

```env
SITE_URL=https://didtroyplay.com
NEXT_PUBLIC_SITE_URL=https://didtroyplay.com
NEXT_PUBLIC_GA_MEASUREMENT_ID=
TROY_FACEBOOK_PUBLISH_SECRET=
FACEBOOK_PAGE_ID=
FACEBOOK_PAGE_ACCESS_TOKEN=
```

- `TROY_DATA_PROXY_TOKEN` authenticates requests to `https://www.didhamzaplay.com/api/troy-match-data`.
- `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` read the cached Troy page and lineup tables.
- `SITE_URL` or `NEXT_PUBLIC_SITE_URL` override the default canonical site URL.
- `NEXT_PUBLIC_GA_MEASUREMENT_ID` enables Google Analytics when set.
- Facebook publishing uses `TROY_FACEBOOK_PUBLISH_SECRET`, `FACEBOOK_PAGE_ID` and `FACEBOOK_PAGE_ACCESS_TOKEN`. The Hamza site calls `/api/facebook/auto-publish` with the same publish secret.

`SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are referenced by an unused admin helper and are not required for the current site.

Season match pages are stored in `public.troy_match_archive`. Apply `supabase/migrations/20261229170000_create_troy_match_archive.sql`, then insert the SHA-256 hex digest of `TROY_DATA_PROXY_TOKEN` into `public.troy_archive_writer`. The secured backfill route is `GET /api/match-archive-backfill` with `Authorization: Bearer $TROY_DATA_PROXY_TOKEN`.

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
