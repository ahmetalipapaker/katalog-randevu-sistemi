import { GoogleGenAI, type Schema } from "@google/genai";

export const GEMINI_MODEL = "gemini-2.5-flash";

export function hasGeminiKey(): boolean {
  return Boolean(process.env.GEMINI_API_KEY);
}

/**
 * Asks Gemini for JSON matching `schema` and parses it. Throws when the key
 * is missing or the answer isn't valid JSON, so callers show one friendly
 * error instead of half-filled results.
 */
export async function generateJson<T>(prompt: string, schema: Schema, temperature = 0.7): Promise<T> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY missing");
  const ai = new GoogleGenAI({ apiKey, apiVersion: "v1beta" });
  const response = await ai.models.generateContent({
    model: GEMINI_MODEL,
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    config: { responseMimeType: "application/json", responseSchema: schema, temperature },
  });
  const text = response.text?.trim();
  if (!text) throw new Error("Empty Gemini response");
  return JSON.parse(text) as T;
}
