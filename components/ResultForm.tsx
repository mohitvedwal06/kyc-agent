"use client";

import { useMemo, useState } from "react";
import type { KycRecord } from "@/src/schema";
import {
  validateConfirm,
  type ConfirmErrors,
  type ConfirmValues,
} from "./confirmValidation";

type Props = {
  record: KycRecord;
  onStartOver: () => void;
};

const FIELDS = [
  { key: "name", label: "Name" },
  { key: "dateOfBirth", label: "Date of birth" },
  { key: "idNumber", label: "ID number" },
] as const;

function toInput(value: string | null): string {
  return value ?? "";
}

export default function ResultForm({ record, onStartOver }: Props) {
  // Original extracted values, used to detect which fields the user edits.
  const original = useMemo(
    () => ({
      name: toInput(record.name),
      dateOfBirth: toInput(record.dateOfBirth),
      idNumber: toInput(record.idNumber),
    }),
    [record],
  );

  const [values, setValues] = useState(original);
  const [errors, setErrors] = useState<ConfirmErrors>({});
  const [confirmed, setConfirmed] = useState<ConfirmValues | null>(null);

  function update(key: keyof typeof values, v: string) {
    setValues((prev) => ({ ...prev, [key]: v }));
  }

  function onConfirm() {
    const outcome = validateConfirm(values);
    if (!outcome.ok) {
      setErrors(outcome.errors);
      setConfirmed(null);
      return;
    }
    setErrors({});
    setConfirmed(outcome.values);
  }

  if (confirmed) {
    const rows: { label: string; value: string; edited: boolean }[] = [
      {
        label: "Name",
        value: confirmed.name,
        edited: confirmed.name !== original.name,
      },
      {
        label: "Date of birth",
        value: confirmed.dateOfBirth ?? "—",
        edited: (confirmed.dateOfBirth ?? "") !== original.dateOfBirth,
      },
      {
        label: "ID number",
        value: confirmed.idNumber,
        edited: confirmed.idNumber !== original.idNumber,
      },
    ];

    return (
      <section
        aria-live="polite"
        className="space-y-4 rounded-lg border border-emerald-300 bg-emerald-50 p-5 dark:border-emerald-800 dark:bg-emerald-950/40"
      >
        <h2 className="text-lg font-semibold text-emerald-900 dark:text-emerald-200">
          Details confirmed
        </h2>
        <dl className="space-y-2">
          {rows.map((r) => (
            <div key={r.label} className="flex flex-wrap items-baseline gap-2">
              <dt className="w-32 shrink-0 text-sm font-medium text-slate-600 dark:text-slate-300">
                {r.label}
              </dt>
              <dd className="text-slate-900 dark:text-slate-100">{r.value}</dd>
              {r.edited && (
                <span className="rounded bg-amber-200 px-1.5 py-0.5 text-xs font-medium text-amber-900 dark:bg-amber-900 dark:text-amber-200">
                  edited
                </span>
              )}
            </div>
          ))}
        </dl>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Your edits stay in this browser. The document was sent to Google Gemini
          for extraction and is not saved by this app.
        </p>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => setConfirmed(null)}
            className="rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-500 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Edit again
          </button>
          <button
            type="button"
            onClick={onStartOver}
            className="rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-500 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Start over
          </button>
        </div>
      </section>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onConfirm();
      }}
      noValidate
      className="space-y-5"
    >
      {FIELDS.map(({ key, label }) => {
        const wasNull = record[key] === null;
        const error = errors[key];
        const errorId = `${key}-error`;
        const hintId = `${key}-hint`;
        return (
          <div key={key} className="space-y-1">
            <label
              htmlFor={key}
              className="block text-sm font-medium text-slate-700 dark:text-slate-200"
            >
              {label}
            </label>
            <input
              id={key}
              name={key}
              type="text"
              value={values[key]}
              onChange={(e) => update(key, e.target.value)}
              aria-invalid={error ? true : undefined}
              aria-describedby={
                [error ? errorId : null, wasNull ? hintId : null]
                  .filter(Boolean)
                  .join(" ") || undefined
              }
              placeholder={
                wasNull ? "Not found, please enter manually" : undefined
              }
              className={`w-full rounded-md border bg-white px-3 py-2 text-slate-900 shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 dark:bg-slate-900 dark:text-slate-100 ${
                error
                  ? "border-red-400"
                  : wasNull
                    ? "border-amber-400"
                    : "border-slate-300 dark:border-slate-600"
              }`}
            />
            {wasNull && !error && (
              <p id={hintId} className="text-xs text-amber-700 dark:text-amber-400">
                Not found, please enter manually.
              </p>
            )}
            {error && (
              <p id={errorId} className="text-xs text-red-600 dark:text-red-400">
                {error}
              </p>
            )}
          </div>
        );
      })}

      <div className="flex gap-3">
        <button
          type="submit"
          className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
        >
          Confirm
        </button>
        <button
          type="button"
          onClick={onStartOver}
          className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-500 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          Start over
        </button>
      </div>
    </form>
  );
}
