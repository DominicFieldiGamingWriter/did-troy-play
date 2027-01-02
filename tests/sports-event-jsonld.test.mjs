import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  buildSportsEventJsonLd,
  sportsEventFromFixture,
  sportsEventLocation,
  sportsEventOrganizer,
  sportsEventStartDate,
  troySportsEventJsonLd,
  venueForMatchId
} from "../lib/json-ld.ts";

const matchPage = readFileSync(new URL("../app/matches/[slug]/page.tsx", import.meta.url), "utf8");
const homePage = readFileSync(new URL("../app/troy-play-page.tsx", import.meta.url), "utf8");
const schedulePage = readFileSync(new URL("../app/schedule/page.tsx", import.meta.url), "utf8");
const irelandPage = readFileSync(new URL("../app/ireland/page.tsx", import.meta.url), "utf8");

function assertSportsEvent(event) {
  assert.equal(event["@type"], "SportsEvent");
  assert.match(event.startDate, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/);
  assert.equal(event.location["@type"], "Place");
  assert.ok(event.location.name);
  assert.equal(event.location.address["@type"], "PostalAddress");
  assert.ok(event.location.address.addressLocality);
  if (event.location.name !== "Venue to be confirmed") {
    assert.ok(event.location.address.addressCountry);
  } else {
    assert.equal(event.location.address.addressCountry, undefined);
  }
  assert.equal(event.organizer["@type"], "Organization");
  assert.ok(event.organizer.name);
  assert.match(event.organizer.url, /^https:\/\//);
  assert.equal(typeof event.description, "string");
  assert.ok(event.description.endsWith("."));
  assert.equal(event.homeTeam["@type"], "SportsTeam");
  assert.equal(event.awayTeam["@type"], "SportsTeam");
  assert.match(event.eventStatus, /^https:\/\/schema\.org\/Event/);
  if (event.superEvent) assert.notEqual(event.superEvent["@type"], "SportsEvent");
}

test("SportsEvent start dates are full ISO date-times with an offset", () => {
  assert.equal(sportsEventStartDate("2026-08-02T16:00:00.000Z"), "2026-08-02T16:00:00+00:00");
  assert.equal(sportsEventStartDate("2027-01-04T20:00:00+00:00"), "2027-01-04T20:00:00+00:00");
  assert.equal(sportsEventStartDate("not-a-date"), null);
});

test("SportsEvent location uses fixture venue data and falls back to the home stadium", () => {
  assert.deepEqual(sportsEventLocation("Ireland", "Aviva Stadium, Dublin"), {
    "@type": "Place",
    name: "Aviva Stadium",
    address: { "@type": "PostalAddress", addressLocality: "Dublin", addressCountry: "IE" }
  });
  assert.deepEqual(sportsEventLocation("Real Betis", "Venue TBC", "2025-05-23T19:00:00Z"), {
    "@type": "Place",
    name: "Estadio Benito Villamarín",
    address: { "@type": "PostalAddress", addressLocality: "Seville", addressCountry: "ES" }
  });
  assert.deepEqual(sportsEventLocation("Real Betis", "Venue TBC", "2026-08-21T19:00:00Z"), {
    "@type": "Place",
    name: "Estadio La Cartuja",
    address: { "@type": "PostalAddress", addressLocality: "Seville", addressCountry: "ES" }
  });
  assert.deepEqual(sportsEventLocation("Real Betis", "Venue TBC", "2026-10-31T19:00:00Z"), {
    "@type": "Place",
    name: "Estadio La Cartuja",
    address: { "@type": "PostalAddress", addressLocality: "Seville", addressCountry: "ES" }
  });
  assert.deepEqual(sportsEventLocation("Real Betis", "Venue TBC", "2027-01-04T20:00:00Z"), {
    "@type": "Place",
    name: "Estadio La Cartuja",
    address: { "@type": "PostalAddress", addressLocality: "Seville", addressCountry: "ES" }
  });
  assert.deepEqual(sportsEventLocation("Real Betis", "", "2026-11-28T19:00:00Z", 213656), {
    "@type": "Place",
    name: "Estadio La Cartuja",
    address: { "@type": "PostalAddress", addressLocality: "Seville", addressCountry: "ES" }
  });
  assert.deepEqual(sportsEventLocation("Deportivo Alavés", ""), {
    "@type": "Place",
    name: "Estadio de Mendizorroza",
    address: { "@type": "PostalAddress", addressLocality: "Vitoria-Gasteiz", addressCountry: "ES" }
  });
});

test("SportsEvent organizers cover LaLiga, Copa del Rey, UEFA and Ireland", () => {
  assert.deepEqual(sportsEventOrganizer("La Liga", "Real Betis", "Deportivo Alavés"), {
    "@type": "Organization", name: "LaLiga", url: "https://www.laliga.com/"
  });
  assert.deepEqual(sportsEventOrganizer("Copa del Rey", "Zamora CF", "Real Betis"), {
    "@type": "Organization", name: "RFEF", url: "https://rfef.es/"
  });
  assert.deepEqual(sportsEventOrganizer("UEFA Nations League", "Ireland", "Kosovo"), {
    "@type": "Organization", name: "UEFA", url: "https://www.uefa.com/"
  });
  assert.deepEqual(sportsEventOrganizer("International Friendly", "Ireland", "New Zealand"), {
    "@type": "Organization", name: "FAI", url: "https://www.fai.ie/"
  });
});

test("completed match SportsEvent JSON-LD includes location, organizer and description", () => {
  const event = troySportsEventJsonLd({
    id: 215680,
    slug: "2026-12-21-athletic-club-vs-real-betis-215680",
    kickoff: "2026-12-21T20:00:00+00:00",
    home: "Athletic Club",
    away: "Real Betis",
    homeScore: 2,
    awayScore: 1,
    competition: "La Liga",
    trackedTeam: "Real Betis",
    opponent: "Athletic Club",
    played: true,
    started: true,
    minutes: 90,
    goals: 0,
    assists: 0,
    yellowCards: 0,
    redCards: 0,
    appearanceSummary: "Started · 90 mins",
    statusType: "started"
  }, "https://didtroyplay.com/matches/2026-12-21-athletic-club-vs-real-betis-215680");
  assertSportsEvent(event);
  assert.equal(event.eventStatus, "https://schema.org/EventCompleted");
  assert.equal(event.location.name, "San Mamés");
  assert.equal(event.organizer.name, "LaLiga");
  assert.equal(event.description, "Troy Parrott played in Athletic Club vs Real Betis (2–1).");
});

test("upcoming fixture SportsEvent JSON-LD stays scheduled and uses the listed venue", () => {
  const event = sportsEventFromFixture({
    home: "Real Betis",
    away: "Deportivo Alavés",
    kickoff: "2027-01-04T20:00:00.000Z",
    competition: "La Liga",
    venue: "Venue TBC"
  }, { url: "https://didtroyplay.com/" });
  assertSportsEvent(event);
  assert.equal(event.startDate, "2027-01-04T20:00:00+00:00");
  assert.equal(event.eventStatus, "https://schema.org/EventScheduled");
  assert.equal(event.location.name, "Estadio La Cartuja");
  assert.equal(event.location.address.addressLocality, "Seville");
  assert.equal(event.organizer.name, "LaLiga");
  assert.equal(event.description, "Real Betis play Deportivo Alavés in La Liga.");
});

test("homepage fixtures with only a league id still resolve LaLiga and the home stadium", () => {
  const event = sportsEventFromFixture({
    home: { name: "Real Betis" },
    away: { name: "Deportivo Alavés" },
    date: "2027-01-04T20:00:00.000Z",
    league_id: 3
  }, { url: "https://didtroyplay.com/" });
  assertSportsEvent(event);
  assert.equal(event.organizer.name, "LaLiga");
  assert.equal(event.location.name, "Estadio La Cartuja");
  assert.equal(event.description, "Real Betis play Deportivo Alavés in La Liga.");
});

test("a Spain/France placeholder uses a confirmed-venue fallback instead of a guessed country", () => {
  const event = sportsEventFromFixture({
    home: "Spain/France",
    away: "Ireland",
    kickoff: "2027-11-12T19:45:00.000Z",
    competition: "Republic of Ireland · UEFA Euro 2028 qualifying",
    venue: "Venue TBC"
  });
  assertSportsEvent(event);
  assert.equal(event.location.name, "Venue to be confirmed");
  assert.equal(event.location.address.addressCountry, undefined);
});

test("Ireland qualifier TBC venues stay unconfirmed in the markup", () => {
  for (const fixture of [
    { home: "Armenia", away: "Ireland", kickoff: "2027-09-23T16:00:00.000Z", venue: "Venue TBC" },
    { home: "North Macedonia", away: "Ireland", kickoff: "2027-10-03T18:45:00.000Z", venue: "Venue TBC" },
    { home: "Armenia", away: "Ireland", kickoff: "2027-09-23T16:00:00.000Z", venue: "" },
    { home: "North Macedonia", away: "Ireland", kickoff: "2027-10-03T18:45:00.000Z", venue: "", venue_name: "" }
  ]) {
    const event = sportsEventFromFixture({
      ...fixture,
      competition: "Republic of Ireland · UEFA Euro 2028 qualifying"
    });
    assertSportsEvent(event);
    assert.equal(event.location.name, "Venue to be confirmed");
    assert.equal(event.location.address.addressCountry, undefined);
  }
});

test("2026-27 Betis home matches use La Cartuja while the Villamarín stays closed", () => {
  for (const kickoff of [
    "2026-08-21T19:00:00Z",
    "2026-09-04T19:00:00Z",
    "2026-09-17T17:00:00Z",
    "2026-10-11T17:00:00Z",
    "2026-10-14T19:00:00Z",
    "2026-10-17T19:00:00Z",
    "2026-10-21T19:00:00Z",
    "2026-10-31T17:30:00Z"
  ]) {
    const location = sportsEventLocation("Real Betis", "", kickoff);
    assert.equal(location.name, "Estadio La Cartuja");
    assert.equal(location.address.addressLocality, "Seville");
    assert.equal(location.address.addressCountry, "ES");
  }
});

test("completed away pages use the listed home stadiums and Navalcarnero override", () => {
  const cases = [
    ["Valencia", "Mestalla", "Valencia", "ES", 213529],
    ["LOSC Lille", "Stade Pierre-Mauroy", "Villeneuve-d'Ascq", "FR", 601144],
    ["Celta Vigo", "Balaídos", "Vigo", "ES", 213612],
    ["Borussia Dortmund", "Signal Iduna Park", "Dortmund", "DE", 601070],
    ["CDA Navalcarnero", "Estadio Municipal de Santo Domingo", "Alcorcón", "ES", 643209],
    ["ŠK Slovan Bratislava", "Tehelné pole", "Bratislava", "SK", 601155]
  ];
  for (const [home, name, locality, country, id] of cases) {
    const location = sportsEventLocation(home, "", "2026-11-12T18:00:00Z", id);
    assert.equal(location.name, name);
    assert.equal(location.address.addressLocality, locality);
    assert.equal(location.address.addressCountry, country);
  }
  const unknown = sportsEventLocation("Unknown FC", "", "2026-11-12T18:00:00Z");
  assert.equal(unknown.address.addressCountry, undefined);
});

test("away fixtures fall back to the home team's stadium and country", () => {
  const event = sportsEventFromFixture({
    home: "FC Bayern München",
    away: "Real Betis",
    kickoff: "2027-01-27T20:00:00.000Z",
    competition: "Champions League",
    venue: ""
  });
  assertSportsEvent(event);
  assert.equal(event.location.name, "Allianz Arena");
  assert.equal(event.location.address.addressCountry, "DE");
  assert.equal(event.organizer.name, "UEFA");
});

test("a fixture marked Venue TBC stays unconfirmed unless Betis has a dated home venue", () => {
  const event = sportsEventFromFixture({
    home: "FC Bayern München",
    away: "Real Betis",
    kickoff: "2027-01-27T20:00:00.000Z",
    competition: "Champions League",
    venue: "Venue TBC"
  });
  assertSportsEvent(event);
  assert.equal(event.location.name, "Venue to be confirmed");
});

test("venue lookup reads snapshot fixture venue data", () => {
  assert.equal(venueForMatchId({
    next_fixtures: [{ id: 44, venue_name: "Aviva Stadium, Dublin" }]
  }, 44), "Aviva Stadium, Dublin");
});

test("match, homepage, schedule and Ireland pages emit SportsEvent JSON-LD", () => {
  assert.match(matchPage, /troySportsEventJsonLd/);
  assert.match(homePage, /sportsEventFromFixture/);
  assert.match(homePage, /application\/ld\+json/);
  assert.match(schedulePage, /sportsEventFromFixture/);
  assert.match(irelandPage, /sportsEventFromFixture/);
  assert.equal(buildSportsEventJsonLd({
    home: "Ireland",
    away: "Croatia",
    kickoff: "2027-03-26T18:45:00Z",
    competition: "UEFA Nations League",
    venue: "Aviva Stadium, Dublin"
  }).organizer.name, "UEFA");
});
