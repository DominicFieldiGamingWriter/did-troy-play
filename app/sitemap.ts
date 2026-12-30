import type { MetadataRoute } from "next";
import { getTroyMatches, getTroySnapshot } from "../lib/match-catalog";
import { readArchivedMatchUpdatedAt } from "../lib/match-archive";
import { getTroySiteUrl } from "../lib/seo";
import {
  TROY_ABOUT_UPDATED_AT,
  TROY_FAQ_UPDATED_AT,
  TROY_IRELAND_UPDATED_AT,
  TROY_PRIVACY_UPDATED_AT,
  TROY_SCHEDULE_UPDATED_AT,
  latestTimestamp,
  matchLastModified
} from "../lib/sitemap-dates";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = getTroySiteUrl();
  const [matches, snapshot, archiveUpdatedAt] = await Promise.all([
    getTroyMatches(),
    getTroySnapshot(),
    readArchivedMatchUpdatedAt()
  ]);

  const matchEntries = matches.map((match) => ({
    url: `${siteUrl}/matches/${match.slug}`,
    lastModified: matchLastModified(match.kickoff, archiveUpdatedAt.get(match.id))
  }));

  const latestMatchAt = latestTimestamp(
    snapshot?.updated_at,
    snapshot?.last_full_refresh_at,
    ...matchEntries.map((entry) => entry.lastModified)
  );

  const pages: MetadataRoute.Sitemap = [
    { url: `${siteUrl}/`, lastModified: latestMatchAt },
    { url: `${siteUrl}/matches`, lastModified: latestMatchAt },
    {
      url: `${siteUrl}/schedule`,
      lastModified: latestTimestamp(
        TROY_SCHEDULE_UPDATED_AT,
        snapshot?.last_full_refresh_at,
        snapshot?.updated_at,
        snapshot?.last_fixture_discovery_at
      )
    },
    {
      url: `${siteUrl}/ireland`,
      lastModified: latestTimestamp(
        TROY_IRELAND_UPDATED_AT,
        snapshot?.last_full_refresh_at,
        snapshot?.updated_at,
        snapshot?.last_fixture_discovery_at,
        ...matches
          .filter((match) => /ireland/i.test(`${match.trackedTeam} ${match.home} ${match.away}`))
          .map((match) => matchLastModified(match.kickoff, archiveUpdatedAt.get(match.id)))
      )
    },
    { url: `${siteUrl}/stats`, lastModified: latestMatchAt },
    { url: `${siteUrl}/faq`, lastModified: latestTimestamp(TROY_FAQ_UPDATED_AT) },
    { url: `${siteUrl}/about`, lastModified: latestTimestamp(TROY_ABOUT_UPDATED_AT) },
    { url: `${siteUrl}/privacy`, lastModified: latestTimestamp(TROY_PRIVACY_UPDATED_AT) }
  ];

  return [...pages, ...matchEntries];
}
