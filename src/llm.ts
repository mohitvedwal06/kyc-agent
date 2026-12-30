/**
 * A document to extract from, in a form a provider can consume.
 *
 * - "text": already-decoded plain text (e.g. a .txt file or prior OCR output).
 * - "file": raw bytes of an image or PDF, plus its MIME type, for providers
 *   that can read documents directly (multimodal).
 */
export type DocumentInput =
  | { kind: "text"; text: string }
  | { kind: "file"; mimeType: string; data: Buffer };

export interface LLMClient {
  extract(input: DocumentInput): Promise<unknown>;
}
