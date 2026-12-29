import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { classifyAppearance, previousClubCandidates, pruneSeasonArchive } from "../lib/match-archive-logic.ts";
import { isExcludedClubFriendly, isPublishableFixture, isPublishableMatch } from "../lib/match-eligibility.ts";
import { buildMatchSummary } from "../lib/match-record.ts";

test("classifies unused substitutes, missing players and injuries from lineup data", () => {
  const unused = classifyAppearance({
    lineups: [{
      starting_xi: [{ player: { id: 1 } }],
      substitutes: [{ player: { id: 5487 } }]
    }]
  }, [], [], 5487);
  assert.equal(unused.type, "unused_substitute");
  assert.equal(unused.played, false);

  const missing = classifyAppearance({
    lineups: [{
      starting_xi: [{ player: { id: 1 } }],
      substitutes: [{ player: { id: 2 } }],
      missing_players: [{ player: { id: 5487 }, reason: "Injured" }]
    }]
  }, [], [], 5487);
  assert.equal(missing.type, "injured");

  const absent = classifyAppearance({
    lineups: [{
      starting_xi: [{ player: { id: 1 } }],
      substitutes: [{ player: { id: 2 } }]
    }]
  }, [], [], 5487);
  assert.equal(absent.type, "not_selected");
});

test("reads a previous club from the player profile and ignores the current club", () => {
  const clubs = previousClubCandidates({
    parent_team: { id: 10, name: "AZ Alkmaar" },
    team: { id: 56, name: "Real Betis" }
  }, 56);
  assert.deepEqual(clubs, [{ teamId: 10, teamName: "AZ Alkmaar", teamType: "previous_club" }]);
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
  assert.equal(isPublishableFixture({
    league: { name: "Pre-Season" },
    home: { name: "AZ Alkmaar" },
    away: { name: "Utrecht" },
    tracked_team_name: "AZ Alkmaar",
    tracked_team_type: "club"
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
    appearanceSummary: "Started.",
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
    appearanceSummary: "Came on.",
    statusType: "substitute"
  }), true);
});

test("keeps the owner SQL script idempotent and keyed to the writer-token placeholder", () => {
  const sql = readFileSync(new URL("../supabase/setup-troy-archive.sql", import.meta.url), "utf8");
  assert.match(sql, /__WRITER_TOKEN_SHA256__/);
  assert.match(sql, /create table if not exists public\.troy_match_archive/);
  assert.match(sql, /on conflict \(id\) do update/);
  assert.doesNotMatch(sql, /TROY_DATA_PROXY_TOKEN/);
});

test("describes unused substitutes and injuries truthfully", () => {
  assert.match(buildMatchSummary({
    played: false,
    started: false,
    statusType: "unused_substitute",
    appearanceSummary: "Didn't start. Didn't come on.",
    home: "Real Betis",
    away: "Villarreal",
    homeScore: 2,
    awayScore: 1,
    minutes: 0,
    goals: 0,
    assists: 0,
    yellowCards: 0,
    redCards: 0
  }, "Troy Parrott", "en"), /unused substitute/);
});
