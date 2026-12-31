import { getLeagueById, withTroyMatchDataBundle } from "./bsd";
import { applyTroyFixtureOverride, fixtureKickoffValue, isTroyKickoffConfirmed } from "./fixture-overrides";
import {
  isLiveFixture,
  isSameFixtureInstance,
  normaliseFixtureStatus
} from "./fixture-lifecycle";
import {
  isAbandonedScheduleFixture,
  isPostponedScheduleFixture,
  keepScheduleFixture,
  selectHeroFixture
} from "./schedule-logic";
import { formatIrishKickoff, formatIrishUpdatedAt } from "./irish-time";
import { getTroyMatches, getTroySnapshot } from "./match-catalog";
import { isIrelandSeniorTeam } from "./match-eligibility";
import { matchPagePath } from "./match-navigation";
import { mergeManualIrelandFixtures } from "./manual-ireland-fixtures";
import { competitionName, leagueIdOf, type MatchRecord } from "./match-record";
import { overrideForFixture } from "./fixture-overrides";

export const TROY_CLUB_ID = 56;
export const TROY_NATIONAL_TEAM_ID = 729;

export { keepScheduleFixture, selectHeroFixture } from "./schedule-logic";

export type ScheduleHomeAway = "Home" | "Away" | "Neutral";
export type ScheduleFilter = "all" | "club" | "national";

export type ScheduleFixtureView = {
  id: number;
  home: string;
  away: string;
  name: string;
  kickoff: string | null;
  kickoffConfirmed: boolean;
  kickoffLabel: string;
  competition: string;
  homeAway: ScheduleHomeAway;
  venue: string;
  teamType: "club" | "national";
  status: string;
  statusLabel: string | null;
  scoreLabel: string | null;
  matchPath: string | null;
  live: boolean;
  postponed: boolean;
  abandoned: boolean;
  awaitingResult: boolean;
};

export type SchedulePayload = {
  fixtures: ScheduleFixtureView[];
  irelandFixtures: ScheduleFixtureView[];
  hero: ScheduleFixtureView | null;
  lastUpdatedAt: string | null;
  lastUpdatedLabel: string;
  error: string | null;
  empty: boolean;
};

let lastSuccessfulPayload: SchedulePayload | null = null;

function fixtureId(fixture: any): number {
  const id = Number(fixture?.id ?? fixture?.event_id);
  return Number.isSafeInteger(id) && id > 0 ? id : 0;
}

function teamName(fixture: any, side: "home" | "away"): string {
  const team = fixture?.[side] ?? fixture?.[`${side}_team`];
  const candidates = [
    typeof team === "string" ? team : null,
    team?.name,
    fixture?.[`${side}_team_name`],
    fixture?.[`${side}_name`]
  ];
  for (const value of candidates) {
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return "";
}

function scoreValue(fixture: any, side: "home" | "away"): number | null {
  const raw = fixture?.[`${side}_score`] ?? fixture?.score?.[side] ?? fixture?.scores?.[side];
  if (raw === null || raw === undefined || String(raw).trim() === "") return null;
  const value = Number(raw);
  return Number.isFinite(value) ? value : null;
}

export function isIrelandScheduleFixture(fixture: any): boolean {
  const type = String(fixture?.tracked_team_type ?? fixture?.team_type ?? "").toLowerCase();
  if (type === "national") return true;
  if (Number(fixture?.tracked_team_id) === TROY_NATIONAL_TEAM_ID) return true;
  return isIrelandSeniorTeam(teamName(fixture, "home")) ||
    isIrelandSeniorTeam(teamName(fixture, "away")) ||
    isIrelandSeniorTeam(String(fixture?.tracked_team_name ?? ""));
}

export function isSeniorIrelandScheduleFixture(fixture: any): boolean {
  if (Number(fixture?.tracked_team_id) === TROY_NATIONAL_TEAM_ID) return true;
  if (isIrelandSeniorTeam(String(fixture?.tracked_team_name ?? ""))) return true;
  const home = teamName(fixture, "home");
  const away = teamName(fixture, "away");
  if (/northern ireland/i.test(`${home} ${away} ${fixture?.tracked_team_name ?? ""}`)) return false;
  if (/\b(?:u\s?\d{2}|under[-\s]?\d{2}|women)\b/i.test(`${home} ${away} ${fixture?.tracked_team_name ?? ""}`)) return false;
  return isIrelandSeniorTeam(home) || isIrelandSeniorTeam(away);
}

export function scheduleHomeAway(fixture: any): ScheduleHomeAway {
  if (fixture?.is_neutral_ground === true) return "Neutral";
  const ireland = isIrelandScheduleFixture(fixture);
  const trackedId = Number(fixture?.tracked_team_id) || (ireland ? TROY_NATIONAL_TEAM_ID : TROY_CLUB_ID);
  const homeId = Number(fixture?.home_team_id ?? fixture?.home?.id ?? fixture?.home_team?.id);
  const awayId = Number(fixture?.away_team_id ?? fixture?.away?.id ?? fixture?.away_team?.id);
  if (homeId === trackedId) return "Home";
  if (awayId === trackedId) return "Away";
  const trackedName = String(fixture?.tracked_team_name ?? (ireland ? "Ireland" : "Real Betis"));
  if (teamName(fixture, "home").toLowerCase() === trackedName.toLowerCase()) return "Home";
  if (teamName(fixture, "away").toLowerCase() === trackedName.toLowerCase()) return "Away";
  if (ireland && isIrelandSeniorTeam(teamName(fixture, "home"))) return "Home";
  if (ireland && isIrelandSeniorTeam(teamName(fixture, "away"))) return "Away";
  if (/betis/i.test(teamName(fixture, "home"))) return "Home";
  if (/betis/i.test(teamName(fixture, "away"))) return "Away";
  return "Neutral";
}

function irelandPlayoffLeg(fixture: any): "first" | "second" | null {
  const override = overrideForFixture(fixture);
  if (override?.leg) return override.leg;
  if (fixture?.playoff_leg === "first" || fixture?.playoff_leg === "second") return fixture.playoff_leg;
  if (Number(fixture?.previous_leg_event_id) > 0) return "second";
  const stage = String(fixture?.stage_name ?? fixture?.stage ?? fixture?.stage_label ?? "");
  if (/second leg/i.test(stage)) return "second";
  if (/first leg/i.test(stage)) return "first";
  return null;
}

function isIrelandPlayoffFixture(fixture: any): boolean {
  const override = overrideForFixture(fixture);
  if (override?.leg || /play-off/i.test(String(override?.competition ?? ""))) return true;
  const stage = String(fixture?.stage_name ?? fixture?.stage ?? fixture?.stage_label ?? "");
  if (/qualification round 1|play-?off/i.test(stage) && isSeniorIrelandScheduleFixture(fixture)) return true;
  return /play-off/i.test(String(fixture?.competition_name ?? fixture?.competition ?? ""));
}

export function normaliseScheduleCompetition(fixture: any, fallback = ""): string {
  const override = overrideForFixture(fixture);
  if (override?.competition) {
    return override.stageLabel ? `${override.competition} · ${override.stageLabel}` : override.competition;
  }
  if (typeof fixture?.competition_name === "string" && /euro 2028 qualifying/i.test(fixture.competition_name)) {
    return fixture.competition_name;
  }
  const leagueId = leagueIdOf(fixture);
  if (leagueId === 3) return "La Liga";
  if (leagueId === 7) return "Champions League";
  if (leagueId === 41) return "Copa del Rey";
  if (leagueId === 64 || /nations league/i.test(competitionName(fixture))) {
    if (isIrelandPlayoffFixture(fixture)) {
      const leg = irelandPlayoffLeg(fixture);
      const legLabel = leg === "first" ? "First leg" : leg === "second" ? "Second leg" : "";
      return legLabel
        ? `Republic of Ireland · UEFA Nations League play-off · ${legLabel}`
        : "Republic of Ireland · UEFA Nations League play-off";
    }
    return "Republic of Ireland · UEFA Nations League";
  }
  const named = competitionName(fixture) || fallback;
  if (/qualification round 1/i.test(named) && isSeniorIrelandScheduleFixture(fixture)) {
    return "Republic of Ireland · UEFA Nations League play-off";
  }
  return named;
}

function venueName(fixture: any): string {
  const candidates = [
    fixture?.venue?.name,
    fixture?.venue_name,
    fixture?.stadium?.name,
    fixture?.stadium,
    typeof fixture?.venue === "string" ? fixture.venue : null
  ];
  const name = candidates.find((value) => typeof value === "string" && value.trim());
  if (typeof name === "string" && name.trim()) return name.trim();
  return overrideForFixture(fixture)?.venue ?? "";
}

function mergeSnapshotFixtures(snapshot: any): any[] {
  const merged = new Map<number, any>();
  const add = (fixture: any) => {
    const applied = applyTroyFixtureOverride(fixture);
    const id = fixtureId(applied);
    if (!id) return;
    merged.set(id, { ...(merged.get(id) ?? {}), ...applied });
  };
  for (const fixture of mergeManualIrelandFixtures(Array.isArray(snapshot?.next_fixtures) ? snapshot.next_fixtures : [])) add(fixture);
  if (snapshot?.live_fixture) add(snapshot.live_fixture);
  const monitor = snapshot?.player_status?.post_match_refresh;
  if (monitor?.active === true && monitor?.fixture &&
      isSameFixtureInstance(monitor.fixture, Number(monitor.fixture_id), monitor.kickoff_at)) {
    add(monitor.fixture);
  }
  return [...merged.values()];
}

async function competitionFallback(fixture: any): Promise<string> {
  const named = normaliseScheduleCompetition(fixture);
  if (named) return named;
  const leagueId = leagueIdOf(fixture);
  if (!leagueId) return "";
  try {
    const league = await getLeagueById(leagueId);
    return String(league?.name ?? league?.title ?? "").trim();
  } catch {
    return "";
  }
}

function publishedPath(fixture: any, matches: MatchRecord[]): string | null {
  const id = fixtureId(fixture);
  const match = matches.find((item) => item.id === id);
  return match ? matchPagePath(match.slug) : null;
}

async function toView(fixture: any, matches: MatchRecord[]): Promise<ScheduleFixtureView | null> {
  const id = fixtureId(fixture);
  const home = teamName(fixture, "home");
  const away = teamName(fixture, "away");
  if (!id || !home || !away) return null;
  const kickoff = fixtureKickoffValue(fixture);
  const confirmed = isTroyKickoffConfirmed(fixture);
  const live = isLiveFixture(fixture);
  const postponed = isPostponedScheduleFixture(fixture);
  const abandoned = isAbandonedScheduleFixture(fixture);
  const kickoffMs = kickoff ? Date.parse(kickoff) : NaN;
  const awaitingResult = !live && !postponed && !abandoned && Number.isFinite(kickoffMs) && kickoffMs <= Date.now();
  const homeScore = scoreValue(fixture, "home");
  const awayScore = scoreValue(fixture, "away");
  const scoreLabel = live && homeScore !== null && awayScore !== null ? `${homeScore}–${awayScore}` : null;
  let statusLabel: string | null = null;
  if (live) statusLabel = scoreLabel ? `Live ${scoreLabel}` : "Live";
  else if (postponed) statusLabel = "Postponed";
  else if (abandoned) statusLabel = "Abandoned";
  else if (awaitingResult) statusLabel = "Awaiting result";
  return {
    id,
    home,
    away,
    name: `${home} vs ${away}`,
    kickoff,
    kickoffConfirmed: confirmed,
    kickoffLabel: formatIrishKickoff(kickoff, confirmed),
    competition: await competitionFallback(fixture),
    homeAway: scheduleHomeAway(fixture),
    venue: venueName(fixture),
    teamType: isIrelandScheduleFixture(fixture) ? "national" : "club",
    status: normaliseFixtureStatus(fixture),
    statusLabel,
    scoreLabel,
    matchPath: publishedPath(fixture, matches),
    live,
    postponed,
    abandoned,
    awaitingResult
  };
}

export async function loadTroySchedule(): Promise<SchedulePayload> {
  try {
    const [snapshot, matches] = await Promise.all([getTroySnapshot(), getTroyMatches()]);
    if (!snapshot) {
      if (lastSuccessfulPayload) return lastSuccessfulPayload;
      return {
        fixtures: [],
        irelandFixtures: [],
        hero: null,
        lastUpdatedAt: null,
        lastUpdatedLabel: "",
        error: "Fixtures are temporarily unavailable. Please try again shortly.",
        empty: false
      };
    }

    const scheduleFixtures = mergeSnapshotFixtures(snapshot).filter(keepScheduleFixture);
    const views = (await withTroyMatchDataBundle({
      leagueIds: scheduleFixtures.map((fixture) => leagueIdOf(fixture))
    }, async () => Promise.all(
      scheduleFixtures.map((fixture) => toView(fixture, matches))
    ))).filter((fixture): fixture is ScheduleFixtureView => Boolean(fixture))
      .sort((a, b) => Date.parse(a.kickoff ?? "9999") - Date.parse(b.kickoff ?? "9999") || a.id - b.id);

    const lastUpdatedAt = snapshot.last_full_refresh_at ?? snapshot.updated_at ?? null;
    const payload: SchedulePayload = {
      fixtures: views,
      irelandFixtures: views.filter((fixture) => fixture.teamType === "national"),
      hero: selectHeroFixture(views),
      lastUpdatedAt: typeof lastUpdatedAt === "string" ? lastUpdatedAt : null,
      lastUpdatedLabel: formatIrishUpdatedAt(typeof lastUpdatedAt === "string" ? lastUpdatedAt : null),
      error: null,
      empty: views.length === 0
    };
    lastSuccessfulPayload = payload;
    return payload;
  } catch (error) {
    console.error("Troy schedule lookup failed:", error);
    if (lastSuccessfulPayload) return lastSuccessfulPayload;
    return {
      fixtures: [],
      irelandFixtures: [],
      hero: null,
      lastUpdatedAt: null,
      lastUpdatedLabel: "",
      error: "Fixtures are temporarily unavailable. Please try again shortly.",
      empty: false
    };
  }
}

export function scheduleFixtureChangeTimestamps(snapshot: any): string[] {
  return mergeSnapshotFixtures(snapshot)
    .map((fixture) => fixtureKickoffValue(fixture))
    .filter((value): value is string => Boolean(value));
}
