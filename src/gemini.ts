import type { LLMClient } from "./llm.js";
import { GoogleGenAI } from "@google/genai";
import { buildExtractionPrompt } from "./prompt.js";

/**
 * Gemini-backed implementation of LLMClient.
 *
 * Config is read and validated in the constructor, so a missing GEMINI_API_KEY
 * or LLM_MODEL fails immediately — before any extraction is attempted.
 */
export class GeminiClient implements LLMClient {
  private readonly apiKey: string;
  private readonly model: string;

  constructor() {
    const apiKey = process.env.GEMINI_API_KEY;
    const model = process.env.LLM_MODEL;

    if (!apiKey) {
      throw new Error("GEMINI_API_KEY is not set. Add it to your .env file.");
    }
    if (!model) {
      throw new Error("LLM_MODEL is not set. Add it to your .env file.");
    }

    this.apiKey = apiKey;
    this.model = model;
  }

  async extract(documentText: string): Promise<unknown> {

    const prompt = buildExtractionPrompt(documentText);
    const ai = new GoogleGenAI({ apiKey: this.apiKey });

    const response = await ai.models.generateContent({
      model: this.model,
      contents: prompt,
      config: { responseMimeType: "application/json" },
    });

    const text = response.text;    
    if (!text) {
      throw new Error("Gemini returned an empty response.")
    }

    try {
      return JSON.parse(text);
    } catch {
      throw new Error(`Gemini did not return valid JSON. Received: ${text}`);
    }
  }
}
