import type { DocumentInput, LLMClient } from "./llm.js";
import { kycRecordSchema, type KycRecord } from "./schema.js";

/** A single validation failure: which field, and why. */
export type FieldError = { field: string; message: string };

/**
 * The outcome of an extraction: either a validated record, or the list of
 * fields that failed validation.
 */
export type ExtractKycResult =
  | { ok: true; record: KycRecord }
  | { ok: false; errors: FieldError[] };

/**
 * Extract and validate KYC fields from a document.
 *
 * Calls the given LLMClient, then validates the (untrusted) result against
 * kycRecordSchema. Returns the typed record on success, or the list of field
 * errors on a validation failure.
 *
 * The client is injected so a caller (CLI, web server) can create it once and
 * reuse it, and so this function is easy to test with a mock client.
 *
 * Provider/network/JSON errors from client.extract are NOT caught here — they
 * throw, for the caller to handle.
 */
export async function extractKyc(
  input: DocumentInput,
  client: LLMClient,
): Promise<ExtractKycResult> {
  const raw = await client.extract(input);

  const result = kycRecordSchema.safeParse(raw);
  if (!result.success) {
    const errors: FieldError[] = result.error.issues.map((issue) => ({
      field: issue.path.length > 0 ? issue.path.join(".") : "(root)",
      message: issue.message,
    }));
    return { ok: false, errors };
  }

  return { ok: true, record: result.data };
}
