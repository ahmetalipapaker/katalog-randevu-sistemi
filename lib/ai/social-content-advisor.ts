import { GoogleGenAI } from "@google/genai";
import type { Business } from "@/lib/types/database";
import type { BusinessAnalytics, EngagementStats } from "@/lib/data/analytics";

function pickHighlight(stats: BusinessAnalytics, engagement: EngagementStats): string {
  const likedItem = engagement.itemReactions[0];
  if (likedItem && likedItem.likes > 0) {
    return `En çok beğenilen ürün: ${likedItem.name} (👍 ${likedItem.likes})`;
  }

  const viewedCategory = engagement.mostViewedCategories[0];
  if (viewedCategory && viewedCategory.count > 0) {
    return `Müşterilerin en çok baktığı kategori: ${viewedCategory.name} (${viewedCategory.count} tıklama)`;
  }

  if (stats.hasServiceData && stats.topCategories[0]) {
    return `En çok tercih edilen kategori: ${stats.topCategories[0].name} (${stats.topCategories[0].count} randevu)`;
  }

  return `Bu ay toplam ${stats.totalThisMonth} rezervasyon alındı`;
}

export async function generateSocialContent(
  business: Business,
  stats: BusinessAnalytics,
  engagement: EngagementStats
): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return "Bu özellik şu anda yapılandırılmamış (GEMINI_API_KEY eksik).";
  }

  const highlight = pickHighlight(stats, engagement);

  const prompt = `Sen "${business.name}" adlı işletmenin sosyal medya asistanısın. Aşağıdaki bilgiye bakarak İşletme sahibinin Instagram/WhatsApp durumuna direkt kopyalayıp yapıştırabileceği KISA bir paylaşım metni yaz.

Kurallar:
- 2-3 cümle, samimi ve enerjik bir ton, Türkçe.
- 1-2 uygun emoji kullan, abartma.
- Somut bir çağrı (gel/dene/ayırt/randevu al gibi) ile bitir.
- Sadece paylaşılacak metni yaz, açıklama/başlık ekleme.

Bilgi: ${highlight}`;

  const ai = new GoogleGenAI({ apiKey, apiVersion: "v1beta" });
  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: [{ role: "user", parts: [{ text: prompt }] }],
  });

  return response.text?.trim() || "Şu an bir içerik önerisi oluşturulamadı.";
}
