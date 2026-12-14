"use client";

import { useState } from "react";
import { importFromShopify, type ImportSummary } from "./import-actions";

export function ImportButton() {
  const [startAtZero, setStartAtZero] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState<ImportSummary | null>(null);

  async function run() {
    setPending(true);
    setError(null);
    setSummary(null);
    const result = await importFromShopify(startAtZero);
    setPending(false);
    if ("error" in result) setError(result.error);
    else setSummary(result.summary);
  }

  return (
    <div className="space-y-3">
      {error && (
        <p className="animate-in fade-in slide-in-from-top-1 duration-200 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>
      )}
      {summary && (
        <div className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-700">
          <p>Linked: {summary.linked}</p>
          <p>Created: {summary.created}</p>
          {summary.skuWriteBackWarnings.length > 0 && (
            <p>
              Created but could not write SKU back to Shopify:{" "}
              {summary.skuWriteBackWarnings.join(", ")}
            </p>
          )}
        </div>
      )}
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={startAtZero}
          onChange={(e) => setStartAtZero(e.target.checked)}
        />
        Start new items at 0 stock (do Stock in later) instead of using Shopify&apos;s quantities
      </label>
      <button
        type="button"
        onClick={run}
        disabled={pending}
        className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90 disabled:opacity-50"
      >
        {pending ? "Importing…" : "Import from Shopify"}
      </button>
    </div>
  );
}
