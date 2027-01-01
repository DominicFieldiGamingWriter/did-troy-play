import { readArchivedMatches } from "./match-archive";
import { isExcludedMatchSlug, isPublishableMatch } from "./match-eligibility";
import {
  findMatchBySlug,
  mergeMatchRecords,
  recordsFromSnapshot,
  seasonRecords,
  summariseSeason,
  withDerivedOpponent,
  type MatchRecord
} from "./match-record";
import { mergeTroyAzSuperCupRecord } from "./manual-az-super-cup";
import { getCachedTroyPlayerPage } from "./troy-player-page";

export async function getTroySnapshot(): Promise<any | null> {
  try {
    return await getCachedTroyPlayerPage();
  } catch (error) {
    console.error("Troy match catalog lookup failed:", error);
    return null;
  }
}

async function readTroyMatchRecords(): Promise<MatchRecord[]> {
  const [snapshot, archived] = await Promise.all([
    getTroySnapshot(),
    readArchivedMatches()
  ]);
  return mergeTroyAzSuperCupRecord(mergeMatchRecords([
    ...(snapshot ? recordsFromSnapshot(snapshot) : []),
    ...archived
  ]).map((record) => withDerivedOpponent(record)));
}

export async function getTroyMatches(): Promise<MatchRecord[]> {
  return (await readTroyMatchRecords()).filter(isPublishableMatch);
}

export async function getTroyMatch(slug: string): Promise<MatchRecord | null> {
  return findMatchBySlug(await getTroyMatches(), slug);
}

export async function getTroyMatchLookup(slug: string): Promise<{
  match: MatchRecord | null;
  excludedClubFriendly: boolean;
}> {
  const match = findMatchBySlug(await readTroyMatchRecords(), slug);
  return {
    match,
    excludedClubFriendly: Boolean((match && !isPublishableMatch(match)) || (!match && isExcludedMatchSlug(slug)))
  };
}

export async function getTroySeasonStats() {
  const matches = seasonRecords(await getTroyMatches());
  return { matches, stats: summariseSeason(matches) };
}
