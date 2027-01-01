import { formatIrishDate, formatIrishUpdatedAt } from "./irish-time";
import {
  computeIrelandCareerTotals,
  isIrelandAppearanceConfirmed,
  isSeniorIrelandMatchRecord,
  nationsLeagueGroupTotals,
  TROY_IRELAND_BASELINE_UPDATED_AT,
  type IrelandCareerTotals
} from "./ireland-career";
import { croatiaSpotlightActive, CROATIA_FIRST_LEG_ID, CROATIA_SECOND_LEG_ID, IRELAND_RECAP_MATCHES, irelandResultPhrase } from "./ireland-copy";
import { irelandFaqItems, type IrelandFaqItem } from "./ireland-faq";
import { latestTimestamp } from "./sitemap-dates";
import { getTroyMatches, getTroySnapshot } from "./match-catalog";
import { readArchivedMatchUpdatedAt } from "./match-archive";
import { isIrelandSeniorTeam } from "./match-eligibility";
import { matchPagePath } from "./match-navigation";
import { scoreLabel, type MatchRecord } from "./match-record";
import {
  loadTroySchedule,
  selectHeroFixture,
  type ScheduleFixtureView
} from "./schedule";

export type IrelandMatchRow = {
  id: number;
  kickoff: string;
  dateLabel: string;
  name: string;
  resultLabel: string;
  competition: string;
  appearance: string;
  minutes: string;
  goals: string;
  assists: string;
  matchPath: string | null;
  awaitingDetails: boolean;
};

export type IrelandPagePayload = {
  fixtures: ScheduleFixtureView[];
  hero: ScheduleFixtureView | null;
  matches: IrelandMatchRow[];
  career: IrelandCareerTotals | null;
  nationsLeague: { goals: number; minutes: number; starts: number } | null;
  faq: IrelandFaqItem[];
  lastUpdatedAt: string | null;
  lastUpdatedLabel: string;
  error: string | null;
  croatiaSpotlight: boolean;
  firstLeg: ScheduleFixtureView | IrelandMatchRow | null;
  secondLeg: ScheduleFixtureView | IrelandMatchRow | null;
  recapLinks: Array<{ id: number; label: string; resultPhrase: string; href: string | null }>;
};

let lastSuccessfulIrelandPayload: IrelandPagePayload | null = null;

function appearanceLabel(record: MatchRecord): string {
  if (!isIrelandAppearanceConfirmed(record)) return "Awaiting confirmation";
  if (!record.played) {
    if (record.statusType === "unused_substitute") return "Unused substitute";
    if (record.statusType === "not_selected") return "Not in the squad";
    if (record.statusType === "injured") return "Injured";
    if (record.statusType === "suspended") return "Suspended";
    return record.appearanceSummary || "Did not play";
  }
  return record.appearanceSummary || (record.started ? "Started" : "Came off the bench");
}

function matchResultName(record: MatchRecord): string {
  const score = scoreLabel(record);
  return score ? `${record.home} ${score} ${record.away}` : `${record.home} vs ${record.away}`;
}

function toMatchRow(record: MatchRecord): IrelandMatchRow {
  return {
    id: record.id,
    kickoff: record.kickoff,
    dateLabel: formatIrishDate(record.kickoff) || record.kickoff.slice(0, 10),
    name: `${record.home} vs ${record.away}`,
    resultLabel: matchResultName(record),
    competition: record.competition || "Republic of Ireland",
    appearance: appearanceLabel(record),
    minutes: !isIrelandAppearanceConfirmed(record) || record.minutes === null || record.minutes === undefined
      ? "—"
      : String(record.minutes),
    goals: !isIrelandAppearanceConfirmed(record) ? "—" : String(record.goals),
    assists: !isIrelandAppearanceConfirmed(record) ? "—" : String(record.assists),
    matchPath: matchPagePath(record.slug),
    awaitingDetails: false
  };
}

function seniorIrelandUpcoming(fixtures: ScheduleFixtureView[]): ScheduleFixtureView[] {
  return fixtures.filter((fixture) => {
    if (/northern ireland/i.test(`${fixture.home} ${fixture.away}`)) return false;
    return isIrelandSeniorTeam(fixture.home) ||
      isIrelandSeniorTeam(fixture.away) ||
      /spain\/france/i.test(`${fixture.home} ${fixture.away}`);
  });
}

export async function loadTroyIrelandPage(): Promise<IrelandPagePayload> {
  try {
    const [schedule, matches, snapshot, archiveUpdatedAt] = await Promise.all([
      loadTroySchedule(),
      getTroyMatches(),
      getTroySnapshot(),
      readArchivedMatchUpdatedAt()
    ]);

    if (!snapshot && schedule.error && matches.length === 0) {
      if (lastSuccessfulIrelandPayload) return lastSuccessfulIrelandPayload;
      return unavailablePayload();
    }

    const irelandMatches = matches
      .filter((record) => isSeniorIrelandMatchRecord(record))
      .sort((a, b) => Date.parse(b.kickoff) - Date.parse(a.kickoff));
    const publishedIds = new Set(irelandMatches.map((record) => record.id));
    const upcoming = seniorIrelandUpcoming(schedule.irelandFixtures)
      .filter((fixture) => !publishedIds.has(fixture.id));

    const matchRows = irelandMatches.map(toMatchRow);
    const career = computeIrelandCareerTotals(irelandMatches);
    const nationsLeague = nationsLeagueGroupTotals(irelandMatches);
    const hero = selectHeroFixture(upcoming);
    const secondLegMatch = irelandMatches.find((record) => record.id === CROATIA_SECOND_LEG_ID) ?? null;
    const croatiaSpotlight = croatiaSpotlightActive({ secondLegFinished: Boolean(secondLegMatch) });
    const firstLeg = upcoming.find((fixture) => fixture.id === CROATIA_FIRST_LEG_ID) ??
      matchRows.find((row) => row.id === CROATIA_FIRST_LEG_ID) ?? null;
    const secondLeg = upcoming.find((fixture) => fixture.id === CROATIA_SECOND_LEG_ID) ??
      matchRows.find((row) => row.id === CROATIA_SECOND_LEG_ID) ?? null;

    const lastUpdated = latestTimestamp(
      snapshot?.last_full_refresh_at,
      snapshot?.updated_at,
      TROY_IRELAND_BASELINE_UPDATED_AT,
      ...irelandMatches.map((record) => archiveUpdatedAt.get(record.id))
    );
    const lastUpdatedAt = lastUpdated ? lastUpdated.toISOString() : null;
    const payload: IrelandPagePayload = {
      fixtures: upcoming,
      hero,
      matches: matchRows,
      career,
      nationsLeague,
      faq: irelandFaqItems({
        caps: career.caps,
        goals: career.goals,
        nextFixture: hero,
        unavailable: false
      }),
      lastUpdatedAt,
      lastUpdatedLabel: formatIrishUpdatedAt(lastUpdatedAt),
      error: schedule.error && upcoming.length === 0 && matchRows.length === 0 ? schedule.error : null,
      croatiaSpotlight,
      firstLeg,
      secondLeg,
      recapLinks: IRELAND_RECAP_MATCHES.map((item) => {
        const match = irelandMatches.find((record) => record.id === item.id);
        return {
          id: item.id,
          label: item.label,
          resultPhrase: match ? irelandResultPhrase(match) : item.label,
          href: match ? matchPagePath(match.slug) : null
        };
      })
    };
    lastSuccessfulIrelandPayload = payload;
    return payload;
  } catch (error) {
    console.error("Troy Ireland page lookup failed:", error);
    if (lastSuccessfulIrelandPayload) return lastSuccessfulIrelandPayload;
    return unavailablePayload();
  }
}

function unavailablePayload(): IrelandPagePayload {
  return {
    fixtures: [],
    hero: null,
    matches: [],
    career: null,
    nationsLeague: null,
    faq: irelandFaqItems({ caps: null, goals: null, nextFixture: null, unavailable: true }),
    lastUpdatedAt: null,
    lastUpdatedLabel: "",
    error: "Ireland match data is temporarily unavailable. Please try again shortly.",
    croatiaSpotlight: croatiaSpotlightActive({ secondLegFinished: false }),
    firstLeg: null,
    secondLeg: null,
    recapLinks: IRELAND_RECAP_MATCHES.map((item) => ({ id: item.id, label: item.label, resultPhrase: item.label, href: null }))
  };
}
