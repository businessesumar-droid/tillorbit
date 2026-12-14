"use client";

import { useMemo, useState } from "react";
import { formatPKR } from "@/lib/format-pkr";
import { startExchange, submitRefund } from "./actions";

type Line = {
  id: string;
  variantId: string;
  label: string;
  unitPrice: number;
  qtySold: number;
  qtyAlreadyReturned: number;
};

type LineSelection = {
  qty: number;
  condition: "resellable" | "damaged";
};

export function ReturnForm({
  sessionId,
  saleId,
  paidTotal,
  outsideWindow,
  lines,
}: {
  sessionId: string;
  saleId: string;
  paidTotal: number;
  outsideWindow: boolean;
  lines: Line[];
}) {
  const [selections, setSelections] = useState<Record<string, LineSelection>>({});
  const [reason, setReason] = useState("");
  const [payMethod, setPayMethod] = useState("cash");
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  function setQty(lineId: string, qty: number) {
    setSelections((prev) => ({
      ...prev,
      [lineId]: { condition: prev[lineId]?.condition ?? "resellable", qty },
    }));
  }

  function setCondition(lineId: string, condition: "resellable" | "damaged") {
    setSelections((prev) => ({ ...prev, [lineId]: { qty: prev[lineId]?.qty ?? 0, condition } }));
  }

  const returnLines = useMemo(() => {
    return lines
      .map((l) => {
        const sel = selections[l.id];
        if (!sel || sel.qty <= 0) return null;
        return {
          saleLineId: l.id,
          variantId: l.variantId,
          qty: sel.qty,
          condition: sel.condition,
          refundAmount: sel.qty * l.unitPrice,
        };
      })
      .filter((l): l is NonNullable<typeof l> => l !== null);
  }, [lines, selections]);

  const refundTotal = returnLines.reduce((sum, l) => sum + l.refundAmount, 0);

  async function onRefund() {
    setError(null);
    if (returnLines.length === 0) {
      setError("Select at least one item to return.");
      return;
    }
    if (!reason) {
      setError("Please enter a reason.");
      return;
    }
    setPending(true);
    const result = await submitRefund({
      sessionId,
      saleId,
      reason,
      lines: returnLines,
      payments: refundTotal > 0 ? [{ method: payMethod, amount: refundTotal }] : [],
      pin: pin || undefined,
    });
    setPending(false);
    if (result?.error) setError(result.error);
  }

  async function onExchange() {
    setError(null);
    if (returnLines.length === 0) {
      setError("Select at least one item to return.");
      return;
    }
    if (!reason) {
      setError("Please enter a reason.");
      return;
    }
    setPending(true);
    const result = await startExchange({
      sessionId,
      saleId,
      reason,
      lines: returnLines,
      pin: pin || undefined,
    });
    setPending(false);
    if (result?.error) setError(result.error);
  }

  return (
    <div className="space-y-4">
      {error && (
        <p className="animate-in fade-in slide-in-from-top-1 duration-200 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>
      )}
      {outsideWindow && (
        <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-700">
          This sale is outside the return window.
        </p>
      )}

      <div className="overflow-hidden rounded-lg border bg-card">
        <table className="w-full text-sm">
          <thead className="bg-muted/60 text-left text-muted-foreground">
            <tr>
              <th className="px-3 py-2">Item</th>
              <th className="px-3 py-2">Sold</th>
              <th className="px-3 py-2">Already returned</th>
              <th className="px-3 py-2">Return qty</th>
              <th className="px-3 py-2">Condition</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((l) => {
              const remaining = l.qtySold - l.qtyAlreadyReturned;
              return (
                <tr key={l.id} className="border-t">
                  <td className="px-3 py-2">{l.label}</td>
                  <td className="px-3 py-2">{l.qtySold}</td>
                  <td className="px-3 py-2">{l.qtyAlreadyReturned}</td>
                  <td className="px-3 py-2">
                    <input
                      type="number"
                      min={0}
                      max={remaining}
                      value={selections[l.id]?.qty ?? 0}
                      onChange={(e) =>
                        setQty(l.id, Math.min(Number(e.target.value), remaining))
                      }
                      disabled={remaining <= 0}
                      className="w-16 rounded-md border px-2 py-1"
                    />
                  </td>
                  <td className="px-3 py-2">
                    <select
                      value={selections[l.id]?.condition ?? "resellable"}
                      onChange={(e) =>
                        setCondition(l.id, e.target.value as "resellable" | "damaged")
                      }
                      className="rounded-md border px-2 py-1"
                    >
                      <option value="resellable">Resellable</option>
                      <option value="damaged">Damaged</option>
                    </select>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div>
        <label className="block text-sm font-medium">Reason (required)</label>
        <input
          name="reason"
          placeholder="e.g. wrong size"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
        />
      </div>

      <p className="text-lg font-semibold">Refund total: {formatPKR(refundTotal)}</p>
      <p className="text-xs text-muted-foreground">
        Paid on original sale: {formatPKR(paidTotal)}
      </p>

      <div>
        <label className="block text-sm font-medium">Refund method</label>
        <select
          value={payMethod}
          onChange={(e) => setPayMethod(e.target.value)}
          className="mt-1 rounded-md border px-3 py-2 text-sm"
        >
          <option value="cash">Cash</option>
          <option value="card">Card</option>
          <option value="bank_transfer">Bank transfer</option>
          <option value="jazzcash">JazzCash</option>
          <option value="easypaisa">Easypaisa</option>
          <option value="other">Other</option>
        </select>
      </div>

      <div>
        <label className="block text-sm font-medium">Manager PIN (if required)</label>
        <input
          type="password"
          inputMode="numeric"
          maxLength={6}
          value={pin}
          onChange={(e) => setPin(e.target.value)}
          className="mt-1 w-32 rounded-md border px-3 py-2 text-sm"
        />
      </div>

      <div className="flex gap-3">
        <button
          type="button"
          onClick={onRefund}
          disabled={pending}
          className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90 disabled:opacity-50"
        >
          Refund
        </button>
        <button
          type="button"
          onClick={onExchange}
          disabled={pending}
          className="rounded-md border px-4 py-2 text-sm font-medium hover:bg-accent disabled:opacity-50"
        >
          Exchange
        </button>
      </div>
    </div>
  );
}
