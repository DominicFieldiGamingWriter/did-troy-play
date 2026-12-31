import { AsyncLocalStorage } from "node:async_hooks";
import {
  isTroyMatchDataCacheBypassed,
  troyDataRevalidateSeconds
} from "./troy-cache";
import { getCachedTroyPlayerPage } from "./troy-player-page";
import {
  bundleLeague,
  bundleOddsRows,
  bundleRating,
  parseTroyMatchDataBundle,
  troyMatchDataBundleIsEmpty,
  troyMatchDataBundleSearchParams,
  type TroyMatchDataBundle,
  type TroyMatchDataBundleRequest
} from "./troy-match-data-bundle";

const DEFAULT_PROXY_URL = "https://www.didhamzaplay.com/api/troy-match-data";

type ProxyResult = {
  ok: boolean;
  odds?: any;
  oddsRows?: any;
  rating?: number | null;
  league?: any;
  fixtures?: any[];
  lineups?: any;
  playerStats?: any;
  incidents?: any[];
  player?: any;
  teams?: any[];
  error?: string;
};

const troyMatchDataBundleStore = new AsyncLocalStorage<TroyMatchDataBundle | null>();

function proxyUrl(): string {
  const override = process.env.TROY_DATA_PROXY_URL?.trim();
  return override || DEFAULT_PROXY_URL;
}

function troyMatchDataBundleEnabled(): boolean {
  return process.env.TROY_DATA_PROXY_BUNDLE === "1";
}

async function currentTroyMatchDataRevalidateSeconds(): Promise<number> {
  try {
    const snapshot = await getCachedTroyPlayerPage();
    return troyDataRevalidateSeconds(snapshot);
  } catch (error) {
    console.error("Troy cache TTL lookup failed:", error);
    return 20;
  }
}

async function authorisedProxyFetch(url: URL): Promise<Response | null> {
  const token = process.env.TROY_DATA_PROXY_TOKEN;
  if (!token) {
    console.error("TROY_DATA_PROXY_TOKEN is not configured.");
    return null;
  }

  const bypassCache = isTroyMatchDataCacheBypassed();
  const revalidate = bypassCache ? 0 : await currentTroyMatchDataRevalidateSeconds();

  try {
    return await fetch(url.toString(), {
      headers: { Authorization: `Bearer ${token}` },
      ...(bypassCache
        ? { cache: "no-store" as const }
        : {
            cache: "force-cache" as const,
            next: { revalidate, tags: ["troy-match-data"] }
          })
    });
  } catch (error) {
    console.error("Troy match-data proxy request failed:", error);
    return null;
  }
}

async function fetchTroyMatchData(params: Record<string, string | number>): Promise<ProxyResult | null> {
  const url = new URL(proxyUrl());
  for (const [key, value] of Object.entries(params)) {
    if (typeof value === "number") {
      if (Number.isSafeInteger(value) && value > 0) url.searchParams.set(key, String(value));
      continue;
    }
    if (typeof value === "string" && value.trim()) url.searchParams.set(key, value.trim());
  }

  const response = await authorisedProxyFetch(url);
  if (!response) return null;
  try {
    if (!response.ok) {
      console.error("Troy match-data proxy returned HTTP", response.status);
      return null;
    }
    const payload = await response.json() as ProxyResult;
    return payload?.ok ? payload : null;
  } catch (error) {
    console.error("Troy match-data proxy request failed:", error);
    return null;
  }
}

function currentTroyMatchDataBundle(): TroyMatchDataBundle | null {
  return troyMatchDataBundleStore.getStore() ?? null;
}

export async function prefetchTroyMatchDataBundle(
  request: TroyMatchDataBundleRequest
): Promise<TroyMatchDataBundle | null> {
  if (
    !troyMatchDataBundleEnabled() ||
    troyMatchDataBundleIsEmpty(request) ||
    isTroyMatchDataCacheBypassed()
  ) {
    return null;
  }

  const url = new URL(proxyUrl());
  url.search = troyMatchDataBundleSearchParams(request).toString();
  const response = await authorisedProxyFetch(url);
  if (!response) return null;

  try {
    if (!response.ok) return null;
    const payload = await response.json();
    const bundle = parseTroyMatchDataBundle(payload);
    if (!bundle) return null;
    const normalised = troyMatchDataBundleSearchParams(request);
    for (const eventId of (normalised.get("odds_event_ids") ?? "").split(",").filter(Boolean)) {
      if (!Object.prototype.hasOwnProperty.call(bundle.oddsRowsByEventId, eventId)) {
        bundle.oddsRowsByEventId[eventId] = null;
      }
    }
    for (const leagueId of (normalised.get("league_ids") ?? "").split(",").filter(Boolean)) {
      if (!Object.prototype.hasOwnProperty.call(bundle.leaguesById, leagueId)) {
        bundle.leaguesById[leagueId] = null;
      }
    }
    return bundle;
  } catch (error) {
    console.error("Troy match-data bundle request failed:", error);
    return null;
  }
}

export async function withTroyMatchDataBundle<T>(
  request: TroyMatchDataBundleRequest,
  fn: () => Promise<T>
): Promise<T> {
  const bundle = await prefetchTroyMatchDataBundle(request);
  return troyMatchDataBundleStore.run(bundle, fn);
}

export async function getEventOdds(eventId: number): Promise<any> {
  const data = await fetchTroyMatchData({ event_id: eventId });
  return data?.odds ?? null;
}

export async function getEventOddsRows(eventId: number): Promise<any> {
  const bundled = bundleOddsRows(currentTroyMatchDataBundle(), eventId);
  if (bundled !== undefined) return bundled;
  const data = await fetchTroyMatchData({ event_id: eventId, include_odds_rows: 1 });
  return data?.oddsRows ?? null;
}

export async function getEventPlayerRating(eventId: number, playerId: number): Promise<number | null> {
  const bundled = bundleRating(currentTroyMatchDataBundle(), eventId, playerId);
  if (bundled !== undefined) return bundled;
  const data = await fetchTroyMatchData({ event_id: eventId, player_id: playerId });
  return typeof data?.rating === "number" ? data.rating : null;
}

export async function getLeagueById(leagueId: number): Promise<any> {
  const bundled = bundleLeague(currentTroyMatchDataBundle(), leagueId);
  if (bundled !== undefined) return bundled;
  const data = await fetchTroyMatchData({ league_id: leagueId });
  return data?.league ?? null;
}

export async function getSeasonFinishedFixtures(teamId: number, seasonStartIso: string): Promise<any[]> {
  const data = await fetchTroyMatchData({
    team_id: teamId,
    season_start: seasonStartIso.slice(0, 10),
    finished: 1
  });
  if (!data) throw new Error("Troy match-data proxy did not return season fixtures.");
  return Array.isArray(data.fixtures) ? data.fixtures : [];
}

export async function getSeasonFinishedFixturesByName(teamName: string, seasonStartIso: string): Promise<any[]> {
  const data = await fetchTroyMatchData({
    team_name: teamName,
    season_start: seasonStartIso.slice(0, 10),
    finished: 1
  });
  if (!data) throw new Error("Troy match-data proxy did not return season fixtures.");
  return Array.isArray(data.fixtures) ? data.fixtures : [];
}

export async function getLineups(eventId: number): Promise<any> {
  const data = await fetchTroyMatchData({ event_id: eventId, include_lineups: 1 });
  if (!data) throw new Error("Troy match-data proxy did not return lineups.");
  return data.lineups ?? null;
}

export async function getFixturePlayerStats(eventId: number): Promise<any[]> {
  const data = await fetchTroyMatchData({ event_id: eventId, include_player_stats: 1 });
  if (!data) throw new Error("Troy match-data proxy did not return player stats.");
  if (Array.isArray(data.playerStats)) return data.playerStats;
  return data.playerStats ? [data.playerStats] : [];
}

export async function getFixtureIncidents(eventId: number): Promise<any[]> {
  const data = await fetchTroyMatchData({ event_id: eventId, include_incidents: 1 });
  if (!data) throw new Error("Troy match-data proxy did not return incidents.");
  return Array.isArray(data.incidents) ? data.incidents : [];
}

export async function getPlayer(playerId: number): Promise<any> {
  const data = await fetchTroyMatchData({ player_id: playerId, include_player: 1 });
  return data?.player ?? null;
}

export async function findTeam(teamName: string): Promise<any[]> {
  const data = await fetchTroyMatchData({ team_name: teamName, lookup_team: 1 });
  return Array.isArray(data?.teams) ? data.teams : [];
}
