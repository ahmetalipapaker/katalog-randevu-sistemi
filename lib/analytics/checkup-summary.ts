export type CheckupSummary = {
  summary: string;
  actions: string[];
  commentTheme: string | null;
  generatedAt: string;
};

export const CHECKUP_MAX_AGE_DAYS = 7;

export function parseCheckupSummary(raw: unknown): CheckupSummary | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.summary !== "string" || typeof r.generatedAt !== "string") return null;
  return {
    summary: r.summary,
    actions: Array.isArray(r.actions) ? r.actions.filter((a): a is string => typeof a === "string") : [],
    commentTheme: typeof r.commentTheme === "string" ? r.commentTheme : null,
    generatedAt: r.generatedAt,
  };
}

export function isCheckupStale(summary: CheckupSummary | null, now = Date.now()): boolean {
  if (!summary) return true;
  return now - Date.parse(summary.generatedAt) > CHECKUP_MAX_AGE_DAYS * 86_400_000;
}
