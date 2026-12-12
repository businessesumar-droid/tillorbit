import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * Health check: confirms the app can reach Supabase using the public
 * (anon) client. Never returns secret values — only ok/true/false and a
 * short, generic reason.
 */
export async function GET() {
  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.getSession();
    if (error) {
      return NextResponse.json(
        { ok: false, supabase: "unreachable" },
        { status: 503 },
      );
    }
    return NextResponse.json({ ok: true, supabase: "reachable" });
  } catch {
    return NextResponse.json(
      { ok: false, supabase: "not configured" },
      { status: 503 },
    );
  }
}
