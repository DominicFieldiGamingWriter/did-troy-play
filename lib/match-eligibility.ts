import type { MatchRecord } from "./match-record";

const TROY_BETIS_START_MS = Date.parse("2026-08-20T00:00:00.000Z");
const TROY_AZ_START_MS = Date.parse("2026-07-01T00:00:00.000Z");
const TROY_AZ_END_MS = Date.parse("2026-08-20T00:00:00.000Z");

function isTroyClubWindowMatch(trackedTeam: string, kickoff: string): boolean {
  const kickoffMs = Date.parse(kickoff);
  if (!Number.isFinite(kickoffMs)) return false;
  const team = trackedTeam.trim().toLowerCase();
  if (team.includes("betis")) return kickoffMs >= TROY_BETIS_START_MS;
  if (team.includes("alkmaar") || team === "az" || team.startsWith("az ")) {
    return kickoffMs >= TROY_AZ_START_MS && kickoffMs < TROY_AZ_END_MS;
  }
  return true;
}

const CLUB_FRIENDLY_PATTERN =
  /(?:club\s+)?friendl(?:y|ies)|pre[-\s]?season|exhibition|friendly\s+match/i;
const COMPETITIVE_CLUB_CUP_PATTERN =
  /johan\s+cruij?ff|cruij?ff\s+schaal|cruyff\s+shield|super\s*cup|knvb\s+cup|dutch\s+super\s+cup/i;
const INTERNATIONAL_COMPETITION_PATTERN =
  /international|nations\s+league|world\s+cup|european\s+championship|\beuro\s*20\d{2}\b|copa\s+am[eé]rica|africa\s+cup|asian\s+cup|concacaf|\bfifa\b|uefa\s+euro/i;
const PRESEASON_END_MS = Date.parse("2026-08-20T00:00:00.000Z");

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function teamNameOf(value: any): string {
  if (typeof value === "string") return value.trim();
  return text(value?.name ?? value?.team_name ?? value?.team?.name);
}

export function isIrelandSeniorTeam(name: string): boolean {
  const normalised = name.trim().toLowerCase().replace(/[^a-z]+/g, " ").trim();
  return normalised === "ireland" || normalised === "republic of ireland" || normalised === "ireland republic";
}

export function competitionTextFromFixture(fixture: any): string {
  const candidates = [
    fixture?.league?.name,
    fixture?.competition?.name,
    fixture?.tournament?.name,
    fixture?.league_name,
    fixture?.competition_name,
    fixture?.tournament_name,
    fixture?.league?.title,
    fixture?.competition?.title,
    fixture?.event?.league?.name,
    fixture?.event?.competition?.name,
    typeof fixture?.league === "string" ? fixture.league : null,
    typeof fixture?.competition === "string" ? fixture.competition : null,
    fixture?.league?.type,
    fixture?.competition?.type,
    fixture?.stage?.name,
    fixture?.round
  ];
  return candidates.map(text).filter(Boolean).join(" ");
}

function fixtureLooksFriendly(fixture: any): boolean {
  if (fixture?.is_friendly === true || fixture?.friendly === true || fixture?.exhibition === true) return true;
  const flags = [
    fixture?.league?.type,
    fixture?.competition?.type,
    fixture?.match_type,
    fixture?.fixture_type,
    fixture?.type
  ].map((value) => text(value).toLowerCase());
  return flags.some((value) => /friendly|preseason|pre-season|exhibition/.test(value));
}

function fixtureKickoff(input: { kickoff?: string; fixture?: any }): string {
  return text(input.kickoff) || text(
    input.fixture?.kickoff_at ??
    input.fixture?.kickoff ??
    input.fixture?.event_date ??
    input.fixture?.date ??
    input.fixture?.time?.kickoff_at ??
    input.fixture?.time?.start_time
  );
}

export function isSeniorInternationalMatch(input: {
  competition?: string;
  trackedTeam?: string;
  trackedTeamType?: string;
  home?: string;
  away?: string;
  fixture?: any;
}): boolean {
  const trackedType = text(input.trackedTeamType ?? input.fixture?.tracked_team_type ?? input.fixture?.team_type).toLowerCase();
  if (trackedType === "national") return true;
  if (isIrelandSeniorTeam(text(input.trackedTeam))) return true;
  if (isIrelandSeniorTeam(text(input.home)) || isIrelandSeniorTeam(text(input.away))) return true;
  if (input.fixture) {
    const home = teamNameOf(input.fixture?.home ?? input.fixture?.home_team) || text(input.fixture?.home_team_name);
    const away = teamNameOf(input.fixture?.away ?? input.fixture?.away_team) || text(input.fixture?.away_team_name);
    if (isIrelandSeniorTeam(home) || isIrelandSeniorTeam(away)) return true;
    if (isIrelandSeniorTeam(text(input.fixture?.tracked_team_name))) return true;
  }
  const competition = text(input.competition) || (input.fixture ? competitionTextFromFixture(input.fixture) : "");
  return INTERNATIONAL_COMPETITION_PATTERN.test(competition);
}

export function isExcludedClubFriendly(input: {
  competition?: string;
  trackedTeam?: string;
  trackedTeamType?: string;
  home?: string;
  away?: string;
  kickoff?: string;
  fixture?: any;
}): boolean {
  if (isSeniorInternationalMatch(input)) return false;
  const competition = text(input.competition) || (input.fixture ? competitionTextFromFixture(input.fixture) : "");
  if (COMPETITIVE_CLUB_CUP_PATTERN.test(competition)) return false;
  if (CLUB_FRIENDLY_PATTERN.test(competition)) return true;
  if (input.fixture && fixtureLooksFriendly(input.fixture)) return true;

  const kickoff = fixtureKickoff(input);
  const kickoffMs = Date.parse(kickoff);
  const trackedTeam = text(input.trackedTeam) || text(input.fixture?.tracked_team_name);
  if (/betis/i.test(trackedTeam) && !competition && Number.isFinite(kickoffMs) && kickoffMs < PRESEASON_END_MS) {
    return true;
  }
  if (trackedTeam && kickoff && !isTroyClubWindowMatch(trackedTeam, kickoff)) return true;
  return false;
}

export function isPublishableMatch(record: MatchRecord | null | undefined): record is MatchRecord {
  if (!record) return false;
  if (!isTroyClubWindowMatch(record.trackedTeam, record.kickoff)) return false;
  return !isExcludedClubFriendly({
    competition: record.competition,
    trackedTeam: record.trackedTeam,
    home: record.home,
    away: record.away,
    kickoff: record.kickoff
  });
}

export function isPublishableFixture(fixture: any): boolean {
  if (!fixture) return false;
  const kickoff = fixtureKickoff({ fixture });
  const trackedTeam = text(fixture?.tracked_team_name);
  if (trackedTeam && kickoff && !isTroyClubWindowMatch(trackedTeam, kickoff)) return false;
  return !isExcludedClubFriendly({ fixture, competition: competitionTextFromFixture(fixture), kickoff, trackedTeam });
}

export function isExcludedMatchSlug(slug: string): boolean {
  const decoded = decodeURIComponent(slug).trim().toLowerCase();
  const date = decoded.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  if (date < "2026-08-20" && decoded.includes("real-betis")) return true;
  if (date >= "2026-08-20" && (decoded.includes("az-alkmaar") || decoded.includes("jong-az"))) return true;
  return false;
}

export function fixtureFromMatchRecord(record: MatchRecord): any {
  return {
    id: record.id,
    event_id: record.id,
    kickoff: record.kickoff,
    kickoff_at: record.kickoff,
    date: record.kickoff,
    home: { name: record.home },
    away: { name: record.away },
    home_team_name: record.home,
    away_team_name: record.away,
    home_score: record.homeScore,
    away_score: record.awayScore,
    competition: record.competition,
    competition_name: record.competition,
    tracked_team_name: record.trackedTeam,
    status: "finished",
    player_status: {
      played: record.played,
      type: record.statusType,
      appearance: {
        started: record.started,
        minutes: record.minutes,
        summary: record.appearanceSummary
      }
    }
  };
}
