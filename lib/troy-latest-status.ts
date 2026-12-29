import { fixtureFromMatchRecord, isPublishableFixture } from "./match-eligibility";
import { getTroyMatches } from "./match-catalog";
import type { MatchRecord } from "./match-record";
import { getCachedTroyPlayerPage } from "./troy-player-page";

export function resolveTroyLastFixture(data: any, publishedMatches: MatchRecord[]) {
  if (isPublishableFixture(data?.last_fixture)) {
    return data.last_fixture;
  }

  return publishedMatches[0] ? fixtureFromMatchRecord(publishedMatches[0]) : null;
}

export function resolveTroyLatestStatus(data: any, lastFixture: any) {
  return lastFixture?.player_status ?? data?.player_status?.latest_match ?? null;
}

export function deriveTroyLatestPlayed(latestStatus: any): boolean {
  return latestStatus?.played === true;
}

export async function getTroyLatestPlayed(): Promise<boolean | null> {
  try {
    const data = await getCachedTroyPlayerPage();
    if (!data) {
      return null;
    }

    const publishedMatches = await getTroyMatches();
    const lastFixture = resolveTroyLastFixture(data, publishedMatches);
    const latestStatus = resolveTroyLatestStatus(data, lastFixture);
    return deriveTroyLatestPlayed(latestStatus);
  } catch (error) {
    console.error("Troy latest status lookup failed:", error);
    return null;
  }
}
