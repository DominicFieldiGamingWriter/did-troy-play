import { matchSlug, type MatchRecord } from "./match-record.ts";

export const TROY_AZ_SUPER_CUP_ID = 2026080201;
export const TROY_AZ_SUPER_CUP_KICKOFF = "2026-08-02T16:00:00.000Z";
export const TROY_AZ_SUPER_CUP_COMPETITION = "Johan Cruijff Schaal";

function normalisedTeam(name: string): string {
  return name.trim().toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function isPsv(name: string): boolean {
  const value = normalisedTeam(name);
  return value === "psv" || value === "psv eindhoven" || value.startsWith("psv ");
}

function isAz(name: string): boolean {
  const value = normalisedTeam(name);
  return value === "az" || value === "az alkmaar" || value.startsWith("az ");
}

export function isTroyAzSuperCupMatch(record: {
  id?: number;
  kickoff?: string;
  home?: string;
  away?: string;
} | null | undefined): boolean {
  if (!record) return false;
  if (Number(record.id) === TROY_AZ_SUPER_CUP_ID) return true;
  const kickoff = String(record.kickoff ?? "");
  if (!kickoff.startsWith("2026-08-02")) return false;
  const home = String(record.home ?? "");
  const away = String(record.away ?? "");
  return (isPsv(home) && isAz(away)) || (isAz(home) && isPsv(away));
}

export function isTroyAzSuperCupFixture(fixture: any): boolean {
  const id = Number(fixture?.id ?? fixture?.event_id);
  if (id === TROY_AZ_SUPER_CUP_ID) return true;
  const kickoff = String(
    fixture?.time?.kickoff_at ??
    fixture?.kickoff_at ??
    fixture?.kickoff ??
    fixture?.event_date ??
    fixture?.date ??
    ""
  );
  const home = String(fixture?.home?.name ?? fixture?.home_team_name ?? fixture?.home_team?.name ?? fixture?.home ?? "");
  const away = String(fixture?.away?.name ?? fixture?.away_team_name ?? fixture?.away_team?.name ?? fixture?.away ?? "");
  return isTroyAzSuperCupMatch({ id, kickoff, home, away });
}

export const TROY_AZ_SUPER_CUP_FIXTURE = {
  id: TROY_AZ_SUPER_CUP_ID,
  event_id: TROY_AZ_SUPER_CUP_ID,
  home: { name: "PSV Eindhoven" },
  away: { name: "AZ Alkmaar" },
  home_team_name: "PSV Eindhoven",
  away_team_name: "AZ Alkmaar",
  home_score: 0,
  away_score: 4,
  date: TROY_AZ_SUPER_CUP_KICKOFF,
  kickoff: TROY_AZ_SUPER_CUP_KICKOFF,
  kickoff_at: TROY_AZ_SUPER_CUP_KICKOFF,
  competition: TROY_AZ_SUPER_CUP_COMPETITION,
  competition_name: TROY_AZ_SUPER_CUP_COMPETITION,
  league_name: TROY_AZ_SUPER_CUP_COMPETITION,
  tracked_team_name: "AZ Alkmaar",
  tracked_team_type: "club",
  status: "finished"
};

export function verifiedTroyAzSuperCupRecord(): MatchRecord {
  const record: MatchRecord = {
    id: TROY_AZ_SUPER_CUP_ID,
    slug: "",
    kickoff: TROY_AZ_SUPER_CUP_KICKOFF,
    home: "PSV Eindhoven",
    away: "AZ Alkmaar",
    homeScore: 0,
    awayScore: 4,
    competition: TROY_AZ_SUPER_CUP_COMPETITION,
    trackedTeam: "AZ Alkmaar",
    opponent: "PSV Eindhoven",
    played: true,
    started: false,
    minutes: 45,
    goals: 0,
    assists: 0,
    yellowCards: 0,
    redCards: 0,
    appearanceSummary: "Came off the bench · 45 mins",
    statusType: "substitute",
    appearanceVersion: 3
  };
  record.slug = matchSlug(record);
  return record;
}

export function mergeTroyAzSuperCupFixture(fixtures: any[]): any[] {
  if (fixtures.some((fixture) => isTroyAzSuperCupFixture(fixture))) return fixtures;
  return [...fixtures, { ...TROY_AZ_SUPER_CUP_FIXTURE }];
}

export function mergeTroyAzSuperCupRecord(records: MatchRecord[]): MatchRecord[] {
  if (records.some((record) => isTroyAzSuperCupMatch(record))) return records;
  return [...records, verifiedTroyAzSuperCupRecord()];
}
