import { NextResponse } from "next/server";
import { loadTroySchedule } from "../../../lib/schedule";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  const payload = await loadTroySchedule();
  return NextResponse.json(payload, {
    headers: { "Cache-Control": "no-store, max-age=0" }
  });
}
