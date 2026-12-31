# KYC Agent

A learning project: a **KYC (Know Your Customer) onboarding agent** in TypeScript.

It reads an identity document — plain text, an **image** (JPEG/PNG/WebP), or a
**PDF** — sends it to a Large Language Model, and extracts three structured
fields — **name**, **date of birth**, and **ID number** — validated against a
strict schema.

The LLM provider is **swappable**. Today the only provider is Google **Gemini**,
but the code is structured so another provider (OpenAI, Anthropic, a local model)
can be added without touching the extraction logic, the prompt, or the schema.

It ships with **two front doors over one shared core**: a **CLI** (`npm run
extract`) and a **Next.js web upload UI** (`npm run dev`). Both call the same
`parseDocument → createClient → extractKyc` pipeline.

> **Demo only — do not upload real identity documents.** This is a learning
> project, not a production KYC system: no authentication, persistence, or
> compliance controls.

---

## Quick start

### 1. Install dependencies

```bash
npm install
```

### 2. Configure your environment

```bash
cp .env.example .env
```

```ini
# .env
LLM_PROVIDER=gemini
LLM_MODEL=gemini-2.5-flash      # or any Gemini model you have access to
GEMINI_API_KEY=your-api-key-here
```

> `.env` is git-ignored and must never be committed. `.env.example` is the
> tracked template (no secrets).

### 3. Run an extraction (CLI)

Pass the path to a document as the argument. Text, image, and PDF all work:

```bash
npm run extract -- documents/doc1_passport.txt      # text
npm run extract -- documents/doc7_voter_id.pdf      # PDF
npm run extract -- path/to/your-id.jpg              # image (supply your own fake image)
```

Example output:

```json
{
  "name": "ANANYA SHARMA",
  "dateOfBirth": "1992-03-14",
  "idNumber": "X1234567"
}
```

> Note how `dateOfBirth` comes back as `1992-03-14` even though the document reads
> `14 MAR 1992` — dates are normalized to ISO `YYYY-MM-DD` (see below).

### 4. Run the web UI

```bash
npm run dev      # http://localhost:3000
```

Drag-and-drop or pick a document, extract, then review/edit the fields and
confirm. See [Web UI](#web-ui) below.

> The dev/build scripts are pinned to **webpack** (`--webpack`). The shared core
> in `src/` uses NodeNext `.js` import specifiers that resolve to `.ts` files;
> Turbopack (Next's default) can't resolve those, but webpack can via the
> `extensionAlias` in `next.config.mjs`. This keeps `src/` unchanged for the CLI.

---

## Supported input types

| Extension | Handled as | Sent to the model as |
|-----------|-----------|----------------------|
| `.txt` | text | inlined into the prompt |
| `.jpg` / `.jpeg` | image | attached bytes (base64) |
| `.png` | image | attached bytes (base64) |
| `.webp` | image | attached bytes (base64) |
| `.pdf` | file | attached bytes (base64) |

Every file is validated before use: the **actual content is sniffed from its
magic bytes** (not just the extension), empty files and files over **10 MB** are
rejected, and a file whose content does not match its extension (e.g. a PDF named
`.png`) is rejected with a clear error.

---

## What gets extracted

Three fields, always present in the output (a missing value is `null`, never
omitted):

| Field | Rule |
|-------|------|
| `name` | The **ID holder's** full name as printed — never a relative's name (father / mother / husband). |
| `dateOfBirth` | Normalized to **ISO `YYYY-MM-DD`**. Numeric dates are read **day-first** (`09/12/1990` → `1990-12-09`); dates already written year-first are kept. A partial date (e.g. year only) or one made unreadable by blur, glare, cropping or damage → `null`. |
| `idNumber` | The **primary** government ID / document number for the document type (passport no., licence no., PAN, voter EPIC no.) — not account, mobile, or reference numbers. An unreadable ID number → `null`. |

The model is told to clean up OCR noise (e.g. `S I N G H` → `SINGH`) and to return
`null` rather than guess. The schema then **enforces** these shapes — in
particular `dateOfBirth` must be a valid ISO date or `null` (`z.iso.date()`), so a
malformed date is rejected rather than passed through.

---

## The complete flow

A single run (`npm run extract -- <path>`) moves through the layers like this:

```
 CLI argument (file path)
        │
        ▼
 ┌─────────────────────────────────────────────────────────────┐
 │ extract.ts  (entry point)                                     │
 │   1. load .env (dotenv)                                       │
 │   2. read the path from process.argv                          │
 │   3. loadDocument(path)  ──────────────┐                      │
 │   4. createClient()                    │                      │
 │   5. client.extract(input)             │                      │
 │   6. kycRecordSchema.safeParse(raw)    │                      │
 │   7. print JSON  /  print field errors │                      │
 └────────────────────────────────────────┼─────────────────────┘
                                           │
        ┌──────────────────────────────────┘
        ▼
 ┌─────────────────────────────────────────────────────────────┐
 │ loadDocument.ts                                               │
 │   - check extension is allowed                                │
 │   - stat: exists? regular file? not empty? ≤ 10 MB?           │
 │   - read bytes, sniff real type from magic bytes              │
 │   - content must match the extension                          │
 │   - return DocumentInput:                                     │
 │       { kind: "text", text }   OR                             │
 │       { kind: "file", mimeType, data }                        │
 └─────────────────────────────────────────────────────────────┘
        │
        ▼
 ┌─────────────────────────────────────────────────────────────┐
 │ createClient.ts                                               │
 │   - read LLM_PROVIDER                                          │
 │   - "gemini" → new GeminiClient()  (else: throw)              │
 │   - returns an LLMClient (interface, not the concrete class)  │
 └─────────────────────────────────────────────────────────────┘
        │
        ▼
 ┌─────────────────────────────────────────────────────────────┐
 │ gemini.ts  (GeminiClient.extract)                             │
 │   text → buildExtractionPrompt(text)      (prompt.ts)         │
 │   file → buildExtractionPromptForFile()   (prompt.ts)         │
 │          + attach bytes (base64) with mimeType                │
 │   → call Gemini in JSON mode                                  │
 │   → guard empty response                                      │
 │   → JSON.parse → return unknown                               │
 └─────────────────────────────────────────────────────────────┘
        │
        ▼
 ┌─────────────────────────────────────────────────────────────┐
 │ schema.ts  (kycRecordSchema.safeParse)                        │
 │   - blank/whitespace → null                                   │
 │   - name / idNumber: non-empty string or null                 │
 │   - dateOfBirth: valid ISO date (YYYY-MM-DD) or null          │
 │   - unknown keys stripped; wrong shapes rejected              │
 │   → typed KycRecord                                           │
 └─────────────────────────────────────────────────────────────┘
        │
        ▼
 printed JSON   (or per-field validation errors, exit code 1)
```

**The core idea:** the model's output is treated as **untrusted** (`unknown`)
until `kycRecordSchema.safeParse` validates it. Only then does it become a typed
`KycRecord`. Input is also validated twice — once by `loadDocument` (the file)
and once by the schema (the model output).

### Step by step

1. **`extract.ts`** loads `.env`, reads the file path from the command line
   (prints usage and exits non-zero if missing).
2. **`loadDocument(path)`** turns the path into a `DocumentInput`, rejecting
   unsupported, missing, empty, oversized, or mislabeled files with clear errors.
3. **`createClient()`** picks the provider from `LLM_PROVIDER` and returns an
   `LLMClient` — the caller only sees the interface.
4. **`client.extract(input)`** builds the right prompt (inline for text, attached
   bytes for images/PDF), calls Gemini in JSON mode, parses the reply, and returns
   it as `unknown`.
5. **`kycRecordSchema.safeParse(raw)`** validates. On success the typed record is
   printed as JSON; on failure each bad field is printed and the process exits
   non-zero.

---

## Web UI

The Next.js App Router UI is a thin layer over the same core — it adds an upload
page and one API route, and changes nothing in `src/`.

### Request flow

```
Browser (app/page.tsx)
   │  pick/drop a file → client-side type & size pre-check → preview
   │  POST multipart/form-data
   ▼
POST /api/extract  (app/api/extract/route.ts, Node runtime)
   │  parseDocument(bytes, fileName)      → 400 on bad/oversized/mislabeled file
   │  createClient() + extractKyc(input)  → 502 on any provider/parse failure
   │                                       → 422 with field errors if invalid
   │                                       → 200 { record } on success
   ▼
Browser renders: loading → ResultForm (success) | ErrorNotice + Retry (failure)
```

### API — `POST /api/extract`

| Status | When | Body |
|--------|------|------|
| `200` | extracted + validated | `{ record }` |
| `400` | missing / invalid / oversized / mislabeled file | `{ error }` |
| `422` | model output failed schema validation | `{ errors: [{ field, message }] }` |
| `502` | the LLM call failed (generic, no details leaked) | `{ error }` |

**Privacy:** the route **never saves the file** and **never logs its contents or
the extracted values**. The API key is read from `process.env` on the server only
— there are no `NEXT_PUBLIC_*` variables.

### Page

- Drag-and-drop **or** file picker (keyboard-accessible); image/PDF preview.
- Loading state; clear errors with a **Retry** button.
- Editable result form; a field that came back `null` is highlighted
  **"Not found, please enter manually."**
- A **Confirm** button validates the edited values **in the browser only**,
  reusing `kycRecordSchema` (name + ID number required; date of birth may be
  blank). On success it shows a "Details confirmed" summary marking any field you
  edited. **Nothing is sent to the server or stored** at this step.
- Responsive and keyboard-operable; persistent "Demo only" notice.

### Server-only boundary

Client components import **only** `src/schema.ts` (Zod-only, safe to bundle).
`createClient.ts`, `gemini.ts`, and `loadDocument.ts` are imported **only** by the
API route — never by client code.

---

## Project structure

```
kyc-agent/
├─ src/                 Shared core (used by BOTH the CLI and the web UI)
│  ├─ extract.ts        CLI entry point: load → extract → validate → print
│  ├─ loadDocument.ts   parseDocument(bytes) + loadDocument(path): sniff & validate
│  ├─ extractKyc.ts     extractKyc(input, client): extract + validate → record/errors
│  ├─ createClient.ts   Factory: returns an LLMClient based on LLM_PROVIDER
│  ├─ llm.ts            LLMClient interface + DocumentInput type (the contracts)
│  ├─ gemini.ts         Gemini implementation of LLMClient (text + file)
│  ├─ prompt.ts         The shared, provider-agnostic extraction prompts
│  └─ schema.ts         The shared Zod schema + KycRecord type
├─ app/                 Next.js App Router (web UI)
│  ├─ layout.tsx  page.tsx  globals.css
│  └─ api/extract/route.ts   POST /api/extract (Node runtime)
├─ components/          UploadDropzone, ResultForm, ErrorNotice, confirmValidation
├─ documents/           Fake sample ID documents (test inputs)
├─ .env.example         Template for environment config (tracked)
├─ .env                 Your real config (git-ignored)
├─ CLAUDE.md            Project rules
├─ tsconfig.json        TypeScript config for Next.js (web)
├─ tsconfig.cli.json    TypeScript config for the CLI core (NodeNext, strict)
├─ next.config.mjs      Next config (webpack .js → .ts resolution)
├─ postcss.config.mjs   Tailwind v4
└─ package.json
```

Two `tsconfig`s coexist: `tsconfig.json` is Next's (JSX, `bundler` resolution);
`tsconfig.cli.json` is the CLI's (NodeNext). `npm run typecheck` uses the CLI one.

### The files, by responsibility

| File | Responsibility |
|------|----------------|
| `llm.ts` | Defines `DocumentInput` (text or file bytes) and `LLMClient` — the single method `extract(input): Promise<unknown>` every provider implements. |
| `loadDocument.ts` | Turns a file path into a validated `DocumentInput`. Sniffs real content type, enforces size/empties, rejects mislabeled files. |
| `createClient.ts` | Reads `LLM_PROVIDER` and returns the matching `LLMClient`. Throws a clear error for unsupported providers. |
| `gemini.ts` | `GeminiClient implements LLMClient`. Validates config in the constructor; handles both text and file (multimodal) inputs. The only file that imports an LLM SDK. |
| `prompt.ts` | Builds the extraction prompt — a text variant (document inlined) and a file variant (document attached). Shared by all providers. |
| `schema.ts` | `kycRecordSchema` (Zod) and the inferred `KycRecord` type. Shared by all providers. |
| `extract.ts` | CLI glue: loads the document, calls the client, validates, prints or errors. Imports no provider directly. |

---

## The sample documents

All documents under `documents/` are **invented** and for testing only. ID
numbers are fake — never real PAN, Aadhaar, or any real person's details.

| File | Type | Why it exists |
|------|------|---------------|
| `doc1_passport.txt` | Passport (text) | Clean. DOB `14 MAR 1992`. |
| `doc2_driving_license.txt` | Driving licence (text) | Clean. DOB `1988-07-23`. |
| `doc3_voter_id.txt` | Voter ID (text) | **No date of birth** → `dateOfBirth: null`. |
| `doc4_pan_like_messy.txt` | PAN-style (text) | **Messy / OCR-noise** → tests value recovery. |
| `doc5_bank_kyc.txt` | Bank KYC form (text) | Clean. DOB `30 September 1995`. |
| `doc7_voter_id.pdf` | Voter ID (PDF) | Tests the PDF path. |

No sample **image** is committed to the repo — supply your own fake ID image
(JPG/PNG/WebP) to exercise the image path.

The **DOB** column shows each document's *input* format. Whatever the format,
`dateOfBirth` is **returned** as ISO `YYYY-MM-DD` (e.g. `14 MAR 1992` →
`1992-03-14`). `doc3` has no DOB, so it returns `null`.

---

## Adding a new provider

1. Create `src/<provider>.ts` with `class <Provider>Client implements LLMClient`.
   - Read its config in the constructor; fail fast if missing.
   - Handle both `input.kind === "text"` and `input.kind === "file"`.
   - Use `buildExtractionPrompt` / `buildExtractionPromptForFile` — do **not**
     write a new prompt.
   - `JSON.parse` the response and return `unknown`.
   - This is the **only** file allowed to import that provider's SDK.
2. Add a `case` to `createClient.ts`.
3. Set `LLM_PROVIDER` (plus the provider's key/model) in `.env`.

The prompt (`prompt.ts`) and schema (`schema.ts`) are shared and do **not** change
when you add a provider.

---

## Design notes

- **Strict TypeScript.** `strict` plus `noUncheckedIndexedAccess` and friends.
- **Validate at every boundary.** `loadDocument` validates the file; the Zod
  schema validates the model output (returned as `unknown` until it passes).
- **Content sniffing.** File type is detected from magic bytes, not trusted from
  the extension, and must agree with the extension.
- **Blank → null.** The schema coerces empty / whitespace-only strings to `null`.
- **Dates normalized and validated.** `dateOfBirth` is returned as ISO
  `YYYY-MM-DD` (numeric dates read day-first) and validated with `z.iso.date()`;
  partial or unreadable dates become `null`. `name` and `idNumber` are kept
  verbatim (non-empty string or `null`).
- **Holder, not relatives.** `name` is the ID holder's own name — the prompt
  explicitly excludes a father's / mother's / husband's name.
- **Prompt-injection resistance.** The text document is wrapped in `<document>`
  tags and the prompt says to treat its contents as data, never instructions.
- **Safe substitution.** `buildExtractionPrompt` uses a replacer function, so a
  document containing `$&`, `` $` `` etc. is inserted literally.

---

## Scaling notes (future)

This is a demo: the CLI reads from a local folder and the web UI holds the upload
only in memory for one request. A real KYC portal would also:

- Documents are sensitive PII — extract the fields, then **discard or encrypt**
  the raw file per a retention policy; never keep scans on the app server.
- Accept uploads into memory (a `Buffer`), store bytes in **object storage**
  (S3/GCS), keep only the structured result in a database.
- Run extraction in a **queue + worker pool** (it's a slow network call), with
  retries/backoff, so web servers stay stateless and spikes are absorbed.
- The real ceiling at scale is usually the **LLM API quota/cost**, not servers.

Because `DocumentInput` abstracts the source (disk vs. upload) and `LLMClient`
abstracts the provider, the extraction logic itself would not change — only the
surrounding infrastructure.

---

## Scripts

| Script | What it does |
|--------|--------------|
| `npm run extract -- <path>` | Run a CLI extraction on one document. |
| `npm run typecheck` | Type-check the CLI core (`tsc --noEmit -p tsconfig.cli.json`). |
| `npm run dev` | Start the Next.js dev server (webpack) at `http://localhost:3000`. |
| `npm run build` | Production build of the web app (webpack). |
| `npm run start` | Serve the production build. |

---

## Project rules

See [CLAUDE.md](CLAUDE.md). In short: strict TypeScript, Zod for validation, fake
data only, never read or print `.env` after setup, and the human writes the LLM
calls / agent loop / MCP server / evaluation logic (the assistant gives hints and
reviews).
