import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import InnerPage from "../../inner-page";
import styles from "../../seo-pages.module.css";
import { getTroyMatchLookup, getTroyMatches, getTroySnapshot } from "../../../lib/match-catalog";
import { isIrelandSeniorTeam } from "../../../lib/match-eligibility";
import { adjacentMatches, matchLinkLabel, matchPagePath, relatedMatches } from "../../../lib/match-navigation";
import { buildMatchSummary, formatMatchDate, isIndexableMatch, scoreLabel } from "../../../lib/match-record";
import { matchPageUrl, troyBreadcrumbJsonLd, troyPersonJsonLd, troySportsEventJsonLd, venueForMatchId } from "../../../lib/json-ld";
import { troyPageMetadata } from "../../../lib/page-metadata";

export const revalidate = 90;
export const maxDuration = 60;
export const dynamicParams = true;

export async function generateStaticParams() {
  try {
    const matches = await getTroyMatches();
    return matches.map((match) => ({ slug: match.slug }));
  } catch (error) {
    console.error("Troy match static params lookup failed:", error);
    return [];
  }
}

export async function generateMetadata({
  params
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { match, excludedClubFriendly } = await getTroyMatchLookup(slug);
  if (excludedClubFriendly) permanentRedirect("/matches");
  if (!isIndexableMatch(match)) {
    return { title: "Match not found | Did Troy Play", robots: { index: false, follow: false } };
  }
  return troyPageMetadata({
    title: `Did Troy play? ${match.played ? "Yes" : "No"} – ${match.home} vs ${match.away}`,
    description: buildMatchSummary(match, "Troy Parrott", "en"),
    path: `/matches/${match.slug}`,
    played: match.played
  });
}

export default async function MatchPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { match, excludedClubFriendly } = await getTroyMatchLookup(slug);
  if (excludedClubFriendly) permanentRedirect("/matches");
  if (!isIndexableMatch(match)) notFound();
  const summary = buildMatchSummary(match, "Troy Parrott", "en");
  const [matches, snapshot] = await Promise.all([getTroyMatches(), getTroySnapshot()]);
  const { previous, next } = adjacentMatches(matches, match.slug);
  const related = relatedMatches(matches, match, 3);
  const matchName = `${match.home} vs ${match.away}`;

  return (
    <InnerPage
      jsonLd={[
        troyPersonJsonLd(),
        troySportsEventJsonLd(match, matchPageUrl(match.slug), venueForMatchId(snapshot, match.id)),
        troyBreadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Matches", path: "/matches" },
          { name: matchName, path: matchPagePath(match.slug) }
        ])
      ]}
    >
      <nav className={styles.breadcrumbs} aria-label="Breadcrumb">
        <Link href="/">Home</Link>
        <span aria-hidden="true">→</span>
        <Link href="/matches">Matches</Link>
        <span aria-hidden="true">→</span>
        <span>{matchName}</span>
      </nav>
      <p className={styles.meta}>
        {formatMatchDate(match.kickoff, "en-IE", "Europe/Dublin")}
        {match.competition ? ` · ${match.competition}` : ""}
      </p>
      <h1 className={styles.pageTitle}>
        Did Troy play? {match.home} {scoreLabel(match) || "vs"} {match.away}
      </h1>
      <p className={styles.lead}>{match.appearanceSummary || summary}</p>
      {match.competition ? <p className={styles.summary}>Competition: {match.competition}</p> : null}
      <div className={styles.detailGrid}>
        <div className={styles.stat}><strong>{match.played ? "Yes" : "No"}</strong><span>Played</span></div>
        <div className={styles.stat}><strong>{match.started === true ? "Yes" : match.started === false ? "No" : "—"}</strong><span>Started</span></div>
        <div className={styles.stat}><strong>{match.minutes ?? "—"}</strong><span>Minutes</span></div>
        <div className={styles.stat}><strong>{match.goals}</strong><span>Goals</span></div>
        <div className={styles.stat}><strong>{match.assists}</strong><span>Assists</span></div>
        <div className={styles.stat}><strong>{match.yellowCards + match.redCards}</strong><span>Cards</span></div>
      </div>
      {match.opponent ? <p className={styles.summary}>Opponent: {match.opponent}</p> : null}

      {(previous || next) ? (
        <nav className={styles.matchPager} aria-label="Match pages">
          {previous ? (
            <Link href={matchPagePath(previous.slug)}>
              Previous match: {matchLinkLabel(previous)}
            </Link>
          ) : <span />}
          {next ? (
            <Link href={matchPagePath(next.slug)}>
              Next match: {matchLinkLabel(next)}
            </Link>
          ) : <span />}
        </nav>
      ) : null}

      {related.length > 0 ? (
        <section className={styles.relatedMatches}>
          <h2>Related matches</h2>
          <ul>
            {related.map((item) => (
              <li key={item.id}>
                <Link href={matchPagePath(item.slug)}>{matchLinkLabel(item)}</Link>
                {item.competition ? <span>{item.competition}</span> : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {isIrelandSeniorTeam(match.trackedTeam) || isIrelandSeniorTeam(match.home) || isIrelandSeniorTeam(match.away) ? (
        <p className={styles.proseNote}>
          See <Link href="/ireland">Troy Parrott&apos;s Republic of Ireland caps, goals and next fixtures</Link>.
        </p>
      ) : null}
    </InnerPage>
  );
}
