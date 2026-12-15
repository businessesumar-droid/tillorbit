"use client";

import Link from "next/link";
import { Loader2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { submitStockIn } from "./actions";

type VariantOption = {
  id: string;
  sku: string;
  color: string;
  size: string;
  costPrice: number;
  productName: string;
  unitOfMeasure: "piece" | "meter";
  barcodes: string[];
};

type Line = {
  variantId: string;
  label: string;
  // Pieces for a normal item; decimeters (tenths of a meter) for a
  // "sells by the meter" bolt — apply_stock_movement doesn't care
  // which, it just moves a quantity.
  qty: number;
  costPrice: number;
  unitOfMeasure: "piece" | "meter";
};

export function StockInForm({
  variants,
  initialVariantIds,
}: {
  variants: VariantOption[];
  initialVariantIds?: string[];
}) {
  const [query, setQuery] = useState("");
  const [lines, setLines] = useState<Line[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!initialVariantIds || initialVariantIds.length === 0) return;
    const toAdd = variants.filter((v) => initialVariantIds.includes(v.id));
    // eslint-disable-next-line react-hooks/set-state-in-effect -- pre-filling from a just-created product, a one-time setup from the server-provided prop, not a render-time derivation.
    setLines(
      toAdd.map((v) => ({
        variantId: v.id,
        label: `${v.productName} — ${v.color} / ${v.size} (${v.sku})`,
        qty: v.unitOfMeasure === "meter" ? 0 : 1,
        costPrice: v.costPrice,
        unitOfMeasure: v.unitOfMeasure,
      })),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only ever runs once per page load, from the server-provided query param.
  }, []);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return variants
      .filter(
        (v) =>
          v.sku.toLowerCase().includes(q) ||
          v.productName.toLowerCase().includes(q) ||
          v.barcodes.some((b) => b.toLowerCase() === q),
      )
      .slice(0, 10);
  }, [query, variants]);

  function addVariant(v: VariantOption) {
    setLines((prev) => {
      const existing = prev.find((l) => l.variantId === v.id);
      if (existing) {
        // Scanning the same bolt twice doesn't make sense as "+1" the
        // way it does for a pair of shoes — leave meter lines alone so
        // the warehouse worker's typed length isn't silently changed.
        if (existing.unitOfMeasure === "meter") return prev;
        return prev.map((l) =>
          l.variantId === v.id ? { ...l, qty: l.qty + 1 } : l,
        );
      }
      return [
        ...prev,
        {
          variantId: v.id,
          label: `${v.productName} — ${v.color} / ${v.size} (${v.sku})`,
          qty: v.unitOfMeasure === "meter" ? 0 : 1,
          costPrice: v.costPrice,
          unitOfMeasure: v.unitOfMeasure,
        },
      ];
    });
    setQuery("");
    searchRef.current?.focus();
  }

  function handleSearchKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") {
      e.preventDefault();
      const exact = variants.find(
        (v) =>
          v.sku.toLowerCase() === query.trim().toLowerCase() ||
          v.barcodes.some((b) => b.toLowerCase() === query.trim().toLowerCase()),
      );
      if (exact) addVariant(exact);
      else if (matches.length > 0) addVariant(matches[0]);
      else setError("Item not found.");
    }
  }

  function updateLine(variantId: string, patch: Partial<Line>) {
    setLines((prev) =>
      prev.map((l) => (l.variantId === variantId ? { ...l, ...patch } : l)),
    );
  }

  function removeLine(variantId: string) {
    setLines((prev) => prev.filter((l) => l.variantId !== variantId));
  }

  async function action(formData: FormData) {
    setError(null);
    if (lines.length === 0) {
      setError("Add at least one line.");
      return;
    }
    if (lines.some((l) => l.unitOfMeasure === "meter" && l.qty <= 0)) {
      setError("Enter the length received for every meter-type item.");
      return;
    }
    formData.set(
      "lines",
      JSON.stringify(
        lines.map((l) => ({
          variant_id: l.variantId,
          qty: l.qty,
          cost_price: l.costPrice,
        })),
      ),
    );
    setPending(true);
    const result = await submitStockIn(formData);
    setPending(false);
    if (result?.error) setError(result.error);
  }

  return (
    <form action={action} className="space-y-6">
      {error && (
        <p className="animate-in fade-in slide-in-from-top-1 duration-200 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-sm font-medium">Supplier (optional)</label>
          <input
            name="supplierName"
            className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-sm font-medium">Note</label>
          <input name="note" className="mt-1 w-full rounded-md border px-3 py-2 text-sm" />
        </div>
      </div>

      <div className="space-y-2">
        <label className="block text-sm font-medium">Scan or search a variant</label>
        <input
          ref={searchRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={handleSearchKeyDown}
          autoFocus
          placeholder="Scan barcode or type SKU / product name, press Enter"
          className="w-full rounded-md border px-3 py-2 text-sm"
        />
        {matches.length > 0 && (
          <ul className="divide-y rounded-md border bg-card text-sm">
            {matches.map((v) => (
              <li key={v.id}>
                <button
                  type="button"
                  onClick={() => addVariant(v)}
                  className="block w-full px-3 py-2 text-left hover:bg-accent"
                >
                  {v.productName} — {v.color} / {v.size} ({v.sku})
                </button>
              </li>
            ))}
          </ul>
        )}
        <Link href="/products/new" className="text-xs text-muted-foreground hover:underline">
          Can&apos;t find it? Create a new product
        </Link>
      </div>

      {lines.length > 0 && (
        <table className="w-full text-sm">
          <thead className="text-left text-muted-foreground">
            <tr>
              <th className="py-1">Variant</th>
              <th className="py-1">Qty / Meters</th>
              <th className="py-1">Cost</th>
              <th className="py-1" />
            </tr>
          </thead>
          <tbody>
            {lines.map((l) => (
              <tr key={l.variantId} className="border-t">
                <td className="py-1">
                  {l.label}
                  {l.unitOfMeasure === "meter" && (
                    <span className="ml-1 text-xs text-muted-foreground">(sold by the meter)</span>
                  )}
                </td>
                <td className="py-1">
                  {l.unitOfMeasure === "meter" ? (
                    <input
                      type="number"
                      min={0}
                      step={0.1}
                      value={l.qty / 10}
                      placeholder="Meters"
                      onChange={(e) =>
                        updateLine(l.variantId, { qty: Math.round(Number(e.target.value) * 10) })
                      }
                      className="w-20 rounded-md border px-2 py-1"
                    />
                  ) : (
                    <input
                      type="number"
                      min={1}
                      value={l.qty}
                      onChange={(e) =>
                        updateLine(l.variantId, { qty: Number(e.target.value) })
                      }
                      className="w-20 rounded-md border px-2 py-1"
                    />
                  )}
                </td>
                <td className="py-1">
                  <input
                    type="number"
                    min={0}
                    value={l.costPrice}
                    onChange={(e) =>
                      updateLine(l.variantId, { costPrice: Number(e.target.value) })
                    }
                    className="w-24 rounded-md border px-2 py-1"
                  />
                  {l.unitOfMeasure === "meter" && (
                    <span className="ml-1 text-xs text-muted-foreground">/m</span>
                  )}
                </td>
                <td className="py-1">
                  <button
                    type="button"
                    onClick={() => removeLine(l.variantId)}
                    className="text-xs text-destructive hover:underline"
                  >
                    Remove
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <button
        type="submit"
        disabled={pending}
        className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90 disabled:opacity-50"
      >
        {pending && <Loader2 className="mr-1.5 inline size-3.5 animate-spin" />}
        {pending ? "Saving…" : "Save and print labels"}
      </button>
    </form>
  );
}
