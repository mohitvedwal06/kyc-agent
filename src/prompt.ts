/**
 * The extraction prompt shared by every provider.
 *
 * It must be provider-agnostic: plain instructions + the document text,
 * asking the model to return the KYC fields (name, dateOfBirth, idNumber)
 * as JSON, with null for any field that is absent. Keep it aligned with
 * `kycRecordSchema` in ./schema.ts.
 *
 * TODO (yours to write): write the actual prompt text here.
 *
 * Hint: a small helper that takes the document text and returns the full
 * prompt string keeps providers simple, e.g.
 *
 *   export function buildExtractionPrompt(documentText: string): string { ... }
 */
export function buildExtractionPrompt(_documentText: string): string {
  throw new Error("buildExtractionPrompt is not implemented yet");
}
