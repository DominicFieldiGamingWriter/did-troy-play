import type { Metadata } from "next";
import Link from "next/link";
import InnerPage from "../inner-page";
import styles from "../seo-pages.module.css";
import IrelandLive from "./ireland-live";
import { loadTroyIrelandPage, type IrelandMatchRow } from "../../lib/ireland";
import { CROATIA_FIRST_LEG_ID, CROATIA_SECOND_LEG_ID } from "../../lib/ireland-copy";
import { formatIrishClock, formatIrishLongDate, irishTimeZoneAbbrev } from "../../lib/irish-time";
import { troyBreadcrumbJsonLd, troyFaqJsonLd, troyPersonJsonLd } from "../../lib/json-ld";
import { troyPageMetadata } from "../../lib/page-metadata";
import type { ScheduleFixtureView } from "../../lib/schedule";

export const revalidate = 20;
export const maxDuration = 60;

const TITLE = "Troy Parrott Ireland: Caps & Goals | Did Troy Play?";
const DESCRIPTION =
  "Troy Parrott's Republic of Ireland caps, goals and results, with upcoming Ireland fixtures in Irish time and where to watch senior internationals.";

const irelandMetadata = troyPageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/ireland"
});

export const metadata: Metadata = {
  ...irelandMetadata,
  title: { absolute: TITLE },
  robots: { index: true, follow: true },
  alternates: { canonical: "https://didtroyplay.com/ireland" },
  openGraph: {
    ...irelandMetadata.openGraph,
    locale: "en_IE",
    url: "https://didtroyplay.com/ireland"
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
    images: irelandMetadata.twitter?.images
  }
};

function FixtureName({ fixture }: { fixture: ScheduleFixtureView }) {
  if (fixture.matchPath) return <Link href={fixture.matchPath}>{fixture.name}</Link>;
  return <>{fixture.name}</>;
}

function MatchName({ row }: { row: IrelandMatchRow }) {
  if (row.matchPath) return <Link href={row.matchPath}>{row.resultLabel}</Link>;
  return <>{row.resultLabel}</>;
}

function RecapLink({ href, label }: { href: string | null; label: string }) {
  if (href) return <Link href={href}>{label}</Link>;
  return <>{label}</>;
}

function venueLabel(venue: string): string {
  return venue.trim() ? venue : "Venue TBC";
}

function isFixtureView(value: ScheduleFixtureView | IrelandMatchRow | null): value is ScheduleFixtureView {
  return Boolean(value && "kickoffLabel" in value);
}

function spotlightKickoffSentence(fixture: ScheduleFixtureView | IrelandMatchRow | null, leg: "first" | "second"): string | null {
  if (!fixture) return null;
  if (isFixtureView(fixture)) {
    if (!fixture.kickoff) return null;
    const date = formatIrishLongDate(fixture.kickoff);
    const venue = venueLabel(fixture.venue);
    if (!fixture.kickoffConfirmed) {
      return leg === "first"
        ? `The first leg is on ${date}. Kick-off TBC. The venue is ${venue}.`
        : `The second leg is on ${date}. Kick-off TBC. The venue is ${venue}.`;
    }
    const zone = irishTimeZoneAbbrev(fixture.kickoff);
    const clock = formatIrishClock(fixture.kickoff);
    if (leg === "first") {
      return `The first leg is on ${date} at ${clock} Irish time (${zone}) at the ${venue}.`;
    }
    return `The second leg is on ${date} at ${clock} Irish time (${zone}) at ${venue}${zone === "IST" ? " (20:45 Croatian time)" : ""}.`;
  }
  return null;
}

export default async function IrelandPage() {
  const ireland = await loadTroyIrelandPage();
  const faq = ireland.faq;
  const career = ireland.career;
  const comingUp = ireland.fixtures.filter((fixture) => !fixture.postponed).slice(0, 3);
  const firstLegSentence = spotlightKickoffSentence(ireland.firstLeg, "first");
  const secondLegSentence = spotlightKickoffSentence(ireland.secondLeg, "second");

  return (
    <InnerPage
      jsonLd={[
        troyBreadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Ireland", path: "/ireland" }
        ]),
        {
          ...troyFaqJsonLd(faq),
          "@id": "https://didtroyplay.com/ireland#faq"
        },
        {
          "@context": "https://schema.org",
          "@type": "ProfilePage",
          "@id": "https://didtroyplay.com/ireland#page",
          url: "https://didtroyplay.com/ireland",
          name: "Troy Parrott: Republic of Ireland career, stats & next fixtures",
          inLanguage: "en-IE",
          mainEntity: (({ ["@context"]: _context, ...person }) => person)(troyPersonJsonLd())
        }
      ]}
    >
      <IrelandLive>
        <nav className={styles.breadcrumbs} aria-label="Breadcrumb">
          <Link href="/">Home</Link>
          <span aria-hidden="true">·</span>
          <span>Ireland</span>
        </nav>
        <h1 className={styles.pageTitle}>Troy Parrott: Republic of Ireland career, stats & next fixtures</h1>

        {ireland.hero ? (
          <article className={styles.nextMatchHero}>
            <p className={styles.heroLabel}>{ireland.hero.live ? "Live now" : "Next Ireland Match"}</p>
            <h2 className={styles.heroTitle}><FixtureName fixture={ireland.hero} /></h2>
            <p className={styles.heroMeta}>
              {ireland.hero.kickoff ? (
                <time dateTime={ireland.hero.kickoff}>{ireland.hero.kickoffLabel}</time>
              ) : "Kick-off TBC"}
            </p>
            <p className={styles.heroMeta}>
              <span className={styles.compBadge}>{ireland.hero.competition}</span>
              {" · "}
              {ireland.hero.homeAway}
              {" · "}
              {venueLabel(ireland.hero.venue)}
              {ireland.hero.statusLabel ? ` · ${ireland.hero.statusLabel}` : ""}
            </p>
            <p className={styles.lead}>
              <Link href="/">Check Troy&apos;s line-up and live match status</Link>
            </p>
          </article>
        ) : null}

        {ireland.error ? <p className={styles.empty}>{ireland.error}</p> : null}

        {career ? (
          <p className={styles.lead}>
            Troy Parrott has won <strong>{career.caps} senior caps</strong> for the Republic of Ireland and scored <strong>{career.goals} international goals</strong>. This page brings together Troy Parrott&apos;s Ireland goals and caps, as well as his international match history and Ireland&apos;s next fixtures, with every kick-off shown in Irish time.
          </p>
        ) : null}

        {ireland.croatiaSpotlight ? (
          <p className={styles.lead}>
            Ireland&apos;s next test is the <strong>Ireland vs Croatia Nations League play-off</strong> in March 2027. Ireland host the first leg at the Aviva Stadium, and the second leg is in Split.
          </p>
        ) : comingUp.length > 0 ? (
          <p className={styles.lead}>
            Coming up for Ireland: {comingUp.map((fixture) => `${fixture.name} (${fixture.kickoffLabel})`).join("; ")}.
          </p>
        ) : null}

        <h2 className={styles.sectionTitle}>Troy Parrott Ireland stats</h2>
        {career ? (
          <>
            <div className={styles.statsGrid}>
              <div className={styles.stat}><strong>{career.caps}</strong><span>Senior caps</span></div>
              <div className={styles.stat}><strong>{career.goals}</strong><span>Senior goals</span></div>
            </div>
            <p className={styles.proseNote}>Ireland matches tracked on this site</p>
            <div className={styles.statsGrid}>
              <div className={styles.stat}><strong>{career.appearances}</strong><span>Appearances</span></div>
              <div className={styles.stat}><strong>{career.starts}</strong><span>Starts</span></div>
              <div className={styles.stat}><strong>{career.minutesIncomplete ? "—" : career.minutes}</strong><span>Minutes</span></div>
              <div className={styles.stat}><strong>{career.trackedGoals}</strong><span>Goals</span></div>
              <div className={styles.stat}><strong>{career.assists}</strong><span>Assists</span></div>
            </div>
            {career.awaitingConfirmation ? (
              <p className={styles.proseNote}>Some match details are awaiting confirmation.</p>
            ) : null}
            {career.minutesIncomplete ? (
              <p className={styles.proseNote}>Minutes are incomplete for one or more tracked Ireland matches.</p>
            ) : null}
          </>
        ) : (
          <p className={styles.empty}>Ireland match data is temporarily unavailable. Please try again shortly.</p>
        )}
        {ireland.lastUpdatedAt ? (
          <p className={styles.updatedLine}>
            Last updated: <time dateTime={ireland.lastUpdatedAt}>{ireland.lastUpdatedLabel}</time>
          </p>
        ) : null}

        <h2 className={styles.sectionTitle}>Troy Parrott&apos;s next Ireland fixtures</h2>
        <p className={styles.proseNote}>All times are Irish time (GMT in winter, IST in summer).</p>
        {ireland.fixtures.length === 0 ? (
          <p className={styles.empty}>
            No upcoming Ireland fixture found. Check back soon.{" "}
            <Link href="/schedule">See the full Troy Parrott schedule</Link>
            {" · "}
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
                  <th>Venue</th>
                  <th>Home/Away</th>
                </tr>
              </thead>
              <tbody>
                {ireland.fixtures.map((fixture) => (
                  <tr key={fixture.id}>
                    <td data-label="Date and Irish time">
                      {fixture.kickoff ? <time dateTime={fixture.kickoff}>{fixture.kickoffLabel}</time> : "Kick-off TBC"}
                      {fixture.statusLabel ? <span className={styles.statusPill}>{fixture.statusLabel}</span> : null}
                    </td>
                    <td data-label="Match"><FixtureName fixture={fixture} /></td>
                    <td data-label="Competition"><span className={styles.compBadge}>{fixture.competition}</span></td>
                    <td data-label="Venue">{venueLabel(fixture.venue)}</td>
                    <td data-label="Home/Away">{fixture.homeAway}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className={styles.proseNote}>
          For Troy&apos;s club matches as well, see the <Link href="/schedule">full Troy Parrott schedule</Link>.
        </p>

        {ireland.croatiaSpotlight ? (
          <>
            <h2 className={styles.sectionTitle}>Ireland vs Croatia Nations League play-off</h2>
            <div className={styles.prose}>
              <p>
                Ireland face <strong>Croatia</strong> in a two-legged <strong>UEFA Nations League promotion/relegation play-off</strong>. The winner will play in <strong>League A</strong> in 2028/29, while the loser will be in League B. Ireland have never played in League A of the Nations League.
              </p>
            </div>
            <div className={styles.scheduleTableWrap}>
              <table className={styles.scheduleTable}>
                <thead>
                  <tr>
                    <th>Leg</th>
                    <th>Match</th>
                    <th>Date and Irish time</th>
                    <th>Venue</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    { id: CROATIA_FIRST_LEG_ID, label: "First leg", item: ireland.firstLeg },
                    { id: CROATIA_SECOND_LEG_ID, label: "Second leg", item: ireland.secondLeg }
                  ].map((leg) => (
                    <tr key={leg.id}>
                      <td data-label="Leg">{leg.label}</td>
                      <td data-label="Match">
                        {leg.item
                          ? isFixtureView(leg.item)
                            ? <FixtureName fixture={leg.item} />
                            : <MatchName row={leg.item} />
                          : "Fixture TBC"}
                      </td>
                      <td data-label="Date and Irish time">
                        {leg.item
                          ? isFixtureView(leg.item)
                            ? (leg.item.kickoff ? <time dateTime={leg.item.kickoff}>{leg.item.kickoffLabel}</time> : "Kick-off TBC")
                            : leg.item.dateLabel
                          : "Date TBC"}
                      </td>
                      <td data-label="Venue">
                        {leg.item && isFixtureView(leg.item) ? venueLabel(leg.item.venue) : (leg.id === CROATIA_FIRST_LEG_ID ? "Aviva Stadium, Dublin" : "Stadion Poljud, Split")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {ireland.firstLeg && !isFixtureView(ireland.firstLeg) ? (
              <p className={styles.proseNote}>
                After the first leg: {ireland.firstLeg.resultLabel}
                {ireland.secondLeg && !isFixtureView(ireland.secondLeg)
                  ? `. Aggregate after the second leg: ${ireland.secondLeg.resultLabel}.`
                  : "."}
              </p>
            ) : null}
            <div className={styles.prose}>
              {firstLegSentence ? <p>{firstLegSentence} {secondLegSentence} Ireland&apos;s clocks go forward on Sunday, 28 March 2027, between the two legs.</p> : null}
              <p>
                The team with more goals over the two legs wins. If the aggregate score is level, there will be extra time, followed by a penalty shoot-out if needed. Away goals do not count as a tie-breaker.
              </p>
              <p>
                Ireland manager <strong>Heimir Hallgrímsson</strong> has yet to announce his squad for the March tie. The date of that announcement, and whether Troy will be named, remain to be confirmed. Croatia, managed by <strong>Slaven Bilić</strong>, finished third in their League A group behind England and Spain. Ireland and Croatia last met at Euro 2012, when Croatia won 3–1.
              </p>
            </div>
          </>
        ) : null}

        <h2 className={styles.sectionTitle}>Troy Parrott&apos;s Republic of Ireland career</h2>
        <div className={styles.prose}>
          <p>
            Troy came through Ireland&apos;s underage teams before joining the senior side. On <strong>6 September 2019</strong>, aged 17, he scored the only goal on his Republic of Ireland Under-21 debut, a 1–0 win over Armenia in a European Under-21 Championship qualifier.
          </p>
          <p>
            He made his senior debut on <strong>14 November 2019</strong>, also aged 17, under manager Mick McCarthy. Troy started Ireland&apos;s <strong>3–1 friendly win over New Zealand</strong> at the Aviva Stadium and assisted Sean Maguire&apos;s goal. On <strong>3 June 2021</strong>, he scored his first senior international goals, netting twice in a <strong>4–1 friendly win away to Andorra</strong>.
          </p>
          <p>
            In November 2025, Troy scored five goals in two World Cup qualifiers. He scored both goals in Ireland&apos;s <strong>2–0 home win over Portugal</strong> on 13 November 2025. Three days later, on 16 November 2025, he completed a hat-trick in a <strong>3–2 win away to Hungary</strong>, scoring the decisive goal in stoppage time to send Ireland into the 2026 World Cup play-offs. In the play-off against <strong>Czechia</strong> on 26 March 2026, Troy opened the scoring. The match finished 2–2 after extra time, and Ireland went out on penalties.
          </p>
        </div>

        <h2 className={styles.sectionTitle}>Troy Parrott in the 2026/27 UEFA Nations League</h2>
        <div className={styles.prose}>
          <p>
            Ireland finished <strong>second in UEFA Nations League B, Group 3</strong>, behind group winners Austria and ahead of Kosovo and Israel. Under Heimir Hallgrímsson, Ireland won two, drew two and lost two of their six games, scoring nine goals. Eight points earned them a place in the promotion/relegation play-offs.
          </p>
          {ireland.nationsLeague ? (
            <p>
              Troy started all six matches, scored <strong>{ireland.nationsLeague.goals} goals</strong> and played <strong>{ireland.nationsLeague.minutes} minutes</strong>.
            </p>
          ) : null}
          <p>
            The campaign began badly when <RecapLink href={ireland.recapLinks[0]?.href ?? null} label={ireland.recapLinks[0]?.resultPhrase ?? "Ireland lost 1–0 to Kosovo"} /> on 24 September 2026. Three days later, Troy opened the scoring as <RecapLink href={ireland.recapLinks[1]?.href ?? null} label={ireland.recapLinks[1]?.resultPhrase ?? "Ireland won 3–0 away to Israel"} />, which was played in Debrecen, Hungary. He then scored twice, including a penalty, to put Ireland 2–0 up at half-time as <RecapLink href={ireland.recapLinks[2]?.href ?? null} label={ireland.recapLinks[2]?.resultPhrase ?? "Ireland drew 2–2 with Austria"} /> on 1 October, before Austria fought back at the Aviva Stadium.
          </p>
          <p>
            Troy scored from the penalty spot again as <RecapLink href={ireland.recapLinks[3]?.href ?? null} label={ireland.recapLinks[3]?.resultPhrase ?? "Ireland drew 1–1 with Israel"} /> on 4 October, an Ireland home fixture played at a neutral venue in Serbia. Ireland then <RecapLink href={ireland.recapLinks[4]?.href ?? null} label={(ireland.recapLinks[4]?.resultPhrase ?? "Ireland lost 1–0 to Austria").replace(/^Ireland /, "")} /> on 14 November, a result that ended their hopes of winning the group. Troy played the full 90 minutes in both matches.
          </p>
          <p>
            In the final group game, <RecapLink href={ireland.recapLinks[5]?.href ?? null} label={ireland.recapLinks[5]?.resultPhrase ?? "Ireland beat Kosovo 3–0"} /> on 17 November 2026, Troy scored two penalties and Jack Moylan added a third goal. The win secured second place.
          </p>
          <p>
            Second place also put Ireland in pot two for the <strong>Euro 2028 qualifying draw</strong>, held on 6 December 2026. Ireland were drawn in <strong>Group B</strong> with North Macedonia, Armenia and the runner-up of the Nations League quarter-final between Spain and France. Qualifying begins on 23 September 2027 away to Armenia.
          </p>
        </div>

        <h2 className={styles.sectionTitle}>Troy Parrott Ireland matches</h2>
        {ireland.matches.length === 0 ? (
          <p className={styles.empty}>No senior Ireland matches with confirmed data are available yet.</p>
        ) : (
          <div className={styles.scheduleTableWrap}>
            <table className={styles.scheduleTable}>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Match and result</th>
                  <th>Competition</th>
                  <th>Appearance</th>
                  <th>Minutes</th>
                  <th>Goals</th>
                  <th>Assists</th>
                </tr>
              </thead>
              <tbody>
                {ireland.matches.map((row) => (
                  <tr key={row.id}>
                    <td data-label="Date">{row.kickoff ? <time dateTime={row.kickoff}>{row.dateLabel}</time> : "Date TBC"}</td>
                    <td data-label="Match and result"><MatchName row={row} /></td>
                    <td data-label="Competition"><span className={styles.compBadge}>{row.competition}</span></td>
                    <td data-label="Appearance">{row.appearance}</td>
                    <td data-label="Minutes">{row.minutes}</td>
                    <td data-label="Goals">{row.goals}</td>
                    <td data-label="Assists">{row.assists}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {ireland.lastUpdatedAt ? (
          <p className={styles.updatedLine}>
            Last updated: <time dateTime={ireland.lastUpdatedAt}>{ireland.lastUpdatedLabel}</time>
          </p>
        ) : null}
        <p className={styles.proseNote}>
          The table covers the senior Ireland matches tracked by Did Troy Play, starting with Ireland&apos;s match against Kosovo on 24 September 2026. Earlier highlights are described in the career section above.
        </p>
        <p className={styles.proseNote}>
          For matches with both clubs and country, see <Link href="/matches">Troy Parrott&apos;s match history</Link>.
        </p>

        <h2 className={styles.sectionTitle}>Where to watch Troy Parrott and Ireland (2026/27)</h2>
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
                <td data-label="Competition">Republic of Ireland (UEFA Nations League)</td>
                <td data-label="Free-to-air in Ireland">RTÉ; UEFA also lists Virgin Media Ireland</td>
                <td data-label="Paid TV and streaming in Ireland">Not needed for RTÉ&apos;s free coverage</td>
              </tr>
              <tr>
                <td data-label="Competition">Republic of Ireland (Euro 2028 qualifying and friendlies)</td>
                <td data-label="Free-to-air in Ireland">To confirm for individual matches</td>
                <td data-label="Paid TV and streaming in Ireland">To confirm</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div className={styles.prose}>
          <p>
            <strong>RTÉ</strong> is the free-to-air home of the Republic of Ireland men&apos;s team in the 2026/27 UEFA Nations League. RTÉ showed Ireland&apos;s autumn 2026 Nations League matches, including the final group game against Kosovo, live on <strong>RTÉ2</strong> and <strong>RTÉ Player</strong>. RTÉ holds live rights to Republic of Ireland men&apos;s and women&apos;s internationals, so no paid subscription is needed to watch its coverage.
          </p>
          <p>
            <strong>Virgin Media Ireland</strong> is also listed by UEFA as a broadcaster of the 2026/27 Nations League in the Republic of Ireland. Whether Virgin Media will show either of Ireland&apos;s play-off matches against Croatia is to be confirmed.
          </p>
          {ireland.croatiaSpotlight ? (
            <p>
              RTÉ&apos;s match-by-match listings for the Croatia play-off on 27 and 30 March 2027 are still to be confirmed. Check <strong>RTÉ2</strong> and <strong>RTÉ Player</strong> in the week of each leg.
            </p>
          ) : null}
        </div>

        <h2 className={styles.sectionTitle}>More on Troy Parrott</h2>
        <p className={styles.proseNote}>
          Check the <Link href="/">Did Troy Play homepage</Link> for Troy&apos;s latest appearance and next line-up, see the <Link href="/schedule">Troy Parrott schedule</Link>, browse <Link href="/matches">all Troy Parrott matches</Link>, see <Link href="/stats">Troy Parrott&apos;s season stats</Link>, or read <Link href="/about">about Troy Parrott</Link> and the <Link href="/faq">Did Troy Play FAQ</Link>.
        </p>

        <h2 className={styles.sectionTitle} id="faq">Troy Parrott Ireland FAQ</h2>
        {faq.map((item) => (
          <article className={styles.faqItem} key={item.question}>
            <h3 className={styles.subTitle}>{item.question}</h3>
            <p>{item.answer}</p>
          </article>
        ))}
      </IrelandLive>
    </InnerPage>
  );
}
