import Link from "next/link";
import { Check, ChevronRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface SetupStep {
  label: string;
  done: boolean;
  href: string;
}

export function SetupProgressCard({ steps }: { steps: SetupStep[] }) {
  const doneCount = steps.filter((s) => s.done).length;
  if (doneCount === steps.length) return null;

  const percent = Math.round((doneCount / steps.length) * 100);
  const nextStep = steps.find((s) => !s.done)!;

  return (
    <div className="flex flex-col gap-4 rounded-xl bg-accent p-4 sm:flex-row sm:items-center">
      <div
        className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full"
        style={{ background: `conic-gradient(hsl(var(--primary)) ${percent}%, hsl(var(--card)) 0)` }}
        role="img"
        aria-label={`Sayfan yüzde ${percent} hazır`}
      >
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-accent text-sm font-semibold text-accent-foreground">
          %{percent}
        </span>
      </div>

      <div className="min-w-0 flex-1">
        <p className="font-medium text-accent-foreground">Sayfan neredeyse hazır</p>
        <ul className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {steps.map((step) => (
            <li key={step.label}>
              {step.done ? (
                <span className="flex items-center gap-1 text-muted-foreground line-through decoration-muted-foreground/50">
                  <Check className="h-3.5 w-3.5 text-primary" aria-hidden />
                  {step.label}
                </span>
              ) : (
                <Link href={step.href} className="text-foreground underline-offset-2 hover:underline">
                  {step.label}
                </Link>
              )}
            </li>
          ))}
        </ul>
      </div>

      <Link href={nextStep.href} className={cn(buttonVariants({ size: "sm" }), "shrink-0 gap-1")}>
        Devam et
        <ChevronRight className="h-4 w-4" />
      </Link>
    </div>
  );
}
