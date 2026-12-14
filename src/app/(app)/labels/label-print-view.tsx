"use client";

import { useEffect, useRef, useState } from "react";
import bwipjs from "bwip-js/browser";
import { formatPKR } from "@/lib/format-pkr";

type Variant = {
  id: string;
  sku: string;
  color: string;
  size: string;
  price: number;
  productName: string;
};

function Barcode({ sku }: { sku: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!ref.current) return;
    try {
      bwipjs.toCanvas(ref.current, {
        bcid: "code128",
        text: sku,
        scale: 2,
        height: 10,
        includetext: false,
      });
    } catch {
      // bwip-js throws if sku has unsupported characters — shouldn't
      // happen since SKUs are always letters/digits.
    }
  }, [sku]);

  return <canvas ref={ref} />;
}

function Label({ storeName, variant }: { storeName: string; variant: Variant }) {
  const title =
    variant.productName.length > 24
      ? `${variant.productName.slice(0, 23)}…`
      : variant.productName;

  return (
    <div className="label flex h-full w-full flex-col items-center justify-center overflow-hidden border border-dashed border-gray-300 px-1 text-center">
      <p className="text-[8px] leading-tight font-semibold">{storeName}</p>
      <p className="text-[8px] leading-tight">{title}</p>
      <p className="text-[7px] leading-tight">
        {variant.color} / {variant.size}
      </p>
      <p className="text-[9px] leading-tight font-bold">{formatPKR(variant.price)}</p>
      <Barcode sku={variant.sku} />
      <p className="font-mono text-[7px] leading-tight">{variant.sku}</p>
    </div>
  );
}

export function LabelPrintView({
  storeName,
  labelWidthMm,
  labelHeightMm,
  variants,
  initialQty,
}: {
  storeName: string;
  labelWidthMm: number;
  labelHeightMm: number;
  variants: Variant[];
  initialQty?: Record<string, number>;
}) {
  const [qty, setQty] = useState<Record<string, number>>(
    Object.fromEntries(variants.map((v) => [v.id, initialQty?.[v.id] ?? 1])),
  );
  const [layout, setLayout] = useState<"single" | "sheet">("single");

  const labels = variants.flatMap((v) =>
    Array.from({ length: qty[v.id] ?? 0 }, (_, i) => (
      <div key={`${v.id}-${i}`} className="label-wrapper">
        <Label storeName={storeName} variant={v} />
      </div>
    )),
  );

  return (
    <div>
      <style>{`
        @media print {
          @page {
            size: ${layout === "single" ? `${labelWidthMm}mm ${labelHeightMm}mm` : "A4"};
            margin: ${layout === "single" ? "0" : "10mm"};
          }
          .no-print { display: none !important; }
          .label-wrapper {
            width: ${labelWidthMm}mm;
            height: ${labelHeightMm}mm;
            ${layout === "single" ? "page-break-after: always;" : "break-inside: avoid;"}
          }
          .label-sheet { display: flex; flex-wrap: wrap; gap: 2mm; }
        }
        @media screen {
          .label-wrapper {
            width: ${labelWidthMm * 3}px;
            height: ${labelHeightMm * 3}px;
          }
        }
      `}</style>

      <div className="no-print space-y-4">
        <div className="overflow-hidden rounded-lg border bg-card">
          <table className="w-full text-sm">
            <thead className="bg-muted/60 text-left text-muted-foreground">
              <tr>
                <th className="px-4 py-2">Variant</th>
                <th className="px-4 py-2">Qty</th>
              </tr>
            </thead>
            <tbody>
              {variants.map((v) => (
                <tr key={v.id} className="border-t">
                  <td className="px-4 py-2">
                    {v.productName} — {v.color} / {v.size} ({v.sku})
                  </td>
                  <td className="px-4 py-2">
                    <input
                      type="number"
                      min={0}
                      value={qty[v.id] ?? 0}
                      onChange={(e) =>
                        setQty((prev) => ({ ...prev, [v.id]: Number(e.target.value) }))
                      }
                      className="w-20 rounded-md border px-2 py-1"
                    />
                  </td>
                </tr>
              ))}
              {variants.length === 0 && (
                <tr>
                  <td colSpan={2} className="px-4 py-6 text-center text-muted-foreground">
                    No variants selected.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-center gap-3">
          <label className="flex items-center gap-1 text-sm">
            <input
              type="radio"
              checked={layout === "single"}
              onChange={() => setLayout("single")}
            />
            One label per page
          </label>
          <label className="flex items-center gap-1 text-sm">
            <input
              type="radio"
              checked={layout === "sheet"}
              onChange={() => setLayout("sheet")}
            />
            A4 sheet
          </label>
          <button
            type="button"
            onClick={() => window.print()}
            className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90"
          >
            Print
          </button>
        </div>
      </div>

      <div className={layout === "sheet" ? "label-sheet" : ""}>{labels}</div>
    </div>
  );
}
