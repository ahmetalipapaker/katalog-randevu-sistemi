import type { ReactNode } from "react";

export function PageHeader({ title, description }: { title: string; description?: ReactNode }) {
  return (
    <div className="header-pattern relative overflow-hidden rounded-lg px-6 py-7">
      <div className="relative z-10 max-w-full sm:max-w-[50%]">
        <h1 className="text-2xl font-semibold text-primary-foreground">{title}</h1>
        {description && <p className="mt-1 text-sm text-primary-foreground/85">{description}</p>}
      </div>
    </div>
  );
}
