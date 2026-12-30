import type { LLMClient } from "./llm.js";
import { GeminiClient } from "./gemini.js";

/**
 * Returns the LLMClient for the provider named in LLM_PROVIDER.
 * Only "gemini" is supported for now.
 */
export function createClient(): LLMClient {
  const provider = process.env.LLM_PROVIDER;

  switch (provider) {
    case "gemini":
      return new GeminiClient();
    default:
      throw new Error(
        `Unsupported LLM_PROVIDER: ${JSON.stringify(provider)}. ` +
          `Supported providers: "gemini".`,
      );
  }
}
