import { kycRecordSchema } from "@/src/schema";

export type FieldName = "name" | "dateOfBirth" | "idNumber";

export type ConfirmErrors = Partial<Record<FieldName, string>>;

export type ConfirmValues = {
  name: string;
  dateOfBirth: string | null;
  idNumber: string;
};

export type ConfirmOutcome =
  | { ok: true; values: ConfirmValues }
  | { ok: false; errors: ConfirmErrors };

/**
 * Validate a single field by reusing that field's own schema from
 * kycRecordSchema — no new validation rules are written here. The schema also
 * coerces blank/whitespace input to null, so `value === null` means "empty".
 */
function parseField(
  field: FieldName,
  raw: string,
): { value: string | null; error?: string } {
  const result = kycRecordSchema.shape[field].safeParse(raw);
  if (!result.success) {
    return { value: null, error: result.error.issues[0]?.message };
  }
  return { value: result.data as string | null };
}

/**
 * Browser-only confirmation check for the editable form.
 *
 * - Name and ID number are required (must not be empty).
 * - Date of birth may be empty (some IDs do not print it), but if present it
 *   must satisfy the schema (ISO YYYY-MM-DD).
 *
 * Nothing here is sent to the server or stored.
 */
export function validateConfirm(fields: {
  name: string;
  dateOfBirth: string;
  idNumber: string;
}): ConfirmOutcome {
  const errors: ConfirmErrors = {};

  const name = parseField("name", fields.name);
  if (name.error) errors.name = name.error;
  else if (name.value === null) errors.name = "Name is required.";

  const idNumber = parseField("idNumber", fields.idNumber);
  if (idNumber.error) errors.idNumber = idNumber.error;
  else if (idNumber.value === null) errors.idNumber = "ID number is required.";

  const dob = parseField("dateOfBirth", fields.dateOfBirth);
  if (dob.error) {
    errors.dateOfBirth = "Enter a valid past date as YYYY-MM-DD, or leave it blank.";
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    values: {
      name: name.value as string,
      idNumber: idNumber.value as string,
      dateOfBirth: dob.value,
    },
  };
}
