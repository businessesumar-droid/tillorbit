import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "./database.types";

const PUBLIC_PATHS = [
  "/login",
  "/forgot-password",
  "/reset-password",
  "/auth/callback",
  "/no-access",
  "/welcome",
];

function isPublicPath(pathname: string): boolean {
  // Every API route does its own auth (a Supabase session via
  // getCurrentStoreId/createClient for user-facing routes, or a
  // bearer-token secret for server-to-server callers like the
  // Shopify webhook and the backup/push-stock cron jobs) and returns
  // a proper 401/403 JSON response on failure — it must never be
  // redirected to the /login HTML page first. Found while verifying
  // task 8.2's "webhook verification" and "rate limits" checks: the
  // webhook and both cron endpoints were silently unreachable the
  // whole time because this middleware redirected every unauthenticated
  // request, API routes included, before they ever reached their own
  // auth check.
  if (pathname.startsWith("/api/")) return true;
  return PUBLIC_PATHS.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`),
  );
}

/**
 * Refreshes the Supabase auth session on every request and redirects
 * signed-out users to /login (except on public paths). This must run
 * before any Server Component renders, per @supabase/ssr's Next.js guide.
 */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user && !isPublicPath(request.nextUrl.pathname)) {
    const loginUrl = new URL("/login", request.url);
    return NextResponse.redirect(loginUrl);
  }

  return response;
}
