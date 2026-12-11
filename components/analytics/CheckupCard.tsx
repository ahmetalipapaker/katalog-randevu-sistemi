"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { RefreshCw, Sparkles, Stethoscope } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { refreshCheckupSummary } from "@/lib/actions/checkup";
import { isCheckupStale, type CheckupSummary } from "@/lib/analytics/checkup-summary";
import type { CheckupFinding, CheckupLevel } from "@/lib/analytics/checkup";

const LEVEL: Record<CheckupLevel, { label: string; icon: string; ring: string }> = {
  urgent: { label: "Acil", icon: "🔴", ring: "border-red-200 bg-red-50/60" },
  opportunity: { label: "Fırsat", icon: "🟡", ring: "border-amber-200 bg-amber-50/60" },
  good: { label: "İyi gidiyor", icon: "🟢", ring: "border-green-200 bg-green-50/60" },
};

export function CheckupCard({ findings, cached }: { findings: CheckupFinding[]; cached: CheckupSummary | null }) {
  const [summary, setSummary] = useState<CheckupSummary | null>(cached);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function refresh(force: boolean) {
    setError(null);
    startTransition(async () => {
      const res = await refreshCheckupSummary(force);
      if ("error" in res) setError(res.error);
      else setSummary(res.summary);
    });
  }

  // Weekly: an old or missing summary is rebuilt in the background after the page shows.
  useEffect(() => {
    if (isCheckupStale(cached)) refresh(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const counts = {
    urgent: findings.filter((f) => f.level === "urgent").length,
    opportunity: findings.filter((f) => f.level === "opportunity").length,
    good: findings.filter((f) => f.level === "good").length,
  };

  return (
    <section className="space-y-4 rounded-xl border border-primary/40 bg-card p-4 shadow-sm" aria-labelledby="checkup-heading">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="checkup-heading" className="flex items-center gap-2 font-semibold">
            <Stethoscope className="h-4 w-4 text-primary" aria-hidden />
            İşletme Check-up
          </h2>
          <p className="text-xs text-muted-foreground">
            Bu ayın verilerine göre: {counts.urgent} acil, {counts.opportunity} fırsat, {counts.good} iyi giden.
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={() => refresh(true)} disabled={pending}>
          <RefreshCw className={cn("mr-1.5 h-3.5 w-3.5", pending && "animate-spin")} />
          Yeniden analiz et
        </Button>
      </div>

      <div className="rounded-lg bg-primary/5 p-3 text-sm">
        <p className="mb-1 flex items-center gap-1.5 text-xs font-medium text-primary">
          <Sparkles className="h-3.5 w-3.5" aria-hidden />
          Yapay zekâ özeti
        </p>
        {summary ? (
          <div className="space-y-2">
            <p>{summary.summary}</p>
            {summary.actions.length > 0 && (
              <div>
                <p className="text-xs font-medium text-muted-foreground">Bu hafta yapman gerekenler</p>
                <ol className="mt-1 list-decimal space-y-0.5 pl-5">
                  {summary.actions.map((a, i) => (
                    <li key={i}>{a}</li>
                  ))}
                </ol>
              </div>
            )}
            {summary.commentTheme && (
              <p className="text-muted-foreground">
                <span className="font-medium text-foreground">Yorumlardan: </span>
                {summary.commentTheme}
              </p>
            )}
            <p className="text-[11px] text-muted-foreground">
              {new Date(summary.generatedAt).toLocaleDateString("tr-TR", { day: "numeric", month: "long" })} tarihinde
              hazırlandı · haftada bir yenilenir.
            </p>
          </div>
        ) : pending ? (
          <p className="text-muted-foreground">Verilerin inceleniyor, birkaç saniye sürer...</p>
        ) : (
          <p className="text-muted-foreground">Özet henüz hazır değil.</p>
        )}
        {error && <p className="mt-2 text-xs text-destructive">{error}</p>}
      </div>

      {findings.length === 0 ? (
        <p className="text-sm text-muted-foreground">Belirgin bir sorun bulunmadı. Veri biriktikçe check-up daha ayrıntılı olur.</p>
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2">
          {findings.map((f) => (
            <li key={f.id} className={cn("flex flex-col gap-2 rounded-lg border p-3", LEVEL[f.level].ring)}>
              <p className="text-[11px] font-medium text-muted-foreground">
                <span aria-hidden>{LEVEL[f.level].icon}</span> {LEVEL[f.level].label}
              </p>
              <p className="text-sm font-medium">{f.title}</p>
              <p className="text-sm text-muted-foreground">{f.detail}</p>
              {f.action && (
                <Link
                  href={f.action.href}
                  className="mt-auto self-start rounded-md border bg-card px-2.5 py-1 text-xs font-medium transition-colors hover:bg-accent"
                >
                  {f.action.label}
                </Link>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
