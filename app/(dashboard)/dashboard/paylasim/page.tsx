import { redirect } from "next/navigation";
import Link from "next/link";
import { Lock } from "lucide-react";
import { getCurrentBusiness } from "@/lib/data/business";
import { getStudioData } from "@/lib/data/social-studio";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { SocialStudio } from "@/components/social/SocialStudio";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { MONTHLY_POST_LIMIT } from "@/lib/social/ideas";

export default async function SocialStudioPage() {
  const business = await getCurrentBusiness();
  if (!business) redirect("/dashboard/kilavuz");

  if (business.plan !== "pro") {
    return (
      <div className="max-w-3xl space-y-6">
        <PageHeader title="Paylaşım Stüdyosu" description="Verilerine göre Instagram ve WhatsApp paylaşımları hazırla." />
        <div className="flex flex-col gap-3 rounded-xl border bg-muted/30 p-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Lock className="h-4 w-4 shrink-0" />
            Paylaşım Stüdyosu Pro plana özel: verilerine göre fikir, 3 farklı metin, hashtag, Story metni ve paylaşım
            saati önerisi.
          </p>
          <Link href="/dashboard/planlarim" className={cn(buttonVariants({ size: "sm" }), "shrink-0")}>
            Pro&apos;ya Geç
          </Link>
        </div>
      </div>
    );
  }

  const data = await getStudioData(business);

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader
        title="Paylaşım Stüdyosu"
        description={`Verilerine göre Instagram ve WhatsApp paylaşımları hazırla. Bu ay ${data.used}/${MONTHLY_POST_LIMIT} hak kullandın.`}
      />
      <SocialStudio data={data} />
    </div>
  );
}
