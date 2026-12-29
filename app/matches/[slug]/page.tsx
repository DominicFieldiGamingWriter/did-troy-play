import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import InnerPage from "../../inner-page";
import styles from "../../seo-pages.module.css";
import { getTroyMatchLookup } from "../../../lib/match-catalog";
import { buildMatchSummary, formatMatchDate, isIndexableMatch, scoreLabel } from "../../../lib/match-record";
import { matchPageUrl, troyPersonJsonLd, troySportsEventJsonLd } from "../../../lib/json-ld";
import { troyPageMetadata } from "../../../lib/page-metadata";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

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

  return (
    <InnerPage jsonLd={[troyPersonJsonLd(), troySportsEventJsonLd(match, matchPageUrl(match.slug))]}>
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
    </InnerPage>
  );
}
