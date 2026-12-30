import { readFile, stat } from "node:fs/promises";
import { extname } from "node:path";
import type { DocumentInput } from "./llm.js";

/** Maximum accepted file size: 10 MB. */
const MAX_BYTES = 10 * 1024 * 1024;

/** The MIME type each supported binary extension must actually contain. */
const BINARY_TYPES = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".pdf": "application/pdf",
} as const;

const ALLOWED_EXTENSIONS = [".txt", ...Object.keys(BINARY_TYPES)];

/**
 * Sniff the real content type from magic bytes.
 * Returns a MIME type for a recognized binary format, "text" for valid UTF-8
 * text, or null if the content matches no supported type.
 */
function sniffContentType(data: Buffer): string | null {
  // JPEG: FF D8 FF
  if (data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) {
    return "image/jpeg";
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    data.length >= 8 &&
    data[0] === 0x89 && data[1] === 0x50 && data[2] === 0x4e && data[3] === 0x47 &&
    data[4] === 0x0d && data[5] === 0x0a && data[6] === 0x1a && data[7] === 0x0a
  ) {
    return "image/png";
  }
  // WEBP: "RIFF" .... "WEBP"
  if (
    data.length >= 12 &&
    data.toString("ascii", 0, 4) === "RIFF" &&
    data.toString("ascii", 8, 12) === "WEBP"
  ) {
    return "image/webp";
  }
  // PDF: "%PDF-"
  if (data.length >= 5 && data.toString("ascii", 0, 5) === "%PDF-") {
    return "application/pdf";
  }
  // Otherwise: is it valid UTF-8 text with no NUL bytes?
  if (data.includes(0x00)) {
    return null;
  }
  try {
    new TextDecoder("utf-8", { fatal: true }).decode(data);
    return "text";
  } catch {
    return null;
  }
}

/**
 * Turn a file path into a DocumentInput.
 *
 * Supports .txt (text) and .jpg/.jpeg/.png/.webp/.pdf (file). The file's actual
 * content is sniffed from its bytes and must match its extension — a mislabeled
 * file is rejected. Empty files and files over 10 MB are rejected with clear
 * errors.
 */
export async function loadDocument(path: string): Promise<DocumentInput> {
  const ext = extname(path).toLowerCase();
  if (!ALLOWED_EXTENSIONS.includes(ext)) {
    throw new Error(
      `Unsupported file type "${ext || "(none)"}" for ${path}. ` +
        `Supported: ${ALLOWED_EXTENSIONS.join(", ")}.`,
    );
  }

  let stats;
  try {
    stats = await stat(path);
  } catch (err) {
    if ((err as NodeJS.ErrnoException)?.code === "ENOENT") {
      throw new Error(`File not found: ${path}`);
    }
    throw err;
  }
  if (!stats.isFile()) {
    throw new Error(`Not a regular file: ${path}`);
  }
  if (stats.size === 0) {
    throw new Error(`File is empty: ${path}`);
  }
  if (stats.size > MAX_BYTES) {
    throw new Error(
      `File exceeds the 10 MB limit (${stats.size} bytes): ${path}`,
    );
  }

  const data = await readFile(path);
  const sniffed = sniffContentType(data);
  if (sniffed === null) {
    throw new Error(
      `Could not recognize the content of ${path} as a supported document type.`,
    );
  }

  const expected = ext === ".txt" ? "text" : BINARY_TYPES[ext as keyof typeof BINARY_TYPES];
  if (sniffed !== expected) {
    throw new Error(
      `Content of ${path} does not match its extension: ` +
        `extension implies "${expected}" but the bytes look like "${sniffed}".`,
    );
  }

  if (sniffed === "text") {
    // Strip a leading UTF-8 BOM so it is not sent to the model as content.
    const text = data.toString("utf8").replace(/^\uFEFF/, "");
    return { kind: "text", text };
  }
  return { kind: "file", mimeType: sniffed, data };
}
