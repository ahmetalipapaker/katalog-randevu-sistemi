"use client";

import { useState, useTransition } from "react";
import { ChevronDown, Lightbulb, Sparkles, Star, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { CATALOG_GOLDEN_RULES, type CoachResult, type CoachSeverity } from "@/lib/catalog-coach";
import { applyCatalogLayout, proposeCatalogLayout, type LayoutProposal } from "@/lib/actions/catalog-coach";

const SEVERITY_STYLE: Record<CoachSeverity, { dot: string; label: string }> = {
  high: { dot: "bg-red-500", label: "Önemli" },
  medium: { dot: "bg-amber-500", label: "Önerilir" },
  low: { dot: "bg-sky-500", label: "İpucu" },
};

const VISIBLE_TASKS = 4;

function scoreLabel(score: number) {
  if (score >= 9) return { text: "Harika görünüyor", tone: "text-green-700" };
  if (score >= 7) return { text: "İyi, birkaç dokunuş kaldı", tone: "text-green-700" };
  if (score >= 4) return { text: "Geliştirilebilir", tone: "text-amber-700" };
  return { text: "Biraz emek istiyor", tone: "text-red-700" };
}

export function CatalogCoachCard({ result, hasItems }: { result: CoachResult; hasItems: boolean }) {
  const [showAll, setShowAll] = useState(false);
  const [proposal, setProposal] = useState<LayoutProposal | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const label = scoreLabel(result.score);
  const tasks = showAll ? result.tasks : result.tasks.slice(0, VISIBLE_TASKS);

  function propose() {
    setMessage(null);
    startTransition(async () => {
      const res = await proposeCatalogLayout();
      if ("error" in res) setMessage(res.error);
      else setProposal(res.proposal);
    });
  }

  function apply() {
    if (!proposal) return;
    startTransition(async () => {
      const res = await applyCatalogLayout({
        categoryOrder: proposal.categoryOrder.map((c) => c.id),
        featured: proposal.featured.map((i) => i.id),
      });
      if (res.error) setMessage(res.error);
      else {
        setProposal(null);
        setMessage("Uygulandı. Müşteri sayfan yeni düzenle açılıyor.");
      }
    });
  }

  return (
    <section className="rounded-xl border bg-card p-4 shadow-sm" aria-labelledby="coach-heading">
      <div className="flex flex-wrap items-center gap-4">
        <div
          className="relative flex h-16 w-16 shrink-0 items-center justify-center rounded-full"
          style={{
            background: `conic-gradient(hsl(var(--primary)) ${result.score * 36}deg, hsl(var(--muted)) 0deg)`,
          }}
          aria-hidden
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-card text-sm font-semibold">
            {result.score}/10
          </div>
        </div>
        <div className="min-w-0 flex-1">
          <h2 id="coach-heading" className="flex items-center gap-1.5 font-semibold">
            <Lightbulb className="h-4 w-4 text-primary" aria-hidden />
            Katalog Koçu
          </h2>
          <p className={cn("text-sm font-medium", label.tone)}>
            Katalog sağlığı {result.score}/10 · {label.text}
          </p>
          <p className="text-xs text-muted-foreground">
            Kataloğunun düzenine ve müşterilerin son 30 günde neye baktığına göre hazırlanır.
          </p>
        </div>
        {hasItems && (
          <Button size="sm" variant="outline" onClick={propose} disabled={pending}>
            <Wand2 className="mr-1.5 h-4 w-4" />
            {pending && !proposal ? "Hazırlanıyor..." : "Benim için düzenle"}
          </Button>
        )}
      </div>

      {proposal && (
        <div className="mt-4 space-y-3 rounded-lg border border-primary/40 bg-primary/5 p-3 text-sm">
          <p className="flex items-center gap-1.5 font-medium">
            <Sparkles className="h-4 w-4 text-primary" aria-hidden />
            Önerilen düzen (sen onaylamadan hiçbir şey değişmez)
          </p>
          {proposal.categoryOrder.length > 0 && (
            <div>
              <p className="text-xs font-medium text-muted-foreground">Kategori sırası</p>
              <ol className="mt-1 list-decimal space-y-0.5 pl-5">
                {proposal.categoryOrder.map((c) => (
                  <li key={c.id}>{c.name}</li>
                ))}
              </ol>
            </div>
          )}
          <div>
            <p className="text-xs font-medium text-muted-foreground">⭐ Öne çıkanlar</p>
            <p className="mt-1">{proposal.featured.map((i) => i.name).join(", ") || "Öneri yok"}</p>
            {proposal.previousFeatured.length > 0 && (
              <p className="text-xs text-muted-foreground">
                Şu an öne çıkanlar: {proposal.previousFeatured.map((i) => i.name).join(", ")}
              </p>
            )}
          </div>
          {proposal.notes.length > 0 && (
            <ul className="list-disc space-y-0.5 pl-5 text-muted-foreground">
              {proposal.notes.map((n, i) => (
                <li key={i}>{n}</li>
              ))}
            </ul>
          )}
          <div className="flex gap-2">
            <Button size="sm" onClick={apply} disabled={pending}>
              {pending ? "Uygulanıyor..." : "Uygula"}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setProposal(null)} disabled={pending}>
              Vazgeç
            </Button>
          </div>
        </div>
      )}
      {message && <p className="mt-3 text-sm text-muted-foreground">{message}</p>}

      {result.tasks.length > 0 ? (
        <ul className="mt-4 divide-y rounded-lg border">
          {tasks.map((task) => (
            <li key={task.id} className="flex flex-col gap-2 p-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex gap-2.5">
                <span
                  className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", SEVERITY_STYLE[task.severity].dot)}
                  title={SEVERITY_STYLE[task.severity].label}
                />
                <div>
                  <p className="text-sm font-medium">{task.title}</p>
                  <p className="text-sm text-muted-foreground">{task.detail}</p>
                </div>
              </div>
              {task.action && (
                <a
                  href={task.action.href}
                  className="shrink-0 self-start rounded-md border px-2.5 py-1 text-xs font-medium transition-colors hover:bg-accent sm:ml-3"
                >
                  {task.action.label}
                </a>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 rounded-lg border bg-green-50 p-3 text-sm text-green-800">
          Kataloğun çok iyi düzenlenmiş. Yeni ürün ekledikçe koç tekrar bakar.
        </p>
      )}
      {result.tasks.length > VISIBLE_TASKS && (
        <button
          type="button"
          onClick={() => setShowAll((v) => !v)}
          className="mt-2 flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", showAll && "rotate-180")} />
          {showAll ? "Daha az göster" : `Tümünü göster (${result.tasks.length})`}
        </button>
      )}

      {result.template && (
        <div className="mt-4 rounded-lg border border-dashed p-3 text-sm">
          <p className="font-medium">Önerilen kategori düzeni</p>
          <p className="mt-1 text-muted-foreground">
            <Star className="mr-1 inline h-3.5 w-3.5 text-primary" fill="currentColor" aria-hidden />
            Öne Çıkanlar (otomatik, ⭐ ile seçtiklerin) → {result.template.join(" → ")}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Bu kategorileri aşağıdaki &quot;Kategori Ekle&quot; ile oluştur, ürünlerini içlerine taşı.
          </p>
        </div>
      )}

      <details className="mt-4 text-sm">
        <summary className="cursor-pointer font-medium">İyi bir katalog nasıl olur?</summary>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-muted-foreground">
          {CATALOG_GOLDEN_RULES.map((rule) => (
            <li key={rule}>{rule}</li>
          ))}
        </ul>
      </details>
    </section>
  );
}
