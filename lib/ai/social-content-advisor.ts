import { GoogleGenAI } from "@google/genai";
import type { Business } from "@/lib/types/database";
import type { BusinessAnalytics } from "@/lib/data/analytics";

export async function generateSocialContent(business: Business, stats: BusinessAnalytics): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return "Bu özellik şu anda yapılandırılmamış (GEMINI_API_KEY eksik).";
  }

  const highlight = stats.hasServiceData
    ? stats.topCategories[0]
      ? `En çok tercih edilen kategori: ${stats.topCategories[0].name} (${stats.topCategories[0].count} randevu)`
      : "Henüz öne çıkan bir kategori yok"
    : `Bu ay toplam ${stats.totalThisMonth} rezervasyon alındı`;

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
