import { GoogleGenAI, type Schema } from "@google/genai";

export const GEMINI_MODEL = "gemini-2.5-flash";

export function hasGeminiKey(): boolean {
  return Boolean(process.env.GEMINI_API_KEY);
}

// Tried in order when the main model is overloaded (503) or rate-limited (429).
const FALLBACK_MODELS = [GEMINI_MODEL, "gemini-flash-latest", "gemini-flash-lite-latest"];

function isRetryable(err: unknown): boolean {
  const status = (err as { status?: number })?.status;
  return status === 503 || status === 429 || status === 500;
}

/**
 * Asks Gemini for JSON matching `schema` and parses it. Retries briefly and
 * falls back to a lighter model when Gemini is busy. Throws when the key is
 * missing or every attempt fails, so callers show one friendly error.
 */
export async function generateJson<T>(prompt: string, schema: Schema, temperature = 0.7): Promise<T> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY missing");
  const ai = new GoogleGenAI({ apiKey, apiVersion: "v1beta" });

  let lastError: unknown;
  for (const [attempt, model] of FALLBACK_MODELS.entries()) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        config: { responseMimeType: "application/json", responseSchema: schema, temperature },
      });
      const text = response.text?.trim();
      if (!text) throw new Error("Empty Gemini response");
      return JSON.parse(text) as T;
    } catch (err) {
      lastError = err;
      if (!isRetryable(err) && !(err instanceof SyntaxError) && (err as { status?: number })?.status !== 404) throw err;
      if (attempt < FALLBACK_MODELS.length - 1) await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
    }
  }
  throw lastError;
}
