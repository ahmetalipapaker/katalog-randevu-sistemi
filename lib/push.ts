import webpush from "web-push";
import { createAdminClient } from "@/lib/supabase/admin";

// Server-only: sends Web Push notifications to every device a business owner
// turned notifications on for. Uses the service-role client, so callers must
// only pass a business id they already trust (a new booking for it, or the
// signed-in owner's own business).

export type PushPayload = { title: string; body: string; url: string; tag?: string };

let configured: boolean | null = null;
function configure(): boolean {
  if (configured !== null) return configured;
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT;
  configured = Boolean(publicKey && privateKey && subject);
  if (configured) webpush.setVapidDetails(subject!, publicKey!, privateKey!);
  return configured;
}

export function isPushConfigured(): boolean {
  return configure();
}

/** Returns how many devices the notification reached. Never throws. */
export async function sendPushToBusiness(businessId: string, payload: PushPayload): Promise<number> {
  if (!configure()) return 0;
  try {
    const admin = createAdminClient();
    const { data: subs } = await admin
      .from("push_subscriptions")
      .select("id, endpoint, p256dh, auth")
      .eq("business_id", businessId);
    if (!subs?.length) return 0;

    const body = JSON.stringify(payload);
    const results = await Promise.allSettled(
      subs.map((s) =>
        webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, body, {
          TTL: 60 * 60 * 12,
          urgency: "high",
        })
      )
    );

    // Devices that uninstalled the app or revoked permission answer 404/410:
    // drop them so we stop trying.
    const gone = subs
      .filter((_, i) => {
        const r = results[i];
        const code = r.status === "rejected" ? (r.reason as { statusCode?: number })?.statusCode : undefined;
        return code === 404 || code === 410;
      })
      .map((s) => s.id);
    if (gone.length) await admin.from("push_subscriptions").delete().in("id", gone);

    return results.filter((r) => r.status === "fulfilled").length;
  } catch (err) {
    console.error("push send failed", err);
    return 0;
  }
}
