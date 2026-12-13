import { NextResponse, type NextRequest } from "next/server";
import { processSyncQueue } from "@/lib/shopify-sync";

/**
 * Secure endpoint for the scheduled retry runner (SPEC §7.2). Meant to
 * be called every minute by a Supabase scheduled job (pg_cron + pg_net)
 * once the app is deployed somewhere reachable — see docs/DECISIONS.md
 * for why this can't be wired up until the Boss Fight deploy.
 */
export async function POST(request: NextRequest) {
  const authHeader = request.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const results = await processSyncQueue();
  return NextResponse.json({ processed: results.length, results });
}
