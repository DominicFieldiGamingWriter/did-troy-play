export const TROY_MANUAL_IRELAND_FIXTURES = [
  {
    id: 2027092301,
    home: { name: "Armenia" },
    away: { name: "Ireland" },
    home_team_name: "Armenia",
    away_team_name: "Ireland",
    date: "2027-09-23T16:00:00.000Z",
    kickoff: "2027-09-23T16:00:00.000Z",
    kickoff_at: "2027-09-23T16:00:00.000Z",
    kickoff_confirmed: true,
    competition: "Republic of Ireland · UEFA Euro 2028 qualifying",
    competition_name: "Republic of Ireland · UEFA Euro 2028 qualifying",
    league_name: "UEFA Euro 2028 qualifying",
    venue_name: "",
    tracked_team_id: 729,
    tracked_team_name: "Ireland",
    tracked_team_type: "national",
    status: "notstarted",
    is_neutral_ground: false
  },
  {
    id: 2027092601,
    home: { name: "Ireland" },
    away: { name: "North Macedonia" },
    home_team_name: "Ireland",
    away_team_name: "North Macedonia",
    date: "2027-09-26T18:45:00.000Z",
    kickoff: "2027-09-26T18:45:00.000Z",
    kickoff_at: "2027-09-26T18:45:00.000Z",
    kickoff_confirmed: true,
    competition: "Republic of Ireland · UEFA Euro 2028 qualifying",
    competition_name: "Republic of Ireland · UEFA Euro 2028 qualifying",
    league_name: "UEFA Euro 2028 qualifying",
    venue_name: "Aviva Stadium, Dublin",
    tracked_team_id: 729,
    tracked_team_name: "Ireland",
    tracked_team_type: "national",
    status: "notstarted",
    is_neutral_ground: false
  },
  {
    id: 2027093001,
    home: { name: "Ireland" },
    away: { name: "Spain/France" },
    home_team_name: "Ireland",
    away_team_name: "Spain/France",
    date: "2027-09-30T18:45:00.000Z",
    kickoff: "2027-09-30T18:45:00.000Z",
    kickoff_at: "2027-09-30T18:45:00.000Z",
    kickoff_confirmed: true,
    competition: "Republic of Ireland · UEFA Euro 2028 qualifying",
    competition_name: "Republic of Ireland · UEFA Euro 2028 qualifying",
    league_name: "UEFA Euro 2028 qualifying",
    venue_name: "Aviva Stadium, Dublin",
    tracked_team_id: 729,
    tracked_team_name: "Ireland",
    tracked_team_type: "national",
    status: "notstarted",
    is_neutral_ground: false
  },
  {
    id: 2027100301,
    home: { name: "North Macedonia" },
    away: { name: "Ireland" },
    home_team_name: "North Macedonia",
    away_team_name: "Ireland",
    date: "2027-10-03T18:45:00.000Z",
    kickoff: "2027-10-03T18:45:00.000Z",
    kickoff_at: "2027-10-03T18:45:00.000Z",
    kickoff_confirmed: true,
    competition: "Republic of Ireland · UEFA Euro 2028 qualifying",
    competition_name: "Republic of Ireland · UEFA Euro 2028 qualifying",
    league_name: "UEFA Euro 2028 qualifying",
    venue_name: "",
    tracked_team_id: 729,
    tracked_team_name: "Ireland",
    tracked_team_type: "national",
    status: "notstarted",
    is_neutral_ground: false
  },
  {
    id: 2027111201,
    home: { name: "Spain/France" },
    away: { name: "Ireland" },
    home_team_name: "Spain/France",
    away_team_name: "Ireland",
    date: "2027-11-12T19:45:00.000Z",
    kickoff: "2027-11-12T19:45:00.000Z",
    kickoff_at: "2027-11-12T19:45:00.000Z",
    kickoff_confirmed: true,
    competition: "Republic of Ireland · UEFA Euro 2028 qualifying",
    competition_name: "Republic of Ireland · UEFA Euro 2028 qualifying",
    league_name: "UEFA Euro 2028 qualifying",
    venue_name: "",
    tracked_team_id: 729,
    tracked_team_name: "Ireland",
    tracked_team_type: "national",
    status: "notstarted",
    is_neutral_ground: false
  },
  {
    id: 2027111501,
    home: { name: "Ireland" },
    away: { name: "Armenia" },
    home_team_name: "Ireland",
    away_team_name: "Armenia",
    date: "2027-11-15T19:45:00.000Z",
    kickoff: "2027-11-15T19:45:00.000Z",
    kickoff_at: "2027-11-15T19:45:00.000Z",
    kickoff_confirmed: true,
    competition: "Republic of Ireland · UEFA Euro 2028 qualifying",
    competition_name: "Republic of Ireland · UEFA Euro 2028 qualifying",
    league_name: "UEFA Euro 2028 qualifying",
    venue_name: "Aviva Stadium, Dublin",
    tracked_team_id: 729,
    tracked_team_name: "Ireland",
    tracked_team_type: "national",
    status: "notstarted",
    is_neutral_ground: false
  }
] as const;

function irishDate(value: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Dublin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(new Date(value));
}

function fixtureTeams(fixture: any): string {
  const home = String(fixture?.home?.name ?? fixture?.home_team_name ?? fixture?.home ?? "").trim().toLowerCase();
  const away = String(fixture?.away?.name ?? fixture?.away_team_name ?? fixture?.away ?? "").trim().toLowerCase();
  return `${home}|${away}`;
}

function fixtureKickoff(fixture: any): string {
  return String(fixture?.date ?? fixture?.kickoff ?? fixture?.kickoff_at ?? fixture?.event_date ?? "");
}

export function mergeManualIrelandFixtures(fixtures: any[]): any[] {
  const merged = [...fixtures];
  for (const manual of TROY_MANUAL_IRELAND_FIXTURES) {
    const alreadyPresent = merged.some((fixture) => {
      const id = Number(fixture?.id ?? fixture?.event_id);
      if (id === manual.id) return true;
      const kickoff = fixtureKickoff(fixture);
      if (!kickoff || !Number.isFinite(Date.parse(kickoff))) return false;
      return irishDate(kickoff) === irishDate(manual.date) && fixtureTeams(fixture) === fixtureTeams(manual);
    });
    if (!alreadyPresent) merged.push({ ...manual });
  }
  return merged;
}
