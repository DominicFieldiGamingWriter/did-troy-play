import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  formatPlayerOddsPrice,
  parsePlayerOdds
} from "../lib/player-odds.ts";
import { getTroyTranslation } from "../lib/troy-language.ts";

const homeSource = readFileSync(new URL("../app/troy-play-page.tsx", import.meta.url), "utf8");

test("reads PropLine player odds from the stored markets object", () => {
  const parsed = parsePlayerOdds({
    match: "Bétis vs Alavés",
    markets: {
      to_be_booked: { price: 5.5, bookmaker_count: 1 },
      first_goalscorer: { price: 5.05, bookmaker_count: 6 },
      player_to_assist: { price: 4.35, bookmaker_count: 6 },
      anytime_goalscorer: { price: 2.3, bookmaker_count: 10 }
    },
    event_id: "1027569"
  });

  assert.deepEqual(parsed, {
    first_goalscorer: 5.05,
    anytime_goalscorer: 2.3,
    to_be_booked: 5.5,
    player_to_assist: 4.35
  });
  assert.equal(formatPlayerOddsPrice(parsed.first_goalscorer), "5.05");
  assert.equal(formatPlayerOddsPrice(parsed.anytime_goalscorer), "2.30");
  assert.equal(formatPlayerOddsPrice(parsed.to_be_booked), "5.50");
  assert.equal(formatPlayerOddsPrice(parsed.player_to_assist), "4.35");
});

test("keeps all four markets and uses N/A when odds are missing", () => {
  assert.deepEqual(parsePlayerOdds(null), {
    first_goalscorer: null,
    anytime_goalscorer: null,
    to_be_booked: null,
    player_to_assist: null
  });
  assert.deepEqual(parsePlayerOdds({ markets: { first_goalscorer: { price: null } } }), {
    first_goalscorer: null,
    anytime_goalscorer: null,
    to_be_booked: null,
    player_to_assist: null
  });
  assert.equal(formatPlayerOddsPrice(null), "N/A");
  assert.equal(formatPlayerOddsPrice(undefined), "N/A");
  assert.equal(formatPlayerOddsPrice(0), "N/A");
});

test("homepage player odds card copy and next-match market cleanup stay in place", () => {
  assert.equal(getTroyTranslation("en-uk", "nextMatchPlayerOdds"), "Next Match – Player Specials");
  assert.equal(getTroyTranslation("en-uk", "playerOddsFirstGoalscorer"), "First goalscorer");
  assert.equal(getTroyTranslation("en-uk", "playerOddsAnytimeGoalscorer"), "Anytime goalscorer");
  assert.equal(getTroyTranslation("en-uk", "playerOddsToBeBooked"), "To be booked");
  assert.equal(getTroyTranslation("en-uk", "playerOddsToAssist"), "To assist");
  assert.equal(getTroyTranslation("en-uk", "betOnTroyPlayerMarkets"), "Bet on Troy player markets →");
  assert.equal(getTroyTranslation("en-uk", "playerOddsUnavailable"), "N/A");

  assert.match(homeSource, /player_status\?\.player_odds/);
  assert.match(homeSource, /parsePlayerOdds/);
  assert.match(homeSource, /nextMatchPlayerOdds/);
  assert.match(homeSource, /playerOddsSubtitle/);
  assert.match(homeSource, /betOnTroyPlayerMarkets/);
  assert.match(homeSource, /playerOddsGrid/);
  assert.match(homeSource, /playerOddsFooter/);
  assert.doesNotMatch(homeSource, /playerSpecials|playerOddsKicker|Player Specials/);
  assert.doesNotMatch(homeSource, /aggregatedDecimalOdds|playerOddsFootnote|Aggregated decimal odds/);
  assert.doesNotMatch(homeSource, /marketAsianHandicap|marketDrawNoBet|hasAnyAsianHandicap|hasAnyDrawNoBet/);
  assert.doesNotMatch(homeSource, /Hidden automatically/);
});
