import { unstable_cache } from "next/cache";
import { readArchivedMatches, scheduleSeasonArchiveBackfill } from "./match-archive";
import { getSupabaseReadOnly } from "./supabase";
import {
  findMatchBySlug,
  mergeMatchRecords,
  recordsFromSnapshot,
  seasonRecords,
  summariseSeason,
  type MatchRecord
} from "./match-record";

const getCachedPlayerPage = unstable_cache(
  async () => {
    const { data, error } = await getSupabaseReadOnly()
      .from("troy_player_page")
      .select("*")
      .eq("id", 1)
      .maybeSingle();
    if (error) throw error;
    return data;
  },
  ["troy-player-page"],
  { revalidate: 60, tags: ["troy-player-page"] }
);

export async function getTroySnapshot(): Promise<any | null> {
  try {
    return await getCachedPlayerPage();
  } catch (error) {
    console.error("Troy match catalog lookup failed:", error);
    return null;
  }
}

export async function getTroyMatches(): Promise<MatchRecord[]> {
  const [snapshot, archived] = await Promise.all([
    getTroySnapshot(),
    readArchivedMatches()
  ]);
  scheduleSeasonArchiveBackfill();
  return mergeMatchRecords([
    ...(snapshot ? recordsFromSnapshot(snapshot) : []),
    ...archived
  ]);
}

export async function getTroyMatch(slug: string): Promise<MatchRecord | null> {
  return findMatchBySlug(await getTroyMatches(), slug);
}

export async function getTroySeasonStats() {
  const matches = seasonRecords(await getTroyMatches());
  return { matches, stats: summariseSeason(matches) };
}
