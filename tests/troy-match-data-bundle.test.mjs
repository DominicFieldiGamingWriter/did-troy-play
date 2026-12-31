import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  bundleLeague,
  bundleOddsRows,
  bundleRating,
  parseTroyMatchDataBundle,
  troyMatchDataBundleSearchParams
} from "../lib/troy-match-data-bundle.ts";

const bsdSource = readFileSync(new URL("../lib/bsd.ts", import.meta.url), "utf8");
const homeSource = readFileSync(new URL("../app/troy-play-page.tsx", import.meta.url), "utf8");
const scheduleSource = readFileSync(new URL("../lib/schedule.ts", import.meta.url), "utf8");
const cacheSource = readFileSync(new URL("../lib/troy-cache.ts", import.meta.url), "utf8");

test("homepage proxy variants collapse into one combined bundle query", () => {
  const params = troyMatchDataBundleSearchParams({
    oddsEventIds: [215695, 657431, 215705, 215717, 601055, 215726, 601064, 215737],
    leagueIds: [3, 41, 7, 64],
    ratingEventId: 215680,
    playerId: 5487
  });
  assert.equal(params.get("bundle"), "1");
  assert.equal(params.get("include_odds_rows"), "1");
  assert.equal(params.get("odds_event_ids"), "215695,215705,215717,215726,215737,601055,601064,657431");
  assert.equal(params.get("league_ids"), "3,7,41,64");
  assert.equal(params.get("rating_event_id"), "215680");
  assert.equal(params.get("player_id"), "5487");
});

test("a combined payload serves the same odds, league and rating fields as the 13 variants", () => {
  const bundle = parseTroyMatchDataBundle({
    ok: true,
    bundle: true,
    oddsRowsByEventId: {
      "215695": { rows: [{ market: "1x2" }] }
    },
    leaguesById: {
      "3": { id: 3, name: "La Liga" }
    },
    rating: 6.4,
    ratingEventId: 215680,
    playerId: 5487
  });
  assert.deepEqual(bundleOddsRows(bundle, 215695), { rows: [{ market: "1x2" }] });
  assert.equal(bundleOddsRows(bundle, 1), undefined);
  assert.deepEqual(bundleLeague(bundle, 3), { id: 3, name: "La Liga" });
  assert.equal(bundleRating(bundle, 215680, 5487), 6.4);
  assert.equal(parseTroyMatchDataBundle({ ok: true, oddsRows: [], league: { id: 3 } }), null);
});

test("visitor pages prefetch one Hamza bundle and keep the existing cache windows", () => {
  assert.match(homeSource, /withTroyMatchDataBundle/);
  assert.match(scheduleSource, /withTroyMatchDataBundle/);
  assert.match(bsdSource, /bundle=1|params.set\("bundle", "1"\)|troyMatchDataBundleSearchParams/);
  assert.match(bsdSource, /TROY_DATA_PROXY_BUNDLE === "1"/);
  assert.match(bsdSource, /cache: "force-cache"/);
  assert.match(bsdSource, /next: \{ revalidate, tags: \["troy-match-data"\] \}/);
  assert.match(cacheSource, /TROY_IDLE_REVALIDATE_SECONDS = 90/);
  assert.match(cacheSource, /TROY_LIVE_REVALIDATE_SECONDS = 20/);
});
