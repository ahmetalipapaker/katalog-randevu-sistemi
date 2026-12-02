import { getCurrentBusiness } from "@/lib/data/business";
import { CreateBusinessForm } from "@/components/settings/CreateBusinessForm";
import { EditBusinessForm } from "@/components/settings/EditBusinessForm";
import { PageHeader } from "@/components/dashboard/PageHeader";

export default async function SettingsPage() {
  const business = await getCurrentBusiness();

  return (
    <div className="max-w-lg space-y-6">
      <PageHeader
        title="Ayarlar"
        description={
          business
            ? "İşletme bilgilerini ve sayfanın görünümünü buradan değiştir."
            : "Başlamak için önce işletmeni oluştur."
        }
      />
      {business ? <EditBusinessForm business={business} /> : <CreateBusinessForm />}
    </div>
  );
}
