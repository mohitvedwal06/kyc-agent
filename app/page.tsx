"use client";

import { useEffect, useRef, useState } from "react";
import type { KycRecord } from "@/src/schema";
import UploadDropzone from "@/components/UploadDropzone";
import ResultForm from "@/components/ResultForm";
import ErrorNotice from "@/components/ErrorNotice";

const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED_EXT = [".jpg", ".jpeg", ".png", ".webp", ".pdf", ".txt"];

type Phase = "idle" | "loading" | "success" | "error";
type ExtractError = { title: string; details?: string[] };

function extensionOf(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot === -1 ? "" : name.slice(dot).toLowerCase();
}

export default function Home() {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [record, setRecord] = useState<KycRecord | null>(null);
  const [error, setError] = useState<ExtractError | null>(null);
  const [selectError, setSelectError] = useState<string | null>(null);

  const urlRef = useRef<string | null>(null);

  // Revoke the object URL on unmount.
  useEffect(() => {
    return () => {
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    };
  }, []);

  function setPreview(url: string | null) {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = url;
    setPreviewUrl(url);
  }

  function handleSelect(picked: File) {
    setSelectError(null);
    setError(null);
    setRecord(null);
    setPhase("idle");

    if (!ALLOWED_EXT.includes(extensionOf(picked.name))) {
      setSelectError("Unsupported file type. Use JPG, PNG, WebP, PDF, or TXT.");
      return;
    }
    if (picked.size === 0) {
      setSelectError("That file is empty.");
      return;
    }
    if (picked.size > MAX_BYTES) {
      setSelectError("That file is larger than 10 MB.");
      return;
    }

    setFile(picked);
    setPreview(URL.createObjectURL(picked));
  }

  function handleClear() {
    setFile(null);
    setPreview(null);
    setRecord(null);
    setError(null);
    setSelectError(null);
    setPhase("idle");
  }

  async function handleExtract() {
    if (!file) return;
    setPhase("loading");
    setError(null);

    try {
      const body = new FormData();
      body.append("file", file);
      const res = await fetch("/api/extract", { method: "POST", body });
      const data: unknown = await res.json().catch(() => ({}));

      if (res.ok) {
        const rec = (data as { record?: KycRecord }).record ?? null;
        setRecord(rec);
        setPhase("success");
        return;
      }

      if (res.status === 422) {
        const errs = (data as { errors?: { field: string; message: string }[] }).errors ?? [];
        setError({
          title: "The extracted data did not pass validation.",
          details: errs.map((e) => `${e.field}: ${e.message}`),
        });
      } else {
        const msg = (data as { error?: string }).error ?? "Something went wrong.";
        setError({ title: msg });
      }
      setPhase("error");
    } catch {
      setError({
        title: "Network error. Please check your connection and try again.",
      });
      setPhase("error");
    }
  }

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-8 sm:py-12">
      <header className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight">KYC Document Extractor</h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Upload an ID document to extract name, date of birth, and ID number.
        </p>
      </header>

      <div
        role="note"
        className="mb-6 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm font-medium text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
      >
        Demo only. Do not upload real identity documents.
      </div>

      <section className="space-y-4">
        <UploadDropzone
          file={file}
          previewUrl={previewUrl}
          disabled={phase === "loading"}
          onSelect={handleSelect}
          onClear={handleClear}
        />

        {selectError && (
          <p role="alert" className="text-sm text-red-600 dark:text-red-400">
            {selectError}
          </p>
        )}

        {file && phase !== "success" && phase !== "error" && (
          <button
            type="button"
            onClick={handleExtract}
            disabled={phase === "loading"}
            className="inline-flex items-center gap-2 rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {phase === "loading" ? "Extracting…" : "Extract details"}
          </button>
        )}

        {phase === "loading" && (
          <p role="status" aria-live="polite" className="text-sm text-slate-600 dark:text-slate-400">
            Reading the document and extracting fields…
          </p>
        )}

        {phase === "error" && error && (
          <ErrorNotice
            title={error.title}
            details={error.details}
            onRetry={handleExtract}
          />
        )}

        {phase === "success" && record && (
          <ResultForm record={record} onStartOver={handleClear} />
        )}
      </section>
    </main>
  );
}
