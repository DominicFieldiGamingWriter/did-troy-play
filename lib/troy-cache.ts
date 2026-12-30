import { AsyncLocalStorage } from "node:async_hooks";
import {
  isFixtureInLineupWindow,
  isLiveFixture,
  isSameFixtureInstance
} from "./fixture-lifecycle";
import { applyTroyFixtureOverride } from "./fixture-overrides";

/** Idle TTL for Hamza proxy data, Supabase snapshots, and static-ish pages. */
export const TROY_IDLE_REVALIDATE_SECONDS = 90;
/** Live / kick-off window TTL so scores and the Next Match box stay fresh. */
export const TROY_LIVE_REVALIDATE_SECONDS = 20;

const LIVE_LOOKBACK_MS = 6 * 60 * 60 * 1000;
const LIVE_LOOKAHEAD_MS = 2 * 60 * 60 * 1000;
/** Matches the homepage SelectionStatusCard window: 65 minutes before kick-off to 120 minutes after. */
const KICKOFF_WINDOW_BEFORE_MINUTES = 65;
const KICKOFF_WINDOW_AFTER_MINUTES = 120;

const troyMatchDataCacheMode = new AsyncLocalStorage<"no-store">();

function fixtureTimestamp(fixture: any): number {
  const value =
    fixture?.time?.kickoff_at ??
    fixture?.time?.start_time ??
    fixture?.kickoff_at ??
    fixture?.kickoff ??
    fixture?.event_date ??
    fixture?.date ??
    fixture?.start_time;
  if (typeof value !== "string") return 0;
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? timestamp : 0;
}

export function isFreshTroyLiveFixture(fixture: any, now = Date.now()): boolean {
  if (!fixture || !isLiveFixture(fixture)) return false;
  const timestamp = fixtureTimestamp(fixture);
  if (!timestamp) return false;
  return timestamp >= now - LIVE_LOOKBACK_MS && timestamp <= now + LIVE_LOOKAHEAD_MS;
}

function isInHomepageKickoffWindow(fixture: any, now = Date.now()): boolean {
  const timestamp = fixtureTimestamp(fixture);
  if (!timestamp) return false;
  const minutesUntilKickoff = (timestamp - now) / 60000;
  return minutesUntilKickoff <= KICKOFF_WINDOW_BEFORE_MINUTES &&
    minutesUntilKickoff >= -KICKOFF_WINDOW_AFTER_MINUTES;
}

function snapshotFixtures(snapshot: any): any[] {
  const fixtures: any[] = [];
  const add = (fixture: any) => {
    if (!fixture) return;
    fixtures.push(applyTroyFixtureOverride(fixture));
  };
  add(snapshot?.live_fixture);
  add(snapshot?.last_fixture);
  for (const fixture of Array.isArray(snapshot?.next_fixtures) ? snapshot.next_fixtures : []) {
    add(fixture);
  }
  const monitor = snapshot?.player_status?.post_match_refresh;
  if (monitor?.fixture) add(monitor.fixture);
  return fixtures;
}

/**
 * True while a Troy match is live, awaiting a final result, or inside the
 * existing kick-off / team-sheet window used by the homepage live box.
 */
export function troySnapshotNeedsFreshData(snapshot: any, now = Date.now()): boolean {
  if (process.env.TROY_CACHE_FORCE_LIVE === "1") return true;
  if (!snapshot) return false;

  const liveFixture = snapshot.live_fixture ? applyTroyFixtureOverride(snapshot.live_fixture) : null;
  if (isFreshTroyLiveFixture(liveFixture, now)) return true;

  const monitor = snapshot.player_status?.post_match_refresh;
  if (monitor?.active === true) {
    if (!monitor.fixture || isSameFixtureInstance(
      monitor.fixture,
      Number(monitor.fixture_id),
      monitor.kickoff_at
    )) {
      return true;
    }
  }

  return snapshotFixtures(snapshot).some((fixture) =>
    isFixtureInLineupWindow(fixture, now) || isInHomepageKickoffWindow(fixture, now)
  );
}

export function troyDataRevalidateSeconds(snapshot: any, now = Date.now()): number {
  return troySnapshotNeedsFreshData(snapshot, now)
    ? TROY_LIVE_REVALIDATE_SECONDS
    : TROY_IDLE_REVALIDATE_SECONDS;
}

export function isTroyMatchDataCacheBypassed(): boolean {
  return troyMatchDataCacheMode.getStore() === "no-store";
}

export function withUncachedTroyMatchData<T>(fn: () => Promise<T>): Promise<T> {
  return troyMatchDataCacheMode.run("no-store", fn);
}
