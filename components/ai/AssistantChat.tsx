"use client";

import { useRef, useState, useTransition } from "react";
import { Sparkles, Send, ImagePlus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { sendAssistantMessage, applyProposedAction } from "@/lib/actions/ai-assistant";
import type { AssistantMessage, AssistantProposedAction } from "@/lib/ai/catalog-assistant";
import { shrinkImageFile } from "@/lib/image-crop";

type ChatEntry = {
  id: string;
  role: "user" | "model";
  text: string;
  imagePreviewUrl?: string;
  // The image that produced this entry's proposals, kept around so "Uygula"
  // can upload the same file — the server never echoes image bytes back.
  sourceImage?: File;
  proposals?: (AssistantProposedAction & { status: "pending" | "applied" | "error" })[];
};

export function AssistantChat({ catalogLabel }: { catalogLabel: string }) {
  const [entries, setEntries] = useState<ChatEntry[]>([]);
  const [input, setInput] = useState("");
  const [pendingImage, setPendingImage] = useState<File | null>(null);
  const [isPending, startTransition] = useTransition();
  const [applyingKey, setApplyingKey] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function scrollToBottom() {
    requestAnimationFrame(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }));
  }

  function handleSend() {
    const text = input.trim();
    if (!text || isPending) return;

    const image = pendingImage;
    const history: AssistantMessage[] = entries.map((e) => ({ role: e.role, text: e.text }));
    const userEntry: ChatEntry = {
      id: crypto.randomUUID(),
      role: "user",
      text,
      imagePreviewUrl: image ? URL.createObjectURL(image) : undefined,
    };
    setEntries((prev) => [...prev, userEntry]);
    setInput("");
    setPendingImage(null);
    scrollToBottom();

    startTransition(async () => {
      const result = await sendAssistantMessage(history, text, image ?? undefined);
      if ("error" in result) {
        setEntries((prev) => [
          ...prev,
          { id: crypto.randomUUID(), role: "model", text: result.error },
        ]);
      } else {
        setEntries((prev) => [
          ...prev,
          {
            id: crypto.randomUUID(),
            role: "model",
            text: result.reply,
            sourceImage: image ?? undefined,
            proposals: result.proposals.map((p) => ({ ...p, status: "pending" as const })),
          },
        ]);
      }
      scrollToBottom();
    });
  }

  function handleApply(entryId: string, proposalIndex: number) {
    const key = `${entryId}-${proposalIndex}`;
    setApplyingKey(key);
    startTransition(async () => {
      const entry = entries.find((e) => e.id === entryId);
      const proposal = entry?.proposals?.[proposalIndex];
      if (!proposal) return;

      const { error } = await applyProposedAction(proposal, entry?.sourceImage);
      setEntries((prev) =>
        prev.map((e) => {
          if (e.id !== entryId || !e.proposals) return e;
          const proposals = [...e.proposals];
          proposals[proposalIndex] = { ...proposals[proposalIndex], status: error ? "error" : "applied" };
          return { ...e, proposals };
        })
      );
      setApplyingKey(null);
    });
  }

  return (
    <div className="flex h-[50vh] flex-col rounded-lg border bg-card sm:h-[70vh]">
      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        {entries.length === 0 && (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-center text-sm text-muted-foreground">
            <Sparkles className="h-8 w-8" />
            <p>
              Ne değiştirmek istediğini yaz. Örneğin: &quot;{catalogLabel} açıklamalarını daha çekici yaz&quot;
            </p>
          </div>
        )}

        {entries.map((entry) => (
          <div key={entry.id} className={cn("flex", entry.role === "user" ? "justify-end" : "justify-start")}>
            <div
              className={cn(
                "max-w-[85%] rounded-lg px-3 py-2 text-sm",
                entry.role === "user" ? "bg-primary text-primary-foreground" : "bg-muted"
              )}
            >
              {entry.imagePreviewUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={entry.imagePreviewUrl}
                  alt="Eklenen görsel"
                  className="mb-1.5 max-h-40 rounded object-cover"
                />
              )}
              <p className="whitespace-pre-wrap">{entry.text}</p>

              {entry.proposals && entry.proposals.length > 0 && (
                <div className="mt-2 space-y-2">
                  {entry.proposals.map((proposal, i) => {
                    const key = `${entry.id}-${i}`;
                    return (
                      <div key={key} className="rounded border bg-background p-2 text-foreground">
                        <p className="text-xs font-medium">{proposal.summary}</p>
                        <div className="mt-1.5 flex items-center gap-2">
                          {proposal.status === "pending" && (
                            <Button
                              size="sm"
                              className="h-7 px-2 text-xs"
                              disabled={applyingKey === key && isPending}
                              onClick={() => handleApply(entry.id, i)}
                            >
                              Uygula
                            </Button>
                          )}
                          {proposal.status === "applied" && (
                            <span className="text-xs text-green-600">Uygulandı ✓</span>
                          )}
                          {proposal.status === "error" && (
                            <span className="text-xs text-destructive">Uygulanamadı, tekrar dene.</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        ))}

        {isPending && !applyingKey && (
          <div className="flex justify-start">
            <div className="rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">Düşünüyor...</div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      <div className="border-t p-3">
        {pendingImage && (
          <div className="mb-2 flex items-center gap-2 rounded border bg-muted px-2 py-1 text-xs">
            <span className="truncate">{pendingImage.name}</span>
            <button
              type="button"
              onClick={() => setPendingImage(null)}
              className="ml-auto text-muted-foreground hover:text-foreground"
              aria-label="Görseli kaldır"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
        <div className="flex items-end gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              setPendingImage(file);
              // Swap in a smaller copy once it's ready; the original still works if this fails.
              shrinkImageFile(file)
                .then((small) => setPendingImage((current) => (current === file ? small : current)))
                .catch(() => undefined);
            }}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-11 w-11 shrink-0 p-0"
            onClick={() => fileInputRef.current?.click()}
            disabled={isPending}
          >
            <ImagePlus className="h-4 w-4" />
          </Button>
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            placeholder="Bir talimat yaz..."
            className="min-h-[44px] resize-none"
            rows={1}
          />
          <Button
            size="sm"
            className="h-11 w-11 shrink-0 p-0"
            onClick={handleSend}
            disabled={isPending || !input.trim()}
          >
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
