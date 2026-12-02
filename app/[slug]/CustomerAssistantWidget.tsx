"use client";

import { useRef, useState, useTransition } from "react";
import { Sparkles, Send, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { sendCustomerMessage } from "@/lib/actions/customer-assistant";
import type { CustomerAssistantMessage } from "@/lib/ai/customer-assistant";

type ChatEntry = {
  id: string;
  role: "user" | "model";
  text: string;
};

export function CustomerAssistantWidget({
  businessId,
  catalogLabel,
  accentColor,
}: {
  businessId: string;
  catalogLabel: string;
  accentColor?: string;
}) {
  const [open, setOpen] = useState(false);
  const [entries, setEntries] = useState<ChatEntry[]>([]);
  const [input, setInput] = useState("");
  const [isPending, startTransition] = useTransition();
  const bottomRef = useRef<HTMLDivElement>(null);

  function scrollToBottom() {
    requestAnimationFrame(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }));
  }

  function handleSend() {
    const text = input.trim();
    if (!text || isPending) return;

    const history: CustomerAssistantMessage[] = entries.map((e) => ({ role: e.role, text: e.text }));
    setEntries((prev) => [...prev, { id: crypto.randomUUID(), role: "user", text }]);
    setInput("");
    scrollToBottom();

    startTransition(async () => {
      const result = await sendCustomerMessage(businessId, history, text);
      const replyText = "error" in result ? result.error : result.reply;
      setEntries((prev) => [...prev, { id: crypto.randomUUID(), role: "model", text: replyText }]);
      scrollToBottom();
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Yapay zeka asistanına sor"
        className="fixed bottom-24 right-4 z-40 flex h-12 w-12 items-center justify-center rounded-full shadow-lg transition-transform hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        style={{ backgroundColor: accentColor ?? "#18181b" }}
      >
        <Sparkles className="h-5 w-5 text-white" />
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center">
          <div className="flex h-[75vh] w-full max-w-md flex-col rounded-t-xl bg-background shadow-xl sm:h-[70vh] sm:rounded-xl">
            <div className="flex items-center justify-between border-b p-3">
              <p className="text-sm font-medium">Sorularını buraya yazabilirsin</p>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Kapat"
                className="rounded-md p-1 transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="h-5 w-5 text-muted-foreground" />
              </button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-3">
              {entries.length === 0 && (
                <div className="flex h-full flex-col items-center justify-center gap-2 px-4 text-center text-sm text-muted-foreground">
                  <Sparkles className="h-6 w-6" />
                  <p>Örnek: &quot;{catalogLabel} içinde ne önerirsin?&quot; ya da &quot;saatiniz kaça kadar?&quot;</p>
                </div>
              )}
              {entries.map((entry) => (
                <div key={entry.id} className={cn("flex", entry.role === "user" ? "justify-end" : "justify-start")}>
                  <div
                    className={cn(
                      "max-w-[85%] whitespace-pre-wrap rounded-lg px-3 py-2 text-sm",
                      entry.role === "user" ? "bg-primary text-primary-foreground" : "bg-muted"
                    )}
                  >
                    {entry.text}
                  </div>
                </div>
              ))}
              {isPending && (
                <div className="flex justify-start">
                  <div className="rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">Yazıyor...</div>
                </div>
              )}
              <div ref={bottomRef} />
            </div>

            <div className="flex items-end gap-2 border-t p-3">
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                placeholder="Bir şey sor..."
                rows={1}
                className="min-h-[44px] flex-1 resize-none rounded-md border px-3 py-2 text-sm"
              />
              <button
                type="button"
                onClick={handleSend}
                disabled={isPending || !input.trim()}
                aria-label="Gönder"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-white transition-opacity hover:opacity-90 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                style={{ backgroundColor: accentColor ?? "#18181b" }}
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
