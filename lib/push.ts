import webpush from "web-push";
import { createAdminClient } from "@/lib/supabase/admin";

// Server-only: sends Web Push notifications to every device a business owner
// turned notifications on for. Uses the service-role client, so callers must
// only pass a business id they already trust (a new booking for it, or the
// signed-in owner's own business).

export type PushPayload = {
  title: string;
  body: string;
  url: string;
  tag?: string;
  /** "increment" bumps the pending count on the installed app's icon. */
  badge?: "increment";
};

/** Why a send reached no device; shown to the owner on a failed test send. */
export type PushProblem =
  | "missing-env" // one of the three VAPID variables is not set on the server
  | "invalid-keys" // a key is set but malformed (copy/paste error)
  | "no-devices" // this business has no saved device
  | `rejected-${number}` // push service refused, e.g. 403 = public/private keys don't match
  | "error";

export type PushResult = { sent: number; problem?: PushProblem; missing?: string[] };

// Tolerates stray spaces or quotes picked up when pasting into a hosting panel.
function env(name: string): string | undefined {
  const v = process.env[name]?.trim().replace(/^["']|["']$/g, "");
  return v || undefined;
}

let config: { ok: true } | { ok: false; problem: PushProblem; missing?: string[] } | null = null;
function configure() {
  if (config) return config;
  const keys = {
    NEXT_PUBLIC_VAPID_PUBLIC_KEY: env("NEXT_PUBLIC_VAPID_PUBLIC_KEY"),
    VAPID_PRIVATE_KEY: env("VAPID_PRIVATE_KEY"),
    VAPID_SUBJECT: env("VAPID_SUBJECT"),
  };
  const missing = Object.entries(keys)
    .filter(([, v]) => !v)
    .map(([k]) => k);
  if (missing.length) {
    console.error("push not configured, missing:", missing.join(", "));
    config = { ok: false, problem: "missing-env", missing };
    return config;
  }
  try {
    webpush.setVapidDetails(keys.VAPID_SUBJECT!, keys.NEXT_PUBLIC_VAPID_PUBLIC_KEY!, keys.VAPID_PRIVATE_KEY!);
    config = { ok: true };
  } catch (err) {
    console.error("push keys invalid:", err instanceof Error ? err.message : err);
    config = { ok: false, problem: "invalid-keys" };
  }
  return config;
}

/** Sends to every saved device of the business. Never throws. */
export async function sendPushToBusiness(businessId: string, payload: PushPayload): Promise<PushResult> {
  const cfg = configure();
  if (!cfg.ok) return { sent: 0, problem: cfg.problem, missing: cfg.missing };
  try {
    const admin = createAdminClient();
    const { data: subs } = await admin
      .from("push_subscriptions")
      .select("id, endpoint, p256dh, auth")
      .eq("business_id", businessId);
    if (!subs?.length) return { sent: 0, problem: "no-devices" };

    const body = JSON.stringify(payload);
    const results = await Promise.allSettled(
      subs.map((s) =>
        webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, body, {
          TTL: 60 * 60 * 12,
          urgency: "high",
        })
      )
    );
    const codeOf = (r: PromiseSettledResult<unknown>) =>
      r.status === "rejected" ? (r.reason as { statusCode?: number })?.statusCode : undefined;

    // Devices that uninstalled the app or revoked permission answer 404/410:
    // drop them so we stop trying.
    const gone = subs.filter((_, i) => [404, 410].includes(codeOf(results[i]) ?? 0)).map((s) => s.id);
    if (gone.length) await admin.from("push_subscriptions").delete().in("id", gone);

    // Anything else (403 = key mismatch, 413, 5xx) shows up in the server logs.
    let firstCode: number | undefined;
    results.forEach((r) => {
      if (r.status !== "rejected") return;
      const code = codeOf(r);
      firstCode ??= code;
      if (code !== 404 && code !== 410) {
        const err = r.reason as { body?: string };
        console.error("push rejected", code, err?.body ?? String(r.reason));
      }
    });

    const sent = results.filter((r) => r.status === "fulfilled").length;
    if (sent > 0) return { sent };
    return { sent: 0, problem: firstCode ? `rejected-${firstCode}` : "error" };
  } catch (err) {
    console.error("push send failed", err);
    return { sent: 0, problem: "error" };
  }
}
