import test from "node:test";
import assert from "node:assert/strict";
import {
  countPlayerAssists,
  incidentAssistMatchesPlayer,
  playerNameMatches
} from "../lib/assist-match.ts";
import { classifyAppearance } from "../lib/match-archive-logic.ts";
import {
  extractMatchRecord,
  recordsFromSnapshot,
  seasonRecords,
  summariseSeason
} from "../lib/match-record.ts";

const TROY_ID = 5487;

test("assist names match Troy after accent, case and T. Parrott normalisation", () => {
  assert.equal(playerNameMatches("Troy Parrott", "Troy Parrott"), true);
  assert.equal(playerNameMatches("TROY PARROTT", "Troy Parrott"), true);
  assert.equal(playerNameMatches("T. Parrott", "Troy Parrott"), true);
  assert.equal(playerNameMatches("T Parrott", "Troy Parrott"), true);
  assert.equal(playerNameMatches("Tróy Parrótt", "Troy Parrott"), true);
  assert.equal(playerNameMatches("A. Ruibal", "Troy Parrott"), false);
  assert.equal(playerNameMatches("Parrott", "Troy Parrott"), false);
});

test("an assist counts from id, or from name only when the id is missing", () => {
  assert.equal(incidentAssistMatchesPlayer({ type: "goal", assist_id: TROY_ID }, TROY_ID), true);
  assert.equal(incidentAssistMatchesPlayer({ type: "goal", assist: { id: TROY_ID } }, TROY_ID), true);
  assert.equal(incidentAssistMatchesPlayer({ type: "goal", assist: "T. Parrott" }, TROY_ID), true);
  assert.equal(incidentAssistMatchesPlayer({ type: "goal", assist_name: "troy parrott" }, TROY_ID), true);
  assert.equal(incidentAssistMatchesPlayer({ type: "goal", assist: { name: "Troy Parrott" } }, TROY_ID), true);
  assert.equal(incidentAssistMatchesPlayer({
    type: "goal",
    assist_id: 1577,
    assist: "T. Parrott"
  }, TROY_ID), false);
  assert.equal(incidentAssistMatchesPlayer({ type: "goal", assist: "A. Ruibal" }, TROY_ID), false);
  assert.equal(incidentAssistMatchesPlayer({ type: "card", assist: "T. Parrott" }, TROY_ID), false);
});

test("season match records count name-only assists for stats and match pages", () => {
  const getafe = extractMatchRecord({
    id: 213578,
    date: "2026-09-17T17:00:00Z",
    home: { name: "Real Betis" },
    away: { name: "Getafe" },
    home_score: 1,
    away_score: 0,
    tracked_team_name: "Real Betis",
    incidents: [{
      type: "goal",
      player: "A. Ezzalzouli",
      player_id: 1577,
      assist: "T. Parrott",
      minute: 45
    }],
    player_status: {
      played: true,
      type: "started",
      appearance: { started: true, minutes: 72, summary: "Started · 72 mins" }
    }
  }, null, TROY_ID, "Troy Parrott");

  const extremadura = extractMatchRecord({
    id: 655534,
    date: "2026-12-01T20:00:00Z",
    home: { name: "CD Extremadura" },
    away: { name: "Real Betis" },
    home_score: 1,
    away_score: 3,
    tracked_team_name: "Real Betis",
    incidents: [{
      type: "goal",
      player_id: 1577,
      assist_name: "Troy Parrott",
      minute: 61
    }],
    player_status: {
      played: true,
      type: "started",
      appearance: { started: true, minutes: 74, summary: "Started · 74 mins" }
    }
  }, null, TROY_ID);

  const athletic = extractMatchRecord({
    id: 215680,
    date: "2026-12-21T20:00:00Z",
    home: { name: "Athletic Club" },
    away: { name: "Real Betis" },
    tracked_team_name: "Real Betis",
    incidents: [{ type: "goal", player_id: 1574, assist: "A. Ruibal", minute: 10 }],
    player_status: {
      played: true,
      type: "substitute",
      appearance: { started: false, minutes: 18, summary: "Came off the bench · 18 mins" }
    }
  }, null, TROY_ID);

  assert.equal(getafe.assists, 1);
  assert.equal(extremadura.assists, 1);
  assert.equal(athletic.assists, 0);
  assert.equal(getafe.goals, 0);
  assert.equal(extremadura.goals, 0);

  const stats = summariseSeason(seasonRecords([getafe, extremadura, athletic], new Date("2026-12-31T00:00:00Z")));
  assert.equal(stats.assists, 2);
  assert.equal(stats.goals, 0);
});

test("snapshot extraction uses Troy's name when the feed omits assist ids", () => {
  const records = recordsFromSnapshot({
    player_id: TROY_ID,
    player_name: "Troy Parrott",
    last_fixture: {
      id: 213578,
      date: "2026-09-17T17:00:00Z",
      home_team_name: "Real Betis",
      away_team_name: "Getafe",
      incidents: [{ type: "goal", player_id: 1577, assist: "T. Parrott" }],
      player_status: {
        played: true,
        type: "started",
        appearance: { started: true, minutes: 72, summary: "Started · 72 mins" }
      }
    }
  });
  assert.equal(records[0].assists, 1);
});

test("a name-only assist still proves Troy played when the team sheet missed him", () => {
  const appearance = classifyAppearance({
    lineups: {
      home: { team: { id: 56, name: "Real Betis" }, starting_xi: [{ player: { id: 1 } }], substitutes: [{ player: { id: 2 } }] },
      away: { team: { id: 2, name: "Getafe" }, starting_xi: [{ player: { id: 3 } }], substitutes: [{ player: { id: 4 } }] }
    }
  }, [], [{ type: "goal", player_id: 1577, assist: "T. Parrott", minute: 45 }], TROY_ID, {
    trackedTeamId: 56,
    trackedTeamName: "Real Betis",
    playerName: "Troy Parrott"
  });
  assert.equal(appearance.played, true);
  assert.equal(countPlayerAssists([{ type: "goal", assist: "T. Parrott" }], TROY_ID), 1);
});
