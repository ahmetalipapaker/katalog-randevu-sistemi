import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isTrialExpired } from "@/lib/trial";

// Refreshes the Supabase auth session on every request so Server
// Components always see a valid (non-expired) session. Also blocks a
// business whose Deneme trial has run out from every dashboard page
// except /dashboard/planlarim, where they can upgrade or use a code.
export async function middleware(request: NextRequest) {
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

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;
  if (user && pathname !== "/dashboard/planlarim") {
    const { data: business } = await supabase
      .from("businesses")
      .select("plan, trial_ends_at, is_test_account")
      .eq("owner_id", user.id)
      .maybeSingle();

    if (business && isTrialExpired(business)) {
      return NextResponse.redirect(new URL("/dashboard/planlarim", request.url));
    }
  }

  return response;
}

// Only the dashboard is authenticated — the public catalog pages, login,
// signup, etc. don't need the session refresh or trial check, so they
// skip this middleware (and its Supabase round trips) entirely.
export const config = {
  matcher: ["/dashboard/:path*"],
};
