"use client";

import { Loader2 } from "lucide-react";
import { useMemo, useState } from "react";
import { submitStockAdjust } from "./actions";

type VariantOption = {
  id: string;
  sku: string;
  color: string;
  size: string;
  productName: string;
  barcodes: string[];
  onHand: number;
};

const REASONS = [
  { value: "damage", label: "Damage" },
  { value: "lost", label: "Lost" },
  { value: "count", label: "Count correction" },
  { value: "other", label: "Other" },
];

export function StockAdjustForm({
  variants,
  needsPin,
}: {
  variants: VariantOption[];
  needsPin: boolean;
}) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<VariantOption | null>(null);
  const [mode, setMode] = useState<"set" | "delta">("delta");
  const [value, setValue] = useState(0);
  const [reason, setReason] = useState("count");
  const [note, setNote] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || selected) return [];
    return variants
      .filter(
        (v) =>
          v.sku.toLowerCase().includes(q) ||
          v.productName.toLowerCase().includes(q) ||
          v.barcodes.some((b) => b.toLowerCase() === q),
      )
      .slice(0, 10);
  }, [query, variants, selected]);

  async function action(formData: FormData) {
    setError(null);
    setSuccess(null);
    if (!selected) {
      setError("Choose a variant.");
      return;
    }
    formData.set("variantId", selected.id);
    formData.set("mode", mode);
    formData.set("value", String(value));
    formData.set("reason", reason);
    formData.set("note", note);
    formData.set("pin", pin);

    setPending(true);
    const result = await submitStockAdjust(formData);
    setPending(false);
    if (result?.error) setError(result.error);
    else if (result?.success) {
      setSuccess(result.success);
      setSelected(null);
      setQuery("");
      setValue(0);
      setPin("");
    }
  }

  return (
    <form action={action} className="space-y-6">
      {error && (
        <p className="animate-in fade-in slide-in-from-top-1 duration-200 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>
      )}
      {success && (
        <p className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-700">{success}</p>
      )}

      {!selected ? (
        <div className="space-y-2">
          <label className="block text-sm font-medium">Scan or search a variant</label>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Scan barcode or type SKU / product name"
            className="w-full rounded-md border px-3 py-2 text-sm"
          />
          {matches.length > 0 && (
            <ul className="divide-y rounded-md border bg-card text-sm">
              {matches.map((v) => (
                <li key={v.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setSelected(v);
                      setQuery("");
                    }}
                    className="block w-full px-3 py-2 text-left hover:bg-accent"
                  >
                    {v.productName} — {v.color} / {v.size} ({v.sku}) — on hand:{" "}
                    {v.onHand}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <div className="rounded-md border bg-card p-3 text-sm">
          <p className="font-medium">
            {selected.productName} — {selected.color} / {selected.size} ({selected.sku})
          </p>
          <p className="text-muted-foreground">On hand now: {selected.onHand}</p>
          <button
            type="button"
            onClick={() => setSelected(null)}
            className="mt-1 text-xs text-muted-foreground hover:underline"
          >
            Change variant
          </button>
        </div>
      )}

      <div className="flex items-center gap-4 text-sm">
        <label className="flex items-center gap-1">
          <input
            type="radio"
            checked={mode === "delta"}
            onChange={() => setMode("delta")}
          />
          Adjust by amount (+/-)
        </label>
        <label className="flex items-center gap-1">
          <input type="radio" checked={mode === "set"} onChange={() => setMode("set")} />
          Set new count
        </label>
      </div>

      <div>
        <label className="block text-sm font-medium">
          {mode === "set" ? "New count" : "Change (e.g. -1 or 5)"}
        </label>
        <input
          type="number"
          value={value}
          onChange={(e) => setValue(Number(e.target.value))}
          className="mt-1 w-32 rounded-md border px-3 py-2 text-sm"
        />
      </div>

      <div>
        <label className="block text-sm font-medium">Reason</label>
        <select
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
        >
          {REASONS.map((r) => (
            <option key={r.value} value={r.value}>
              {r.label}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-sm font-medium">
          Note {reason === "other" && <span className="text-red-600">(required)</span>}
        </label>
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
        />
      </div>

      {needsPin && (
        <div>
          <label className="block text-sm font-medium">Manager PIN (required)</label>
          <input
            type="password"
            inputMode="numeric"
            maxLength={6}
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            className="mt-1 w-32 rounded-md border px-3 py-2 text-sm"
          />
        </div>
      )}

      <button
        type="submit"
        disabled={pending}
        className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90 disabled:opacity-50"
      >
        {pending && <Loader2 className="mr-1.5 inline size-3.5 animate-spin" />}
        {pending ? "Saving…" : "Save adjustment"}
      </button>
    </form>
  );
}
