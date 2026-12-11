"use client";

import { useState, useTransition } from "react";
import { Camera, Clock, History, ImageIcon, Lightbulb, PenLine, RefreshCw, Scissors, Smile, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/dashboard/CopyButton";
import { cn } from "@/lib/utils";
import {
  GOALS,
  MONTHLY_POST_LIMIT,
  PLATFORMS,
  TONES,
  type GoalKey,
  type PlatformKey,
  type PostIdea,
  type RewriteKind,
  type ToneKey,
} from "@/lib/social/ideas";
import { generatePosts, rewriteVariant, type PostVariant, type StudioResult } from "@/lib/actions/social-studio";
import type { StudioData } from "@/lib/data/social-studio";
import { PostImageMaker } from "@/components/social/PostImageMaker";

type CampaignKind = "none" | "discount" | "gift" | "custom";

const CAMPAIGN_LABELS: Record<CampaignKind, string> = {
  none: "Kampanya yok",
  discount: "İndirim",
  gift: "Hediye",
  custom: "Kendim yazayım",
};

function Chips<K extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: Record<K, string>;
  value: K;
  onChange: (key: K) => void;
}) {
  return (
    <fieldset className="space-y-1.5">
      <legend className="text-sm font-medium">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {(Object.keys(options) as K[]).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => onChange(key)}
            aria-pressed={value === key}
            className={cn(
              "rounded-full border px-3 py-1.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              value === key ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-accent"
            )}
          >
            {options[key]}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function fullText(v: PostVariant, platform: PlatformKey) {
  if (platform === "whatsapp_status" || v.hashtags.length === 0) return v.caption;
  return `${v.caption}\n\n${v.hashtags.join(" ")}`;
}

export function SocialStudio({ data }: { data: StudioData }) {
  const [mode, setMode] = useState<"ideas" | "custom">(data.ideas.length > 0 ? "ideas" : "custom");
  const [idea, setIdea] = useState<PostIdea | null>(null);
  const [customTopic, setCustomTopic] = useState("");
  const [goal, setGoal] = useState<GoalKey>("new_customers");
  const [campaignKind, setCampaignKind] = useState<CampaignKind>("none");
  const [campaignValue, setCampaignValue] = useState("");
  const [platform, setPlatform] = useState<PlatformKey>("instagram_post");
  const [tone, setTone] = useState<ToneKey>(data.defaultTone);
  const [extra, setExtra] = useState("");
  const [result, setResult] = useState<StudioResult | null>(null);
  const [used, setUsed] = useState(data.used);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [busyVariant, setBusyVariant] = useState<number | null>(null);

  const remaining = Math.max(0, MONTHLY_POST_LIMIT - used);
  const topic = mode === "ideas" ? idea?.title ?? "" : customTopic;
  const item = idea?.itemId ? data.items.find((i) => i.id === idea.itemId) : undefined;

  function pickIdea(next: PostIdea) {
    setIdea(next);
    setGoal(next.goal);
    if (next.campaign) {
      setCampaignKind("custom");
      setCampaignValue(next.campaign);
    } else {
      setCampaignKind("none");
      setCampaignValue("");
    }
    setResult(null);
  }

  function campaignText(): string {
    if (campaignKind === "none") return "";
    if (campaignKind === "discount") return campaignValue ? `%${campaignValue.replace(/%/g, "")} indirim` : "indirim";
    if (campaignKind === "gift") return campaignValue ? `Hediye: ${campaignValue}` : "hediye";
    return campaignValue;
  }

  function generate() {
    setError(null);
    startTransition(async () => {
      const res = await generatePosts({
        topic: mode === "ideas" && idea ? `${idea.title}. ${idea.why}` : customTopic,
        itemId: mode === "ideas" ? idea?.itemId ?? null : null,
        goal,
        campaign: campaignText(),
        platform,
        tone,
        extra,
      });
      if ("error" in res) setError(res.error);
      else {
        setResult(res);
        setUsed(res.used);
        window.setTimeout(() => document.getElementById("studio-result")?.scrollIntoView({ behavior: "smooth" }), 50);
      }
    });
  }

  function rewrite(index: number, kind: RewriteKind) {
    if (!result) return;
    setError(null);
    setBusyVariant(index);
    startTransition(async () => {
      const res = await rewriteVariant(result.variants[index], kind, platform, tone);
      setBusyVariant(null);
      if ("error" in res) setError(res.error);
      else {
        setUsed(res.used);
        setResult({ ...result, variants: result.variants.map((v, i) => (i === index ? res.variant : v)) });
      }
    });
  }

  return (
    <div className="space-y-6">
      {/* 1. Konu */}
      <section className="space-y-3 rounded-xl border bg-card p-4">
        <h2 className="flex items-center gap-2 font-semibold">
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-xs text-primary-foreground">
            1
          </span>
          Ne paylaşalım?
        </h2>
        <div className="flex gap-2">
          <Button
            size="sm"
            variant={mode === "ideas" ? "default" : "outline"}
            onClick={() => setMode("ideas")}
            disabled={data.ideas.length === 0}
          >
            <Lightbulb className="mr-1.5 h-4 w-4" />
            Verilerime göre öner
          </Button>
          <Button size="sm" variant={mode === "custom" ? "default" : "outline"} onClick={() => setMode("custom")}>
            <PenLine className="mr-1.5 h-4 w-4" />
            Kendi isteğim
          </Button>
        </div>

        {mode === "ideas" ? (
          <div className="grid gap-2 sm:grid-cols-2">
            {data.ideas.map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => pickIdea(option)}
                aria-pressed={idea?.id === option.id}
                className={cn(
                  "rounded-lg border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  idea?.id === option.id ? "border-primary bg-primary/5 ring-1 ring-primary" : "hover:bg-accent"
                )}
              >
                <p className="text-sm font-medium">{option.title}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">{option.why}</p>
              </button>
            ))}
          </div>
        ) : (
          <textarea
            value={customTopic}
            onChange={(e) => setCustomTopic(e.target.value)}
            maxLength={300}
            rows={3}
            placeholder="Örn: Yılbaşı için 2 al 1 öde kampanyası duyurusu"
            className="w-full rounded-lg border bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        )}
      </section>

      {/* 2. Sorular */}
      <section className="space-y-4 rounded-xl border bg-card p-4">
        <h2 className="flex items-center gap-2 font-semibold">
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-xs text-primary-foreground">
            2
          </span>
          Birkaç hızlı soru
        </h2>
        <Chips label="Amacın ne?" options={GOALS} value={goal} onChange={setGoal} />
        <div className="space-y-2">
          <Chips
            label="Kampanya var mı?"
            options={CAMPAIGN_LABELS}
            value={campaignKind}
            onChange={(k) => {
              setCampaignKind(k);
              if (k === "none") setCampaignValue("");
            }}
          />
          {campaignKind !== "none" && (
            <input
              value={campaignValue}
              onChange={(e) => setCampaignValue(e.target.value)}
              maxLength={120}
              inputMode={campaignKind === "discount" ? "numeric" : "text"}
              placeholder={
                campaignKind === "discount"
                  ? "Yüzde kaç? Örn: 20"
                  : campaignKind === "gift"
                    ? "Ne hediye? Örn: Kahve yanında kurabiye"
                    : "Örn: Cuma 14-17 arası tüm tatlılar 2 al 1 öde"
              }
              className="w-full rounded-lg border bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          )}
        </div>
        <Chips label="Nerede paylaşacaksın?" options={PLATFORMS} value={platform} onChange={setPlatform} />
        <Chips label="Hangi tonda?" options={TONES} value={tone} onChange={setTone} />
        <div className="space-y-1.5">
          <label htmlFor="studio-extra" className="text-sm font-medium">
            Eklemek istediğin bir şey var mı? <span className="font-normal text-muted-foreground">(isteğe bağlı)</span>
          </label>
          <input
            id="studio-extra"
            value={extra}
            onChange={(e) => setExtra(e.target.value)}
            maxLength={300}
            placeholder="Örn: Sadece bu hafta sonu geçerli, paket servis de var"
            className="w-full rounded-lg border bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={generate} disabled={pending || !topic.trim() || remaining === 0}>
            <Sparkles className="mr-1.5 h-4 w-4" />
            {pending && busyVariant === null ? "Yazılıyor..." : "Paylaşımları hazırla"}
          </Button>
          <span className="text-xs text-muted-foreground">
            Bu ay {remaining} hakkın kaldı. Her hazırlama ve yeniden yazma 1 hak.
          </span>
        </div>
        {!topic.trim() && (
          <p className="text-xs text-muted-foreground">Önce yukarıdan bir fikir seç ya da ne paylaşmak istediğini yaz.</p>
        )}
        {error && <p className="text-sm text-destructive">{error}</p>}
      </section>

      {/* 3. Sonuç */}
      {result && (
        <section id="studio-result" className="scroll-mt-6 space-y-4">
          <h2 className="font-semibold">Hazır paylaşımlar</h2>
          <div className="grid gap-3 rounded-xl border bg-muted/30 p-4 text-sm sm:grid-cols-2">
            <p className="flex gap-2">
              <Camera className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
              <span>
                <span className="font-medium">Fotoğraf: </span>
                {result.photoTip}
              </span>
            </p>
            <p className="flex gap-2">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
              <span>
                <span className="font-medium">Ne zaman: </span>
                {data.bestTime}
              </span>
            </p>
          </div>

          {result.variants.map((v, index) => (
            <article key={index} className="space-y-3 rounded-xl border bg-card p-4">
              <p className="text-xs font-medium text-muted-foreground">Versiyon {index + 1}</p>
              <p className="whitespace-pre-line text-sm">{v.caption}</p>
              {platform !== "whatsapp_status" && v.hashtags.length > 0 && (
                <p className="text-sm text-primary">{v.hashtags.join(" ")}</p>
              )}
              {v.storyText && (
                <div className="rounded-lg bg-zinc-900 px-3 py-4 text-center text-base font-semibold text-white">
                  {v.storyText}
                  <p className="mt-1 text-[10px] font-normal text-white/60">Story üstüne yazılacak metin</p>
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                <CopyButton text={fullText(v, platform)} label="Metni kopyala" />
                {v.storyText && platform === "instagram_story" && <CopyButton text={v.storyText} label="Story metnini kopyala" />}
                <Button size="sm" variant="outline" disabled={pending} onClick={() => rewrite(index, "shorter")}>
                  <Scissors className="mr-1.5 h-3.5 w-3.5" />
                  Daha kısa
                </Button>
                <Button size="sm" variant="outline" disabled={pending} onClick={() => rewrite(index, "funnier")}>
                  <Smile className="mr-1.5 h-3.5 w-3.5" />
                  Daha esprili
                </Button>
                <Button size="sm" variant="outline" disabled={pending} onClick={() => rewrite(index, "fresh")}>
                  <RefreshCw className={cn("mr-1.5 h-3.5 w-3.5", busyVariant === index && "animate-spin")} />
                  Yeniden yaz
                </Button>
              </div>
            </article>
          ))}
          <div className="space-y-3 rounded-xl border bg-card p-4">
            <h3 className="flex items-center gap-2 font-semibold">
              <ImageIcon className="h-4 w-4 text-primary" aria-hidden />
              Görsel hazırla
            </h3>
            <PostImageMaker
              key={result.link + result.variants.map((v) => v.storyText).join("|")}
              brand={data.brand}
              items={data.items}
              defaultItemId={item?.id}
              defaultFormat={platform === "instagram_post" ? "post" : "story"}
              headlines={result.variants.map((v) => v.storyText).filter(Boolean)}
            />
          </div>
          <p className="text-xs text-muted-foreground">
            Metinlerdeki link ({result.link}) kimin nereden geldiğini Analiz&apos;de görebilmen için kaynak etiketi
            taşıyor.
          </p>
        </section>
      )}

      {!result && (
        <details className="rounded-xl border bg-card p-4">
          <summary className="flex cursor-pointer items-center gap-2 font-semibold">
            <ImageIcon className="h-4 w-4" aria-hidden />
            Sadece görsel hazırla <span className="text-xs font-normal text-muted-foreground">(hak harcamaz)</span>
          </summary>
          <div className="mt-4">
            <PostImageMaker
              key={idea?.id ?? "none"}
              brand={data.brand}
              items={data.items}
              defaultItemId={item?.id}
              defaultFormat="story"
              headlines={idea ? [idea.title] : []}
            />
          </div>
        </details>
      )}

      {/* Geçmiş */}
      {data.history.length > 0 && (
        <details className="rounded-xl border bg-card p-4">
          <summary className="flex cursor-pointer items-center gap-2 font-semibold">
            <History className="h-4 w-4" aria-hidden />
            Önceki paylaşımların ({data.history.length})
          </summary>
          <ul className="mt-3 divide-y">
            {data.history.map((h) => (
              <li key={h.id} className="space-y-1 py-3 text-sm">
                <p className="text-xs text-muted-foreground">
                  {new Date(h.createdAt).toLocaleDateString("tr-TR", { day: "numeric", month: "long" })} ·{" "}
                  {h.platform && h.platform in PLATFORMS ? PLATFORMS[h.platform as PlatformKey] : ""} · {h.topic}
                </p>
                <p className="line-clamp-3 whitespace-pre-line">{h.caption}</p>
                {h.caption && <CopyButton text={[h.caption, h.hashtags.join(" ")].filter(Boolean).join("\n\n")} />}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
