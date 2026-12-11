import { GoogleGenAI } from "@google/genai";
import type { Business, Category, ServiceOrItem } from "@/lib/types/database";
import { getCatalogLabel } from "@/lib/business-categories";

// Separate, fixed quota pool from the owner's own AI Asistan — see
// increment_customer_ai_usage() in supabase/schema.sql. Not plan-tiered
// because this feature is already Pro-only; every Pro business gets the
// same daily cap.
export const CUSTOMER_AI_DAILY_LIMIT = 300;

export type CustomerAssistantRole = "user" | "model";

export type CustomerAssistantMessage = {
  role: CustomerAssistantRole;
  text: string;
};

function buildSystemPrompt(
  business: Business,
  categories: Category[],
  items: ServiceOrItem[],
  popularItemHint: string | null
): string {
  const catalogLabel = getCatalogLabel(business);
  const catalogJson = JSON.stringify(
    {
      categories: categories.map((c) => ({ id: c.id, name: c.name })),
      items: items.map((i) => ({
        name: i.name,
        description: i.description,
        price: i.price,
        category_id: i.category_id,
      })),
    },
    null,
    2
  );

  return `Sen "${business.name}" adlı işletmenin müşteri karşılama asistanısın. Ziyaretçilerle Türkçe, sıcak ve kısa konuşuyorsun.

Görevin: müşterinin "${catalogLabel.toLowerCase()}" hakkındaki sorularını yanıtlamak ve isteğine göre öneri sunmak.

KURALLAR:
- Sadece bu işletmenin kataloğu, saatleri, konumu, iletişim bilgileri gibi konularda konuş.
- Sana verilen katalog dışında hiçbir ürün/hizmet uydurma; soru katalogda yoksa bunu söyle.
- Fiyatları katalogdaki gibi birebir söyle, yorumlama/değiştirme.
- Hiçbir şeyi değiştiremezsin, sipariş/randevu alamazsın — ${business.booking_enabled === false ? "bu işletme online randevu/rezervasyon almıyor; biri isterse doğrudan işletmeye uğramasını ya da WhatsApp'tan yazmasını söyle." : "biri randevu/rezervasyon isterse sayfadaki randevu butonunu kullanmasını söyle."}
- Katalog dışı konular (işletmenin iç işleyişi, rakipler, genel sohbet, kişisel tavsiye dışı konular) sorulursa kibarca konunun dışında olduğunu belirt.
- Cevapların 1-3 cümle, kısa ve doğal olsun, liste/madde işareti kullanma.
${locationHint(business)}
${popularItemHint ? `- Uygun bir anda, zorlamadan, şunu önerebilirsin: ${popularItemHint}` : ""}

Mevcut katalog (JSON):
${catalogJson}`;
}

function locationHint(business: Business): string {
  const address = business.address?.trim();
  if (!address && !business.maps_url) {
    return "- İşletmenin adresi sana verilmedi; konum sorulursa bilmediğini söyle, uydurma.";
  }
  const where = address ? `İşletmenin adresi: ${address}. ` : "";
  return `- ${where}Yol tarifi isteyene sayfanın üstündeki "Yol Tarifi" butonuna dokunmasını söyle, Google Haritalar açılır.`;
}

export async function runCustomerAssistant(options: {
  business: Business;
  categories: Category[];
  items: ServiceOrItem[];
  history: CustomerAssistantMessage[];
  message: string;
  popularItemHint: string | null;
}): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return "Şu anda yanıt veremiyorum, lütfen daha sonra tekrar dene.";
  }

  const ai = new GoogleGenAI({ apiKey, apiVersion: "v1beta" });
  const systemInstruction = buildSystemPrompt(options.business, options.categories, options.items, options.popularItemHint);

  const contents = [
    ...options.history.map((m) => ({ role: m.role, parts: [{ text: m.text }] })),
    { role: "user" as const, parts: [{ text: options.message }] },
  ];

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents,
    config: { systemInstruction },
  });

  return response.text?.trim() || "Anlayamadım, biraz daha açar mısın?";
}
