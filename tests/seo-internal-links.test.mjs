import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { adjacentMatches, matchLinkLabel, relatedMatches } from "../lib/match-navigation.ts";
import { latestTimestamp, matchLastModified, parseTimestamp } from "../lib/sitemap-dates.ts";

const homeSource = readFileSync(new URL("../app/troy-play-page.tsx", import.meta.url), "utf8");
const matchPageSource = readFileSync(new URL("../app/matches/[slug]/page.tsx", import.meta.url), "utf8");
const sitemapSource = readFileSync(new URL("../app/sitemap.ts", import.meta.url), "utf8");
const pageSource = readFileSync(new URL("../app/page.tsx", import.meta.url), "utf8");
const jsonLdSource = readFileSync(new URL("../lib/json-ld.ts", import.meta.url), "utf8");

function match(partial) {
  return {
    id: partial.id,
    slug: partial.slug,
    kickoff: partial.kickoff,
    home: partial.home,
    away: partial.away,
    homeScore: partial.homeScore ?? 1,
    awayScore: partial.awayScore ?? 0,
    competition: partial.competition ?? "La Liga",
    trackedTeam: partial.trackedTeam ?? "Real Betis",
    opponent: partial.opponent ?? partial.away,
    played: true,
    started: true,
    minutes: 90,
    goals: 0,
    assists: 0,
    yellowCards: 0,
    redCards: 0,
    appearanceSummary: "Started · 90 mins",
    statusType: "started"
  };
}

const catalog = [
  match({ id: 3, slug: "latest", kickoff: "2026-12-21T20:00:00Z", home: "Athletic Club", away: "Real Betis", opponent: "Athletic Club" }),
  match({ id: 2, slug: "middle", kickoff: "2026-12-15T18:00:00Z", home: "Zamora CF", away: "Real Betis", opponent: "Zamora CF", competition: "Copa del Rey" }),
  match({ id: 1, slug: "older", kickoff: "2026-12-12T20:00:00Z", home: "Real Betis", away: "Real Racing Club", opponent: "Real Racing Club" }),
  match({ id: 4, slug: "ireland", kickoff: "2026-11-17T19:45:00Z", home: "Ireland", away: "Kosovo", opponent: "Kosovo", competition: "UEFA Nations League", trackedTeam: "Republic of Ireland" })
];

test("homepage links the latest scoreline and recent-form items without a permanent-page CTA", () => {
  assert.match(homeSource, /latestMatchHref/);
  assert.match(homeSource, /recentFormMatches/);
  assert.match(homeSource, /href=\{latestMatchHref\}/);
  assert.match(homeSource, /href=\{matchPagePath\(match\.slug\)\}/);
  assert.doesNotMatch(homeSource, /Open the permanent page for this match/);
  assert.match(homeSource, /https:\/\/bw-prm\.com\/generic-sport\/\?s1=didtroyplay&s2=troy-bet-button/);
  assert.match(pageSource, /title: \{ absolute: "Did Troy Parrott play\?" \}/);
});

test("match pages expose previous\/next links, related matches and BreadcrumbList JSON-LD", () => {
  assert.match(matchPageSource, /Previous match:/);
  assert.match(matchPageSource, /Next match:/);
  assert.match(matchPageSource, /Related matches/);
  assert.match(matchPageSource, /troyBreadcrumbJsonLd/);
  assert.match(matchPageSource, /name: "Home", path: "\/"/);
  assert.match(matchPageSource, /name: "Matches", path: "\/matches"/);
});

test("adjacent and related matches follow catalog order", () => {
  assert.deepEqual(adjacentMatches(catalog, "middle"), {
    previous: catalog[2],
    next: catalog[0]
  });
  assert.equal(adjacentMatches(catalog, "latest").next, null);
  assert.equal(adjacentMatches(catalog, "ireland").previous, null);
  const related = relatedMatches(catalog, catalog[0], 3);
  assert.equal(related.some((item) => item.slug === "latest" || item.slug === "middle"), false);
  assert.ok(related.length >= 1 && related.length <= 3);
  assert.equal(matchLinkLabel(catalog[0]), "Athletic Club 1–0 Real Betis");
});

test("breadcrumb JSON-LD uses Home → Matches → Match", () => {
  assert.match(jsonLdSource, /"@type": "BreadcrumbList"/);
  assert.match(jsonLdSource, /item: absoluteUrl\(item\.path\)/);
  assert.match(matchPageSource, /\{ name: "Home", path: "\/" \}/);
  assert.match(matchPageSource, /\{ name: "Matches", path: "\/matches" \}/);
  assert.match(matchPageSource, /\{ name: matchName, path: matchPagePath\(match\.slug\) \}/);
});

test("sitemap lastmod uses real timestamps instead of request time", () => {
  assert.doesNotMatch(sitemapSource, /new Date\(\)/);
  assert.match(sitemapSource, /lastModified/);
  assert.match(sitemapSource, /matchLastModified/);
  const kickoff = parseTimestamp("2026-12-21T20:00:00.000Z");
  const updated = parseTimestamp("2026-12-29T20:52:10.242Z");
  assert.equal(matchLastModified(kickoff, updated)?.toISOString(), "2026-12-29T20:52:10.242Z");
  assert.equal(
    latestTimestamp("2026-12-21T20:00:00.000Z", "2026-12-29T20:45:12.197Z")?.toISOString(),
    "2026-12-29T20:45:12.197Z"
  );
});
