import { isIrelandSeniorTeam } from "./match-eligibility.ts";

export const CROATIA_FIRST_LEG_ID = 655486;
export const CROATIA_SECOND_LEG_ID = 655499;
export const CROATIA_SPOTLIGHT_EXPIRES_AT = "2027-04-01T00:00:00.000Z";

const IRISH_ZONE = "Europe/Dublin";

export const IRELAND_RECAP_MATCHES = [
  { id: 212588, label: "Kosovo 1–0 Ireland" },
  { id: 212616, label: "Israel 0–3 Ireland" },
  { id: 212640, label: "Ireland 2–2 Austria" },
  { id: 212668, label: "Ireland 1–1 Israel" },
  { id: 212708, label: "Austria 1–0 Ireland" },
  { id: 212733, label: "Ireland 3–0 Kosovo" }
] as const;

export type IrelandRecapSegment = {
  text: string;
  href: string | null;
};

export type IrelandRecapSource = {
  id: number;
  home?: string;
  away?: string;
  homeScore?: number | null;
  awayScore?: number | null;
  kickoff?: string;
  goals?: number;
  href?: string | null;
};

const IRELAND_RECAP_FALLBACKS: Record<number, Required<Omit<IrelandRecapSource, "href" | "id">>> = {
  212588: {
    home: "Kosovo",
    away: "Ireland",
    homeScore: 1,
    awayScore: 0,
    kickoff: "2026-09-24T18:45:00Z",
    goals: 0
  },
  212616: {
    home: "Israel",
    away: "Ireland",
    homeScore: 0,
    awayScore: 3,
    kickoff: "2026-09-27T18:45:00Z",
    goals: 1
  },
  212640: {
    home: "Ireland",
    away: "Austria",
    homeScore: 2,
    awayScore: 2,
    kickoff: "2026-10-01T18:45:00Z",
    goals: 2
  },
  212668: {
    home: "Ireland",
    away: "Israel",
    homeScore: 1,
    awayScore: 1,
    kickoff: "2026-10-04T18:45:00Z",
    goals: 1
  },
  212708: {
    home: "Austria",
    away: "Ireland",
    homeScore: 1,
    awayScore: 0,
    kickoff: "2026-11-14T19:45:00Z",
    goals: 0
  },
  212733: {
    home: "Ireland",
    away: "Kosovo",
    homeScore: 3,
    awayScore: 0,
    kickoff: "2026-11-17T19:45:00Z",
    goals: 2
  }
};

const IRELAND_RECAP_VENUE_NOTES: Record<number, string> = {
  212616: "in Debrecen, Hungary",
  212640: "at the Aviva Stadium",
  212668: "in a home fixture played at a neutral venue in Serbia"
};

export function irelandResultPhrase(record: {
  home: string;
  away: string;
  homeScore: number | null;
  awayScore: number | null;
}): string {
  const irelandHome = isIrelandSeniorTeam(record.home);
  const irelandAway = isIrelandSeniorTeam(record.away);
  const opponent = irelandHome ? record.away : irelandAway ? record.home : "";
  if (!opponent) return `${record.home} vs ${record.away}`;
  const irelandScore = irelandHome ? record.homeScore : record.awayScore;
  const opponentScore = irelandHome ? record.awayScore : record.homeScore;
  if (irelandScore === null || opponentScore === null) {
    return irelandHome ? `Ireland vs ${opponent}` : `${opponent} vs Ireland`;
  }
  const score = `${irelandScore}–${opponentScore}`;
  if (irelandScore > opponentScore) {
    return irelandHome
      ? `Ireland beat ${opponent} ${score}`
      : `Ireland won ${score} away to ${opponent}`;
  }
  if (irelandScore < opponentScore) {
    return `Ireland lost ${opponentScore}–${irelandScore} to ${opponent}`;
  }
  return `Ireland drew ${score} with ${opponent}`;
}

function parseKickoff(value: string | undefined): Date | null {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function irelandRecapDate(kickoff: string, withYear = false): string {
  const parsed = parseKickoff(kickoff);
  if (!parsed) return "";
  return new Intl.DateTimeFormat("en-IE", {
    day: "numeric",
    month: "long",
    ...(withYear ? { year: "numeric" as const } : {}),
    timeZone: IRISH_ZONE
  }).format(parsed);
}

function irishDayKey(kickoff: string): string {
  const parsed = parseKickoff(kickoff);
  if (!parsed) return "";
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: IRISH_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(parsed);
}

function daysBetweenKickoffs(earlier: string, later: string): number | null {
  const start = irishDayKey(earlier);
  const end = irishDayKey(later);
  if (!start || !end) return null;
  const startMs = Date.parse(`${start}T00:00:00Z`);
  const endMs = Date.parse(`${end}T00:00:00Z`);
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) return null;
  return Math.round((endMs - startMs) / 86_400_000);
}

function irelandOpponentName(record: { home: string; away: string }): string {
  if (isIrelandSeniorTeam(record.home)) return record.away;
  if (isIrelandSeniorTeam(record.away)) return record.home;
  return "";
}

function irelandScorePair(record: {
  home: string;
  away: string;
  homeScore: number | null;
  awayScore: number | null;
}): { ireland: number | null; opponent: number | null } {
  if (isIrelandSeniorTeam(record.home)) {
    return { ireland: record.homeScore, opponent: record.awayScore };
  }
  if (isIrelandSeniorTeam(record.away)) {
    return { ireland: record.awayScore, opponent: record.homeScore };
  }
  return { ireland: null, opponent: null };
}

function resolveRecapMatch(source: IrelandRecapSource | undefined, id: number): {
  id: number;
  home: string;
  away: string;
  homeScore: number | null;
  awayScore: number | null;
  kickoff: string;
  goals: number;
  href: string | null;
} {
  const fallback = IRELAND_RECAP_FALLBACKS[id];
  return {
    id,
    home: source?.home || fallback.home,
    away: source?.away || fallback.away,
    homeScore: source?.homeScore ?? fallback.homeScore,
    awayScore: source?.awayScore ?? fallback.awayScore,
    kickoff: source?.kickoff || fallback.kickoff,
    goals: source?.goals ?? fallback.goals,
    href: source?.href ?? null
  };
}

function textSegment(text: string): IrelandRecapSegment {
  return { text, href: null };
}

function linkSegment(text: string, href: string | null): IrelandRecapSegment {
  return { text, href };
}

function venueSuffix(id: number): string {
  const note = IRELAND_RECAP_VENUE_NOTES[id];
  return note ? ` ${note}` : "";
}

function followOnLead(previousKickoff: string, kickoff: string): string {
  const gap = daysBetweenKickoffs(previousKickoff, kickoff);
  if (gap === 1) return "The next day, ";
  if (gap === 3) return "Three days later, ";
  const date = irelandRecapDate(kickoff);
  return date ? `On ${date}, ` : "";
}

function irelandComebackClause(record: {
  home: string;
  away: string;
  homeScore: number | null;
  awayScore: number | null;
}, venueNote: string): string {
  const opponent = irelandOpponentName(record);
  const { ireland, opponent: opponentScore } = irelandScorePair(record);
  const venue = venueNote ? ` ${venueNote}` : "";
  if (!opponent || ireland === null || opponentScore === null) {
    return venueNote ? ` ${venueNote}` : "";
  }
  if (ireland === opponentScore) {
    return ` before ${opponent} fought back for a ${ireland}–${opponentScore} draw${venue}`;
  }
  if (ireland > opponentScore) {
    return ` before Ireland held on to win ${ireland}–${opponentScore}${venue}`;
  }
  return ` before ${opponent} fought back to win ${opponentScore}–${ireland}${venue}`;
}

export function irelandRecapPlainText(paragraphs: IrelandRecapSegment[][]): string[] {
  return paragraphs.map((paragraph) => paragraph.map((segment) => segment.text).join(""));
}

export function buildIrelandNationsLeagueRecap(
  sources: IrelandRecapSource[] = []
): IrelandRecapSegment[][] {
  const byId = new Map(sources.map((source) => [source.id, source]));
  const matches = IRELAND_RECAP_MATCHES.map((item) => resolveRecapMatch(byId.get(item.id), item.id));
  const [kosovoAway, israelAway, austriaHome, israelHome, austriaAway, kosovoHome] = matches;

  const israelAwayLead = followOnLead(kosovoAway.kickoff, israelAway.kickoff);
  const israelAwayOpener = israelAway.goals > 0 ? "Troy opened the scoring as " : "";
  const austriaDate = irelandRecapDate(austriaHome.kickoff);
  const austriaOpponent = irelandOpponentName(austriaHome) || "Austria";
  const austriaScores = irelandScorePair(austriaHome);
  const austriaDrawLabel = austriaScores.ireland !== null && austriaScores.opponent !== null
    ? `${austriaScores.ireland}–${austriaScores.opponent} draw`
    : "draw";
  const austriaScoring = austriaHome.goals >= 2
    ? "He then scored twice, including a penalty, to put Ireland 2–0 up at half-time"
    : austriaHome.goals === 1
      ? "He then scored"
      : "Ireland then played";
  const israelHomeDate = irelandRecapDate(israelHome.kickoff);
  const israelHomeLead = israelHome.goals > 0
    ? `Troy scored from the penalty spot again on ${israelHomeDate}, when `
    : `On ${israelHomeDate}, `;
  const austriaAwayPhrase = irelandResultPhrase(austriaAway).replace(/^Ireland /, "");
  const austriaAwayDate = irelandRecapDate(austriaAway.kickoff);
  const kosovoHomeDate = irelandRecapDate(kosovoHome.kickoff, true);
  const kosovoHomeScoring = kosovoHome.goals >= 2
    ? ", and Troy scored two penalties."
    : ".";

  return [
    [
      textSegment("The campaign began badly when "),
      linkSegment(irelandResultPhrase(kosovoAway), kosovoAway.href),
      textSegment(` on ${irelandRecapDate(kosovoAway.kickoff, true)}. ${israelAwayLead}${israelAwayOpener}`),
      linkSegment(irelandResultPhrase(israelAway), israelAway.href),
      textSegment(`${venueSuffix(israelAway.id)}. ${austriaScoring} against ${austriaOpponent}${austriaDate ? ` on ${austriaDate}` : ""}`),
      ...(austriaScores.ireland !== null && austriaScores.opponent === austriaScores.ireland
        ? [
            textSegment(", before "),
            textSegment(`${austriaOpponent} fought back for a `),
            linkSegment(austriaDrawLabel, austriaHome.href),
            textSegment(`${venueSuffix(austriaHome.id)}.`)
          ]
        : [textSegment(`${irelandComebackClause(austriaHome, IRELAND_RECAP_VENUE_NOTES[austriaHome.id] ?? "")}.`)])
    ],
    [
      textSegment(israelHomeLead),
      linkSegment(irelandResultPhrase(israelHome), israelHome.href),
      textSegment(`${venueSuffix(israelHome.id)}. Ireland then `),
      linkSegment(austriaAwayPhrase, austriaAway.href),
      textSegment(` on ${austriaAwayDate}, a result that ended their hopes of winning the group. Troy played the full 90 minutes in both matches.`)
    ],
    [
      textSegment(`In the final group game on ${kosovoHomeDate}, `),
      linkSegment(irelandResultPhrase(kosovoHome), kosovoHome.href),
      textSegment(`${kosovoHomeScoring} Jack Moylan added a third goal. The win secured second place.`)
    ]
  ];
}

export function croatiaSpotlightActive(options: {
  now?: number;
  secondLegFinished: boolean;
}): boolean {
  if (options.secondLegFinished) return false;
  return (options.now ?? Date.now()) < Date.parse(CROATIA_SPOTLIGHT_EXPIRES_AT);
}
