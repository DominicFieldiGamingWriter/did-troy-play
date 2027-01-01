import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  classifyAppearance,
  deriveAppearanceMinutes,
  previousClubCandidates,
  pruneSeasonArchive,
  selectSeniorClubTeam
} from "../lib/match-archive-logic.ts";
import {
  isExcludedClubFriendly,
  isExcludedMatchSlug,
  isPublishableFixture,
  isPublishableMatch
} from "../lib/match-eligibility.ts";
import { buildMatchSummary, extractMatchRecord } from "../lib/match-record.ts";

function player(id) {
  return { player: { id, name: `Player ${id}` } };
}

function completeSheet(troyRole) {
  const starters = Array.from({ length: 11 }, (_, index) => player(index + 1));
  const substitutes = [player(20), player(21), player(5487)];
  if (troyRole === "starter") {
    starters[10] = player(5487);
    substitutes[2] = player(22);
  } else if (troyRole === "absent") {
    substitutes[2] = player(22);
  }
  return { players: starters, substitutes };
}

test("classifies unused substitutes, missing players and injuries from lineup data", () => {
  const unused = classifyAppearance({
    lineups: [{
      starting_xi: [{ player: { id: 1 } }],
      substitutes: [{ player: { id: 5487 } }]
    }]
  }, [], [], 5487);
  assert.equal(unused.type, "unused_substitute");
  assert.equal(unused.played, false);
  assert.equal(unused.summary, "Unused substitute");

  const missing = classifyAppearance({
    lineups: [{
      starting_xi: [{ player: { id: 1 } }],
      substitutes: [{ player: { id: 2 } }],
      missing_players: [{ player: { id: 5487 }, reason: "Injured" }]
    }]
  }, [], [], 5487);
  assert.equal(missing.type, "injured");

  const incompleteAbsent = classifyAppearance({
    lineups: [{
      starting_xi: [{ player: { id: 1 } }],
      substitutes: [{ player: { id: 2 } }]
    }]
  }, [], [], 5487);
  assert.equal(incompleteAbsent.type, "status_unknown");
  assert.equal(incompleteAbsent.summary, "Status unknown");
});

test("parses BSD nested home/away lineups and substitutes", () => {
  const started = classifyAppearance({
    lineup_status: "confirmed",
    lineups: {
      home: { team: { id: 729, name: "Ireland" }, ...completeSheet("starter") },
      away: { team: { id: 1, name: "Kosovo" }, ...completeSheet("absent") }
    }
  }, [], [], 5487, { trackedTeamId: 729, trackedTeamName: "Republic of Ireland" });
  assert.equal(started.played, true);
  assert.equal(started.started, true);
  assert.equal(started.minutes, 90);
  assert.equal(started.summary, "Started · 90 mins");

  const bench = classifyAppearance({
    lineups: [{
      lineups: {
        home: { team: { id: 56, name: "Real Betis" }, ...completeSheet("bench") },
        away: { team: { id: 2, name: "Athletic Club" }, ...completeSheet("absent") }
      }
    }]
  }, [], [{ type: "substitution", player_in_id: 5487, player_out_id: 9, minute: 72 }], 5487, {
    trackedTeamId: 56,
    trackedTeamName: "Real Betis"
  });
  assert.equal(bench.played, true);
  assert.equal(bench.started, false);
  assert.equal(bench.minutes, 18);
  assert.equal(bench.summary, "Came off the bench · 18 mins");
});

test("treats a goal as proof Troy played even when the nested sheet missed him", () => {
  const appearance = classifyAppearance({
    lineups: {
      home: { team: { id: 729, name: "Ireland" }, ...completeSheet("absent") },
      away: { team: { id: 3, name: "Kosovo" }, ...completeSheet("absent") }
    }
  }, [], [{ type: "goal", player_id: 5487, minute: 14 }], 5487, {
    trackedTeamId: 729,
    trackedTeamName: "Republic of Ireland"
  });
  assert.equal(appearance.played, true);
  assert.equal(appearance.started, true);

  const record = extractMatchRecord({
    id: 212733,
    date: "2026-11-17T19:45:00Z",
    home: { name: "Ireland" },
    away: { name: "Kosovo" },
    tracked_team_name: "Republic of Ireland",
    incidents: [{ type: "goal", player_id: 5487, minute: 14 }, { type: "goal", player_id: 5487, minute: 67 }],
    player_status: {
      played: false,
      type: "not_selected",
      appearance: { started: false, minutes: 0, summary: "Not in the squad." }
    }
  }, null, 5487);
  assert.equal(record.played, true);
  assert.equal(record.goals, 2);
});

test("derives minutes from start, substitution and red-card incidents", () => {
  assert.equal(deriveAppearanceMinutes({
    played: true,
    started: true,
    statsMinutes: null,
    subbedOnMinute: null,
    subbedOffMinute: null,
    sentOffMinute: null
  }), 90);
  assert.equal(deriveAppearanceMinutes({
    played: true,
    started: true,
    statsMinutes: null,
    subbedOnMinute: null,
    subbedOffMinute: 72,
    sentOffMinute: null
  }), 72);
  assert.equal(deriveAppearanceMinutes({
    played: true,
    started: false,
    statsMinutes: null,
    subbedOnMinute: 72,
    subbedOffMinute: null,
    sentOffMinute: null
  }), 18);

  const subbedOff = classifyAppearance({
    lineups: {
      home: { team: { id: 729, name: "Ireland" }, ...completeSheet("starter") },
      away: { team: { id: 4, name: "Israel" }, ...completeSheet("absent") }
    }
  }, [], [{ type: "substitution", player_out_id: 5487, player_in_id: 30, minute: 72 }], 5487, {
    trackedTeamId: 729,
    trackedTeamName: "Ireland"
  });
  assert.equal(subbedOff.minutes, 72);
  assert.equal(subbedOff.summary, "Started · 72 mins");
});

test("never credits goals or assists on a confirmed non-appearance", () => {
  const record = extractMatchRecord({
    id: 1,
    date: "2026-12-15T18:00:00Z",
    home: { name: "Zamora CF" },
    away: { name: "Real Betis" },
    tracked_team_name: "Real Betis",
    incidents: [],
    player_status: {
      played: false,
      type: "not_selected",
      appearance: { started: false, minutes: 0, summary: "Not in the squad" }
    }
  }, null, 5487);
  assert.equal(record.played, false);
  assert.equal(record.goals, 0);
  assert.equal(record.assists, 0);
});

test("reads a previous club from the player profile and ignores the current club", () => {
  const clubs = previousClubCandidates({
    parent_team: { id: 10, name: "AZ Alkmaar" },
    team: { id: 56, name: "Real Betis" }
  }, 56);
  assert.deepEqual(clubs, [{ teamId: 10, teamName: "AZ Alkmaar", teamType: "previous_club" }]);
});

test("selects senior AZ Alkmaar and rejects U19 or Jong AZ", () => {
  const selected = selectSeniorClubTeam([
    { id: 101, name: "AZ Alkmaar U19" },
    { id: 102, name: "Jong AZ" },
    { id: 103, name: "AZ Alkmaar" }
  ], "AZ Alkmaar");
  assert.deepEqual(selected, { teamId: 103, teamName: "AZ Alkmaar" });
  assert.equal(selectSeniorClubTeam([{ id: 101, name: "AZ Alkmaar U19" }], "AZ Alkmaar"), null);
});

test("drops current-club matches from before the player joined and previous-club matches after the move", () => {
  const sources = [
    { teamId: 56, teamName: "Real Betis", teamType: "club" },
    { teamId: 10, teamName: "AZ Alkmaar", teamType: "previous_club" }
  ];
  const records = [
    { id: 1, trackedTeam: "AZ Alkmaar", kickoff: "2026-08-08T12:00:00Z", played: true, started: false, statusType: "substitute" },
    { id: 2, trackedTeam: "Real Betis", kickoff: "2026-08-15T12:00:00Z", played: false, started: null, statusType: "not_selected" },
    { id: 3, trackedTeam: "Real Betis", kickoff: "2026-08-21T12:00:00Z", played: true, started: true, statusType: "started" },
    { id: 4, trackedTeam: "AZ Alkmaar", kickoff: "2026-08-22T12:00:00Z", played: false, started: null, statusType: "not_selected" }
  ];
  const pruned = pruneSeasonArchive(records, sources).map((record) => record.id);
  assert.deepEqual(pruned, [1, 3]);
});

test("excludes club friendlies and preseason games while keeping official and Ireland matches", () => {
  assert.equal(isExcludedClubFriendly({
    competition: "Club Friendlies",
    trackedTeam: "Real Betis",
    home: "Real Betis",
    away: "Sevilla"
  }), true);
  assert.equal(isExcludedClubFriendly({
    competition: "",
    trackedTeam: "Real Betis",
    home: "Sportfreunde Lotte",
    away: "Real Betis",
    kickoff: "2026-07-18T13:30:00Z"
  }), true);
  assert.equal(isPublishableFixture({
    league: { name: "Pre-Season" },
    home: { name: "AZ Alkmaar" },
    away: { name: "Utrecht" },
    tracked_team_name: "AZ Alkmaar",
    tracked_team_type: "club",
    date: "2026-07-20T18:00:00Z"
  }), false);
  assert.equal(isPublishableFixture({
    league: { name: "Eredivisie" },
    home: { name: "AZ Alkmaar" },
    away: { name: "ADO Den Haag" },
    tracked_team_name: "AZ Alkmaar",
    tracked_team_type: "club",
    date: "2026-08-08T18:00:00Z"
  }), true);
  assert.equal(isPublishableFixture({
    home: { name: "AZ Alkmaar" },
    away: { name: "ADO Den Haag" },
    tracked_team_name: "AZ Alkmaar",
    tracked_team_type: "club",
    date: "2026-08-08T18:00:00Z"
  }), true);
  assert.equal(isPublishableFixture({
    home_team: "AZ Alkmaar",
    away_team: "Excelsior",
    tracked_team_name: "AZ Alkmaar",
    tracked_team_type: "club",
    event_date: "2026-12-19T15:30:00Z",
    league_id: 10
  }), false);
  assert.equal(isPublishableMatch({
    id: 1,
    slug: "ireland-friendly",
    kickoff: "2026-11-17T20:00:00Z",
    home: "Republic of Ireland",
    away: "New Zealand",
    homeScore: 3,
    awayScore: 1,
    competition: "International Friendly",
    trackedTeam: "Republic of Ireland",
    opponent: "New Zealand",
    played: true,
    started: true,
    minutes: 90,
    goals: 0,
    assists: 1,
    yellowCards: 0,
    redCards: 0,
    appearanceSummary: "Started · 90 mins, 1 assist",
    statusType: "started"
  }), true);
  assert.equal(isPublishableMatch({
    id: 2,
    slug: "la-liga",
    kickoff: "2026-12-21T20:00:00Z",
    home: "Athletic Club",
    away: "Real Betis",
    homeScore: 2,
    awayScore: 1,
    competition: "La Liga",
    trackedTeam: "Real Betis",
    opponent: "Athletic Club",
    played: true,
    started: false,
    minutes: 18,
    goals: 0,
    assists: 0,
    yellowCards: 0,
    redCards: 0,
    appearanceSummary: "Came off the bench · 18 mins",
    statusType: "substitute"
  }), true);
  assert.equal(isPublishableMatch({
    id: 580469,
    slug: "2026-08-15-inter-vs-real-betis-580469",
    kickoff: "2026-08-15T17:30:00Z",
    home: "Inter",
    away: "Real Betis",
    homeScore: 1,
    awayScore: 0,
    competition: "",
    trackedTeam: "Real Betis",
    opponent: "Inter",
    played: false,
    started: false,
    minutes: 0,
    goals: 0,
    assists: 0,
    yellowCards: 0,
    redCards: 0,
    appearanceSummary: "Not in the squad",
    statusType: "not_selected"
  }), false);
  assert.equal(isExcludedMatchSlug("2026-08-15-inter-vs-real-betis-580469"), true);
  assert.equal(isExcludedMatchSlug("2026-08-21-real-betis-vs-real-sociedad-213538"), false);
});

test("keeps the owner SQL script idempotent and keyed to the writer-token placeholder", () => {
  const sql = readFileSync(new URL("../supabase/setup-troy-archive.sql", import.meta.url), "utf8");
  assert.match(sql, /__WRITER_TOKEN_SHA256__/);
  assert.match(sql, /create table if not exists public\.troy_match_archive/);
  assert.match(sql, /on conflict \(fixture_id, kickoff_at\) do update/);
  assert.match(sql, /set search_path TO public, extensions/);
  assert.doesNotMatch(sql, /TROY_DATA_PROXY_TOKEN/);
});

test("archive writer migrations keep digest() on the extensions search path", () => {
  const createSql = readFileSync(new URL("../supabase/migrations/20261229170000_create_troy_match_archive.sql", import.meta.url), "utf8");
  const irelandSql = readFileSync(new URL("../supabase/migrations/20261230050000_retain_ireland_match_archive.sql", import.meta.url), "utf8");
  const alterSql = readFileSync(new URL("../supabase/migrations/20261230060000_upsert_troy_match_archive_search_path.sql", import.meta.url), "utf8");
  const catalog = readFileSync(new URL("../lib/match-catalog.ts", import.meta.url), "utf8");
  assert.match(createSql, /set search_path TO public, extensions/);
  assert.match(irelandSql, /set search_path TO public, extensions/);
  assert.match(alterSql, /alter function public\.upsert_troy_match_archive\(text, jsonb\) set search_path = public, extensions;/);
  assert.doesNotMatch(catalog, /scheduleSeasonArchiveBackfill/);
});

test("archive backfill workflow warns and stays green when the Actions secret is missing", () => {
  const workflow = readFileSync(new URL("../.github/workflows/match-archive-backfill.yml", import.meta.url), "utf8");
  assert.match(workflow, /secrets\.TROY_ARCHIVE_WRITER_TOKEN/);
  assert.match(workflow, /secrets\.CRON_SECRET/);
  assert.match(workflow, /\/api\/match-archive-backfill\?full=1/);
  assert.match(workflow, /::warning::Archive backfill skipped because the secret is missing\./);
  assert.match(workflow, /Backfill skipped because the secret is missing\./);
  assert.match(workflow, /GITHUB_STEP_SUMMARY/);
  assert.match(workflow, /exit 0/);
});

test("archive backfill workflow waits for the pushed production SHA before backfilling", () => {
  const workflow = readFileSync(new URL("../.github/workflows/match-archive-backfill.yml", import.meta.url), "utf8");
  const refreshRoute = readFileSync(new URL("../app/api/refresh/route.ts", import.meta.url), "utf8");
  const backfillRoute = readFileSync(new URL("../app/api/match-archive-backfill/route.ts", import.meta.url), "utf8");
  assert.match(workflow, /\/api\/refresh\?check_build=1/);
  assert.match(workflow, /SECONDS \+ 600/);
  assert.match(workflow, /delay=\$\(\(delay \* 2\)\)/);
  assert.match(workflow, /Production never served the pushed SHA \$EXPECTED_SHA within 10 minutes/);
  assert.match(workflow, /Backfill still reported older build \$backfill_sha/);
  assert.match(workflow, /remaining" = "0"/);
  assert.match(workflow, /exit 1/);
  assert.doesNotMatch(workflow, /got HTTP/);
  assert.match(refreshRoute, /check_build/);
  assert.match(backfillRoute, /check_build/);
  assert.match(backfillRoute, /build_sha: buildSha/);
});


test("serves a Republic of Ireland tricolour favicon", () => {
  const svg = readFileSync(new URL("../app/icon.svg", import.meta.url), "utf8");
  assert.match(svg, /#169B62/);
  assert.match(svg, /#FFFFFF/);
  assert.match(svg, /#FF883E/);
  const ico = readFileSync(new URL("../app/favicon.ico", import.meta.url));
  assert.equal(ico[0], 0);
  assert.equal(ico[1], 0);
  assert.equal(ico[2], 1);
  assert.equal(ico[3], 0);
  assert.ok(ico.length > 100);
});

test("describes unused substitutes and injuries truthfully", () => {
  assert.match(buildMatchSummary({
    played: false,
    started: false,
    statusType: "unused_substitute",
    appearanceSummary: "Unused substitute",
    home: "Real Betis",
    away: "Villarreal",
    homeScore: 2,
    awayScore: 1,
    minutes: 0,
    goals: 0,
    assists: 0,
    yellowCards: 0,
    redCards: 0
  }, "Troy Parrott", "en"), /Unused substitute/);
});
