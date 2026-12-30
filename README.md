# KYC Agent

A learning project: a **KYC (Know Your Customer) onboarding agent** in TypeScript.

It reads an identity document (plain text, as you'd get after OCR), sends it to a
Large Language Model, and extracts three structured fields — **name**, **date of
birth**, and **ID number** — validated against a strict schema.

The LLM provider is **swappable**. Today the only provider is Google **Gemini**,
but the code is structured so another provider (OpenAI, Anthropic, a local model)
can be added without touching the extraction logic, the prompt, or the schema.

---

## Quick start

### 1. Install dependencies

```bash
npm install
```

### 2. Configure your environment

Copy the example env file and fill in your values:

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

### 3. Run an extraction

Pass the path to a document as the argument:

```bash
npm run extract -- documents/doc1_passport.txt
```

Example output:

```json
{
  "name": "ANANYA SHARMA",
  "dateOfBirth": "14 MAR 1992",
  "idNumber": "X1234567"
}
```

---

## How it works

The pipeline is a straight line:

```
document file
    │  read from disk (extract.ts)
    ▼
raw document text
    │  createClient() picks a provider from LLM_PROVIDER
    ▼
LLMClient.extract(text)                 (gemini.ts)
    │  buildExtractionPrompt(text)       (prompt.ts)  → instructions + document
    │  call the model (JSON mode)
    │  JSON.parse the response
    ▼
unknown (untrusted model output)
    │  kycRecordSchema.safeParse(...)    (schema.ts)
    ▼
KycRecord  { name, dateOfBirth, idNumber }   → printed as JSON
```

Key idea: the model output is treated as **untrusted** (`unknown`) until the Zod
schema validates it. Only after `safeParse` succeeds does it become a typed
`KycRecord`.

---

## Project structure

```
kyc-agent/
├─ src/
│  ├─ extract.ts        Entry point / CLI: read file → extract → validate → print
│  ├─ createClient.ts   Factory: returns an LLMClient based on LLM_PROVIDER
│  ├─ llm.ts            The LLMClient interface (the provider contract)
│  ├─ gemini.ts         Gemini implementation of LLMClient
│  ├─ prompt.ts         The shared, provider-agnostic extraction prompt
│  └─ schema.ts         The shared Zod schema + KycRecord type
├─ documents/           Fake sample ID documents (test inputs)
├─ .env.example         Template for environment config (tracked)
├─ .env                 Your real config (git-ignored)
├─ CLAUDE.md            Project rules
├─ tsconfig.json        Strict TypeScript config
└─ package.json
```

### The files, by responsibility

| File | Responsibility |
|------|----------------|
| `llm.ts` | Defines `LLMClient` — the single method `extract(documentText): Promise<unknown>` every provider must implement. |
| `createClient.ts` | Reads `LLM_PROVIDER` and returns the matching `LLMClient`. Throws a clear error for unsupported providers. |
| `gemini.ts` | `GeminiClient implements LLMClient`. Validates config in the constructor, calls Gemini, parses JSON. The only file that imports an LLM SDK. |
| `prompt.ts` | Builds the extraction prompt (instructions + document). Shared by all providers. |
| `schema.ts` | `kycRecordSchema` (Zod) and the inferred `KycRecord` type. Shared by all providers. |
| `extract.ts` | CLI glue: reads the document, calls the client, validates, prints or errors. Imports no provider directly. |

---

## The sample documents

All documents under `documents/` are **invented**. ID numbers are obviously fake
(e.g. `ABCDE1234F`, `0000 1111 2222`) — never real PAN, Aadhaar, or any real
person's details.

| File | Type | Why it exists |
|------|------|---------------|
| `doc1_passport.txt` | Passport | Clean. DOB as `14 MAR 1992`. |
| `doc2_driving_license.txt` | Driving licence | Clean. DOB as `1988-07-23` (different format). |
| `doc3_voter_id.txt` | Voter ID | **No date of birth** → extractor returns `dateOfBirth: null`. |
| `doc4_pan_like_messy.txt` | PAN-style card | **Messy / OCR-noise text** → tests value recovery. |
| `doc5_bank_kyc.txt` | Bank KYC form | Clean. DOB as `30 September 1995` (third format). |

---

## Adding a new provider

The architecture is designed for this. To add, say, an OpenAI provider:

1. Create `src/openai.ts` with `class OpenAIClient implements LLMClient`.
   - Read its config (API key, model) in the constructor and fail fast if missing.
   - In `extract()`, call `buildExtractionPrompt(documentText)` (do **not** write a
     new prompt), call the model, `JSON.parse` the response, and return `unknown`.
   - This is the **only** file allowed to import the OpenAI SDK.
2. Add a `case "openai":` branch to `createClient.ts`.
3. Set `LLM_PROVIDER=openai` (plus its key/model) in `.env`.

The prompt (`prompt.ts`) and schema (`schema.ts`) are shared and do **not** change
when you add a provider — that is the whole point of the design.

---

## Design notes

- **Strict TypeScript.** `strict` plus `noUncheckedIndexedAccess` and friends; no
  implicit `any`.
- **Validation at the boundary.** `extract()` returns `unknown`. The caller
  (`extract.ts`) runs `kycRecordSchema.safeParse` and prints each failing field on
  error, exiting non-zero. Model output is never trusted raw.
- **Blank → null.** The schema coerces empty / whitespace-only strings to `null`,
  so a model returning `""` for a missing field is normalized, not rejected.
- **Prompt-injection resistance.** The document is wrapped in `<document>` tags and
  the prompt says to treat everything inside as data, never instructions.
- **Safe substitution.** `buildExtractionPrompt` uses a replacer function, so a
  document containing `$&`, `` $` `` etc. is inserted literally.

---

## Scripts

| Script | What it does |
|--------|--------------|
| `npm run extract -- <path>` | Run an extraction on one document. |
| `npm run typecheck` | Type-check the project (`tsc --noEmit`). |

---

## Project rules

See [CLAUDE.md](CLAUDE.md). In short: strict TypeScript, Zod for validation, fake
data only, never read or print `.env` after setup, and the human writes the LLM
calls / agent loop / MCP server / evaluation logic (the assistant gives hints and
reviews).
