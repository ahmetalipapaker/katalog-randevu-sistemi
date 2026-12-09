"use server";

import { getCurrentBusiness } from "@/lib/data/business";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendPushToBusiness } from "@/lib/push";

type SubscriptionJSON = { endpoint?: string; keys?: { p256dh?: string; auth?: string } };

function isValid(sub: SubscriptionJSON): sub is { endpoint: string; keys: { p256dh: string; auth: string } } {
  return (
    typeof sub?.endpoint === "string" &&
    sub.endpoint.startsWith("https://") &&
    sub.endpoint.length < 2000 &&
    typeof sub.keys?.p256dh === "string" &&
    typeof sub.keys?.auth === "string" &&
    sub.keys.p256dh.length < 200 &&
    sub.keys.auth.length < 100
  );
}

export async function savePushSubscription(sub: SubscriptionJSON, userAgent: string): Promise<{ error: string | null }> {
  const business = await getCurrentBusiness();
  if (!business) return { error: "Oturum bulunamadı, lütfen yeniden giriş yap." };
  if (!isValid(sub)) return { error: "Bu cihazdan gelen bildirim bilgisi geçersiz." };

  // Ownership is checked above; the admin client lets a device that was
  // previously linked to another account be moved to this one.
  const { error } = await createAdminClient()
    .from("push_subscriptions")
    .upsert(
      {
        business_id: business.id,
        endpoint: sub.endpoint,
        p256dh: sub.keys.p256dh,
        auth: sub.keys.auth,
        user_agent: userAgent.slice(0, 300),
      },
      { onConflict: "endpoint" }
    );
  if (error) return { error: "Bildirimler açılamadı. Biraz sonra tekrar dene." };
  return { error: null };
}

export async function removePushSubscription(endpoint: string): Promise<void> {
  const business = await getCurrentBusiness();
  if (!business || typeof endpoint !== "string") return;
  await createAdminClient()
    .from("push_subscriptions")
    .delete()
    .eq("business_id", business.id)
    .eq("endpoint", endpoint);
}

export async function sendTestPush(): Promise<{ sent: number }> {
  const business = await getCurrentBusiness();
  if (!business) return { sent: 0 };
  const sent = await sendPushToBusiness(business.id, {
    title: `${business.name}: Deneme bildirimi`,
    body: "Bildirimler çalışıyor. Yeni rezervasyonlar böyle görünecek.",
    url: "/dashboard/appointments",
    tag: "test",
  });
  return { sent };
}
