# CLAUDE.md

Project rules for Claude when working in this repo.

## What this project is

- A **learning project**: a KYC (Know Your Customer) onboarding agent written in TypeScript.
- The goal is for the human to learn by building the hard parts themselves.

## Code rules

- **Strict TypeScript.** `strict` mode stays on. No implicit `any`, no silent type holes.
- **Zod for validation.** All external/untrusted data (extracted fields, parsed input) is validated with Zod schemas.
- **Only provider files may import an LLM SDK.** SDK imports live in the per-provider files (e.g. `src/gemini.ts`), nowhere else.
- **The prompt and Zod schema are shared by all providers.** They live in shared modules (`src/prompt.ts`, `src/schema.ts`), not inside any provider.
- **Fake data only.** Never use, generate, or request real PAN, Aadhaar, or any real person's identity details. All document data in this repo is invented and obviously fake.

## Safety rules

- **Never read or print the contents of `.env` after setup.** It holds the API key. Do not cat, open, log, or echo it.
- `.env` is git-ignored and must never be committed.

## How Claude should work here

- **Work in small steps and explain each one.** Prefer incremental changes over large drops.
- **Do NOT write these parts — they are the human's to write:**
  - the LLM API calls,
  - the agent loop,
  - the MCP server,
  - the evaluation logic.
- For those parts, **give hints and review the human's code instead.** Point at docs, sketch the shape, review for bugs and type-safety — but let the human write the implementation.
