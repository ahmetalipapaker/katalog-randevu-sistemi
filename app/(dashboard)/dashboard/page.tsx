import { redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentBusiness } from "@/lib/data/business";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { QrCodeCard } from "@/components/dashboard/QrCodeCard";
import { PageHeader } from "@/components/dashboard/PageHeader";

export default async function DashboardPage() {
  const business = await getCurrentBusiness();
  if (!business) redirect("/dashboard/kilavuz");

  return (
    <div className="space-y-4">
      <PageHeader title={`Merhaba, ${business.name}`} />
      <div className="flex gap-2">
        <Link href="/dashboard/catalog" className={cn(buttonVariants())}>
          Kataloğu Düzenle
        </Link>
        <Link href="/dashboard/appointments" className={cn(buttonVariants({ variant: "outline" }))}>
          Randevuları Gör
        </Link>
      </div>
      <QrCodeCard slug={business.slug} />
    </div>
  );
}
