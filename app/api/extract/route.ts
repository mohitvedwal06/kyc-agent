import { NextResponse } from "next/server";
import { parseDocument } from "@/src/loadDocument";
import { createClient } from "@/src/createClient";
import { extractKyc } from "@/src/extractKyc";

// Node.js runtime: needs Buffer, the Gemini SDK, and server-side env vars.
export const runtime = "nodejs";

export async function POST(req: Request): Promise<Response> {
  // 1. Read the uploaded file from multipart form data.
  let file: File;
  try {
    const form = await req.formData();
    const field = form.get("file");
    if (!(field instanceof File)) {
      return NextResponse.json({ error: "No file uploaded." }, { status: 400 });
    }
    file = field;
  } catch {
    return NextResponse.json(
      { error: "Invalid upload. Expected multipart form data with a file." },
      { status: 400 },
    );
  }

  // 2. Validate the file (type / size / content) by reusing parseDocument.
  //    Its errors are about the file itself (never its contents), so they are
  //    safe to return to the client.
  let input;
  try {
    const bytes = Buffer.from(await file.arrayBuffer());
    input = parseDocument(bytes, file.name);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Invalid file." },
      { status: 400 },
    );
  }

  // 3. Extract + validate. Provider/parse failures -> generic 502 (no leak).
  try {
    const client = createClient();
    const result = await extractKyc(input, client);

    if (!result.ok) {
      return NextResponse.json({ errors: result.errors }, { status: 422 });
    }
    return NextResponse.json({ record: result.record }, { status: 200 });
  } catch (err) {
    // Log the error kind for debugging, but NOT err.message — the invalid-JSON
    // error can still include the document's contents.
    const status = (err as { status?: unknown })?.status;
    console.error("Extraction failed:", err instanceof Error ? err.name : "unknown", status ?? "");
    // Response stays generic: do not expose provider errors or any document data.
    return NextResponse.json(
      { error: "Extraction failed. Please try again." },
      { status: 502 },
    );
  }
}
