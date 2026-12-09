"use client";

import { useEffect, useState, useTransition } from "react";
import { Bell, BellOff, Check, Share, SquarePlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { removePushSubscription, savePushSubscription, sendTestPush } from "@/lib/actions/push";
import type { PushResult } from "@/lib/push";
import { PUSH_STATUS_EVENT } from "@/components/dashboard/PushStatusBell";

function describeFailure(res: PushResult): string {
  const p = res.problem;
  if (p === "missing-env") return `Sunucu ayarı eksik: ${res.missing?.join(", ")}. Vercel'deki ortam değişkenlerini kontrol et.`;
  if (p === "invalid-keys") return "Sunucudaki bildirim anahtarı hatalı görünüyor (eksik ya da yanlış kopyalanmış olabilir).";
  if (p === "no-devices") return "Bu işletmeye kayıtlı cihaz bulunamadı. Bildirimleri kapatıp yeniden aç.";
  if (p === "rejected-403")
    return "Bildirim servisi reddetti (403): sunucudaki gizli anahtar, açık anahtarla eşleşmiyor.";
  if (p?.startsWith("rejected-")) return `Bildirim servisi reddetti (${p.slice(9)}). Bildirimleri kapatıp yeniden aç.`;
  return "Gönderilemedi. Biraz sonra tekrar dene.";
}

function announce() {
  window.dispatchEvent(new Event(PUSH_STATUS_EVENT));
}

type State = "loading" | "unsupported" | "ios-install" | "denied" | "off" | "on";

function urlBase64ToUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

function isIos() {
  return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

function isStandalone() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

async function getRegistration() {
  return navigator.serviceWorker.register("/sw.js", { scope: "/" });
}

/**
 * "overview" hides itself once notifications are on (nothing left to do);
 * "settings" always shows, with test and turn-off controls.
 */
export function PushNotificationsCard({ variant = "overview" }: { variant?: "overview" | "settings" }) {
  const [state, setState] = useState<State>("loading");
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

  useEffect(() => {
    (async () => {
      const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
      if (!supported || !publicKey) {
        setState(isIos() && !isStandalone() ? "ios-install" : "unsupported");
        return;
      }
      if (Notification.permission === "denied") {
        setState("denied");
        return;
      }
      try {
        const reg = await getRegistration();
        const existing = await reg.pushManager.getSubscription();
        if (existing && Notification.permission === "granted") {
          // Re-save in case the device was cleared on the server side.
          await savePushSubscription(existing.toJSON(), navigator.userAgent);
          setState("on");
        } else {
          setState("off");
        }
      } catch {
        setState("unsupported");
      }
    })();
  }, [publicKey]);

  function enable() {
    setMessage(null);
    startTransition(async () => {
      try {
        const permission = await Notification.requestPermission();
        if (permission !== "granted") {
          setState(permission === "denied" ? "denied" : "off");
          return;
        }
        const reg = await getRegistration();
        await navigator.serviceWorker.ready;
        const sub =
          (await reg.pushManager.getSubscription()) ??
          (await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(publicKey!),
          }));
        const { error } = await savePushSubscription(sub.toJSON(), navigator.userAgent);
        if (error) {
          setMessage(error);
          return;
        }
        setState("on");
        announce();
        const res = await sendTestPush();
        setMessage(
          res.sent > 0
            ? "Bildirimler açıldı ve bir deneme bildirimi gönderildi. Gelmediyse Ayarlar → Bildirimler bölümündeki nota bak."
            : `Bildirimler açıldı ama deneme gönderilemedi. ${describeFailure(res)}`
        );
      } catch {
        setMessage("Bildirimler açılamadı. Sayfayı yenileyip tekrar dene.");
      }
    });
  }

  function disable() {
    setMessage(null);
    startTransition(async () => {
      const reg = await navigator.serviceWorker.getRegistration("/");
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await removePushSubscription(sub.endpoint);
        await sub.unsubscribe();
      }
      setState("off");
      announce();
    });
  }

  function test() {
    setMessage(null);
    startTransition(async () => {
      const res = await sendTestPush();
      setMessage(res.sent > 0 ? "Deneme bildirimi gönderildi, birkaç saniye içinde gelmeli." : describeFailure(res));
    });
  }

  if (state === "loading") return null;
  if (variant === "overview" && (state === "on" || state === "unsupported")) {
    return message ? <p className="fade-up text-sm text-muted-foreground">{message}</p> : null;
  }

  return (
    <div className="fade-up flex flex-col gap-3 rounded-xl border bg-card p-4 sm:flex-row sm:items-center">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground">
        {state === "on" ? <Check className="h-5 w-5" /> : state === "denied" ? <BellOff className="h-5 w-5" /> : <Bell className="h-5 w-5" />}
      </span>

      <div className="min-w-0 flex-1 text-sm">
        {state === "off" && (
          <>
            <p className="font-medium">Yeni rezervasyonlarda telefonuna bildirim gelsin</p>
            <p className="text-muted-foreground">Panel kapalıyken bile haberin olur, rezervasyonu hemen onaylarsın.</p>
          </>
        )}
        {state === "on" && (
          <>
            <p className="font-medium">Bildirimler bu cihazda açık</p>
            <p className="text-muted-foreground">Yeni rezervasyon geldiğinde bildirim alacaksın.</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Deneme bildirimi gelmiyorsa: bilgisayarda Windows&apos;un &quot;Rahatsız etmeyin&quot; modunu ve Ayarlar → Sistem →
              Bildirimler&apos;de tarayıcının iznini kontrol et. Telefonda uygulamanın bildirim izninin açık olduğuna bak.
            </p>
          </>
        )}
        {state === "denied" && (
          <>
            <p className="font-medium">Bildirim izni kapalı</p>
            <p className="text-muted-foreground">
              Telefonunun ayarlarından bu uygulamaya (ya da tarayıcına) bildirim izni ver, sonra sayfayı yenile.
            </p>
          </>
        )}
        {state === "ios-install" && (
          <>
            <p className="font-medium">iPhone&apos;da bildirim almak için paneli ana ekrana ekle</p>
            <ol className="mt-1 space-y-0.5 text-muted-foreground">
              <li className="flex items-center gap-1.5">
                1. Safari&apos;de alttaki <Share className="inline h-4 w-4" aria-label="Paylaş" /> Paylaş&apos;a dokun
              </li>
              <li className="flex items-center gap-1.5">
                2. <SquarePlus className="inline h-4 w-4" aria-hidden /> &quot;Ana Ekrana Ekle&quot;yi seç
              </li>
              <li>3. Ana ekrandaki Panel simgesinden aç ve buradan bildirimleri aç</li>
            </ol>
          </>
        )}
        {state === "unsupported" && (
          <>
            <p className="font-medium">Bu tarayıcı bildirim desteklemiyor</p>
            <p className="text-muted-foreground">Telefonunda Chrome (Android) ya da Safari (iPhone) ile dene.</p>
          </>
        )}
        {message && <p className="mt-1 text-primary">{message}</p>}
      </div>

      {state === "off" && (
        <Button size="sm" onClick={enable} disabled={pending} className="shrink-0 gap-1.5">
          <Bell className="h-4 w-4" />
          {pending ? "Açılıyor..." : "Bildirimleri aç"}
        </Button>
      )}
      {state === "on" && variant === "settings" && (
        <div className="flex shrink-0 gap-2">
          <Button size="sm" variant="outline" onClick={test} disabled={pending}>
            Deneme gönder
          </Button>
          <Button size="sm" variant="ghost" onClick={disable} disabled={pending}>
            Kapat
          </Button>
        </div>
      )}
    </div>
  );
}
