import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { runSeasonMatchArchiveBackfill } from "../../../lib/match-archive";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;
export const maxDuration = 60;

function authorized(request: Request) {
  const expected = process.env.TROY_DATA_PROXY_TOKEN?.trim() ?? "";
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  return Boolean(expected) && token === expected;
}

export async function GET(request: Request) {
  if (!authorized(request)) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const result = await runSeasonMatchArchiveBackfill();
    revalidatePath("/matches");
    revalidatePath("/stats");
    revalidatePath("/sitemap.xml");
    return NextResponse.json({
      ok: true,
      archived: result.matches.length,
      processed: result.processed,
      remaining: result.remaining,
      pending_before_batch: result.pending,
      skipped: result.skipped,
      season_start: result.seasonStart,
      sources: result.sourceCounts
    }, {
      headers: { "Cache-Control": "no-store, max-age=0" }
    });
  } catch (error) {
    console.error("Troy match archive backfill failed:", error);
    return NextResponse.json({
      ok: false,
      error: error instanceof Error ? error.message : "Backfill failed"
    }, { status: 500 });
  }
}
