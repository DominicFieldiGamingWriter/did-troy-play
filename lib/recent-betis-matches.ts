import { isPublishableMatch } from "./match-eligibility.ts";
import type { MatchRecord } from "./match-record.ts";

function isBetisMatch(record: MatchRecord): boolean {
  return /betis/i.test(`${record.trackedTeam} ${record.home} ${record.away}`);
}

export function recentBetisMatches(matches: MatchRecord[], limit = 4): MatchRecord[] {
  return matches
    .filter((record) => isBetisMatch(record) && isPublishableMatch(record))
    .sort((left, right) => Date.parse(right.kickoff) - Date.parse(left.kickoff))
    .slice(0, Math.max(0, limit));
}
