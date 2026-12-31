import { z } from "zod";

/**
 * A field that is either a non-empty string or null.
 *
 * Blank or whitespace-only strings are treated as "missing" and coerced to
 * null before validation, so a model that returns "" for an absent field is
 * normalized rather than rejected. Non-blank values are kept exactly as-is
 * (not trimmed), preserving the document's original formatting.
 */
const nullableField = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? null : value),
  z.string().min(1).nullable(),
);

/**
 * The fields we extract from a KYC document.
 *
 * Every field is `string | null`: when a document does not contain a value
 * (e.g. the voter ID with no date of birth), the field is `null` rather than
 * missing. This keeps the extracted shape stable and forces callers to handle
 * the "not found" case explicitly.
 */
export const kycRecordSchema = z.object({
  /** Full name as printed on the document, or null if absent. */
  name: nullableField,
  /** Date of birth as YYYY-MM-DD, or null. */
  dateOfBirth: z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? null : value),
    z.iso
      .date()
      .refine((d) => d <= new Date().toISOString().slice(0, 10), "Date cannot be in the future")
      .nullable(),
  ),
  /** ID / document number, or null if absent. */
  idNumber: nullableField,
});

export type KycRecord = z.infer<typeof kycRecordSchema>;
