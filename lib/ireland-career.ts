import type { MatchRecord } from "./match-record";

function isIrelandSeniorTeam(name: string): boolean {
  const normalised = name.trim().toLowerCase().replace(/[^a-z]+/g, " ").trim();
  return normalised === "ireland" || normalised === "republic of ireland" || normalised === "ireland republic";
}

export const TROY_IRELAND_CAREER_CUTOFF = "2026-09-24T00:00:00.000Z";
export const TROY_IRELAND_BASELINE_CAPS = 37;
export const TROY_IRELAND_BASELINE_GOALS = 11;
export const TROY_IRELAND_BASELINE_UPDATED_AT = "2026-12-30T04:20:00.000Z";
export const TROY_IRELAND_BASELINE_SOURCE =
  "BBC Sport, 17 November 2026: 43 senior caps and 17 international goals, minus the six archived appearances and six archived goals from 24 September 2026 onward.";

export const TROY_IRELAND_NATIONS_LEAGUE_IDS = [212588, 212616, 212640, 212668, 212708, 212733] as const;

export type IrelandCareerTotals = {
  caps: number;
  goals: number;
  appearances: number;
  starts: number;
  minutes: number;
  minutesIncomplete: boolean;
  assists: number;
  trackedGoals: number;
  awaitingConfirmation: boolean;
};

export function isSeniorIrelandMatchRecord(record: Pick<MatchRecord, "trackedTeam" | "home" | "away"> | null | undefined): boolean {
  if (!record) return false;
  return isIrelandSeniorTeam(record.trackedTeam) ||
    isIrelandSeniorTeam(record.home) ||
    isIrelandSeniorTeam(record.away);
}

export function isIrelandAppearanceConfirmed(record: MatchRecord): boolean {
  const status = String(record.statusType ?? "").trim().toLowerCase();
  if (!status || status === "status_unknown") return false;
  return true;
}

export function irelandCareerIncrementRecords(records: MatchRecord[]): MatchRecord[] {
  const cutoff = Date.parse(TROY_IRELAND_CAREER_CUTOFF);
  const seen = new Set<number>();
  const increment: MatchRecord[] = [];
  for (const record of records) {
    if (!isSeniorIrelandMatchRecord(record)) continue;
    if (!Number.isSafeInteger(record.id) || record.id <= 0 || seen.has(record.id)) continue;
    const kickoff = Date.parse(record.kickoff);
    if (!Number.isFinite(kickoff) || kickoff < cutoff) continue;
    seen.add(record.id);
    increment.push(record);
  }
  return increment;
}

export function computeIrelandCareerTotals(records: MatchRecord[]): IrelandCareerTotals {
  const increment = irelandCareerIncrementRecords(records);
  let caps = TROY_IRELAND_BASELINE_CAPS;
  let goals = TROY_IRELAND_BASELINE_GOALS;
  let appearances = 0;
  let starts = 0;
  let minutes = 0;
  let minutesIncomplete = false;
  let assists = 0;
  let trackedGoals = 0;
  let awaitingConfirmation = false;

  for (const record of increment) {
    if (!isIrelandAppearanceConfirmed(record)) {
      awaitingConfirmation = true;
      continue;
    }
    appearances += 1;
    if (record.started) starts += 1;
    if (record.played) {
      caps += 1;
      goals += Number(record.goals) || 0;
      trackedGoals += Number(record.goals) || 0;
      assists += Number(record.assists) || 0;
      if (record.minutes === null || record.minutes === undefined) minutesIncomplete = true;
      else minutes += Number(record.minutes) || 0;
    }
  }

  return {
    caps,
    goals,
    appearances: increment.filter((record) => isIrelandAppearanceConfirmed(record) && record.played).length,
    starts,
    minutes,
    minutesIncomplete,
    assists,
    trackedGoals,
    awaitingConfirmation
  };
}

export function nationsLeagueGroupRecords(records: MatchRecord[]): MatchRecord[] {
  const ids = new Set<number>(TROY_IRELAND_NATIONS_LEAGUE_IDS);
  return irelandCareerIncrementRecords(records).filter((record) => {
    if (ids.has(record.id)) return true;
    const kickoff = Date.parse(record.kickoff);
    return /nations league/i.test(record.competition) &&
      kickoff >= Date.parse("2026-09-24T00:00:00.000Z") &&
      kickoff <= Date.parse("2026-11-17T23:59:59.000Z");
  });
}

export function nationsLeagueGroupTotals(records: MatchRecord[]): { goals: number; minutes: number; starts: number } {
  return nationsLeagueGroupRecords(records).reduce(
    (totals, record) => {
      if (!record.played || !isIrelandAppearanceConfirmed(record)) return totals;
      totals.goals += Number(record.goals) || 0;
      totals.minutes += Number(record.minutes) || 0;
      if (record.started) totals.starts += 1;
      return totals;
    },
    { goals: 0, minutes: 0, starts: 0 }
  );
}
