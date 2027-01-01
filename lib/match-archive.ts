import {
  findTeam,
  getFixtureIncidents,
  getFixturePlayerStats,
  getLeagueById,
  getLineups,
  getPlayer,
  getSeasonFinishedFixtures,
  getSeasonFinishedFixturesByName
} from "./bsd";
import { isFinalFixture } from "./fixture-lifecycle";
import {
  compactMatchRecord,
  competitionName,
  extractMatchRecord,
  fixtureKickoff,
  isIndexableMatch,
  leagueIdOf,
  mergeMatchRecords,
  seasonStartIso,
  withDerivedOpponent,
  type MatchRecord
} from "./match-record";
import {
  APPEARANCE_VERSION,
  classifyAppearance,
  formatAppearanceLabel,
  needsAppearanceRewrite,
  needsOpponentRewrite,
  previousClubCandidates,
  isSeniorIrelandArchiveRecord,
  pruneSeasonArchive,
  retainSeasonArchiveRecords,
  selectSeniorClubTeam,
  type TeamSource
} from "./match-archive-logic";
import { countPlayerAssists, defaultPlayerName } from "./assist-match.ts";
import { competitionTextFromFixture, isPublishableFixture, isPublishableMatch } from "./match-eligibility";
import { unstable_cache } from "next/cache";
import { getSupabaseReadOnly } from "./supabase";
import { TROY_IDLE_REVALIDATE_SECONDS, withUncachedTroyMatchData } from "./troy-cache";
import {
  ARCHIVE_BACKFILL_BATCH_SIZE,
  canStartArchiveBackfillFixture,
  canStartArchiveBackfillPass
} from "./match-archive-deadline";
import {
  isTroyAzSuperCupFixture,
  isTroyAzSuperCupMatch,
  mergeTroyAzSuperCupFixture,
  mergeTroyAzSuperCupRecord,
  verifiedTroyAzSuperCupRecord
} from "./manual-az-super-cup";

const ARCHIVE_TABLE = "troy_match_archive";
const ARCHIVE_LIMIT = 80;
let lastSuccessfulArchivedMatches: MatchRecord[] | null = null;
let lastSuccessfulArchiveUpdatedAt: Map<number, string> | null = null;
const BACKFILL_BATCH_SIZE = ARCHIVE_BACKFILL_BATCH_SIZE;

type CompetitionCache = Map<number, string>;
type FixtureCache = Map<string, any[]>;
type BackfillCache = {
  snapshot: any;
  playerId: number;
  sources: TeamSource[];
  seasonStart: string;
  fixturesBySource: FixtureCache;
  competitions: CompetitionCache;
};
const TROY_PLAYER_ID = 5487;
const TROY_CLUB_ID = 56;
const TROY_CLUB_NAME = "Real Betis";
const TROY_NATIONAL_TEAM_ID = 729;
const TROY_NATIONAL_TEAM_NAME = "Republic of Ireland";
const TROY_PREVIOUS_CLUB_NAME = "AZ Alkmaar";

function positiveId(value: any): number {
  const id = Number(value?.id ?? value?.team_id ?? value);
  return Number.isSafeInteger(id) && id > 0 ? id : 0;
}

function missingRelation(error: any): boolean {
  const message = String(error?.message ?? error ?? "");
  return /troy_match_archive|schema cache|does not exist|Could not find the table/i.test(message);
}

async function resolveCompetition(fixture: any, cache?: CompetitionCache): Promise<string> {
  const existing = competitionName(fixture) || competitionTextFromFixture(fixture);
  if (existing) return existing;
  const leagueId = leagueIdOf(fixture);
  if (!leagueId) return "";
  if (cache?.has(leagueId)) return cache.get(leagueId) ?? "";
  try {
    const league = await getLeagueById(leagueId);
    const name = String(league?.name ?? league?.title ?? "").trim();
    cache?.set(leagueId, name);
    return name;
  } catch (error) {
    console.error("Competition lookup failed:", error);
    cache?.set(leagueId, "");
    return "";
  }
}

async function enrichFixture(fixture: any, playerId: number, source: TeamSource) {
  const eventId = Number(fixture?.id ?? fixture?.event_id);
  if (!Number.isSafeInteger(eventId) || eventId <= 0) return null;

  const [lineupsResult, statsResult, incidentsResult, competition] = await Promise.all([
    getLineups(eventId).then((value) => ({ status: "fulfilled" as const, value })).catch(() => ({ status: "rejected" as const, value: null })),
    getFixturePlayerStats(eventId).then((value) => ({ status: "fulfilled" as const, value })).catch(() => ({ status: "rejected" as const, value: [] })),
    getFixtureIncidents(eventId).then((value) => ({ status: "fulfilled" as const, value })).catch(() => ({ status: "rejected" as const, value: [] })),
    resolveCompetition(fixture)
  ]);


  const lineups = lineupsResult.status === "fulfilled" ? lineupsResult.value : null;
  const playerStats = statsResult.status === "fulfilled" ? statsResult.value : [];
  const incidents = incidentsResult.status === "fulfilled" ? incidentsResult.value : [];
  if (!lineups && incidents.length === 0 && playerStats.length === 0) return null;

  const appearance = classifyAppearance(
    lineups,
    Array.isArray(playerStats) ? playerStats : [playerStats],
    incidents,
    playerId,
    { trackedTeamId: source.teamId, trackedTeamName: source.teamName, playerName: defaultPlayerName(playerId) }
  );
  const goals = appearance.played
    ? incidents.filter((incident: any) => incident?.type === "goal" && Number(incident?.player_id) === playerId && incident?.is_own_goal !== true).length
    : 0;
  const assists = appearance.played
    ? countPlayerAssists(incidents, playerId, defaultPlayerName(playerId))
    : 0;
  const summary = formatAppearanceLabel({
    played: appearance.played,
    started: appearance.started,
    minutes: appearance.minutes,
    goals,
    assists,
    statusType: appearance.type
  });
  const enriched = {
    ...fixture,
    competition,
    competition_name: competition,
    league_name: competition || fixture?.league_name,
    tracked_team_id: source.teamId,
    tracked_team_name: source.teamName,
    tracked_team_type: source.teamType === "national" ? "national" : "club",
    incidents,
    appearanceVersion: APPEARANCE_VERSION,
    player_status: {
      played: appearance.played,
      type: appearance.type,
      appearance: {
        started: appearance.started,
        minutes: appearance.minutes,
        summary,
        appearanceVersion: APPEARANCE_VERSION
      }
    }
  };

  const record = extractMatchRecord(enriched, enriched.player_status, playerId, defaultPlayerName(playerId));
  if (!record) return null;
  return {
    ...record,
    competition: competition || record.competition,
    appearanceSummary: summary,
    statusType: appearance.type,
    played: appearance.played,
    started: appearance.played ? appearance.started : false,
    minutes: appearance.minutes,
    goals: appearance.played ? record.goals : 0,
    assists: appearance.played ? record.assists : 0,
    yellowCards: appearance.played ? record.yellowCards : 0,
    redCards: appearance.played ? record.redCards : 0,
    appearanceVersion: APPEARANCE_VERSION
  };
}

async function resolvePreviousClubs(player: any, currentTeamId: number, currentTeamName: string): Promise<TeamSource[]> {
  const fromProfile = previousClubCandidates(player, currentTeamId);
  if (fromProfile.length > 0) {
    const senior = fromProfile.find((club) => /alkmaar|\baz\b/i.test(club.teamName)) ?? fromProfile[0];
    if (senior) return [senior];
  }

  // Troy started 2026-27 at AZ Alkmaar before joining Real Betis on 20 August 2026.
  if (/betis/i.test(currentTeamName) || currentTeamId === TROY_CLUB_ID) {
    try {
      const teams = [
        ...(await findTeam(TROY_PREVIOUS_CLUB_NAME)),
        ...(await findTeam("AZ"))
      ];
      const az = selectSeniorClubTeam(teams, TROY_PREVIOUS_CLUB_NAME);
      if (az && az.teamId !== currentTeamId) {
        return [{ teamId: az.teamId, teamName: az.teamName || TROY_PREVIOUS_CLUB_NAME, teamType: "previous_club" }];
      }
    } catch (error) {
      console.error("Previous club lookup failed:", error);
    }
    return [{ teamId: 0, teamName: TROY_PREVIOUS_CLUB_NAME, teamType: "previous_club" }];
  }
  return [];
}

function sourceCacheKey(source: TeamSource): string {
  return `${source.teamType}:${source.teamId}:${source.teamName}`;
}

async function listSeasonFixtures(source: TeamSource, seasonStart: string, cache?: FixtureCache) {
  const key = sourceCacheKey(source);
  if (cache?.has(key)) return cache.get(key) ?? [];
  let fixtures: any[] = [];
  if (source.teamId > 0) fixtures = await getSeasonFinishedFixtures(source.teamId, seasonStart);
  else if (source.teamName) fixtures = await getSeasonFinishedFixturesByName(source.teamName, seasonStart);
  if (source.teamType === "previous_club" || /alkmaar|\baz\b/i.test(source.teamName)) {
    fixtures = mergeTroyAzSuperCupFixture(fixtures);
  }
  cache?.set(key, fixtures);
  return fixtures;
}

async function collectSeasonSources(snapshot: any): Promise<{ playerId: number; sources: TeamSource[]; seasonStart: string }> {
  const playerId = Number(snapshot?.player_id) || TROY_PLAYER_ID;
  const currentTeamId = Number(snapshot?.team_id) || TROY_CLUB_ID;
  const currentTeamName = String(snapshot?.team_name ?? TROY_CLUB_NAME);
  const player = await getPlayer(playerId).catch(() => null);
  const previous = await resolvePreviousClubs(player, currentTeamId, currentTeamName);
  const sources: TeamSource[] = [];
  if (currentTeamId > 0) sources.push({ teamId: currentTeamId, teamName: currentTeamName, teamType: "club" });
  sources.push(...previous);
  sources.push({
    teamId: TROY_NATIONAL_TEAM_ID,
    teamName: TROY_NATIONAL_TEAM_NAME,
    teamType: "national"
  });
  return { playerId, sources, seasonStart: seasonStartIso() };
}

async function loadArchivedMatches(): Promise<MatchRecord[]> {
  try {
    const { data, error } = await getSupabaseReadOnly()
      .from(ARCHIVE_TABLE)
      .select("record")
      .order("kickoff_at", { ascending: false });
    if (error) {
      if (missingRelation(error)) return lastSuccessfulArchivedMatches ?? [];
      throw error;
    }
    const records = mergeTroyAzSuperCupRecord((data ?? [])
      .map((row: any) => row?.record)
      .filter((record: any) => record?.id && record?.slug && record?.home && record?.away && record?.kickoff)
      .map((record: MatchRecord) => withDerivedOpponent(record)));
    lastSuccessfulArchivedMatches = records;
    return records;
  } catch (error) {
    if (!missingRelation(error)) console.error("Troy match archive read failed:", error);
    return lastSuccessfulArchivedMatches ?? [];
  }
}

const getCachedArchivedMatches = unstable_cache(
  loadArchivedMatches,
  ["troy-archived-matches"],
  {
    revalidate: TROY_IDLE_REVALIDATE_SECONDS,
    tags: ["troy-match-archive"]
  }
);

export async function readArchivedMatches(): Promise<MatchRecord[]> {
  return getCachedArchivedMatches();
}

export async function readArchivedMatchesUncached(): Promise<MatchRecord[]> {
  return loadArchivedMatches();
}

async function loadArchivedMatchUpdatedAt(): Promise<Array<[number, string]>> {
  const updatedAtEntries: Array<[number, string]> = [];
  try {
    const { data, error } = await getSupabaseReadOnly()
      .from(ARCHIVE_TABLE)
      .select("fixture_id, updated_at")
      .order("kickoff_at", { ascending: false });
    if (error) {
      if (missingRelation(error)) return lastSuccessfulArchiveUpdatedAt ? [...lastSuccessfulArchiveUpdatedAt.entries()] : updatedAtEntries;
      throw error;
    }
    const updatedAtById = new Map<number, string>();
    for (const row of data ?? []) {
      const id = Number(row?.fixture_id);
      const updatedAt = typeof row?.updated_at === "string" ? row.updated_at : "";
      if (Number.isSafeInteger(id) && id > 0 && updatedAt) {
        updatedAtById.set(id, updatedAt);
        updatedAtEntries.push([id, updatedAt]);
      }
    }
    lastSuccessfulArchiveUpdatedAt = updatedAtById;
  } catch (error) {
    if (!missingRelation(error)) console.error("Troy match archive timestamp lookup failed:", error);
    return lastSuccessfulArchiveUpdatedAt ? [...lastSuccessfulArchiveUpdatedAt.entries()] : updatedAtEntries;
  }
  return updatedAtEntries;
}

const getCachedArchivedMatchUpdatedAt = unstable_cache(
  loadArchivedMatchUpdatedAt,
  ["troy-archived-match-updated-at"],
  {
    revalidate: TROY_IDLE_REVALIDATE_SECONDS,
    tags: ["troy-match-archive"]
  }
);

export async function readArchivedMatchUpdatedAt(): Promise<Map<number, string>> {
  return new Map(await getCachedArchivedMatchUpdatedAt());
}

function archiveWriterToken(): string {
  return process.env.TROY_ARCHIVE_WRITER_TOKEN?.trim() ?? "";
}

async function saveArchivedMatches(matches: MatchRecord[]) {
  const token = archiveWriterToken();
  if (!token) throw new Error("TROY_ARCHIVE_WRITER_TOKEN is not configured.");
  const { error } = await getSupabaseReadOnly().rpc("upsert_troy_match_archive", {
    p_token: token,
    p_matches: matches
  });
  if (error) throw error;
}

async function createBackfillCache(snapshot?: any): Promise<BackfillCache> {
  const supabase = getSupabaseReadOnly();
  let page = snapshot;
  if (!page) {
    const { data, error } = await supabase.from("troy_player_page").select("*").eq("id", 1).maybeSingle();
    if (error) throw error;
    if (!data) throw new Error("Troy player page row is missing.");
    page = data;
  }
  const collected = await collectSeasonSources(page);
  return {
    snapshot: page,
    playerId: collected.playerId,
    sources: collected.sources,
    seasonStart: collected.seasonStart,
    fixturesBySource: new Map(),
    competitions: new Map()
  };
}

export async function backfillSeasonMatchArchive(
  snapshot: any,
  options: { batchSize?: number; existing?: MatchRecord[]; cache?: BackfillCache; deadlineMs?: number } = {}
) {
  const batchSize = options.batchSize ?? BACKFILL_BATCH_SIZE;
  const cache = options.cache ?? await createBackfillCache(snapshot);
  const { playerId, sources, seasonStart } = cache;
  const seasonStartMs = Date.parse(seasonStart);
  const existingRecords = mergeTroyAzSuperCupRecord((options.existing ?? []).map((record) => withDerivedOpponent(record)));
  const existingById = new Map(existingRecords.map((record) => [record.id, record]));
  const archived = mergeMatchRecords([
    ...existingRecords,
    extractMatchRecord(
      snapshot?.last_fixture,
      snapshot?.last_fixture?.player_status ?? snapshot?.player_status?.latest_match,
      playerId,
      defaultPlayerName(playerId, snapshot?.player_name)
    ),
    ...(Array.isArray(snapshot?.player_status?.completed_matches) ? snapshot.player_status.completed_matches : [])
  ]).filter((record) => isSeniorIrelandArchiveRecord(record) || Date.parse(record.kickoff) >= seasonStartMs)
    .map((record) => withDerivedOpponent(record));

  const pending: Array<{ fixture: any; source: TeamSource }> = [];
  const sourceCounts: Record<string, number> = {};
  const patchedOpponents = existingRecords.filter((record, index) => record !== (options.existing ?? [])[index] && !needsOpponentRewrite(record));

  for (const source of sources) {
    let fixtures: any[] = [];
    try {
      fixtures = await listSeasonFixtures(source, seasonStart, cache.fixturesBySource);
    } catch (error) {
      console.error("Season fixture lookup failed:", source, error);
      continue;
    }
    sourceCounts[`${source.teamType}:${source.teamName || source.teamId}`] = fixtures.length;
    for (const fixture of fixtures) {
      const id = Number(fixture?.id ?? fixture?.event_id);
      const kickoff = fixtureKickoff(fixture);
      if (!id || !isFinalFixture(fixture) || !kickoff || Date.parse(kickoff) < seasonStartMs) continue;
      const competition = await resolveCompetition(fixture, cache.competitions);
      const tagged = {
        ...fixture,
        competition,
        competition_name: competition,
        league_name: competition || fixture?.league_name,
        tracked_team_id: source.teamId,
        tracked_team_name: source.teamName,
        tracked_team_type: source.teamType === "national" ? "national" : "club"
      };
      if (!isPublishableFixture(tagged)) continue;
      const existing = existingById.get(id) ?? existingRecords.find((record) => isTroyAzSuperCupFixture(tagged) && isTroyAzSuperCupMatch(record));
      if (existing && !needsAppearanceRewrite(existing) && existing.competition && !needsOpponentRewrite(existing)) continue;
      pending.push({ fixture: tagged, source });
    }
  }

  const additions: MatchRecord[] = [];
  const skipped: number[] = [];
  let attempted = 0;
  for (const item of pending) {
    if (additions.length >= batchSize) break;
    if (
      options.deadlineMs &&
      !canStartArchiveBackfillFixture({
        nowMs: Date.now(),
        deadlineMs: options.deadlineMs
      })
    ) {
      break;
    }
    attempted += 1;
    try {
      const record = await enrichFixture(item.fixture, playerId, item.source);
      const resolved = record ? withDerivedOpponent(record) : null;
      if (isIndexableMatch(resolved) && isPublishableMatch(resolved)) {
        additions.push(compactMatchRecord(resolved));
      } else if (isTroyAzSuperCupFixture(item.fixture)) {
        additions.push(verifiedTroyAzSuperCupRecord());
      } else {
        skipped.push(Number(item.fixture?.id ?? item.fixture?.event_id));
      }
    } catch (error) {
      console.error("Season match enrichment failed:", error);
      skipped.push(Number(item.fixture?.id ?? item.fixture?.event_id));
    }
  }

  const rewrittenIds = new Set(additions.map((record) => record.id));
  const retained = archived.filter((record) => !rewrittenIds.has(record.id));
  const matches = retainSeasonArchiveRecords(
    pruneSeasonArchive(
      mergeMatchRecords([...mergeTroyAzSuperCupRecord(retained), ...additions]),
      sources
    ).filter(isPublishableMatch),
    seasonStartMs,
    ARCHIVE_LIMIT
  ).map((record) => withDerivedOpponent(record));

  return {
    matches,
    processed: additions.length,
    remaining: Math.max(0, pending.length - attempted),
    pending: pending.length,
    skipped,
    seasonStart,
    sourceCounts,
    sources,
    patchedOpponents: patchedOpponents.length
  };
}

async function runSeasonMatchArchiveBackfillPass(
  cache: BackfillCache,
  existing: MatchRecord[],
  batchSize: number,
  deadlineMs?: number
) {
  const result = await backfillSeasonMatchArchive(cache.snapshot, { batchSize, existing, cache, deadlineMs });
  await saveArchivedMatches(result.matches);
  return result;
}

export async function runSeasonMatchArchiveBackfill(batchSize = BACKFILL_BATCH_SIZE) {
  return withUncachedTroyMatchData(async () => {
    const cache = await createBackfillCache();
    const existing = await readArchivedMatchesUncached();
    return runSeasonMatchArchiveBackfillPass(cache, existing, batchSize, Date.now() + 50_000);
  });
}

export async function runSeasonMatchArchiveBackfillUntil(deadlineMs: number, batchSize = BACKFILL_BATCH_SIZE) {
  return withUncachedTroyMatchData(async () => {
    const cache = await createBackfillCache();
    let existing = await readArchivedMatchesUncached();
    let longestPassMs = 0;
    let processed = 0;
    const skipped: number[] = [];
    if (!canStartArchiveBackfillPass({
      nowMs: Date.now(),
      deadlineMs,
      longestPassMs
    })) {
      const existingMatches = mergeTroyAzSuperCupRecord(existing.map((record) => withDerivedOpponent(record)));
      return {
        matches: existingMatches,
        processed: 0,
        remaining: 1,
        pending: 1,
        skipped,
        seasonStart: cache.seasonStart,
        sourceCounts: {},
        sources: cache.sources
      };
    }

    const firstStarted = Date.now();
    let result = await runSeasonMatchArchiveBackfillPass(cache, existing, batchSize, deadlineMs);
    longestPassMs = Math.max(longestPassMs, Date.now() - firstStarted);
    processed += result.processed;
    skipped.push(...result.skipped);
    existing = result.matches;

    while (
      result.remaining > 0 &&
      canStartArchiveBackfillPass({
        nowMs: Date.now(),
        deadlineMs,
        longestPassMs
      })
    ) {
      const started = Date.now();
      result = await runSeasonMatchArchiveBackfillPass(cache, existing, batchSize, deadlineMs);
      longestPassMs = Math.max(longestPassMs, Date.now() - started);
      processed += result.processed;
      skipped.push(...result.skipped);
      existing = result.matches;
    }
    return { ...result, processed, skipped };
  });
}
