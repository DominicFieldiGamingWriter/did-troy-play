import { GET as runArchiveBackfill } from "../match-archive-backfill/route";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;
export const maxDuration = 60;

export async function GET(request: Request) {
  const url = new URL(request.url);
  if (url.searchParams.get("check_build") !== "1" && !url.searchParams.has("full")) {
    url.searchParams.set("full", "1");
  }
  return runArchiveBackfill(new Request(url, request));
}
