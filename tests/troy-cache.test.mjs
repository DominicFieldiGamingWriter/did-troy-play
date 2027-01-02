import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { isFixtureInLineupWindow, isLiveFixture } from "../lib/fixture-lifecycle.ts";

const cacheSource = readFileSync(new URL("../lib/troy-cache.ts", import.meta.url), "utf8");
const homeSource = readFileSync(new URL("../app/page.tsx", import.meta.url), "utf8");
const scheduleSource = readFileSync(new URL("../app/schedule/page.tsx", import.meta.url), "utf8");
const matchesSource = readFileSync(new URL("../app/matches/page.tsx", import.meta.url), "utf8");
const statsSource = readFileSync(new URL("../app/stats/page.tsx", import.meta.url), "utf8");
const aboutSource = readFileSync(new URL("../app/about/page.tsx", import.meta.url), "utf8");
const faqSource = readFileSync(new URL("../app/faq/page.tsx", import.meta.url), "utf8");
const privacySource = readFileSync(new URL("../app/privacy/page.tsx", import.meta.url), "utf8");
const matchPageSource = readFileSync(new URL("../app/matches/[slug]/page.tsx", import.meta.url), "utf8");
const sitemapSource = readFileSync(new URL("../app/sitemap.ts", import.meta.url), "utf8");
const irelandSource = readFileSync(new URL("../app/ireland/page.tsx", import.meta.url), "utf8");
const bsdSource = readFileSync(new URL("../lib/bsd.ts", import.meta.url), "utf8");
const playerPageSource = readFileSync(new URL("../lib/troy-player-page.ts", import.meta.url), "utf8");
const catalogSource = readFileSync(new URL("../lib/match-catalog.ts", import.meta.url), "utf8");
const archiveSource = readFileSync(new URL("../lib/match-archive.ts", import.meta.url), "utf8");

function constantValue(name) {
  const match = cacheSource.match(new RegExp(`export const ${name} = (\\d+);`));
  assert.ok(match, `${name} should be a numeric export`);
  return Number(match[1]);
}

const now = Date.parse("2026-12-30T12:00:00.000Z");

test("idle and live cache windows stay inside the approved TTL ranges", () => {
  const idle = constantValue("TROY_IDLE_REVALIDATE_SECONDS");
  const live = constantValue("TROY_LIVE_REVALIDATE_SECONDS");
  assert.equal(idle >= 60 && idle <= 120, true);
  assert.equal(live >= 15 && live <= 30, true);
  assert.match(cacheSource, /troySnapshotNeedsFreshData/);
  assert.match(cacheSource, /KICKOFF_WINDOW_BEFORE_MINUTES = 65/);
  assert.match(cacheSource, /KICKOFF_WINDOW_AFTER_MINUTES = 120/);
  assert.match(cacheSource, /isLiveFixture\(fixture, now\)/);
  assert.match(readFileSync(new URL("../app/troy-play-page.tsx", import.meta.url), "utf8"), /isLiveFixture\(fixture, now\)/);
  assert.match(playerPageSource, /TROY_LIVE_REVALIDATE_SECONDS/);
  assert.match(playerPageSource, /troySnapshotNeedsFreshData/);
});

test("existing live and kick-off helpers still recognise a live match and the team-sheet window", () => {
  const liveFixture = {
    id: 99,
    status: "2ndhalf",
    date: "2026-12-30T11:10:00.000Z"
  };
  const kickoffFixture = {
    id: 100,
    status: "scheduled",
    date: "2026-12-30T12:40:00.000Z"
  };
  const idleFixture = {
    id: 101,
    status: "scheduled",
    date: "2027-01-04T20:00:00.000Z"
  };
  assert.equal(isLiveFixture(liveFixture, now), true);
  assert.equal(isFixtureInLineupWindow(kickoffFixture, now), true);
  assert.equal(isLiveFixture(idleFixture, now), false);
  assert.equal(isFixtureInLineupWindow(idleFixture, now), false);
});

test("Hamza proxy fetches are cached and visitor pages are no longer force-dynamic", () => {
  assert.match(bsdSource, /cache: "force-cache"/);
  assert.match(bsdSource, /next: \{ revalidate, tags: \["troy-match-data"\] \}/);
  assert.match(bsdSource, /isTroyMatchDataCacheBypassed/);
  for (const source of [homeSource, scheduleSource, irelandSource, matchesSource, statsSource, matchPageSource, sitemapSource]) {
    assert.doesNotMatch(source, /force-dynamic/);
    assert.doesNotMatch(source, /revalidate = 0/);
  }
  assert.match(homeSource, /export const revalidate = 20/);
  assert.match(scheduleSource, /export const revalidate = 20/);
  assert.match(irelandSource, /export const revalidate = 20/);
  assert.match(matchesSource, /export const revalidate = 90/);
  assert.match(statsSource, /export const revalidate = 90/);
  assert.match(aboutSource, /export const revalidate = 90/);
  assert.match(faqSource, /export const revalidate = 90/);
  assert.match(privacySource, /export const revalidate = 90/);
  assert.match(matchPageSource, /export const revalidate = 90/);
  assert.doesNotMatch(catalogSource, /scheduleSeasonArchiveBackfill/);
  assert.doesNotMatch(archiveSource, /scheduleSeasonArchiveBackfill/);
  assert.doesNotMatch(archiveSource, /lastBackgroundAttemptMs/);
});
