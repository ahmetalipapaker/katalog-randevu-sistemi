import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { getCurrentBusiness, getCurrentUser } from "@/lib/data/business";
import { isTrialExpired } from "@/lib/trial";
import { Sidebar } from "@/components/dashboard/Sidebar";
import { SignOutButton } from "@/components/dashboard/SignOutButton";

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
  if (business) {
    const { count } = await supabase
      .from("appointments")
      .select("*", { count: "exact", head: true })
      .eq("business_id", business.id)
      .eq("status", "pending");
    newAppointmentsCount = count ?? 0;
  }

  return (
    <div className="panel-shell flex min-h-screen flex-col lg:flex-row">
      <Sidebar businessType={business?.business_type ?? null} newAppointmentsCount={newAppointmentsCount} />
      <div className="flex flex-1 flex-col">
        <header className="flex items-center justify-between border-b px-4 py-4 sm:px-6">
          <span className="truncate text-sm text-muted-foreground">{user.email}</span>
          <SignOutButton />
        </header>
        <main className="flex-1 p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
