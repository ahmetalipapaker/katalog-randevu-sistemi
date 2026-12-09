import { redirect } from "next/navigation";
import { PushStatusBell } from "@/components/dashboard/PushStatusBell";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { getCurrentBusiness, getCurrentUser } from "@/lib/data/business";
import { getNewCommentCount } from "@/lib/data/comments";
import { isTrialExpired } from "@/lib/trial";
import { Sidebar } from "@/components/dashboard/Sidebar";
import { SignOutButton } from "@/components/dashboard/SignOutButton";
import { ExternalLink } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { getBrandStyle } from "@/lib/business-presentation";
import { cn } from "@/lib/utils";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  const business = await getCurrentBusiness();

  const pathname = (await headers()).get("x-pathname");
  if (business && pathname !== "/dashboard/planlarim" && isTrialExpired(business)) {
    redirect("/dashboard/planlarim");
  }

  const supabase = await createClient();
  let newAppointmentsCount = 0;
  let newCommentsCount = 0;
  if (business) {
    const [{ count }, commentCount] = await Promise.all([
      supabase
        .from("appointments")
        .select("*", { count: "exact", head: true })
        .eq("business_id", business.id)
        .eq("status", "pending"),
      getNewCommentCount(business.id),
    ]);
    newAppointmentsCount = count ?? 0;
    newCommentsCount = commentCount;
  }

  return (
    <div
      className="panel-shell flex min-h-screen flex-col bg-background lg:flex-row"
      style={getBrandStyle(business?.theme_color, { canvas: true })}
    >
      <Sidebar
        businessType={business?.business_type ?? null}
        business={business ? { name: business.name, logoUrl: business.logo_url, plan: business.plan } : null}
        newAppointmentsCount={newAppointmentsCount}
        newCommentsCount={newCommentsCount}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-3 border-b bg-card px-4 py-3 sm:px-6">
          {business ? (
            <a
              href={`/${business.slug}`}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(buttonVariants({ variant: "outline", size: "sm" }), "gap-1.5")}
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Sayfamı Gör
            </a>
          ) : (
            <span />
          )}
          <div className="flex min-w-0 items-center gap-3">
            {business && <PushStatusBell />}
            <div className="flex min-w-0 items-center gap-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-semibold text-accent-foreground">
                {(user.email ?? "?").charAt(0).toLocaleUpperCase("tr")}
              </span>
              <span className="hidden truncate text-sm text-muted-foreground sm:inline">{user.email}</span>
            </div>
            <SignOutButton />
          </div>
        </header>
        <main className="flex-1 p-4 pb-24 sm:p-6 sm:pb-24 lg:pb-6">{children}</main>
      </div>
    </div>
  );
}
