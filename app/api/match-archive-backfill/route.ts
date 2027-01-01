import { NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { runSeasonMatchArchiveBackfill, runSeasonMatchArchiveBackfillUntil } from "../../../lib/match-archive";
import { withUncachedTroyMatchData } from "../../../lib/troy-cache";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;
export const maxDuration = 60;

function bearerToken(request: Request) {
  const header = request.headers.get("authorization") ?? "";
  return header.startsWith("Bearer ") ? header.slice(7).trim() : "";
}

function authorized(request: Request) {
  const token = bearerToken(request);
  if (!token) return false;
  const accepted = [
    process.env.TROY_ARCHIVE_WRITER_TOKEN,
    process.env.CRON_SECRET,
    process.env.SUPABASE_CRON_SECRET
  ]
    .map((value) => value?.trim() ?? "")
    .filter(Boolean);
  return accepted.includes(token);
}

function revalidateArchivePages() {
  revalidateTag("troy-match-archive", { expire: 0 });
  revalidateTag("troy-player-page", { expire: 0 });
  revalidateTag("troy-match-data", { expire: 0 });
  revalidatePath("/");
  revalidatePath("/matches");
  revalidatePath("/stats");
  revalidatePath("/ireland");
  revalidatePath("/schedule");
  revalidatePath("/sitemap.xml");
}

export async function GET(request: Request) {
  if (!authorized(request)) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const buildSha = process.env.VERCEL_GIT_COMMIT_SHA ?? null;
  if (new URL(request.url).searchParams.get("check_build") === "1") {
    return NextResponse.json({
      ok: true,
      build_sha: buildSha
    }, {
      headers: { "Cache-Control": "no-store, max-age=0" }
    });
  }

  try {
    const full = new URL(request.url).searchParams.get("full") === "1";
    const result = await withUncachedTroyMatchData(() => full
      ? runSeasonMatchArchiveBackfillUntil(Date.now() + 50_000)
      : runSeasonMatchArchiveBackfill());
    revalidateArchivePages();
    return NextResponse.json({
      ok: true,
      archived: result.matches.length,
      processed: result.processed,
      remaining: result.remaining,
      pending_before_batch: result.pending,
      skipped: result.skipped,
      season_start: result.seasonStart,
      sources: result.sourceCounts,
      build_sha: buildSha
    }, {
      headers: { "Cache-Control": "no-store, max-age=0" }
    });
  } catch (error) {
    console.error("Troy match archive backfill failed:", error);
    revalidateArchivePages();
    return NextResponse.json({
      ok: false,
      error: error instanceof Error ? error.message : "Backfill failed"
    }, { status: 500 });
  }
}
