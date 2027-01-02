import test from "node:test";
import assert from "node:assert/strict";
import {
  getFixtureLifecycleState,
  isCancelledFixture,
  isFinalFixture,
  isLiveFixture,
  normaliseFixtureStatus,
  LIVE_FIXTURE_MAX_AGE_MS,
  AWAITING_FINAL_AFTER_MS,
  EXTRA_TIME_AWAITING_FINAL_AFTER_MS,
  isAwaitingFinalStatus
} from "../lib/fixture-lifecycle.ts";
import { mergeOwnedField, saveRefreshPageConditionally } from "../lib/refresh-archive-save.ts";

const now = Date.parse("2027-01-04T21:30:00Z");
const leagueKickoff = "2027-01-04T20:00:00Z";

test("period HT, 2T and FT advance a lagging provider status", () => {
  assert.equal(normaliseFixtureStatus({ status: "1st_half", period: "HT" }), "halftime");
  assert.equal(normaliseFixtureStatus({ status: "halftime", period: "2T" }), "2ndhalf");
  assert.equal(normaliseFixtureStatus({ status: "2nd_half", period: "FT" }), "finished");
  assert.equal(isLiveFixture({ id: 11, status: "1st_half", period: "HT", date: leagueKickoff }, now), true);
  assert.equal(isFinalFixture({ id: 11, status: "2nd_half", period: "FT", home_score: 1, away_score: 0 }, 11), true);
});

test("FT period does not override cancelled, postponed or abandoned", () => {
  for (const status of ["cancelled", "postponed", "abandoned", "suspended", "interrupted"]) {
    assert.equal(normaliseFixtureStatus({ status, period: "FT" }), status);
    assert.equal(isFinalFixture({ id: 11, status, period: "FT", home_score: 1, away_score: 1 }, 11), false);
    assert.equal(isCancelledFixture({ id: 11, status, period: "FT" }), ["cancelled", "postponed", "abandoned"].includes(status));
  }
});

test("extra time, the extra-time break and penalties stay live and are not archived", () => {
  assert.equal(normaliseFixtureStatus({ status: "et" }), "extratime");
  assert.equal(normaliseFixtureStatus({ status: "extra_time" }), "extratime");
  assert.equal(normaliseFixtureStatus({ status: "bt" }), "extratimebreak");
  assert.equal(normaliseFixtureStatus({ status: "break" }), "extratimebreak");
  assert.equal(normaliseFixtureStatus({ status: "etbreak" }), "extratimebreak");
  assert.equal(normaliseFixtureStatus({ status: "break_in_et" }), "extratimebreak");
  assert.equal(normaliseFixtureStatus({ status: "etht" }), "extratimebreak");
  assert.equal(normaliseFixtureStatus({ status: "extra_time_half_time" }), "extratimebreak");
  assert.equal(normaliseFixtureStatus({ status: "pen" }), "penaltyshootout");
  assert.equal(normaliseFixtureStatus({ status: "pens" }), "penaltyshootout");
  assert.equal(normaliseFixtureStatus({ status: "penalties" }), "penaltyshootout");
  assert.equal(normaliseFixtureStatus({ status: "2nd_half", period: "ET" }), "extratime");
  assert.equal(normaliseFixtureStatus({ status: "extra_time", period: "BT" }), "extratimebreak");
  assert.equal(normaliseFixtureStatus({ status: "extra_time", period: "PEN" }), "penaltyshootout");
  assert.equal(normaliseFixtureStatus({ status: "extra_time", period: "FT" }), "extratime");
  assert.equal(normaliseFixtureStatus({ status: "penalty_shootout", period: "FT" }), "penaltyshootout");

  for (const fixture of [
    { id: 21, status: "et", home_score: 1, away_score: 1, date: "2027-01-04T18:00:00Z" },
    { id: 21, status: "extra_time", period: "BT", home_score: 1, away_score: 1, date: "2027-01-04T18:00:00Z" },
    { id: 21, status: "penalties", home_score: 1, away_score: 1, date: "2027-01-04T18:00:00Z" }
  ]) {
    assert.equal(isLiveFixture(fixture, now), true);
    assert.equal(isFinalFixture(fixture, 21), false);
    assert.equal(getFixtureLifecycleState(fixture, null, now), "live");
    assert.equal(isLiveFixture(fixture, now), true);
  }
});

test("AET and AP are final once scores are present", () => {
  assert.equal(normaliseFixtureStatus({ status: "aet" }), "afterextratime");
  assert.equal(normaliseFixtureStatus({ status: "ap" }), "afterpenalties");
  assert.equal(normaliseFixtureStatus({ status: "extra_time", period: "AET" }), "afterextratime");
  assert.equal(normaliseFixtureStatus({ status: "penalty_shootout", period: "AP" }), "afterpenalties");
  assert.equal(isFinalFixture({ id: 21, status: "extra_time", period: "AET", home_score: 2, away_score: 1 }, 21), true);
  assert.equal(isFinalFixture({ id: 21, status: "penalty_shootout", period: "AP", home_score: 1, away_score: 1 }, 21), true);
  assert.equal(isLiveFixture({ id: 21, status: "aet", home_score: 2, away_score: 1, date: leagueKickoff }, now), false);
  assert.equal(isFinalFixture({ id: 21, status: "extra_time", home_score: 1, away_score: 1 }, 21), false);
});

test("a normal league match stays live in the second half and finishes at full time", () => {
  const live = { id: 31, status: "2nd_half", home_score: 0, away_score: 0, date: leagueKickoff };
  const finished = { id: 31, status: "FT", home_score: 2, away_score: 1, date: leagueKickoff };
  assert.equal(isLiveFixture(live, now), true);
  assert.equal(isFinalFixture(live, 31), false);
  assert.equal(isLiveFixture(live, now), true);
  assert.equal(isLiveFixture(finished, now), false);
  assert.equal(isFinalFixture(finished, 31), true);
  assert.equal(getFixtureLifecycleState(finished, null, now), "finished");
});

test("ordinary live status expires after 4 hours and extra time does not", () => {
  assert.equal(LIVE_FIXTURE_MAX_AGE_MS, 4 * 60 * 60 * 1000);
  const staleKickoff = "2027-01-04T17:29:00Z";
  assert.equal(isLiveFixture({ id: 31, status: "2nd_half", date: staleKickoff }, now), false);
  assert.equal(isLiveFixture({ id: 31, status: "2nd_half", date: "2027-01-04T17:31:00Z" }, now), true);
  assert.equal(isLiveFixture({ id: 21, status: "extra_time", date: staleKickoff }, now), true);
  assert.equal(isLiveFixture({ id: 21, status: "penalty_shootout", date: staleKickoff }, now), true);
  assert.equal(isLiveFixture({ id: 21, status: "extra_time", period: "BT", date: staleKickoff }, now), true);
  assert.equal(isLiveFixture({ id: 21, status: "et", date: staleKickoff }, now), true);
});

test("extra time and penalties keep the longer awaiting-final hold", () => {
  const previous = { id: 21, date: leagueKickoff, status: "extra_time", home_score: 1, away_score: 1, current_minute: 120, incidents: [] };
  assert.equal(AWAITING_FINAL_AFTER_MS, 125 * 60 * 1000);
  assert.equal(EXTRA_TIME_AWAITING_FINAL_AFTER_MS, 165 * 60 * 1000);
  assert.equal(isAwaitingFinalStatus(previous, leagueKickoff, Date.parse("2027-01-04T22:04:00Z"), previous), false);
  assert.equal(isAwaitingFinalStatus(previous, leagueKickoff, Date.parse("2027-01-04T22:45:00Z"), previous), true);
  const shootout = { ...previous, status: "penalties" };
  assert.equal(isAwaitingFinalStatus(shootout, leagueKickoff, Date.parse("2027-01-04T22:05:00Z"), shootout), false);
  assert.equal(isAwaitingFinalStatus(shootout, leagueKickoff, Date.parse("2027-01-04T22:45:00Z"), shootout), true);
});

test("overlapping writes keep a newer finished live box and last match", async () => {
  const originalLive = { id: 31, status: "2ndhalf", home_score: 0, away_score: 0 };
  const originalLast = { id: 30, status: "finished", home_score: 1, away_score: 0 };
  const finishedLive = null;
  const finishedLast = { id: 31, status: "finished", home_score: 2, away_score: 1 };
  assert.equal(mergeOwnedField(originalLive, originalLive, finishedLive), null);
  assert.deepEqual(mergeOwnedField(originalLast, originalLast, finishedLast), finishedLast);

  let latest = {
    live_fixture: finishedLive,
    last_fixture: finishedLast,
    next_fixtures: [],
    player_status: { live_match: null, latest_match: finishedLast },
    updated_at: "2027-01-04T22:00:00.000Z"
  };
  const saved = await saveRefreshPageConditionally({
    original: {
      live_fixture: originalLive,
      last_fixture: originalLast,
      next_fixtures: [],
      player_status: { live_match: originalLive, latest_match: originalLast },
      updated_at: "2027-01-04T21:40:00.000Z"
    },
    payload: {
      live_fixture: originalLive,
      last_fixture: originalLast,
      next_fixtures: [],
      player_status: { live_match: originalLive, latest_match: originalLast }
    },
    readLatest: async () => latest,
    writeIfUnchanged: async (payload, expectedUpdatedAt) => {
      if (expectedUpdatedAt !== latest.updated_at) return false;
      latest = { ...payload };
      return true;
    }
  });

  assert.equal(saved.live_fixture, null);
  assert.deepEqual(saved.last_fixture, finishedLast);
  assert.equal(saved.player_status.live_match, null);
  assert.deepEqual(saved.player_status.latest_match, finishedLast);
});
