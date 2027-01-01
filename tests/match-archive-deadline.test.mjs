import test from "node:test";
import assert from "node:assert/strict";
import {
  ARCHIVE_BACKFILL_BATCH_SIZE,
  ARCHIVE_BACKFILL_BUDGET_MS,
  ARCHIVE_BACKFILL_MIN_PASS_MS,
  ARCHIVE_BACKFILL_PASS_MARGIN_MS,
  canStartArchiveBackfillFixture,
  canStartArchiveBackfillPass
} from "../lib/match-archive-deadline.ts";
import { deriveMatchOpponent, extractMatchRecord, withDerivedOpponent } from "../lib/match-record.ts";
import { isExcludedClubFriendly, isPublishableFixture, isPublishableMatch } from "../lib/match-eligibility.ts";
import {
  isTroyAzSuperCupMatch,
  mergeTroyAzSuperCupFixture,
  mergeTroyAzSuperCupRecord,
  verifiedTroyAzSuperCupRecord
} from "../lib/manual-az-super-cup.ts";
import { needsOpponentRewrite } from "../lib/match-archive-logic.ts";
import { readFileSync } from "node:fs";

test("starts a backfill pass only when the longest pass plus margin still fits", () => {
  const deadlineMs = 50_000;
  assert.equal(canStartArchiveBackfillPass({
    nowMs: 0,
    deadlineMs,
    longestPassMs: 0
  }), true);
  assert.equal(canStartArchiveBackfillPass({
    nowMs: 49_000,
    deadlineMs,
    longestPassMs: 0
  }), false);
  assert.equal(canStartArchiveBackfillPass({
    nowMs: 30_000,
    deadlineMs,
    longestPassMs: 12_000
  }), true);
  assert.equal(canStartArchiveBackfillPass({
    nowMs: 37_000,
    deadlineMs,
    longestPassMs: 12_000
  }), false);
  assert.equal(
    37_000 + 12_000 + ARCHIVE_BACKFILL_PASS_MARGIN_MS > deadlineMs,
    true
  );
  assert.equal(ARCHIVE_BACKFILL_BUDGET_MS, 50_000);
  assert.equal(ARCHIVE_BACKFILL_MIN_PASS_MS, 8_000);
  assert.equal(ARCHIVE_BACKFILL_BATCH_SIZE, 8);
});

test("does not start another pass when elapsed time plus the longest pass would pass the budget", () => {
  const startedAt = 1_000_000;
  const deadlineMs = startedAt + ARCHIVE_BACKFILL_BUDGET_MS;
  const longestPassMs = 14_000;
  assert.equal(canStartArchiveBackfillPass({
    nowMs: startedAt + 33_000,
    deadlineMs,
    longestPassMs
  }), true);
  assert.equal(canStartArchiveBackfillPass({
    nowMs: startedAt + 34_500,
    deadlineMs,
    longestPassMs
  }), false);
});

test("derives Ireland opponents from home and away when tracked team is Republic of Ireland", () => {
  const homeIreland = extractMatchRecord({
    id: 212733,
    date: "2026-11-17T19:45:00Z",
    home: { name: "Ireland" },
    away: { name: "Kosovo" },
    tracked_team_name: "Republic of Ireland",
    tracked_team_type: "national",
    player_status: {
      played: true,
      type: "started",
      appearance: { started: true, minutes: 90, summary: "Started · 90 mins" }
    }
  }, null, 5487);
  assert.equal(homeIreland.opponent, "Kosovo");

  const awayIreland = extractMatchRecord({
    id: 212588,
    date: "2026-09-24T18:45:00Z",
    home: { name: "Kosovo" },
    away: { name: "Ireland" },
    tracked_team_name: "Republic of Ireland",
    tracked_team_type: "national",
    player_status: {
      played: true,
      type: "started",
      appearance: { started: true, minutes: 80, summary: "Started · 80 mins" }
    }
  }, null, 5487);
  assert.equal(awayIreland.opponent, "Kosovo");

  const stored = withDerivedOpponent({
    ...homeIreland,
    opponent: ""
  });
  assert.equal(stored.opponent, "Kosovo");
  assert.equal(needsOpponentRewrite({ ...homeIreland, opponent: "" }), true);
  assert.equal(deriveMatchOpponent({
    home: "Real Betis",
    away: "Como",
    trackedTeam: "Real Betis"
  }), "Como");
});

test("keeps the Dutch Super Cup as a competitive AZ match and still excludes club friendlies", () => {
  const superCup = verifiedTroyAzSuperCupRecord();
  assert.equal(superCup.home, "PSV Eindhoven");
  assert.equal(superCup.away, "AZ Alkmaar");
  assert.equal(superCup.homeScore, 0);
  assert.equal(superCup.awayScore, 4);
  assert.equal(superCup.played, true);
  assert.equal(superCup.started, false);
  assert.equal(superCup.minutes, 45);
  assert.equal(superCup.goals, 0);
  assert.equal(superCup.assists, 0);
  assert.equal(superCup.competition, "Johan Cruijff Schaal");
  assert.equal(isPublishableMatch(superCup), true);
  assert.equal(isTroyAzSuperCupMatch(superCup), true);
  assert.equal(isExcludedClubFriendly({
    competition: "Johan Cruijff Schaal",
    trackedTeam: "AZ Alkmaar",
    home: "PSV Eindhoven",
    away: "AZ Alkmaar",
    kickoff: "2026-08-02T16:00:00.000Z"
  }), false);
  assert.equal(isPublishableFixture({
    league: { name: "Club Friendlies" },
    home: { name: "AZ Alkmaar" },
    away: { name: "Utrecht" },
    tracked_team_name: "AZ Alkmaar",
    tracked_team_type: "club",
    date: "2026-07-18T13:30:00Z"
  }), false);
  assert.equal(mergeTroyAzSuperCupRecord([]).length, 1);
  assert.equal(mergeTroyAzSuperCupFixture([]).length, 1);
  assert.equal(mergeTroyAzSuperCupFixture([{
    id: 99,
    date: "2026-08-02T16:00:00.000Z",
    home: { name: "PSV" },
    away: { name: "AZ Alkmaar" }
  }]).length, 1);
});

test("full archive backfill checks the deadline before each pass and reuses lookups", () => {
  const archiveSource = readFileSync(new URL("../lib/match-archive.ts", import.meta.url), "utf8");
  const routeSource = readFileSync(new URL("../app/api/match-archive-backfill/route.ts", import.meta.url), "utf8");
  assert.match(archiveSource, /canStartArchiveBackfillPass/);
  assert.match(archiveSource, /canStartArchiveBackfillFixture/);
  assert.match(archiveSource, /fixturesBySource/);
  assert.match(archiveSource, /competitions/);
  assert.match(archiveSource, /ARCHIVE_BACKFILL_BATCH_SIZE/);
  assert.doesNotMatch(archiveSource, /Date\.now\(\) < deadlineMs/);
  assert.match(routeSource, /revalidateArchivePages/);
  assert.match(routeSource, /remaining: result.remaining/);
});

test("stops before the next fixture when the deadline no longer has margin", () => {
  assert.equal(canStartArchiveBackfillFixture({
    nowMs: 47_000,
    deadlineMs: 50_000
  }), true);
  assert.equal(canStartArchiveBackfillFixture({
    nowMs: 48_500,
    deadlineMs: 50_000
  }), false);
});
