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

  const prompt = `Sen "${business.name}" adlı işletmenin iş danışmanısın. Aşağıdaki bu ayki verilere bakarak işletme sahibine somut, verideki rakamlara dayanan, uygulanabilir TEK bir tavsiye ver. 2-3 cümle, sade Türkçe, genel geçer laflar değil.

Veriler:
- Bu ay toplam randevu/rezervasyon: ${stats.totalThisMonth}
- Onaylanan: ${stats.confirmedCount}, İptal edilen: ${stats.cancelledCount}
- En çok tercih edilen kategoriler: ${stats.topCategories.map((c) => `${c.name} (${c.count})`).join(", ") || "yeterli veri yok"}
- Tekrar gelen müşteri sayısı: ${stats.repeatCustomerCount}
- En yoğun saatler: ${stats.topTimeSlots.map((t) => `${t.hour} (${t.count})`).join(", ") || "yeterli veri yok"}`;

  const ai = new GoogleGenAI({ apiKey, apiVersion: "v1beta" });
  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: [{ role: "user", parts: [{ text: prompt }] }],
  });

  return response.text?.trim() || "Şu an bir tavsiye oluşturulamadı.";
}
