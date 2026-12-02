import { redirect } from "next/navigation";
import { getCurrentBusiness } from "@/lib/data/business";
import { getStaff } from "@/lib/data/staff";
import { AddStaffForm } from "@/components/staff/AddStaffForm";
import { StaffRow } from "@/components/staff/StaffRow";
import { PageHeader } from "@/components/dashboard/PageHeader";

export default async function StaffPage() {
  const business = await getCurrentBusiness();
  if (!business) redirect("/dashboard/kilavuz");

  if (business.business_type !== "barber") {
    return (
      <PageHeader
        title="Çalışanlar"
        description="Çalışan eklemek sadece randevu alan işletmelerde kullanılır."
      />
    );
  }

  const staff = await getStaff(business.id);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Çalışanlar"
        description="Çalışan eklersen müşteri randevu alırken çalışanı da seçer."
      />
      <div className="flex justify-end">
        <AddStaffForm businessId={business.id} />
      </div>

      <div className="divide-y rounded-lg border">
        {staff.map((member) => (
          <StaffRow key={member.id} staff={member} />
        ))}
        {staff.length === 0 && (
          <p className="px-4 py-3 text-sm text-muted-foreground">Henüz çalışan eklenmemiş.</p>
        )}
      </div>
    </div>
  );
}
