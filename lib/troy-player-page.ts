import { unstable_cache } from "next/cache";
import { getSupabaseReadOnly } from "./supabase";
import {
  TROY_IDLE_REVALIDATE_SECONDS,
  TROY_LIVE_REVALIDATE_SECONDS,
  troySnapshotNeedsFreshData
} from "./troy-cache";

async function loadTroyPlayerPage() {
  const { data, error } = await getSupabaseReadOnly()
    .from("troy_player_page")
    .select("*")
    .eq("id", 1)
    .maybeSingle();

  if (error) {
    throw error;
  }

  return data;
}

const getIdleTroyPlayerPage = unstable_cache(
  loadTroyPlayerPage,
  ["troy-player-page"],
  {
    revalidate: TROY_IDLE_REVALIDATE_SECONDS,
    tags: ["troy-player-page"]
  }
);

const getLiveTroyPlayerPage = unstable_cache(
  loadTroyPlayerPage,
  ["troy-player-page-live"],
  {
    revalidate: TROY_LIVE_REVALIDATE_SECONDS,
    tags: ["troy-player-page"]
  }
);

export async function getCachedTroyPlayerPage() {
  const snapshot = await getIdleTroyPlayerPage();
  if (troySnapshotNeedsFreshData(snapshot)) {
    return getLiveTroyPlayerPage();
  }
  return snapshot;
}
