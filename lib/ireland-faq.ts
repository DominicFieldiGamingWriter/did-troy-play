const CROATIA_FIRST_LEG_ID = 655486;
const CROATIA_SECOND_LEG_ID = 655499;

const IRISH_ZONE = "Europe/Dublin";

function parseDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function irishTimeZoneAbbrev(value: string): "GMT" | "IST" {
  const parsed = parseDate(value);
  if (!parsed) return "GMT";
  const hour = Number(new Intl.DateTimeFormat("en-GB", {
    timeZone: IRISH_ZONE,
    hour: "2-digit",
    hour12: false
  }).format(parsed));
  const utcHour = parsed.getUTCHours();
  return hour === (utcHour + 1) % 24 ? "IST" : "GMT";
}

function formatIrishLongDate(value: string): string {
  const parsed = parseDate(value);
  if (!parsed) return "";
  const parts = new Intl.DateTimeFormat("en-IE", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: IRISH_ZONE
  }).formatToParts(parsed);
  const weekday = parts.find((part) => part.type === "weekday")?.value ?? "";
  const day = parts.find((part) => part.type === "day")?.value ?? "";
  const month = parts.find((part) => part.type === "month")?.value ?? "";
  const year = parts.find((part) => part.type === "year")?.value ?? "";
  return `${weekday}, ${day} ${month} ${year}`;
}

function formatIrishClock(value: string): string {
  const parsed = parseDate(value);
  if (!parsed) return "";
  return new Intl.DateTimeFormat("en-IE", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: IRISH_ZONE
  }).format(parsed);
}

type ScheduleFixtureView = {
  id: number;
  home: string;
  away: string;
  kickoff: string | null;
  kickoffConfirmed: boolean;
  live: boolean;
};

export type IrelandFaqItem = { question: string; answer: string };

export function nextIrelandFixtureFaq(fixture: ScheduleFixtureView | null): string {
  if (!fixture) return "No upcoming Ireland fixture has been added yet. Check back soon.";
  if (fixture.live) return `Ireland are playing now: ${fixture.home} vs ${fixture.away}.`;
  const date = fixture.kickoff ? formatIrishLongDate(fixture.kickoff) : "Date TBC";
  if (!fixture.kickoffConfirmed || !fixture.kickoff) {
    return `Ireland's next senior international is ${fixture.home} vs ${fixture.away} on ${date}. Kick-off TBC.`;
  }
  const time = `${formatIrishClock(fixture.kickoff)} Irish time (${irishTimeZoneAbbrev(fixture.kickoff)})`;
  let answer = `Ireland's next senior international is ${fixture.home} vs ${fixture.away} on ${date}, at ${time}.`;
  if (fixture.id === CROATIA_FIRST_LEG_ID) {
    answer += " It is the first leg of the UEFA Nations League play-off.";
  } else if (fixture.id === CROATIA_SECOND_LEG_ID) {
    answer += " It is the second leg of the UEFA Nations League play-off.";
  }
  return answer;
}

export function irelandFaqItems(options: {
  caps: number | null;
  goals: number | null;
  nextFixture: ScheduleFixtureView | null;
  unavailable: boolean;
}): IrelandFaqItem[] {
  const careerAnswer = options.unavailable || options.caps === null || options.goals === null
    ? "Troy Parrott's latest Republic of Ireland caps and goals are temporarily unavailable. Please try again shortly."
    : `Troy Parrott has ${options.caps} senior caps and ${options.goals} senior goals for the Republic of Ireland. These totals include competitive internationals and senior friendlies, but not youth or under-21 matches.`;

  return [
    {
      question: "How many caps and goals does Troy Parrott have for Ireland?",
      answer: careerAnswer
    },
    {
      question: "When did Troy Parrott make his debut for Ireland?",
      answer:
        "Troy Parrott made his senior Republic of Ireland debut on 14 November 2019, aged 17. He started Ireland's 3–1 friendly win over New Zealand at the Aviva Stadium in Dublin and assisted Sean Maguire's goal."
    },
    {
      question: "When did Troy Parrott score his first goals for Ireland?",
      answer:
        "Troy Parrott scored his first senior international goals on 3 June 2021. He scored twice away to Andorra as Ireland came from behind to win the friendly 4–1."
    },
    {
      question: "When do Ireland play next?",
      answer: nextIrelandFixtureFaq(options.nextFixture)
    },
    {
      question: "Where can I watch Troy Parrott play for Ireland?",
      answer:
        "RTÉ is the free-to-air home of the Republic of Ireland men's team in the 2026/27 UEFA Nations League, with coverage on RTÉ2 and RTÉ Player. UEFA also lists Virgin Media Ireland among its Irish broadcasters for the competition. Check RTÉ's listings in the week of each match."
    },
    {
      question: "Where can I see if Troy Parrott played for Ireland?",
      answer:
        "The Ireland match table on this page shows whether Troy played, his minutes, goals and assists after each senior international. When a match page is available, selecting the match opens its full details."
    }
  ];
}
