import { isFinalFixture, isLiveFixture, normaliseFixtureStatus } from "./fixture-lifecycle";
import { isPublishableFixture } from "./match-eligibility";

export function isCancelledScheduleFixture(fixture: any): boolean {
  const status = normaliseFixtureStatus(fixture);
  return status === "cancelled" || status === "canceled";
}

export function isPostponedScheduleFixture(fixture: any): boolean {
  return normaliseFixtureStatus(fixture) === "postponed";
}

export function isAbandonedScheduleFixture(fixture: any): boolean {
  return normaliseFixtureStatus(fixture) === "abandoned";
}

export function keepScheduleFixture(fixture: any): boolean {
  if (!fixture || !isPublishableFixture(fixture)) return false;
  if (isFinalFixture(fixture)) return false;
  if (isCancelledScheduleFixture(fixture)) return false;
  return true;
}

export function selectHeroFixture<T extends {
  id: number;
  postponed: boolean;
  live: boolean;
  awaitingResult: boolean;
  kickoff: string | null;
}>(fixtures: T[]): T | null {
  const live = fixtures.find((fixture) => fixture.live);
  if (live) return live;
  const laterExists = (fixture: T) =>
    fixtures.some((other) => other.id !== fixture.id && !other.postponed && (other.kickoff ?? "") > (fixture.kickoff ?? ""));
  return fixtures.find((fixture) => {
    if (fixture.postponed) return false;
    if (fixture.awaitingResult && laterExists(fixture)) return false;
    return true;
  }) ?? null;
}

export function scheduleStatusLabel(fixture: any, now = Date.now()): string | null {
  if (isLiveFixture(fixture)) return "Live";
  if (isPostponedScheduleFixture(fixture)) return "Postponed";
  if (isAbandonedScheduleFixture(fixture)) return "Abandoned";
  return null;
}
