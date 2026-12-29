import type { MatchRecord } from "./match-record";

export function matchPagePath(slug: string): string {
  return `/matches/${slug}`;
}

export function adjacentMatches(
  matches: MatchRecord[],
  slug: string
): { previous: MatchRecord | null; next: MatchRecord | null } {
  const index = matches.findIndex((match) => match.slug === slug);
  if (index < 0) return { previous: null, next: null };
  return {
    previous: matches[index + 1] ?? null,
    next: matches[index - 1] ?? null
  };
}

function relatedScore(current: MatchRecord, candidate: MatchRecord): number {
  let score = 0;
  if (current.opponent && candidate.opponent === current.opponent) score += 4;
  if (current.competition && candidate.competition === current.competition) score += 2;
  if (current.trackedTeam && candidate.trackedTeam === current.trackedTeam) score += 1;
  return score;
}

export function relatedMatches(
  matches: MatchRecord[],
  current: MatchRecord,
  limit = 3
): MatchRecord[] {
  const { previous, next } = adjacentMatches(matches, current.slug);
  const excluded = new Set(
    [current.id, previous?.id, next?.id].filter((id): id is number => Number.isSafeInteger(id))
  );
  const currentKickoff = Date.parse(current.kickoff);
  return matches
    .filter((match) => !excluded.has(match.id))
    .map((match) => ({
      match,
      score: relatedScore(current, match),
      distance: Math.abs(Date.parse(match.kickoff) - currentKickoff)
    }))
    .sort((a, b) => b.score - a.score || a.distance - b.distance)
    .slice(0, Math.max(0, limit))
    .map((entry) => entry.match);
}

export function matchLinkLabel(match: MatchRecord): string {
  const score =
    match.homeScore !== null && match.awayScore !== null
      ? `${match.homeScore}–${match.awayScore}`
      : "vs";
  return `${match.home} ${score} ${match.away}`;
}
