import { getCurrentBusiness } from "@/lib/data/business";
import { createClient } from "@/lib/supabase/server";
import { CreateBusinessForm } from "@/components/settings/CreateBusinessForm";
import { EditBusinessForm } from "@/components/settings/EditBusinessForm";
import { DangerZone } from "@/components/settings/DangerZone";
import { PageHeader } from "@/components/dashboard/PageHeader";

export default async function SettingsPage() {
  const business = await getCurrentBusiness();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <div className="max-w-lg space-y-6">
      <PageHeader
        title="Ayarlar"
        description={
          business
            ? "İşletme bilgilerinizi güncelleyin."
            : "Kataloğu kullanmaya başlamak için önce işletmenizi oluşturun."
        }
      />
      {business ? <EditBusinessForm business={business} /> : <CreateBusinessForm />}

      {user?.email && (
        <DangerZone
          businessId={business?.id ?? null}
          businessSlug={business?.slug ?? null}
          userEmail={user.email}
        />
      )}
    </div>
  );
}
