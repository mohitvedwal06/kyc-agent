import "dotenv/config";
import { createClient } from "./createClient.js";
import { loadDocument } from "./loadDocument.js";
import { extractKyc } from "./extractKyc.js";

const USAGE = "Usage: npm run extract -- <path-to-document>\n" +
  "Example: npm run extract -- documents/doc1_passport.txt";

async function main(): Promise<void> {
  const path = process.argv[2];
  if (!path) {
    console.error(USAGE);
    process.exitCode = 1;
    return;
  }

  const input = await loadDocument(path);

  const client = createClient();
  const result = await extractKyc(input, client);

  if (!result.ok) {
    console.error("Extraction result failed validation:");
    for (const err of result.errors) {
      console.error(`  - ${err.field}: ${err.message}`);
    }
    process.exitCode = 1;
    return;
  }

  console.log(JSON.stringify(result.record, null, 2));
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
