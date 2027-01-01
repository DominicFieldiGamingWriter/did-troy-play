import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  computeIrelandCareerTotals,
  nationsLeagueGroupTotals
} from "../lib/ireland-career.ts";
import {
  buildIrelandNationsLeagueRecap,
  irelandRecapPlainText,
  irelandResultPhrase
} from "../lib/ireland-copy.ts";
import { retainSeasonArchiveRecords, isSeniorIrelandArchiveRecord } from "../lib/match-archive-logic.ts";
import { applyTroyFixtureOverride } from "../lib/fixture-overrides.ts";
import { formatIrishKickoff } from "../lib/irish-time.ts";
import { mergeManualIrelandFixtures, TROY_MANUAL_IRELAND_FIXTURES } from "../lib/manual-ireland-fixtures.ts";
import { irelandFaqItems, nextIrelandFixtureFaq } from "../lib/ireland-faq.ts";
import { FOOTER_LINKS } from "../lib/footer-nav.ts";

const irelandPage = readFileSync(new URL("../app/ireland/page.tsx", import.meta.url), "utf8");
const irelandCopy = readFileSync(new URL("../lib/ireland-copy.ts", import.meta.url), "utf8");
const schedulePage = readFileSync(new URL("../app/schedule/page.tsx", import.meta.url), "utf8");
const matchesPage = readFileSync(new URL("../app/matches/page.tsx", import.meta.url), "utf8");
const statsPage = readFileSync(new URL("../app/stats/page.tsx", import.meta.url), "utf8");
const homeSource = readFileSync(new URL("../app/troy-play-page.tsx", import.meta.url), "utf8");
const navSource = readFileSync(new URL("../app/site-nav.tsx", import.meta.url), "utf8");
const sitemapSource = readFileSync(new URL("../app/sitemap.ts", import.meta.url), "utf8");
const archiveSource = readFileSync(new URL("../lib/match-archive.ts", import.meta.url), "utf8");
const archiveSql = readFileSync(new URL("../supabase/setup-troy-archive.sql", import.meta.url), "utf8");
const archiveMigration = readFileSync(new URL("../supabase/migrations/20261230050000_retain_ireland_match_archive.sql", import.meta.url), "utf8");

function irelandMatch(partial) {
  return {
    id: partial.id,
    slug: partial.slug ?? `ireland-${partial.id}`,
    kickoff: partial.kickoff,
    home: partial.home,
    away: partial.away,
    homeScore: partial.homeScore ?? 1,
    awayScore: partial.awayScore ?? 0,
    competition: partial.competition ?? "UEFA Nations League",
    trackedTeam: "Republic of Ireland",
    opponent: partial.opponent ?? partial.away,
    played: partial.played ?? true,
    started: partial.started ?? true,
    minutes: partial.minutes ?? 90,
    goals: partial.goals ?? 0,
    assists: partial.assists ?? 0,
    yellowCards: 0,
    redCards: 0,
    appearanceSummary: partial.appearanceSummary ?? "Started · 90 mins",
    statusType: partial.statusType ?? "started"
  };
}

const archivedIreland = [
  irelandMatch({ id: 212588, kickoff: "2026-09-24T18:45:00Z", home: "Kosovo", away: "Ireland", minutes: 80, goals: 0 }),
  irelandMatch({ id: 212616, kickoff: "2026-09-27T18:45:00Z", home: "Israel", away: "Ireland", minutes: 76, goals: 1 }),
  irelandMatch({ id: 212640, kickoff: "2026-10-01T18:45:00Z", home: "Ireland", away: "Austria", minutes: 75, goals: 2 }),
  irelandMatch({ id: 212668, kickoff: "2026-10-04T18:45:00Z", home: "Ireland", away: "Israel", minutes: 90, goals: 1 }),
  irelandMatch({ id: 212708, kickoff: "2026-11-14T19:45:00Z", home: "Austria", away: "Ireland", minutes: 90, goals: 0 }),
  irelandMatch({ id: 212733, kickoff: "2026-11-17T19:45:00Z", home: "Ireland", away: "Kosovo", minutes: 90, goals: 2 })
];

test("career totals are 43 caps and 17 goals from the baseline plus archived Ireland matches", () => {
  const totals = computeIrelandCareerTotals(archivedIreland);
  assert.equal(totals.caps, 43);
  assert.equal(totals.goals, 17);
  assert.equal(totals.appearances, 6);
  assert.equal(totals.starts, 6);
  assert.equal(totals.minutes, 501);
  assert.equal(totals.trackedGoals, 6);
  assert.equal(totals.assists, 0);
  const nationsLeague = nationsLeagueGroupTotals(archivedIreland);
  assert.equal(nationsLeague.goals, 6);
  assert.equal(nationsLeague.minutes, 501);
});

test("a later Ireland friendly adds a cap and an unused substitute does not", () => {
  const friendly = irelandMatch({
    id: 9001,
    kickoff: "2027-06-06T18:45:00Z",
    home: "Ireland",
    away: "Finland",
    competition: "International Friendly",
    goals: 1
  });
  const unused = irelandMatch({
    id: 9002,
    kickoff: "2027-06-09T18:45:00Z",
    home: "Ireland",
    away: "Wales",
    competition: "International Friendly",
    played: false,
    started: false,
    minutes: 0,
    goals: 0,
    statusType: "unused_substitute",
    appearanceSummary: "Unused substitute"
  });
  const club = {
    ...irelandMatch({ id: 9003, kickoff: "2027-01-04T20:00:00Z", home: "Real Betis", away: "Deportivo Alavés" }),
    trackedTeam: "Real Betis"
  };
  const withFriendly = computeIrelandCareerTotals([...archivedIreland, friendly, club]);
  assert.equal(withFriendly.caps, 44);
  assert.equal(withFriendly.goals, 18);
  const withUnused = computeIrelandCareerTotals([...archivedIreland, unused]);
  assert.equal(withUnused.caps, 43);
  assert.equal(withUnused.goals, 17);
  const reprocessed = computeIrelandCareerTotals([...archivedIreland, ...archivedIreland]);
  assert.equal(reprocessed.caps, 43);
  assert.equal(reprocessed.goals, 17);
});

test("season rollover keeps senior Ireland archive records and pages", () => {
  const club = {
    ...irelandMatch({ id: 1, kickoff: "2026-08-21T19:00:00Z", home: "Real Betis", away: "Real Sociedad" }),
    trackedTeam: "Real Betis"
  };
  const retained = retainSeasonArchiveRecords(
    [...archivedIreland, club],
    Date.parse("2027-07-01T00:00:00.000Z"),
    80
  );
  assert.equal(retained.filter((record) => isSeniorIrelandArchiveRecord(record)).length, 6);
  assert.equal(retained.some((record) => record.id === 1), false);
  assert.match(archiveSource, /retainSeasonArchiveRecords/);
  assert.match(archiveSource, /isSeniorIrelandArchiveRecord\(record\) \|\| Date\.parse\(record\.kickoff\) >= seasonStartMs/);
  assert.match(archiveSql, /republic of ireland/);
  assert.match(archiveMigration, /republic of ireland/);
});

test("Croatia overrides use play-off labels, venues and Irish clock-change times", () => {
  const first = applyTroyFixtureOverride({
    id: 655486,
    date: "2027-03-27T19:45:00+00:00",
    kickoff_confirmed: true,
    home: { name: "Ireland" },
    away: { name: "Croatia" },
    stage_name: "Qualification Round 1",
    league_id: 64
  });
  const second = applyTroyFixtureOverride({
    id: 655499,
    date: "2027-03-30T18:45:00+00:00",
    kickoff_confirmed: true,
    home: { name: "Croatia" },
    away: { name: "Ireland" },
    stage_name: "Qualification Round 1",
    previous_leg_event_id: 655486,
    league_id: 64
  });
  assert.equal(first.venue_name, "Aviva Stadium, Dublin");
  assert.equal(second.venue_name, "Stadion Poljud, Split");
  assert.match(first.competition_name, /UEFA Nations League play-off/);
  assert.equal(first.stage_label, "First leg");
  assert.equal(second.stage_label, "Second leg");
  assert.equal(`${first.competition_name} · ${first.stage_label}`, "Republic of Ireland · UEFA Nations League play-off · First leg");
  assert.equal(`${second.competition_name} · ${second.stage_label}`, "Republic of Ireland · UEFA Nations League play-off · Second leg");
  const scheduleSource = readFileSync(new URL("../lib/schedule.ts", import.meta.url), "utf8");
  assert.match(scheduleSource, /UEFA Nations League play-off · \$\{legLabel\}/);
  assert.doesNotMatch(scheduleSource, /Play-off · First leg/);
  assert.doesNotMatch(scheduleSource, /Play-off · Second leg/);
  assert.doesNotMatch(first.stage_name, /Qualification Round 1/);
  assert.equal(formatIrishKickoff(first.date, true), "Sat, 27 Mar 2027 · 19:45 Irish time (GMT)");
  assert.equal(formatIrishKickoff(second.date, true), "Tue, 30 Mar 2027 · 19:45 Irish time (IST)");
});

test("verified Euro 2028 manuals merge without duplicating a later feed fixture", () => {
  assert.equal(TROY_MANUAL_IRELAND_FIXTURES.length, 6);
  const merged = mergeManualIrelandFixtures([]);
  assert.equal(merged.length, 6);
  const withFeed = mergeManualIrelandFixtures([{
    id: 777,
    date: "2027-09-23T16:00:00.000Z",
    home: { name: "Armenia" },
    away: { name: "Ireland" }
  }]);
  assert.equal(withFeed.filter((fixture) => /armenia/i.test(fixture.home?.name ?? fixture.home_team_name ?? "")).length, 1);
});

test("Ireland FAQ next-fixture copy matches the Croatia first leg", () => {
  const faq = nextIrelandFixtureFaq({
    id: 655486,
    home: "Ireland",
    away: "Croatia",
    name: "Ireland vs Croatia",
    kickoff: "2027-03-27T19:45:00.000Z",
    kickoffConfirmed: true,
    kickoffLabel: "Sat, 27 Mar 2027 · 19:45 Irish time (GMT)",
    competition: "Republic of Ireland · UEFA Nations League play-off · First leg",
    homeAway: "Home",
    venue: "Aviva Stadium, Dublin",
    teamType: "national",
    status: "notstarted",
    statusLabel: null,
    scoreLabel: null,
    matchPath: null,
    live: false,
    postponed: false,
    abandoned: false,
    awaitingResult: false
  });
  assert.equal(
    faq,
    "Ireland's next senior international is Ireland vs Croatia on Saturday, 27 March 2027, at 19:45 Irish time (GMT). It is the first leg of the UEFA Nations League play-off."
  );
  const items = irelandFaqItems({ caps: 43, goals: 17, nextFixture: null, unavailable: false });
  assert.equal(items[0].answer.includes("43 senior caps and 17 senior goals"), true);
});

test("Ireland Nations League recap reads as complete sentences from match data", () => {
  const recapMatches = [
    { id: 212588, kickoff: "2026-09-24T18:45:00Z", home: "Kosovo", away: "Ireland", homeScore: 1, awayScore: 0, goals: 0, href: "/matches/kosovo" },
    { id: 212616, kickoff: "2026-09-27T18:45:00Z", home: "Israel", away: "Ireland", homeScore: 0, awayScore: 3, goals: 1, href: "/matches/israel-away" },
    { id: 212640, kickoff: "2026-10-01T18:45:00Z", home: "Ireland", away: "Austria", homeScore: 2, awayScore: 2, goals: 2, href: "/matches/austria-home" },
    { id: 212668, kickoff: "2026-10-04T18:45:00Z", home: "Ireland", away: "Israel", homeScore: 1, awayScore: 1, goals: 1, href: "/matches/israel-home" },
    { id: 212708, kickoff: "2026-11-14T19:45:00Z", home: "Austria", away: "Ireland", homeScore: 1, awayScore: 0, goals: 0, href: "/matches/austria-away" },
    { id: 212733, kickoff: "2026-11-17T19:45:00Z", home: "Ireland", away: "Kosovo", homeScore: 3, awayScore: 0, goals: 2, href: "/matches/kosovo-home" }
  ];
  const paragraphs = irelandRecapPlainText(buildIrelandNationsLeagueRecap(recapMatches));
  const recap = paragraphs.join(" ");

  assert.equal(
    paragraphs[0],
    "The campaign began badly when Ireland lost 1–0 to Kosovo on 24 September 2026. Three days later, Troy opened the scoring as Ireland won 3–0 away to Israel in Debrecen, Hungary. He then scored twice, including a penalty, to put Ireland 2–0 up at half-time against Austria on 1 October, before Austria fought back for a 2–2 draw at the Aviva Stadium."
  );
  assert.equal(
    paragraphs[1],
    "Troy scored from the penalty spot again on 4 October, when Ireland drew 1–1 with Israel in a home fixture played at a neutral venue in Serbia. Ireland then lost 1–0 to Austria on 14 November, a result that ended their hopes of winning the group. Troy played the full 90 minutes in both matches."
  );
  assert.equal(
    paragraphs[2],
    "In the final group game on 17 November 2026, Ireland beat Kosovo 3–0, and Troy scored two penalties. Jack Moylan added a third goal. The win secured second place."
  );
  assert.doesNotMatch(recap, /which was played in/);
  assert.doesNotMatch(recap, /as Ireland drew 2–2/);
  assert.doesNotMatch(recap, /—/);
  assert.match(recap, /3–0/);
  assert.match(recap, /2–2/);
  assert.match(recap, /1–1/);
  assert.match(recap, /1–0/);

  const linked = buildIrelandNationsLeagueRecap(recapMatches).flat().filter((segment) => segment.href);
  assert.deepEqual(linked.map((segment) => segment.text), [
    "Ireland lost 1–0 to Kosovo",
    "Ireland won 3–0 away to Israel",
    "2–2 draw",
    "Ireland drew 1–1 with Israel",
    "lost 1–0 to Austria",
    "Ireland beat Kosovo 3–0"
  ]);
});

test("Ireland result phrases cover wins, losses and draws at home and away", () => {
  assert.equal(irelandResultPhrase({
    home: "Ireland",
    away: "Kosovo",
    homeScore: 3,
    awayScore: 0
  }), "Ireland beat Kosovo 3–0");
  assert.equal(irelandResultPhrase({
    home: "Israel",
    away: "Ireland",
    homeScore: 0,
    awayScore: 3
  }), "Ireland won 3–0 away to Israel");
  assert.equal(irelandResultPhrase({
    home: "Austria",
    away: "Ireland",
    homeScore: 1,
    awayScore: 0
  }), "Ireland lost 1–0 to Austria");
  assert.equal(irelandResultPhrase({
    home: "Ireland",
    away: "Austria",
    homeScore: 0,
    awayScore: 1
  }), "Ireland lost 1–0 to Austria");
  assert.equal(irelandResultPhrase({
    home: "Ireland",
    away: "Austria",
    homeScore: 2,
    awayScore: 2
  }), "Ireland drew 2–2 with Austria");
  assert.equal(irelandResultPhrase({
    home: "Israel",
    away: "Ireland",
    homeScore: 1,
    awayScore: 1
  }), "Ireland drew 1–1 with Israel");
});

test("Ireland hub metadata, links, titles and betting guardrails stay intact", () => {
  assert.match(irelandPage, /title: \{ absolute: TITLE \}/);
  assert.match(irelandPage, /Troy Parrott Ireland: Caps & Goals \| Did Troy Play\?/);
  assert.match(irelandPage, /Troy Parrott: Republic of Ireland career, stats & next fixtures/);
  assert.match(irelandPage, /second in UEFA Nations League B, Group 3/);
  assert.doesNotMatch(irelandPage, /Nations League League B/);
  assert.doesNotMatch(irelandPage, /lost Austria 1–0 Ireland/);
  assert.doesNotMatch(irelandPage, /which was played in/);
  assert.doesNotMatch(irelandPage, /as Ireland drew 2–2/);
  assert.doesNotMatch(irelandPage, /3–0 on 17 November 2026, Troy/);
  assert.match(irelandPage, /ireland\.recapParagraphs/);
  assert.match(irelandCopy, /Ireland then/);
  assert.doesNotMatch(irelandCopy, /which was played in/);
  assert.doesNotMatch(irelandCopy, /—/);
  assert.match(irelandPage, /https:\/\/didtroyplay.com\/ireland/);
  assert.match(irelandPage, /troyFaqJsonLd\(faq\)/);
  assert.match(irelandPage, /troyBreadcrumbJsonLd/);
  assert.doesNotMatch(irelandPage, /bw-prm\.com|BetWinner|odds/i);
  assert.doesNotMatch(irelandPage, /Open the permanent page for this match/);
  assert.doesNotMatch(irelandPage, /Qualification Round 1/);
  assert.match(navSource, /href: "\/ireland", label: "Ireland"/);
  assert.equal(FOOTER_LINKS.some((link) => link.href === "/ireland" && link.label === "Ireland"), true);
  assert.match(schedulePage, /Troy Parrott and the Republic of Ireland hub/);
  assert.match(matchesPage, /Troy Parrott Ireland page/);
  assert.match(statsPage, /Troy Parrott&apos;s career caps and goals for Ireland/);
  assert.match(homeSource, /Troy Parrott&apos;s Republic of Ireland caps, goals and next fixtures/);
  assert.doesNotMatch(homeSource, /irelandHub|irelandCallout|irelandCard/);
  assert.match(sitemapSource, /\/ireland/);
  assert.match(sitemapSource, /TROY_IRELAND_UPDATED_AT/);
  assert.doesNotMatch(sitemapSource, /new Date\(\)/);
  assert.match(readFileSync(new URL("../app/page.tsx", import.meta.url), "utf8"), /Did Troy Parrott play\?/);
});
