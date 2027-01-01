import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  applyTroyFixtureOverride,
  isPlaceholderKickoff,
  isTroyKickoffConfirmed
} from "../lib/fixture-overrides.ts";
import { formatIrishKickoff, irishTimeZoneAbbrev } from "../lib/irish-time.ts";
import { isFinalFixture } from "../lib/fixture-lifecycle.ts";
import { isPublishableFixture } from "../lib/match-eligibility.ts";
import { recentBetisMatches } from "../lib/recent-betis-matches.ts";

function keepScheduleFixture(fixture) {
  if (!fixture || !isPublishableFixture(fixture)) return false;
  if (isFinalFixture(fixture)) return false;
  const status = String(fixture?.status ?? "").trim().toLowerCase().replace(/[^a-z0-9]/g, "");
  return status !== "cancelled" && status !== "canceled";
}

function selectHeroFixture(fixtures) {
  const live = fixtures.find((fixture) => fixture.live);
  if (live) return live;
  const laterExists = (fixture) =>
    fixtures.some((other) => other.id !== fixture.id && !other.postponed && (other.kickoff ?? "") > (fixture.kickoff ?? ""));
  return fixtures.find((fixture) => {
    if (fixture.postponed) return false;
    if (fixture.awaitingResult && laterExists(fixture)) return false;
    return true;
  }) ?? null;
}
import { TROY_SCHEDULE_FAQ } from "../lib/schedule-faq.ts";

const schedulePage = readFileSync(new URL("../app/schedule/page.tsx", import.meta.url), "utf8");
const homeSource = readFileSync(new URL("../app/troy-play-page.tsx", import.meta.url), "utf8");
const navSource = readFileSync(new URL("../app/site-nav.tsx", import.meta.url), "utf8");
const sitemapSource = readFileSync(new URL("../app/sitemap.ts", import.meta.url), "utf8");

test("Deportivo override uses the confirmed 16 January 2027 kick-off", () => {
  const fixture = applyTroyFixtureOverride({
    id: 215717,
    date: "2027-01-17T19:00:00+00:00",
    home: { name: "Real Betis" },
    away: { name: "Deportivo de A Coruña" }
  });
  assert.equal(fixture.date, "2027-01-16T17:30:00.000Z");
  assert.equal(isTroyKickoffConfirmed(fixture), true);
  assert.equal(formatIrishKickoff(fixture.date, true), "Sat, 16 Jan 2027 · 17:30 Irish time (GMT)");
});

test("unconfirmed and placeholder kick-offs render as Kick-off TBC", () => {
  assert.equal(isPlaceholderKickoff("2027-01-31T00:00:00.000Z"), true);
  assert.equal(isPlaceholderKickoff("2027-01-31T23:00:00.000Z"), true);
  const madrid = applyTroyFixtureOverride({
    id: 215726,
    date: "2027-01-24T19:00:00+00:00",
    home: { name: "Real Madrid" },
    away: { name: "Real Betis" }
  });
  assert.equal(isTroyKickoffConfirmed(madrid), false);
  assert.match(formatIrishKickoff(madrid.date, false), /Kick-off TBC/);
  assert.doesNotMatch(formatIrishKickoff(madrid.date, false), /19:00|20:00|00:00|01:00/);
});

test("Irish kick-off formatting switches from GMT to IST on 30 March 2027", () => {
  assert.equal(irishTimeZoneAbbrev("2027-03-27T19:45:00.000Z"), "GMT");
  assert.equal(formatIrishKickoff("2027-03-27T19:45:00.000Z", true), "Sat, 27 Mar 2027 · 19:45 Irish time (GMT)");
  assert.equal(irishTimeZoneAbbrev("2027-03-30T18:45:00.000Z"), "IST");
  assert.equal(formatIrishKickoff("2027-03-30T18:45:00.000Z", true), "Tue, 30 Mar 2027 · 19:45 Irish time (IST)");
});

test("schedule lifecycle keeps live and postponed fixtures and drops finals", () => {
  assert.equal(keepScheduleFixture({
    id: 1,
    date: "2027-01-04T20:00:00Z",
    status: "live",
    home: { name: "Real Betis" },
    away: { name: "Deportivo Alavés" },
    tracked_team_name: "Real Betis",
    league_id: 3
  }), true);
  assert.equal(keepScheduleFixture({
    id: 2,
    date: "2026-12-21T20:00:00Z",
    status: "finished",
    home_score: 2,
    away_score: 1,
    home: { name: "Athletic Club" },
    away: { name: "Real Betis" },
    tracked_team_name: "Real Betis",
    league_id: 3
  }), false);
  assert.equal(keepScheduleFixture({
    id: 3,
    date: "2027-01-10T15:15:00Z",
    status: "cancelled",
    home: { name: "Espanyol" },
    away: { name: "Real Betis" },
    tracked_team_name: "Real Betis",
    league_id: 3
  }), false);
  const hero = selectHeroFixture([
    { id: 10, postponed: false, live: false, awaitingResult: true, kickoff: "2027-01-04T20:00:00Z" },
    { id: 11, postponed: false, live: false, awaitingResult: false, kickoff: "2027-01-07T18:00:00Z" }
  ]);
  assert.equal(hero?.id, 11);
});

test("recent Betis matches come from published data, newest first, without friendlies", () => {
  const recent = recentBetisMatches([
    {
      id: 1,
      slug: "older",
      kickoff: "2026-12-09T17:45:00Z",
      home: "Real Betis",
      away: "Como",
      homeScore: 0,
      awayScore: 0,
      competition: "Champions League",
      trackedTeam: "Real Betis",
      opponent: "Como",
      played: true,
      started: true,
      minutes: 61,
      goals: 0,
      assists: 0,
      yellowCards: 0,
      redCards: 0,
      appearanceSummary: "Started · 61 mins",
      statusType: "started"
    },
    {
      id: 2,
      slug: "friendly",
      kickoff: "2026-07-18T13:30:00Z",
      home: "Sportfreunde Lotte",
      away: "Real Betis",
      homeScore: 1,
      awayScore: 0,
      competition: "Club Friendlies",
      trackedTeam: "Real Betis",
      opponent: "Sportfreunde Lotte",
      played: true,
      started: true,
      minutes: 45,
      goals: 0,
      assists: 0,
      yellowCards: 0,
      redCards: 0,
      appearanceSummary: "Started · 45 mins",
      statusType: "started"
    },
    {
      id: 3,
      slug: "latest",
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
    },
    {
      id: 4,
      slug: "ireland",
      kickoff: "2026-11-17T19:45:00Z",
      home: "Ireland",
      away: "Kosovo",
      homeScore: 3,
      awayScore: 0,
      competition: "UEFA Nations League",
      trackedTeam: "Republic of Ireland",
      opponent: "Kosovo",
      played: true,
      started: true,
      minutes: 90,
      goals: 2,
      assists: 0,
      yellowCards: 0,
      redCards: 0,
      appearanceSummary: "Started · 90 mins, 2 goals",
      statusType: "started"
    }
  ]);
  assert.deepEqual(recent.map((match) => match.id), [3, 1]);
  assert.match(schedulePage, /recentBetisMatches/);
  assert.doesNotMatch(schedulePage, /2026-12-09-real-betis-vs-como-601082/);
});

test("schedule FAQ, nav, titles and affiliate guardrails stay intact", () => {
  assert.equal(TROY_SCHEDULE_FAQ.length, 6);
  assert.match(schedulePage, /TROY_SCHEDULE_FAQ/);
  assert.match(schedulePage, /troyFaqJsonLd\(faq\)/);
  assert.match(schedulePage, /title: \{ absolute: TITLE \}/);
  assert.match(schedulePage, /Troy Parrott Next Match & Schedule \| Did Troy Play\?/);
  assert.doesNotMatch(schedulePage, /Open the permanent page for this match/);
  assert.doesNotMatch(schedulePage, /bw-prm\.com|BetWinner|odds/i);
  assert.match(navSource, /href: "\/schedule", label: "Schedule"/);
  assert.match(homeSource, /Kick-off TBC/);
  assert.match(homeSource, /All of Troy's fixtures & where to watch on Irish TV/);
  assert.doesNotMatch(homeSource, /Full schedule & Irish TV guide/);
  assert.doesNotMatch(homeSource, /Full fixture list & where to watch in Ireland/);
  assert.match(homeSource, /upcomingScheduleCta/);
  assert.doesNotMatch(homeSource, /See every upcoming Real Betis and Republic of Ireland fixture/);
  assert.match(sitemapSource, /\/schedule/);
  assert.doesNotMatch(sitemapSource, /new Date\(\)/);
  assert.match(readFileSync(new URL("../app/page.tsx", import.meta.url), "utf8"), /Did Troy Parrott play\?/);
});
