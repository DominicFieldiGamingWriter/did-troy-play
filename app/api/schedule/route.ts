import { NextResponse } from "next/server";
import { loadTroySchedule } from "../../../lib/schedule";
import { getTroySnapshot } from "../../../lib/match-catalog";
import {
  TROY_IDLE_REVALIDATE_SECONDS,
  TROY_LIVE_REVALIDATE_SECONDS,
  troySnapshotNeedsFreshData
} from "../../../lib/troy-cache";

export const revalidate = 20;

export async function GET() {
  const [payload, snapshot] = await Promise.all([loadTroySchedule(), getTroySnapshot()]);
  const ttl = troySnapshotNeedsFreshData(snapshot)
    ? TROY_LIVE_REVALIDATE_SECONDS
    : TROY_IDLE_REVALIDATE_SECONDS;
  return NextResponse.json(payload, {
    headers: {
      "Cache-Control": `public, s-maxage=${ttl}, stale-while-revalidate=${ttl}`
    }
  });
}
