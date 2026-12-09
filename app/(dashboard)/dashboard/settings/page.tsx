import { getCurrentBusiness } from "@/lib/data/business";
import { CreateBusinessForm } from "@/components/settings/CreateBusinessForm";
import { EditBusinessForm } from "@/components/settings/EditBusinessForm";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { PushNotificationsCard } from "@/components/dashboard/PushNotificationsCard";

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
      {business && (
        <section id="bildirimler" className="scroll-mt-4 space-y-2">
          <h2 className="text-sm font-medium text-muted-foreground">Bildirimler</h2>
          <PushNotificationsCard variant="settings" />
        </section>
      )}
      {business ? <EditBusinessForm business={business} /> : <CreateBusinessForm />}
    </div>
  );
}
