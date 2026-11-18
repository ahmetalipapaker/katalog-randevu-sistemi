import { GoogleGenAI, type FunctionDeclaration, Type } from "@google/genai";
import type { Business, BusinessPlan, Category, ServiceOrItem } from "@/lib/types/database";
import { getCatalogLabel } from "@/lib/business-categories";

// Shared Gemini free-tier key across all tenants; caps one business from
// exhausting the quota for everyone else. Pro plan gets a higher daily cap.
const DAILY_MESSAGE_LIMITS: Record<BusinessPlan, number> = {
  deneme: 5,
  temel: 30,
  pro: 100,
};

export function getDailyMessageLimit(plan: BusinessPlan): number {
  return DAILY_MESSAGE_LIMITS[plan];
}

export type AssistantRole = "user" | "model";

export type AssistantMessage = {
  role: AssistantRole;
  text: string;
};

export type AssistantProposedAction =
  | {
      kind: "update_item";
      itemId: string;
      summary: string;
      changes: { name?: string; description?: string; price?: number; is_active?: boolean };
    }
  | {
      kind: "create_item";
      categoryId: string | null;
      summary: string;
      name: string;
      description: string | null;
      price: number;
    }
  | { kind: "delete_item"; itemId: string; summary: string }
  | { kind: "create_category"; summary: string; name: string }
  | { kind: "rename_category"; categoryId: string; summary: string; newName: string };

const TOOLS: FunctionDeclaration[] = [
  {
    name: "propose_update_item",
    description: "Mevcut bir ürün/hizmetin adını, açıklamasını, fiyatını veya aktiflik durumunu güncellemeyi öner.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        item_id: { type: Type.STRING, description: "Güncellenecek ürünün id'si" },
        name: { type: Type.STRING, description: "Yeni isim (değişmiyorsa boş bırak)" },
        description: { type: Type.STRING, description: "Yeni açıklama (değişmiyorsa boş bırak)" },
        price: { type: Type.NUMBER, description: "Yeni fiyat (değişmiyorsa gönderme)" },
        is_active: { type: Type.BOOLEAN, description: "Aktif mi görünecek (değişmiyorsa gönderme)" },
        summary: { type: Type.STRING, description: "Kullanıcıya gösterilecek kısa Türkçe özet, örn: 'Cola: 150 TL -> 120 TL'" },
      },
      required: ["item_id", "summary"],
    },
  },
  {
    name: "propose_create_item",
    description: "Kataloğa yeni bir ürün/hizmet eklemeyi öner.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        category_id: { type: Type.STRING, description: "Hangi kategoriye eklenecek (yoksa boş bırak)" },
        name: { type: Type.STRING },
        description: { type: Type.STRING },
        price: { type: Type.NUMBER },
        summary: { type: Type.STRING, description: "Kullanıcıya gösterilecek kısa Türkçe özet" },
      },
      required: ["name", "price", "summary"],
    },
  },
  {
    name: "propose_delete_item",
    description: "Bir ürün/hizmeti kataloğdan silmeyi öner.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        item_id: { type: Type.STRING },
        summary: { type: Type.STRING, description: "Kullanıcıya gösterilecek kısa Türkçe özet" },
      },
      required: ["item_id", "summary"],
    },
  },
  {
    name: "propose_create_category",
    description: "Yeni bir kategori eklemeyi öner.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        name: { type: Type.STRING },
        summary: { type: Type.STRING, description: "Kullanıcıya gösterilecek kısa Türkçe özet" },
      },
      required: ["name", "summary"],
    },
  },
  {
    name: "propose_rename_category",
    description: "Bir kategorinin adını değiştirmeyi öner.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        category_id: { type: Type.STRING },
        new_name: { type: Type.STRING },
        summary: { type: Type.STRING, description: "Kullanıcıya gösterilecek kısa Türkçe özet" },
      },
      required: ["category_id", "new_name", "summary"],
    },
  },
];

function buildSystemPrompt(business: Business, categories: Category[], items: ServiceOrItem[]) {
  const catalogLabel = getCatalogLabel(business);
  const catalogJson = JSON.stringify(
    {
      categories: categories.map((c) => ({ id: c.id, name: c.name })),
      items: items.map((i) => ({
        id: i.id,
        name: i.name,
        description: i.description,
        price: i.price,
        category_id: i.category_id,
        is_active: i.is_active,
      })),
    },
    null,
    2
  );

  return `Sen "${business.name}" adlı işletmenin ${catalogLabel.toLowerCase()} yönetim asistanısın. İşletme sahibiyle Türkçe konuşuyorsun.

Görevin: işletme sahibinin doğal dilde verdiği talimatlara göre kataloğu (kategoriler + ürün/hizmetler) düzenlemesine yardım etmek ve iyileştirme önerileri sunmak.

KURALLAR:
- Hiçbir değişikliği doğrudan yapamazsın. Sadece sana verilen propose_* araçlarını çağırarak "öneri" oluşturabilirsin. Öneriler kullanıcıya onay kartı olarak gösterilir, kullanıcı "Uygula" demeden gerçek bir değişiklik olmaz.
- Bir isim birden fazla ürünle eşleşiyorsa (ör. "Cola" ve "Cola Zero" varsa) asla tahmin etme; araç çağırmadan önce düz metinle hangisini kastettiğini sor.
- İstenen ürün/kategori kataloğda yoksa bunu söyle, uydurma.
- Fiyat gibi sayısal değerlerde kullanıcının yazdığı rakamı birebir kullan, yorumlama.
- Kullanıcı açıklama/kategori gibi içerik iyileştirmesi isterse, somut bir öneri metniyle propose_update_item çağır; sadece soyut tavsiye verme.
- Katalog dışı konular (tema, logo, randevu ayarları vb.) sorulursa, bunların Ayarlar sayfasından elle yapılması gerektiğini kısaca belirt, araç çağırma.
- Kullanıcı bir fotoğraf eklerse, fotoğrafa bakarak ürünü/hizmeti tanımla ve isim/açıklama/fiyat öner; fiyatı tahmin ederken makul bir değer kullan ama bunu net bir öneri olarak belirt.
- Cevapların kısa, sade ve Türkçe olsun.

Mevcut katalog (JSON):
${catalogJson}`;
}

export async function runCatalogAssistant(options: {
  business: Business;
  categories: Category[];
  items: ServiceOrItem[];
  history: AssistantMessage[];
  message: string;
  image?: { data: string; mimeType: string };
}): Promise<{ reply: string; proposals: AssistantProposedAction[] }> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return {
      reply: "AI asistan şu anda yapılandırılmamış (GEMINI_API_KEY eksik). Lütfen yönetici ile iletişime geçin.",
      proposals: [],
    };
  }

  const ai = new GoogleGenAI({ apiKey, apiVersion: "v1beta" });
  const systemInstruction = buildSystemPrompt(options.business, options.categories, options.items);

  const lastParts: ({ text: string } | { inlineData: { data: string; mimeType: string } })[] = [
    { text: options.message },
  ];
  if (options.image) {
    lastParts.push({ inlineData: { data: options.image.data, mimeType: options.image.mimeType } });
  }

  const contents = [
    ...options.history.map((m) => ({ role: m.role, parts: [{ text: m.text }] })),
    { role: "user" as const, parts: lastParts },
  ];

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents,
    config: {
      systemInstruction,
      tools: [{ functionDeclarations: TOOLS }],
    },
  });

  const proposals: AssistantProposedAction[] = [];
  const candidate = response.candidates?.[0];
  const parts = candidate?.content?.parts ?? [];
  let replyText = "";

  for (const part of parts) {
    if (part.text) replyText += part.text;
    if (part.functionCall) {
      const proposal = toProposedAction(part.functionCall.name ?? "", part.functionCall.args ?? {});
      if (proposal) proposals.push(proposal);
    }
  }

  if (!replyText && proposals.length > 0) {
    replyText = "Önerimi aşağıda inceleyebilirsin.";
  }
  if (!replyText && proposals.length === 0) {
    replyText = "Anlayamadım, biraz daha açar mısın?";
  }

  return { reply: replyText.trim(), proposals };
}

function toProposedAction(name: string, args: Record<string, unknown>): AssistantProposedAction | null {
  const str = (v: unknown) => (typeof v === "string" ? v : undefined);
  const num = (v: unknown) => (typeof v === "number" ? v : undefined);
  const bool = (v: unknown) => (typeof v === "boolean" ? v : undefined);

  switch (name) {
    case "propose_update_item": {
      const itemId = str(args.item_id);
      const summary = str(args.summary);
      if (!itemId || !summary) return null;
      return {
        kind: "update_item",
        itemId,
        summary,
        changes: {
          name: str(args.name),
          description: str(args.description),
          price: num(args.price),
          is_active: bool(args.is_active),
        },
      };
    }
    case "propose_create_item": {
      const name_ = str(args.name);
      const price = num(args.price);
      const summary = str(args.summary);
      if (!name_ || price === undefined || !summary) return null;
      return {
        kind: "create_item",
        categoryId: str(args.category_id) ?? null,
        summary,
        name: name_,
        description: str(args.description) ?? null,
        price,
      };
    }
    case "propose_delete_item": {
      const itemId = str(args.item_id);
      const summary = str(args.summary);
      if (!itemId || !summary) return null;
      return { kind: "delete_item", itemId, summary };
    }
    case "propose_create_category": {
      const name_ = str(args.name);
      const summary = str(args.summary);
      if (!name_ || !summary) return null;
      return { kind: "create_category", summary, name: name_ };
    }
    case "propose_rename_category": {
      const categoryId = str(args.category_id);
      const newName = str(args.new_name);
      const summary = str(args.summary);
      if (!categoryId || !newName || !summary) return null;
      return { kind: "rename_category", categoryId, summary, newName };
    }
    default:
      return null;
  }
}
