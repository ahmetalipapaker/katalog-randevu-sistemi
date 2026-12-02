import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Refreshes the Supabase auth session on every dashboard request so
// Server Components always see a valid (non-expired) session. Also
// forwards the current path as a header — the dashboard layout reads
// it to apply the Deneme-trial-expiry redirect itself, reusing the
// business row it already fetches instead of this middleware querying
// it a second time.
export async function middleware(request: NextRequest) {
  request.headers.set("x-pathname", request.nextUrl.pathname);
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  await supabase.auth.getUser();

  return response;
}

// Only the dashboard is authenticated — the public catalog pages, login,
// signup, etc. don't need the session refresh or trial check, so they
// skip this middleware (and its Supabase round trips) entirely.
export const config = {
  matcher: ["/dashboard/:path*"],
};
