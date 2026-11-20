import { GoogleGenAI } from "@google/genai";
import type { Business } from "@/lib/types/database";
import type { BusinessAnalytics } from "@/lib/data/analytics";

export async function generateAnalyticsRecommendation(
  business: Business,
  stats: BusinessAnalytics
): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return "AI tavsiyesi şu anda yapılandırılmamış (GEMINI_API_KEY eksik).";
  }

  const serviceLines = stats.hasServiceData
    ? `- En çok tercih edilen kategoriler: ${stats.topCategories.map((c) => `${c.name} (${c.count})`).join(", ") || "yeterli veri yok"}
- En az tercih edilen hizmetler: ${stats.leastBookedItems.map((i) => `${i.name} (${i.count})`).join(", ") || "yeterli veri yok"}
`
    : "";

  const prompt = `Sen "${business.name}" adlı işletmenin iş danışmanısın. Aşağıdaki bu ayki verilere bakarak işletme sahibine somut, verideki rakamlara dayanan, uygulanabilir tavsiyeler ver.${
    stats.hasServiceData
      ? " Biri genel durum için, biri de az tercih edilen hizmetleri nasıl artırabileceği için olsun (örn. indirim, öne çıkarma, kombinli satış gibi somut fikirler)."
      : ""
  } Toplam 3-4 cümle, sade Türkçe, genel geçer laflar değil.

Veriler:
- Bu ay toplam randevu/rezervasyon: ${stats.totalThisMonth}
- Onaylanan: ${stats.confirmedCount}, İptal edilen: ${stats.cancelledCount}
${serviceLines}- Tekrar gelen müşteri sayısı: ${stats.repeatCustomerCount}
- En yoğun saatler: ${stats.topTimeSlots.map((t) => `${t.hour} (${t.count})`).join(", ") || "yeterli veri yok"}`;

  const ai = new GoogleGenAI({ apiKey, apiVersion: "v1beta" });
  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: [{ role: "user", parts: [{ text: prompt }] }],
  });

  return response.text?.trim() || "Şu an bir tavsiye oluşturulamadı.";
}
