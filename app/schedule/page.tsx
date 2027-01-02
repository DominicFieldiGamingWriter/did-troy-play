import type { Metadata } from "next";
import Link from "next/link";
import InnerPage from "../inner-page";
import styles from "../seo-pages.module.css";
import ScheduleLive, { ScheduleFilterPills, ScheduleFixtureRow } from "./schedule-live";
import { loadTroySchedule, type ScheduleFixtureView } from "../../lib/schedule";
import { getTroyMatches } from "../../lib/match-catalog";
import { recentBetisMatches } from "../../lib/recent-betis-matches";
import { formatIrishDate } from "../../lib/irish-time";
import { scoreLabel } from "../../lib/match-record";
import { matchPagePath } from "../../lib/match-navigation";
import { TROY_SCHEDULE_FAQ } from "../../lib/schedule-faq";
import {
  CHAMPIONS_LEAGUE_NOTE_EXPIRES_AT,
  COPA_DEL_REY_NOTE_EXPIRES_AT,
  comingUpCopy,
  januarySpotlightActive
} from "../../lib/schedule-copy";
import { sportsEventFromFixture, troyBreadcrumbJsonLd, troyFaqJsonLd } from "../../lib/json-ld";
import { troyPageMetadata } from "../../lib/page-metadata";
import { TROY_SCHEDULE_OG_IMAGE, absoluteUrl } from "../../lib/seo";

export const revalidate = 20;
export const maxDuration = 60;

const TITLE = "Troy Parrott Next Match & Schedule | Did Troy Play?";
const DESCRIPTION =
  "See when Troy Parrott plays next for Real Betis and Ireland, with kick-off times in Irish time and where to watch live in the Republic of Ireland.";

const scheduleMetadata = troyPageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/schedule"
});

export const metadata: Metadata = {
  ...scheduleMetadata,
  title: { absolute: TITLE },
  robots: { index: true, follow: true },
  alternates: { canonical: "https://didtroyplay.com/schedule" },
  openGraph: {
    ...scheduleMetadata.openGraph,
    locale: "en_IE",
    url: "https://didtroyplay.com/schedule",
    images: [{
      url: absoluteUrl(TROY_SCHEDULE_OG_IMAGE.url),
      width: TROY_SCHEDULE_OG_IMAGE.width,
      height: TROY_SCHEDULE_OG_IMAGE.height,
      alt: TROY_SCHEDULE_OG_IMAGE.alt
    }]
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
    images: [absoluteUrl(TROY_SCHEDULE_OG_IMAGE.url)]
  }
};

function FixtureName({ fixture }: { fixture: ScheduleFixtureView }) {
  if (fixture.matchPath) return <Link href={fixture.matchPath}>{fixture.name}</Link>;
  return <>{fixture.name}</>;
}

function croatiaPlayoffActive(fixtures: ScheduleFixtureView[]): boolean {
  return fixtures.some((fixture) => /croatia/i.test(`${fixture.home} ${fixture.away}`));
}

export default async function SchedulePage() {
  const [schedule, matches] = await Promise.all([
    loadTroySchedule(),
    getTroyMatches()
  ]);
  const recentBetis = recentBetisMatches(matches);
  const faq = [...TROY_SCHEDULE_FAQ];
  const now = Date.now();
  const spotlightActive = januarySpotlightActive(schedule.fixtures, now);
  const comingUp = comingUpCopy(schedule.fixtures.filter((fixture) => !fixture.postponed));
  const ireland = schedule.irelandFixtures;
  const showCroatiaCopy = croatiaPlayoffActive(ireland);

  return (
    <InnerPage
      jsonLd={[
        troyBreadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Schedule", path: "/schedule" }
        ]),
        {
          ...troyFaqJsonLd(faq),
          "@id": "https://didtroyplay.com/schedule#faq"
        },
        ...schedule.fixtures
          .map((fixture) => sportsEventFromFixture(fixture, {
            url: fixture.matchPath ? `https://didtroyplay.com${fixture.matchPath}` : "https://didtroyplay.com/schedule"
          }))
          .filter((event) => event !== null)
      ]}
    >
      <ScheduleLive>
        <nav className={styles.breadcrumbs} aria-label="Breadcrumb">
          <Link href="/">Home</Link>
          <span aria-hidden="true">·</span>
          <span>Schedule</span>
        </nav>
        <h1 className={styles.pageTitle}>Troy Parrott Upcoming Fixtures & Where to Watch in Ireland</h1>

        {schedule.hero ? (
          <article className={styles.nextMatchHero}>
            <p className={styles.heroLabel}>{schedule.hero.live ? "Live now" : "Next Match"}</p>
            <h2 className={styles.heroTitle}><FixtureName fixture={schedule.hero} /></h2>
            <p className={styles.heroMeta}>
              {schedule.hero.kickoff ? (
                <time dateTime={schedule.hero.kickoff}>{schedule.hero.kickoffLabel}</time>
              ) : "Kick-off TBC"}
            </p>
            <p className={styles.heroMeta}>
              <span className={styles.compBadge}>{schedule.hero.competition}</span>
              {" · "}
              {schedule.hero.homeAway}
              {schedule.hero.statusLabel ? ` · ${schedule.hero.statusLabel}` : ""}
            </p>
            <p className={styles.lead}>
              <Link href="/">Check Troy&apos;s line-up and live match status</Link>
            </p>
          </article>
        ) : null}

        <p className={styles.lead}>
          Wondering when Troy Parrott plays next? This page lists all upcoming Troy Parrott Real Betis fixtures alongside his Republic of Ireland matches, with every kick-off shown in Irish time. Below you&apos;ll also find where to watch Troy Parrott in Ireland across La Liga, the UEFA Champions League, the Copa del Rey and international matches.
        </p>

        <h2 className={styles.sectionTitle}>Troy Parrott&apos;s upcoming fixtures</h2>
        <p className={styles.proseNote}>
          All times are Irish time (GMT in winter, IST in summer). Mainland Spain is one hour ahead of Ireland throughout the year.
        </p>
        <ScheduleFilterPills />

        {schedule.error ? (
          <p className={styles.empty}>{schedule.error}</p>
        ) : schedule.empty ? (
          <p className={styles.empty}>
            No upcoming fixture found. Check back soon.{" "}
            <Link href="/matches">See completed matches</Link>
          </p>
        ) : (
          <div className={styles.scheduleTableWrap}>
            <table className={styles.scheduleTable}>
              <thead>
                <tr>
                  <th>Date and Irish time</th>
                  <th>Match</th>
                  <th>Competition</th>
                  <th>Home/Away</th>
                </tr>
              </thead>
              <tbody>
                {schedule.fixtures.map((fixture) => (
                  <ScheduleFixtureRow key={fixture.id} teamType={fixture.teamType}>
                    <td data-label="Date and Irish time">
                      {fixture.kickoff ? <time dateTime={fixture.kickoff}>{fixture.kickoffLabel}</time> : "Kick-off TBC"}
                      {fixture.statusLabel ? <span className={styles.statusPill}>{fixture.statusLabel}</span> : null}
                    </td>
                    <td data-label="Match"><FixtureName fixture={fixture} /></td>
                    <td data-label="Competition"><span className={styles.compBadge}>{fixture.competition}</span></td>
                    <td data-label="Home/Away">{fixture.homeAway}</td>
                  </ScheduleFixtureRow>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {schedule.lastUpdatedAt ? (
          <p className={styles.updatedLine}>
            Last updated: <time dateTime={schedule.lastUpdatedAt}>{schedule.lastUpdatedLabel}</time>
          </p>
        ) : null}
        <p className={styles.proseNote}>
          For completed games, see <Link href="/matches">Troy Parrott&apos;s match history</Link>.
        </p>

        <h2 className={styles.sectionTitle}>
          {spotlightActive ? "Real Betis's big January run" : "Coming up for Troy"}
        </h2>
        {spotlightActive ? (
          <div className={styles.prose}>
            <p>
              Real Betis start 2027 at home to <strong>Deportivo Alavés</strong> on Monday, 4 January, then visit <strong>CD Castellón</strong> in the Copa del Rey Round of 16 on Thursday, 7 January. The Champions League brings <strong>Arsenal</strong> to La Cartuja on Wednesday, 20 January and sends Betis to <strong>Bayern Munich</strong> on Wednesday, 27 January. In between, Betis travel to <strong>Real Madrid</strong> on the weekend of 24 January. The run then continues into early February with <strong>El Gran Derbi</strong> at home to <strong>Sevilla</strong>.
            </p>
            <p>
              If Betis go through against Castellón, they will also have a Copa del Rey quarter-final in the week beginning 11 January 2027.
            </p>
          </div>
        ) : comingUp ? (
          <p className={styles.proseNote}>{comingUp}</p>
        ) : null}

        <h2 className={styles.sectionTitle}>Where to watch Troy Parrott in Ireland (2026/27)</h2>
        <div className={styles.prose}>
          <p>
            This guide is for viewers in the <strong>Republic of Ireland</strong>. TV rights differ in the UK and Northern Ireland. Check your broadcaster&apos;s listings on match day for the channel showing each game.
          </p>
        </div>
        <div className={styles.scheduleTableWrap}>
          <table className={styles.scheduleTable}>
            <thead>
              <tr>
                <th>Competition</th>
                <th>Free-to-air in Ireland</th>
                <th>Paid TV and streaming in Ireland</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td data-label="Competition">La Liga</td>
                <td data-label="Free-to-air in Ireland">No free-to-air broadcaster verified</td>
                <td data-label="Paid TV and streaming in Ireland">Premier Sports (Premier Sports 1, Premier Sports 2, LaLigaTV); Disney+ for the Saturday night match</td>
              </tr>
              <tr>
                <td data-label="Competition">UEFA Champions League</td>
                <td data-label="Free-to-air in Ireland">Selected matches on RTÉ2 / RTÉ Player and Virgin Media Two / Virgin Media Play</td>
                <td data-label="Paid TV and streaming in Ireland">Premier Sports; additional matches on TNT Sports</td>
              </tr>
              <tr>
                <td data-label="Competition">Copa del Rey</td>
                <td data-label="Free-to-air in Ireland">No free-to-air broadcaster verified</td>
                <td data-label="Paid TV and streaming in Ireland">Premier Sports</td>
              </tr>
              <tr>
                <td data-label="Competition">Republic of Ireland (UEFA Nations League)</td>
                <td data-label="Free-to-air in Ireland">RTÉ; UEFA also lists Virgin Media Ireland</td>
                <td data-label="Paid TV and streaming in Ireland">Not needed for RTÉ&apos;s free coverage</td>
              </tr>
            </tbody>
          </table>
        </div>

        <h3 className={styles.subTitle}>La Liga</h3>
        <div className={styles.prose}>
          <p>
            <strong>Premier Sports</strong> is the main home of La Liga in Ireland for 2026/27, with more than 340 live matches per season across Premier Sports 1, Premier Sports 2 and its dedicated LaLigaTV channel. In Ireland, Premier Sports is available through Sky&apos;s Sports Extra pack, Virgin Media, Vodafone and NOW Sports Extra, which you can stream without a TV contract.
          </p>
          <p>
            <strong>Disney+</strong> shows one live La Liga match exclusively on Saturday nights, as part of the ESPN coverage included with a Disney+ subscription. Disney+ is only relevant to Troy&apos;s match when Real Betis are chosen for that Saturday night game.
          </p>
        </div>

        <h3 className={styles.subTitle}>UEFA Champions League</h3>
        <div className={styles.prose}>
          <p>
            <strong>Free-to-air:</strong> <strong>RTÉ</strong> shows selected Champions League matches live on <strong>RTÉ2</strong> and <strong>RTÉ Player</strong>. <strong>Virgin Media Television</strong> shows selected matches on <strong>Virgin Media Two</strong> and <strong>Virgin Media Play</strong>. These are weekly picks, so Real Betis are only free to watch when one of these broadcasters chooses their game.
          </p>
          <p>
            <strong>Paid coverage:</strong> <strong>Premier Sports</strong> and <strong>TNT Sports</strong> both carry live Champions League matches in Ireland. Both are available through paid packages on Sky, Virgin Media and NOW Sports Extra. On NOW, you need <strong>Sports Extra</strong>; the standard NOW Sports membership does not include the Champions League.
          </p>
          {now < Date.parse(CHAMPIONS_LEAGUE_NOTE_EXPIRES_AT) ? (
            <p>
              Both of Real Betis&apos;s final league-phase games, <strong>Real Betis vs Arsenal on Wednesday, 20 January 2027</strong> and <strong>Bayern Munich vs Real Betis on Wednesday, 27 January 2027</strong>, kick off at <strong>20:00 Irish time (GMT)</strong>. Check the broadcasters&apos; listings in the week of each match to see whether either game is free-to-air.
            </p>
          ) : null}
        </div>

        <h3 className={styles.subTitle}>Copa del Rey</h3>
        <div className={styles.prose}>
          <p>
            <strong>Premier Sports</strong> holds the Copa del Rey rights for Ireland for 2026/27, covering the competition from the Round of 32 through to the final. Watch through Sky, Virgin Media, Vodafone or NOW.
            {now < Date.parse(COPA_DEL_REY_NOTE_EXPIRES_AT) ? (
              <> The channel for an individual tie, such as <strong>CD Castellón vs Real Betis on Thursday, 7 January 2027 at 18:00 Irish time (GMT)</strong>, is listed in the Premier Sports schedule.</>
            ) : null}
          </p>
        </div>

        <h3 className={styles.subTitle}>Republic of Ireland internationals</h3>
        <div className={styles.prose}>
          <p>
            <strong>RTÉ</strong> is the free-to-air home of the Republic of Ireland men&apos;s team in the 2026/27 UEFA Nations League. Ireland&apos;s autumn 2026 matches were shown live on <strong>RTÉ2</strong> and <strong>RTÉ Player</strong>. UEFA also lists <strong>Virgin Media Ireland</strong> among its Irish broadcasters for the competition.
          </p>
        </div>

        {ireland.length > 0 ? (
          <>
            <h2 className={styles.sectionTitle}>Republic of Ireland next fixtures</h2>
            {showCroatiaCopy ? (
              <p className={styles.proseNote}>
                Ireland face Croatia in a two-legged <strong>UEFA Nations League promotion/relegation play-off</strong> in March 2027, with a place in League A at stake.
              </p>
            ) : null}
            <div className={styles.scheduleTableWrap}>
              <table className={styles.scheduleTable}>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Match</th>
                    <th>Venue</th>
                    <th>Irish kick-off</th>
                  </tr>
                </thead>
                <tbody>
                  {ireland.map((fixture) => (
                    <tr key={`ireland-${fixture.id}`}>
                      <td data-label="Date">{fixture.kickoff ? <time dateTime={fixture.kickoff}>{fixture.kickoffLabel.split(" · ")[0]}</time> : "Date TBC"}</td>
                      <td data-label="Match"><FixtureName fixture={fixture} /></td>
                      <td data-label="Venue">{fixture.venue || "Venue TBC"}</td>
                      <td data-label="Irish kick-off">
                        {fixture.kickoffConfirmed && fixture.kickoff
                          ? fixture.kickoffLabel.replace(`${fixture.kickoffLabel.split(" · ")[0]} · `, "")
                          : "Kick-off TBC"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {showCroatiaCopy ? (
              <p className={styles.proseNote}>
                Ireland&apos;s clocks go forward on Sunday, 28 March 2027, between the two legs. Both matches kick off at 19:45 Irish time.
              </p>
            ) : null}
            <p className={styles.proseNote}>
              See how Ireland reached the play-off: Troy scored twice in <Link href="/matches/2026-11-17-ireland-vs-kosovo-212733">Ireland 3–0 Kosovo</Link> and twice more in <Link href="/matches/2026-10-01-ireland-vs-austria-212640">Ireland 2–2 Austria</Link>.
            </p>
          </>
        ) : null}

        <p className={styles.proseNote}>
          For all of Troy&apos;s international caps, goals and results, visit our <Link href="/ireland">Troy Parrott and the Republic of Ireland hub</Link>.
        </p>

        <h2 className={styles.sectionTitle}>Recent Real Betis matches</h2>
        {recentBetis.length === 0 ? (
          <p className={styles.empty}>No recent Real Betis matches with confirmed data are available yet.</p>
        ) : (
          <ul className={styles.recentList}>
            {recentBetis.map((match) => (
              <li key={match.id}>
                <Link href={matchPagePath(match.slug)}>
                  {match.home} {scoreLabel(match) || "vs"} {match.away}
                </Link>
                {" — "}
                {match.competition || "Real Betis"}
                {match.kickoff ? `, ${formatIrishDate(match.kickoff).replace(/^[A-Za-z]+, /, "")}` : ""}
              </li>
            ))}
          </ul>
        )}

        <h2 className={styles.sectionTitle}>More on Troy Parrott</h2>
        <p className={styles.proseNote}>
          Check the <Link href="/">Did Troy Play homepage</Link> for Troy&apos;s latest appearance and next line-up, browse <Link href="/matches">all Troy Parrott matches</Link>, see <Link href="/stats">Troy Parrott&apos;s season stats</Link>, or read the <Link href="/faq">Did Troy Play FAQ</Link>.
        </p>

        <h2 className={styles.sectionTitle} id="faq">Troy Parrott schedule FAQ</h2>
        {faq.map((item) => (
          <article className={styles.faqItem} key={item.question}>
            <h3 className={styles.subTitle}>{item.question}</h3>
            <p>{item.answer}</p>
          </article>
        ))}
      </ScheduleLive>
    </InnerPage>
  );
}
