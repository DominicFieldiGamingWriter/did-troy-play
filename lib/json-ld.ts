import { TROY_PLAYER_NAME, TROY_SITE_NAME, absoluteUrl, getTroySiteUrl } from "./seo.ts";
import { competitionName, leagueIdOf, scoreLabel, type MatchRecord } from "./match-record.ts";
import { overrideForFixture } from "./fixture-overrides.ts";

export function troyPersonJsonLd() {
  const siteUrl = getTroySiteUrl();
  return {
    "@context": "https://schema.org",
    "@type": "Person",
    name: TROY_PLAYER_NAME,
    jobTitle: "Footballer",
    nationality: "Ireland",
    birthDate: "2002-02-04",
    url: siteUrl,
    memberOf: [
      { "@type": "SportsTeam", name: "Real Betis", sport: "Football" },
      { "@type": "SportsTeam", name: "Republic of Ireland", sport: "Football" }
    ]
  };
}

export function troyWebsiteJsonLd() {
  const siteUrl = getTroySiteUrl();
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: TROY_SITE_NAME,
    url: siteUrl,
    inLanguage: "en-IE",
    description:
      "Did Troy Parrott play? Latest appearance, minutes, goals, assists and Ireland or Real Betis match stats."
  };
}

export function troyFaqJsonLd(items: Array<{ question: string; answer: string }>) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer }
    }))
  };
}

export type SportsEventSource = {
  home: string;
  away: string;
  kickoff: string | null | undefined;
  competition?: string | null;
  venue?: string | null;
  matchId?: number | null;
  url?: string | null;
  eventStatus?: string | null;
  description?: string | null;
};

type Stadium = { name: string; locality: string; country?: string };

const BETIS_VILLAMARIN: Stadium = { name: "Estadio Benito Villamarín", locality: "Seville", country: "ES" };
const BETIS_LA_CARTUJA: Stadium = { name: "Estadio La Cartuja", locality: "Seville", country: "ES" };
// Betis left the Villamarín after 23 May 2025 and has played home matches at La Cartuja since 2025-26.
// The club still lists La Cartuja as its home while the Villamarín rebuild continues; the planned return is 2029-30.
const BETIS_LA_CARTUJA_FROM_MS = Date.parse("2025-07-01T00:00:00.000Z");
const MATCH_VENUE_OVERRIDES: Record<number, Stadium> = {
  643209: { name: "Estadio Municipal de Santo Domingo", locality: "Alcorcón", country: "ES" }
};

const HOME_STADIUMS: Record<string, Stadium> = {
  "real betis": BETIS_VILLAMARIN,
  "deportivo alaves": { name: "Estadio de Mendizorroza", locality: "Vitoria-Gasteiz", country: "ES" },
  "cd castellon": { name: "Nou Castalia", locality: "Castellón", country: "ES" },
  espanyol: { name: "RCDE Stadium", locality: "Barcelona", country: "ES" },
  "deportivo de a coruna": { name: "Estadio Riazor", locality: "A Coruña", country: "ES" },
  arsenal: { name: "Emirates Stadium", locality: "London", country: "GB" },
  "real madrid": { name: "Santiago Bernabéu", locality: "Madrid", country: "ES" },
  "fc bayern munchen": { name: "Allianz Arena", locality: "Munich", country: "DE" },
  elche: { name: "Estadio Manuel Martínez Valero", locality: "Elche", country: "ES" },
  sevilla: { name: "Ramón Sánchez-Pizjuán", locality: "Seville", country: "ES" },
  "malaga cf": { name: "La Rosaleda", locality: "Málaga", country: "ES" },
  villarreal: { name: "Estadio de la Cerámica", locality: "Villarreal", country: "ES" },
  "fc barcelona": { name: "Spotify Camp Nou", locality: "Barcelona", country: "ES" },
  "levante ud": { name: "Estadio Ciudad de Valencia", locality: "Valencia", country: "ES" },
  armenia: { name: "Vazgen Sargsyan Republican Stadium", locality: "Yerevan", country: "AM" },
  "north macedonia": { name: "Toše Proeski Arena", locality: "Skopje", country: "MK" },
  "spain france": { name: "Venue to be confirmed", locality: "TBC" },
  valencia: { name: "Mestalla", locality: "Valencia", country: "ES" },
  "losc lille": { name: "Stade Pierre-Mauroy", locality: "Villeneuve-d'Ascq", country: "FR" },
  "celta vigo": { name: "Balaídos", locality: "Vigo", country: "ES" },
  "borussia dortmund": { name: "Signal Iduna Park", locality: "Dortmund", country: "DE" },
  "cda navalcarnero": { name: "Estadio Municipal de Santo Domingo", locality: "Alcorcón", country: "ES" },
  "sk slovan bratislava": { name: "Tehelné pole", locality: "Bratislava", country: "SK" },
  "athletic club": { name: "San Mamés", locality: "Bilbao", country: "ES" },
  "atletico madrid": { name: "Riyadh Air Metropolitano", locality: "Madrid", country: "ES" },
  "real sociedad": { name: "Reale Arena", locality: "San Sebastián", country: "ES" },
  "real racing club": { name: "Campos de Sport de El Sardinero", locality: "Santander", country: "ES" },
  "zamora cf": { name: "Estadio Ruta de la Plata", locality: "Zamora", country: "ES" },
  "cd extremadura": { name: "Estadio Francisco de la Hera", locality: "Almendralejo", country: "ES" },
  ireland: { name: "Aviva Stadium", locality: "Dublin", country: "IE" },
  "republic of ireland": { name: "Aviva Stadium", locality: "Dublin", country: "IE" },
  croatia: { name: "Stadion Poljud", locality: "Split", country: "HR" },
  kosovo: { name: "Fadil Vokrri Stadium", locality: "Pristina", country: "XK" },
  israel: { name: "Nagyerdei Stadion", locality: "Debrecen", country: "HU" },
  austria: { name: "Ernst-Happel-Stadion", locality: "Vienna", country: "AT" },
  "az alkmaar": { name: "AFAS Stadion", locality: "Alkmaar", country: "NL" },
  "psv eindhoven": { name: "Philips Stadion", locality: "Eindhoven", country: "NL" },
  "fc utrecht": { name: "Stadion Galgenwaard", locality: "Utrecht", country: "NL" },
  "ado den haag": { name: "Bingoal Stadion", locality: "The Hague", country: "NL" },
  como: { name: "Stadio Giuseppe Sinigaglia", locality: "Como", country: "IT" }
};

const CITY_COUNTRIES: Record<string, string> = {
  seville: "ES",
  sevilla: "ES",
  "vitoria-gasteiz": "ES",
  bilbao: "ES",
  madrid: "ES",
  "san sebastian": "ES",
  santander: "ES",
  zamora: "ES",
  almendralejo: "ES",
  dublin: "IE",
  split: "HR",
  pristina: "XK",
  debrecen: "HU",
  vienna: "AT",
  alkmaar: "NL",
  eindhoven: "NL",
  utrecht: "NL",
  "the hague": "NL",
  como: "IT",
  budapest: "HU",
  belgrade: "RS",
  castellon: "ES",
  barcelona: "ES",
  "a coruna": "ES",
  london: "GB",
  munich: "DE",
  elche: "ES",
  malaga: "ES",
  villarreal: "ES",
  valencia: "ES",
  yerevan: "AM",
  skopje: "MK",
  "villeneuve d ascq": "FR",
  vigo: "ES",
  dortmund: "DE",
  alcorcon: "ES",
  bratislava: "SK"
};

function normaliseTeamKey(name: string): string {
  return name.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
}

export function sportsEventStartDate(value: string | null | undefined): string | null {
  if (!value) return null;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString().replace(/\.\d{3}Z$/, "+00:00");
}

export function fixtureVenueName(fixture: any): string {
  const candidates = [
    fixture?.venue?.name,
    fixture?.venue_name,
    fixture?.stadium?.name,
    typeof fixture?.stadium === "string" ? fixture.stadium : null,
    typeof fixture?.venue === "string" ? fixture.venue : null
  ];
  const name = candidates.find((value) => typeof value === "string" && value.trim());
  if (typeof name === "string" && name.trim()) return name.trim();
  return overrideForFixture(fixture)?.venue ?? "";
}

function isVenueTbc(venue: string | null | undefined): boolean {
  return /^venue tbc$/i.test(String(venue ?? "").trim());
}

function parseVenue(venue: string): Stadium | null {
  const trimmed = venue.trim();
  if (!trimmed || isVenueTbc(trimmed)) return null;
  const parts = trimmed.split(",").map((part) => part.trim()).filter(Boolean);
  const name = parts[0] ?? trimmed;
  const locality = parts[1] ?? "";
  const country = CITY_COUNTRIES[normaliseTeamKey(locality)] ?? "";
  return { name, locality, country };
}

function betisHomeStadium(kickoff?: string | null): Stadium {
  const kickoffMs = kickoff ? Date.parse(kickoff) : NaN;
  if (Number.isFinite(kickoffMs) && kickoffMs < BETIS_LA_CARTUJA_FROM_MS) return BETIS_VILLAMARIN;
  return BETIS_LA_CARTUJA;
}

function placeJsonLd(place: Stadium) {
  return {
    "@type": "Place",
    name: place.name,
    address: {
      "@type": "PostalAddress",
      addressLocality: place.locality || place.name,
      ...(place.country ? { addressCountry: place.country } : {})
    }
  };
}

export function sportsEventLocation(home: string, venue?: string | null, kickoff?: string | null, matchId?: number | null) {
  const override = matchId ? MATCH_VENUE_OVERRIDES[matchId] : null;
  if (override) return placeJsonLd(override);

  const homeKey = normaliseTeamKey(home);
  if (homeKey === "real betis") return placeJsonLd(betisHomeStadium(kickoff));

  if (isVenueTbc(venue) || homeKey === "spain france") {
    return placeJsonLd({ name: "Venue to be confirmed", locality: "TBC" });
  }

  const parsed = venue ? parseVenue(venue) : null;
  const fallback = HOME_STADIUMS[homeKey] ?? null;
  const place = parsed?.locality && parsed.country
    ? parsed
    : fallback
      ? {
          name: parsed?.name || fallback.name,
          locality: parsed?.locality || fallback.locality,
          country: parsed?.country || fallback.country
        }
      : parsed?.name
        ? {
            name: parsed.name,
            locality: parsed.locality || parsed.name,
            country: parsed.country
          }
        : {
            name: `${home} home ground`,
            locality: home
          };
  if (!place?.name) return null;
  return placeJsonLd(place);
}

export function sportsEventOrganizer(competition: string, home: string, away: string) {
  const text = `${competition} ${home} ${away}`.toLowerCase();
  const irelandGame = /\b(ireland|republic of ireland)\b/.test(`${home} ${away}`.toLowerCase());
  if (/copa del rey|supercopa|spanish super cup/.test(text)) {
    return { "@type": "Organization", name: "RFEF", url: "https://rfef.es/" };
  }
  if (/la\s*liga|laliga/.test(text)) {
    return { "@type": "Organization", name: "LaLiga", url: "https://www.laliga.com/" };
  }
  if (/johan cruijff|knvb|eredivisie|dutch super cup/.test(text)) {
    return { "@type": "Organization", name: "KNVB", url: "https://www.knvb.nl/" };
  }
  if (irelandGame && /friendly/.test(text)) {
    return { "@type": "Organization", name: "FAI", url: "https://www.fai.ie/" };
  }
  if (/uefa|nations league|champions league|europa league|conference league|euro 20|world cup/.test(text) || irelandGame) {
    return { "@type": "Organization", name: "UEFA", url: "https://www.uefa.com/" };
  }
  if (irelandGame) {
    return { "@type": "Organization", name: "FAI", url: "https://www.fai.ie/" };
  }
  return { "@type": "Organization", name: "UEFA", url: "https://www.uefa.com/" };
}

function sportsEventDescription(source: SportsEventSource): string {
  if (source.description?.trim()) return source.description.trim();
  const competition = source.competition?.trim();
  return competition
    ? `${source.home} play ${source.away} in ${competition}.`
    : `${source.home} play ${source.away}.`;
}

export function troySportsEventJsonLd(record: MatchRecord, pageUrl: string, venue?: string | null) {
  const score = scoreLabel(record);
  return buildSportsEventJsonLd({
    home: record.home,
    away: record.away,
    kickoff: record.kickoff,
    competition: record.competition,
    venue,
    matchId: record.id,
    url: pageUrl,
    eventStatus: "https://schema.org/EventCompleted",
    description: `${TROY_PLAYER_NAME} ${record.played ? "played" : "did not play"} in ${record.home} vs ${record.away}${score ? ` (${score})` : ""}.`
  });
}

export function buildSportsEventJsonLd(source: SportsEventSource) {
  const startDate = sportsEventStartDate(source.kickoff);
  const location = sportsEventLocation(source.home, source.venue, source.kickoff, source.matchId);
  if (!source.home || !source.away || !startDate || !location) return null;
  const competition = source.competition?.trim() ?? "";
  return {
    "@context": "https://schema.org",
    "@type": "SportsEvent",
    name: `${source.home} vs ${source.away}`,
    startDate,
    eventStatus: source.eventStatus || "https://schema.org/EventScheduled",
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    sport: "Football",
    ...(source.url ? { url: source.url } : {}),
    location,
    organizer: sportsEventOrganizer(competition, source.home, source.away),
    homeTeam: { "@type": "SportsTeam", name: source.home },
    awayTeam: { "@type": "SportsTeam", name: source.away },
    competitor: [
      { "@type": "SportsTeam", name: source.home },
      { "@type": "SportsTeam", name: source.away }
    ],
    description: sportsEventDescription(source),
    ...(competition ? { superEvent: { "@type": "Event", name: competition } } : {})
  };
}

function fixtureCompetition(fixture: any): string {
  if (typeof fixture?.competition === "string" && fixture.competition.trim()) return fixture.competition.trim();
  const leagueId = leagueIdOf(fixture);
  if (leagueId === 3) return "La Liga";
  if (leagueId === 7) return "Champions League";
  if (leagueId === 41) return "Copa del Rey";
  if (leagueId === 64 || /nations league/i.test(competitionName(fixture))) return "UEFA Nations League";
  return competitionName(fixture);
}

export function sportsEventFromFixture(fixture: any, options: {
  url?: string | null;
  eventStatus?: string | null;
  description?: string | null;
} = {}) {
  const home = String(fixture?.home?.name ?? fixture?.home_team_name ?? fixture?.home ?? "").trim();
  const away = String(fixture?.away?.name ?? fixture?.away_team_name ?? fixture?.away ?? "").trim();
  const kickoff = fixture?.kickoff ?? fixture?.time?.kickoff_at ?? fixture?.kickoff_at ?? fixture?.date ?? null;
  const listedVenue = fixture?.venue && typeof fixture.venue === "string" ? fixture.venue : fixtureVenueName(fixture);
  const irelandFixture = /\b(ireland|republic of ireland)\b/i.test(`${home} ${away}`);
  return buildSportsEventJsonLd({
    home,
    away,
    kickoff: typeof kickoff === "string" ? kickoff : null,
    competition: fixtureCompetition(fixture),
    // Ireland pages render a missing venue as "Venue TBC".
    venue: listedVenue.trim() ? listedVenue : irelandFixture ? "Venue TBC" : listedVenue,
    matchId: Number(fixture?.id ?? fixture?.event_id) || null,
    url: options.url,
    eventStatus: options.eventStatus ?? (fixture?.postponed ? "https://schema.org/EventPostponed" : "https://schema.org/EventScheduled"),
    description: options.description
  });
}

export function venueForMatchId(snapshot: any, matchId: number): string {
  const fixtures = [
    snapshot?.last_fixture,
    snapshot?.live_fixture,
    ...(Array.isArray(snapshot?.next_fixtures) ? snapshot.next_fixtures : []),
    ...(Array.isArray(snapshot?.player_status?.completed_matches) ? snapshot.player_status.completed_matches : [])
  ];
  for (const fixture of fixtures) {
    const id = Number(fixture?.id ?? fixture?.event_id ?? fixture?.fixture_id);
    if (id === matchId) {
      const venue = fixtureVenueName(fixture);
      if (venue) return venue;
    }
  }
  return "";
}

export function troyBreadcrumbJsonLd(
  items: Array<{ name: string; path: string }>
) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path)
    }))
  };
}

export function jsonLdScript(data: unknown) {
  return JSON.stringify(data);
}

export function matchPageUrl(slug: string) {
  return absoluteUrl(`/matches/${slug}`);
}
