import { NextResponse, type NextRequest } from "next/server";
import { syncPostExTracking } from "@/lib/postex-sync";

/**
 * Secure endpoint for the scheduled PostEx tracking poll
 * (SPEC_POSTEX.md §4). Not yet wired to pg_cron — see
 * docs/DECISIONS.md: no real PostEx merchant account/token exists
 * yet, so there's nothing for a schedule to usefully call.
 */
export async function POST(request: NextRequest) {
  const authHeader = request.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET_POSTEX}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const results = await syncPostExTracking();
  return NextResponse.json({ processed: results.length, results });
}
