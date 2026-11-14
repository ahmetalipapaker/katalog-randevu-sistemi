import Image from "next/image";
import type { BusinessType, ServiceOrItem } from "@/lib/types/database";

export function ItemCard({ item, businessType }: { item: ServiceOrItem; businessType: BusinessType }) {
  return (
    <div className="flex items-start gap-3 rounded-lg border p-3">
      {item.image_url && (
        <Image
          src={item.image_url}
          alt=""
          width={72}
          height={72}
          unoptimized
          className="h-[72px] w-[72px] shrink-0 rounded-md object-cover"
        />
      )}
      <div className="flex flex-1 items-start justify-between gap-4">
        <div>
          <p className="font-medium">{item.name}</p>
          {item.description && <p className="text-sm text-muted-foreground">{item.description}</p>}
          {businessType === "barber" && item.duration_minutes && (
            <p className="text-xs text-muted-foreground">{item.duration_minutes} dk</p>
          )}
        </div>
        <p className="shrink-0 font-medium">{Number(item.price).toFixed(2)} ₺</p>
      </div>
    </div>
  );
}
