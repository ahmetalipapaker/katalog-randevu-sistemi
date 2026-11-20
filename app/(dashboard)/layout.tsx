import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentBusiness } from "@/lib/data/business";
import { Sidebar } from "@/components/dashboard/Sidebar";
import { SignOutButton } from "@/components/dashboard/SignOutButton";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const business = await getCurrentBusiness();

  let newAppointmentsCount = 0;
  if (business) {
    let query = supabase
      .from("appointments")
      .select("*", { count: "exact", head: true })
      .eq("business_id", business.id)
      .neq("status", "cancelled");
    if (business.appointments_last_viewed_at) {
      query = query.gt("created_at", business.appointments_last_viewed_at);
    }
    const { count } = await query;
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
