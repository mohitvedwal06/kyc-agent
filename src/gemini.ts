import type { DocumentInput, LLMClient } from "./llm.js";
import { GoogleGenAI } from "@google/genai";
import { buildExtractionPrompt, buildExtractionPromptForFile } from "./prompt.js";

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

  async extract(input: DocumentInput): Promise<unknown> {
    let prompt = "";
    const ai = new GoogleGenAI({ apiKey: this.apiKey });
    let response = null;

    if (input.kind === "file") {
      prompt = buildExtractionPromptForFile();
      response = await ai.models.generateContent({
        model: this.model,
        contents: [
          { inlineData: { mimeType: input.mimeType, data: input.data.toString("base64") }},
          { text: prompt }
        ],
        config: { responseMimeType: "application/json" },
      });
    } else {
      prompt = buildExtractionPrompt(input.text);
      response = await ai.models.generateContent({
        model: this.model,
        contents: prompt,
        config: { responseMimeType: "application/json" },
      });
    }
    
    const text = response.text;
    if (!text) {
      throw new Error("Gemini returned an empty response.");
    }

    try {
      return JSON.parse(text);
    } catch {
      throw new Error(`Gemini did not return valid JSON. Received: ${text}`);
    }
  }
}
