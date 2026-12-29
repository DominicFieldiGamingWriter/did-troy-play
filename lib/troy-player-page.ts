import { unstable_cache } from "next/cache";
import { getSupabaseReadOnly } from "./supabase";

export const getCachedTroyPlayerPage = unstable_cache(
  async () => {
    const { data, error } = await getSupabaseReadOnly()
      .from("troy_player_page")
      .select("*")
      .eq("id", 1)
      .maybeSingle();

    if (error) {
      throw error;
    }

    return data;
  },
  ["troy-player-page"],
  {
    revalidate: 60,
    tags: ["troy-player-page"]
  }
);
