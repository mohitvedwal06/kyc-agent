import type { LLMClient } from "./llm.js";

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
    // TODO (yours to write): the Gemini call.
    //   1. import { GoogleGenAI } from "@google/genai"; (provider files may
    //      import the SDK — see CLAUDE.md).
    //   2. Build the client from this.apiKey and call this.model with the
    //      shared prompt: buildExtractionPrompt(documentText) from ./prompt.js.
    //   3. Return the model's raw JSON output (parsed). Validation happens in
    //      extract.ts via the shared Zod schema — return unknown here.
    void documentText;
    void this.apiKey;
    void this.model;
    throw new Error("GeminiClient.extract is not implemented yet");
  }
}
