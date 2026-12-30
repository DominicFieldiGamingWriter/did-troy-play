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
  type MatchRecord
} from "./match-record";
import {
  APPEARANCE_VERSION,
  classifyAppearance,
  formatAppearanceLabel,
  needsAppearanceRewrite,
  previousClubCandidates,
  isSeniorIrelandArchiveRecord,
  pruneSeasonArchive,
  retainSeasonArchiveRecords,
  selectSeniorClubTeam,
  type TeamSource
} from "./match-archive-logic";
import { competitionTextFromFixture, isPublishableFixture, isPublishableMatch } from "./match-eligibility";
import { unstable_cache } from "next/cache";
import { getSupabaseReadOnly } from "./supabase";
import { TROY_IDLE_REVALIDATE_SECONDS, withUncachedTroyMatchData } from "./troy-cache";

const ARCHIVE_TABLE = "troy_match_archive";
const ARCHIVE_LIMIT = 80;
let lastSuccessfulArchivedMatches: MatchRecord[] | null = null;
let lastSuccessfulArchiveUpdatedAt: Map<number, string> | null = null;
const BACKFILL_BATCH_SIZE = 4;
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

async function resolveCompetition(fixture: any): Promise<string> {
  const existing = competitionName(fixture) || competitionTextFromFixture(fixture);
  if (existing) return existing;
  const leagueId = leagueIdOf(fixture);
  if (!leagueId) return "";
  try {
    const league = await getLeagueById(leagueId);
    return String(league?.name ?? league?.title ?? "").trim();
  } catch (error) {
    console.error("Competition lookup failed:", error);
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
    { trackedTeamId: source.teamId, trackedTeamName: source.teamName }
  );
  const goals = appearance.played
    ? incidents.filter((incident: any) => incident?.type === "goal" && Number(incident?.player_id) === playerId && incident?.is_own_goal !== true).length
    : 0;
  const assists = appearance.played
    ? incidents.filter((incident: any) => incident?.type === "goal" && Number(incident?.assist_id) === playerId).length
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

  const record = extractMatchRecord(enriched, enriched.player_status, playerId);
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

async function listSeasonFixtures(source: TeamSource, seasonStart: string) {
  if (source.teamId > 0) return getSeasonFinishedFixtures(source.teamId, seasonStart);
  if (source.teamName) return getSeasonFinishedFixturesByName(source.teamName, seasonStart);
  return [];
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
    const records = (data ?? [])
      .map((row: any) => row?.record)
      .filter((record: any) => record?.id && record?.slug && record?.home && record?.away && record?.kickoff);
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

async function archiveUpdatedRecently(withinMs = 5 * 60_000): Promise<boolean> {
  try {
    const { data, error } = await getSupabaseReadOnly()
      .from(ARCHIVE_TABLE)
      .select("updated_at")
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) {
      if (missingRelation(error)) return false;
      throw error;
    }
    const updated = Date.parse(String(data?.updated_at ?? ""));
    return Number.isFinite(updated) && Date.now() - updated < withinMs;
  } catch (error) {
    if (!missingRelation(error)) console.error("Troy match archive freshness check failed:", error);
    return false;
  }
}

async function archiveNeedsRewrite(): Promise<boolean> {
  const existing = await readArchivedMatchesUncached();
  if (existing.length === 0) return true;
  return existing.some((record) => needsAppearanceRewrite(record) || !isPublishableMatch(record));
}

let lastBackgroundAttemptMs = 0;

export function scheduleSeasonArchiveBackfill() {
  if (!archiveWriterToken()) return;
  const now = Date.now();
  if (now - lastBackgroundAttemptMs < 60_000) return;
  lastBackgroundAttemptMs = now;

  const run = async () => {
    try {
      await withUncachedTroyMatchData(async () => {
        const rewrite = await archiveNeedsRewrite();
        if (!rewrite && await archiveUpdatedRecently()) return;
        if (rewrite) await runSeasonMatchArchiveBackfillUntil(Date.now() + 50_000);
        else await runSeasonMatchArchiveBackfill();
      });
    } catch (error) {
      console.error("Background Troy match archive backfill failed:", error);
    }
  };

  import("next/server")
    .then(({ after }) => after(run))
    .catch((error) => {
      console.error("Could not schedule Troy match archive backfill:", error);
    });
}

export async function backfillSeasonMatchArchive(
  snapshot: any,
  options: { batchSize?: number; existing?: MatchRecord[] } = {}
) {
  const batchSize = options.batchSize ?? BACKFILL_BATCH_SIZE;
  const { playerId, sources, seasonStart } = await collectSeasonSources(snapshot);
  const seasonStartMs = Date.parse(seasonStart);
  const existingById = new Map((options.existing ?? []).map((record) => [record.id, record]));
  const archived = mergeMatchRecords([
    ...(options.existing ?? []),
    extractMatchRecord(snapshot?.last_fixture, snapshot?.last_fixture?.player_status ?? snapshot?.player_status?.latest_match, playerId),
    ...(Array.isArray(snapshot?.player_status?.completed_matches) ? snapshot.player_status.completed_matches : [])
  ]).filter((record) => isSeniorIrelandArchiveRecord(record) || Date.parse(record.kickoff) >= seasonStartMs);

  const pending: Array<{ fixture: any; source: TeamSource }> = [];
  const sourceCounts: Record<string, number> = {};

  for (const source of sources) {
    let fixtures: any[] = [];
    try {
      fixtures = await listSeasonFixtures(source, seasonStart);
    } catch (error) {
      console.error("Season fixture lookup failed:", source, error);
      continue;
    }
    sourceCounts[`${source.teamType}:${source.teamName || source.teamId}`] = fixtures.length;
    for (const fixture of fixtures) {
      const id = Number(fixture?.id ?? fixture?.event_id);
      const kickoff = fixtureKickoff(fixture);
      if (!id || !isFinalFixture(fixture) || !kickoff || Date.parse(kickoff) < seasonStartMs) continue;
      const competition = await resolveCompetition(fixture);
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
      const existing = existingById.get(id);
      if (existing && !needsAppearanceRewrite(existing) && existing.competition) continue;
      pending.push({ fixture: tagged, source });
    }
  }

  const additions: MatchRecord[] = [];
  const skipped: number[] = [];
  let attempted = 0;
  for (const item of pending) {
    if (additions.length >= batchSize) break;
    attempted += 1;
    try {
      const record = await enrichFixture(item.fixture, playerId, item.source);
      if (isIndexableMatch(record) && isPublishableMatch(record)) {
        additions.push(compactMatchRecord(record));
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
    pruneSeasonArchive(mergeMatchRecords([...retained, ...additions]), sources).filter(isPublishableMatch),
    seasonStartMs,
    ARCHIVE_LIMIT
  );

  return {
    matches,
    processed: additions.length,
    remaining: Math.max(0, pending.length - attempted),
    pending: pending.length,
    skipped,
    seasonStart,
    sourceCounts,
    sources
  };
}

export async function runSeasonMatchArchiveBackfill(batchSize = BACKFILL_BATCH_SIZE) {
  return withUncachedTroyMatchData(async () => {
    const supabase = getSupabaseReadOnly();
    const { data, error } = await supabase.from("troy_player_page").select("*").eq("id", 1).maybeSingle();
    if (error) throw error;
    if (!data) throw new Error("Troy player page row is missing.");

    const existing = await readArchivedMatchesUncached();
    const result = await backfillSeasonMatchArchive(data, { batchSize, existing });
    await saveArchivedMatches(result.matches);
    return result;
  });
}

export async function runSeasonMatchArchiveBackfillUntil(deadlineMs: number, batchSize = BACKFILL_BATCH_SIZE) {
  let result = await runSeasonMatchArchiveBackfill(batchSize);
  let processed = result.processed;
  const skipped = [...result.skipped];
  while (result.remaining > 0 && Date.now() < deadlineMs) {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    result = await runSeasonMatchArchiveBackfill(batchSize);
    processed += result.processed;
    skipped.push(...result.skipped);
  }
  return { ...result, processed, skipped };
}
