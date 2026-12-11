"use server";

import { Type, type Schema } from "@google/genai";
import { createClient } from "@/lib/supabase/server";
import { getCurrentBusiness } from "@/lib/data/business";
import { getAnalyticsReport } from "@/lib/data/analytics-report";
import { getDailyMessageLimit } from "@/lib/ai/catalog-assistant";
import { generateJson } from "@/lib/ai/gemini";
import { parseCheckupSummary, type CheckupSummary } from "@/lib/analytics/checkup-summary";

const SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    summary: { type: Type.STRING, description: "2-3 cümlelik genel durum özeti" },
    actions: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "Bu hafta yapılacak en önemli 3 somut adım, önem sırasıyla",
    },
    comment_theme: {
      type: Type.STRING,
      description: "Müşteri yorumlarında tekrar eden bir konu varsa tek cümle (örn: '3 yorum kahvenin soğuk geldiğini söylüyor'), yoksa boş",
    },
  },
  required: ["summary", "actions", "comment_theme"],
};

const MIN_REFRESH_MS = 60 * 60 * 1000;

/**
 * Writes the AI summary for İşletme Check-up from the rule-based findings
 * and customer comments, and caches it for a week. The page calls this in
 * the background, so it never holds up loading.
 */
export async function refreshCheckupSummary(force: boolean): Promise<{ summary: CheckupSummary } | { error: string }> {
  const business = await getCurrentBusiness();
  if (!business) return { error: "İşletme bulunamadı." };
  const supabase = await createClient();

  const { data: cached } = await supabase
    .from("business_insights")
    .select("*")
    .eq("business_id", business.id)
    .maybeSingle();
  const previous = parseCheckupSummary(cached?.checkup);
  if (previous && Date.now() - Date.parse(previous.generatedAt) < MIN_REFRESH_MS) {
    return force ? { error: "Analiz az önce yenilendi; bir saat sonra tekrar deneyebilirsin." } : { summary: previous };
  }

  const limit = getDailyMessageLimit(business.plan);
  const { data: allowed, error: usageError } = await supabase.rpc("increment_ai_usage", {
    p_business_id: business.id,
    p_daily_limit: limit,
  });
  if (usageError || !allowed) {
    return previous ? { summary: previous } : { error: "Bugünkü AI kullanım limitine ulaştın, yarın tekrar dene." };
  }

  const report = await getAnalyticsReport(business, "month");
  const negative = report.comments.filter((c) => c.reaction === "dislike").slice(0, 15);

  const numbers = [
    business.booking_enabled !== false
      ? `Bu ay gerçekleşen randevu/rezervasyon: ${report.bookings.booked} (geçen ayın aynı günleri: ${report.prevBookings.booked}), yaklaşan: ${report.upcoming}`
      : "İşletme online randevu almıyor; katalog/ziyaret odaklı çalışıyor.",
    report.events ? `Bu ay sayfa ziyareti: ${report.events.visits} (önceki: ${report.prevEvents?.visits ?? 0})` : "",
    `Katalog sağlığı: ${report.coach.score}/10`,
    `Bu ay beğeni: ${report.likesTotal}`,
  ].filter(Boolean);

  const prompt = `Sen "${business.name}" adlı ${business.business_type === "barber" ? "kuaför/güzellik salonu" : "kafe/restoran"} işletmesinin iş danışmanısın. İşletme sahibiyle sade, samimi Türkçe konuşursun.

Aşağıda sistemin verilerden kesin olarak tespit ettiği bulgular var. Bunlara dayanarak:
- summary: işletmenin bu ayki durumunu 2-3 cümlede özetle (rakam kullan, genel laf etme).
- actions: bu hafta yapılacak en önemli 3 somut adımı önem sırasıyla yaz. Her biri tek cümle, uygulanabilir olsun ("Cumartesi 14:00 için %15 indirim paylaşımı yap" gibi). Bulgularda olmayan sorun uydurma.
- comment_theme: müşteri yorumlarında tekrar eden bir şikâyet/övgü varsa tek cümleyle yaz; en az 2 yorum aynı şeyi söylemiyorsa boş bırak.

Rakamlar:
${numbers.map((n) => `- ${n}`).join("\n")}

Bulgular:
${report.findings.length > 0 ? report.findings.map((f) => `- [${f.level}] ${f.title}: ${f.detail}`).join("\n") : "- Belirgin bir sorun yok."}

Olumsuz müşteri yorumları:
${negative.length > 0 ? negative.map((c) => `- ${c.itemName}: "${c.comment}"`).join("\n") : "- Yok."}`;

  let raw: { summary: string; actions: string[]; comment_theme: string };
  try {
    raw = await generateJson(prompt, SCHEMA, 0.4);
  } catch (err) {
    console.error("checkup summary error", err);
    return previous ? { summary: previous } : { error: "Analiz şu an hazırlanamadı, biraz sonra tekrar dene." };
  }

  const summary: CheckupSummary = {
    summary: raw.summary.trim(),
    actions: (raw.actions ?? []).map((a) => a.trim()).filter(Boolean).slice(0, 3),
    commentTheme: raw.comment_theme?.trim() || null,
    generatedAt: new Date().toISOString(),
  };

  const { error } = await supabase.from("business_insights").upsert({
    business_id: business.id,
    recommendation: summary.summary,
    social_content: cached?.social_content ?? null,
    generated_at: summary.generatedAt,
    checkup: summary,
    checkup_generated_at: summary.generatedAt,
  });
  if (error) console.error("checkup save", error.message);

  return { summary };
}
