"use client";

import { useRef, useState } from "react";

const ACCEPT = ".jpg,.jpeg,.png,.webp,.pdf,.txt";

type Props = {
  file: File | null;
  previewUrl: string | null;
  disabled: boolean;
  onSelect: (file: File) => void;
  onClear: () => void;
};

export default function UploadDropzone({
  file,
  previewUrl,
  disabled,
  onSelect,
  onClear,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);

  function handleFiles(files: FileList | null) {
    const picked = files?.[0];
    if (picked) onSelect(picked);
  }

  if (file && previewUrl) {
    const isImage = file.type.startsWith("image/");
    const isPdf = file.type === "application/pdf";

    return (
      <div className="space-y-3">
        <div className="overflow-hidden rounded-lg border border-slate-300 bg-white dark:border-slate-700 dark:bg-slate-900">
          {isImage ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={previewUrl}
              alt={`Preview of ${file.name}`}
              className="max-h-80 w-full object-contain"
            />
          ) : isPdf ? (
            <iframe
              src={previewUrl}
              title={`Preview of ${file.name}`}
              className="h-80 w-full"
            />
          ) : (
            <div className="p-6 text-sm text-slate-600 dark:text-slate-300">
              Text file selected — no preview.
            </div>
          )}
        </div>
        <div className="flex items-center justify-between gap-3 text-sm">
          <span className="truncate text-slate-600 dark:text-slate-300">
            {file.name}
          </span>
          <button
            type="button"
            onClick={onClear}
            disabled={disabled}
            className="shrink-0 rounded-md border border-slate-300 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-500 disabled:opacity-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Choose a different file
          </button>
        </div>
      </div>
    );
  }

  return (
    <label
      onDragOver={(e) => {
        e.preventDefault();
        if (!disabled) setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        if (!disabled) handleFiles(e.dataTransfer.files);
      }}
      className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed p-10 text-center transition focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-indigo-500 ${
        dragOver
          ? "border-indigo-500 bg-indigo-50 dark:bg-indigo-950/40"
          : "border-slate-300 bg-white hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800"
      } ${disabled ? "pointer-events-none opacity-50" : ""}`}
    >
      <span className="text-base font-medium text-slate-700 dark:text-slate-200">
        Drag and drop a document here, or click to choose
      </span>
      <span className="text-sm text-slate-500 dark:text-slate-400">
        JPG, PNG, WebP, PDF, or TXT — up to 10 MB
      </span>
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT}
        disabled={disabled}
        className="sr-only"
        onChange={(e) => handleFiles(e.target.files)}
      />
    </label>
  );
}
