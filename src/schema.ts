import { z } from "zod";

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
  name: z.string().min(1).nullable(),
  /** Date of birth as a raw string (formats vary across documents), or null. */
  dateOfBirth: z.string().min(1).nullable(),
  /** ID / document number, or null if absent. */
  idNumber: z.string().min(1).nullable(),
});

export type KycRecord = z.infer<typeof kycRecordSchema>;
