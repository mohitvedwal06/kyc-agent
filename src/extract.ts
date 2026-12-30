import "dotenv/config";
import { readFile } from "node:fs/promises";
import { createClient } from "./createClient.js";
import { kycRecordSchema } from "./schema.js";

const USAGE = "Usage: npm run extract -- <path-to-document>\n" +
  "Example: npm run extract -- documents/doc1_passport.txt";

async function main(): Promise<void> {
  const path = process.argv[2];
  if (!path) {
    console.error(USAGE);
    process.exitCode = 1;
    return;
  }

  const documentText = await readFile(path, "utf8");

  const client = createClient();
  const raw = await client.extract(documentText);

  const result = kycRecordSchema.safeParse(raw);
  if (!result.success) {
    console.error("Extraction result failed validation:");
    for (const issue of result.error.issues) {
      const field = issue.path.length > 0 ? issue.path.join(".") : "(root)";
      console.error(`  - ${field}: ${issue.message}`);
    }
    process.exitCode = 1;
    return;
  }

  console.log(JSON.stringify(result.data, null, 2));
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
