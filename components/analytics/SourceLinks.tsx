"use client";

import { useEffect, useState } from "react";
import { CopyButton } from "@/components/dashboard/CopyButton";
import { SHAREABLE_SOURCES } from "@/lib/page-sources";

export function SourceLinks({ slug }: { slug: string }) {
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);

  return (
    <ul className="divide-y">
      {SHAREABLE_SOURCES.map((s) => {
        const url = `${origin}/${slug}?k=${s.key}`;
        return (
          <li key={s.key} className="flex flex-col gap-2 py-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="text-sm font-medium">{s.label}</p>
              <p className="truncate text-xs text-muted-foreground">{origin ? url : "…"}</p>
              <p className="text-xs text-muted-foreground">{s.hint}</p>
            </div>
            {s.key !== "qr" && origin && <CopyButton text={url} label="Linki kopyala" />}
          </li>
        );
      })}
    </ul>
  );
}
