export interface LLMClient {
  extract(documentText: string): Promise<unknown>;
}
