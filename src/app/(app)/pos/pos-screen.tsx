"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Lock, Pin, ScanBarcode, Trash2, WifiOff } from "lucide-react";
import { formatPKR } from "@/lib/format-pkr";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import {
  completeExchangeSalePos,
  completeSalePos,
  discardHeldBill,
  holdBill,
  identifyStaffByPin,
  type PaymentInput,
} from "./actions";

type VariantOption = {
  id: string;
  sku: string;
  color: string;
  size: string;
  price: number;
  productId: string;
  productName: string;
  productImageUrl: string | null;
  productIsPinned: boolean;
  unitOfMeasure: "piece" | "meter";
  barcodes: string[];
  onHand: number;
};

type CartLine = {
  variantId: string;
  productName: string;
  color: string;
  size: string;
  sku: string;
  // Pieces for a normal item; decimeters (tenths of a meter) for a
  // "sells by the meter" bolt — same convention as stock-in and
  // apply_stock_movement, so stock deducts correctly either way.
  qty: number;
  unitPrice: number;
  onHandAtAdd: number;
  discountMode: "rs" | "pct";
  discountValue: number;
  unitOfMeasure: "piece" | "meter";
};

type HeldBill = {
  id: string;
  label: string | null;
  created_at: string;
  cart_json: {
    cart: CartLine[];
    billDiscountMode: "rs" | "pct";
    billDiscountValue: number;
  };
};

const PAYMENT_METHODS = [
  "cash",
  "card",
  "bank_transfer",
  "jazzcash",
  "easypaisa",
  "other",
] as const;

function lineDiscountAmount(line: CartLine): number {
  const base = line.qty * line.unitPrice;
  const raw =
    line.discountMode === "pct"
      ? Math.round((base * line.discountValue) / 100)
      : line.discountValue;
  return Math.min(Math.max(raw, 0), base);
}

function lineTotal(line: CartLine): number {
  return line.qty * line.unitPrice - lineDiscountAmount(line);
}

export function PosScreen({
  sessionId,
  variants,
  cashierMaxDiscountPct,
  role,
  heldBills,
  exchangeReturnId,
  exchangeCredit,
}: {
  sessionId: string;
  variants: VariantOption[];
  cashierMaxDiscountPct: number;
  role: string | null;
  heldBills: HeldBill[];
  exchangeReturnId?: string | null;
  exchangeCredit?: number;
}) {
  const router = useRouter();
  const [cart, setCart] = useState<CartLine[]>([]);
  const [query, setQuery] = useState("");
  const [notFoundFlash, setNotFoundFlash] = useState(false);
  const [billDiscountMode, setBillDiscountMode] = useState<"rs" | "pct">("rs");
  const [billDiscountValue, setBillDiscountValue] = useState(0);
  const [customerPhone, setCustomerPhone] = useState("");
  const [counterStaffName, setCounterStaffName] = useState("");
  const [locked, setLocked] = useState(false);
  const [lockPin, setLockPin] = useState("");
  const [lockError, setLockError] = useState<string | null>(null);
  const [lockPending, setLockPending] = useState(false);
  const [meterPromptVariant, setMeterPromptVariant] = useState<VariantOption | null>(null);
  const [meterPromptValue, setMeterPromptValue] = useState("");
  const [showPay, setShowPay] = useState(false);
  const [payments, setPayments] = useState<PaymentInput[]>([]);
  const [payMethod, setPayMethod] = useState<PaymentInput["method"]>("cash");
  const [payAmount, setPayAmount] = useState(0);
  const [payReference, setPayReference] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<{
    saleId: string;
    receiptNo: string;
  } | null>(null);
  const [pending, setPending] = useState(false);
  // Always starts true so the server-rendered HTML and the client's
  // first render match (the real value is only known in the browser);
  // the effect below corrects it immediately after mount.
  const [isOnline, setIsOnline] = useState(true);
  const scanRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loading the last name typed on this device, a browser-only API; cannot know this during SSR.
    setCounterStaffName(
      localStorage.getItem("tillorbit_counter_staff_name") ?? "",
    );
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- syncing from a browser-only API (navigator.onLine) after mount; cannot know this during SSR.
    setIsOnline(navigator.onLine);
    const on = () => setIsOnline(true);
    const off = () => setIsOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  useEffect(() => {
    scanRef.current?.focus();
  });

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "F2") {
        e.preventDefault();
        setShowPay(true);
      } else if (e.key === "F4") {
        e.preventDefault();
        if (cart.length > 0) onHold();
      } else if (e.key === "Escape") {
        setShowPay(false);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cart]);

  const productTiles = useMemo(() => {
    const byProduct = new Map<
      string,
      {
        productId: string;
        productName: string;
        productImageUrl: string | null;
        productIsPinned: boolean;
        variants: VariantOption[];
      }
    >();
    for (const v of variants) {
      const existing = byProduct.get(v.productId);
      if (existing) {
        existing.variants.push(v);
      } else {
        byProduct.set(v.productId, {
          productId: v.productId,
          productName: v.productName,
          productImageUrl: v.productImageUrl,
          productIsPinned: v.productIsPinned,
          variants: [v],
        });
      }
    }
    // Pinned products (the owner/manager's best sellers) always show
    // first, since the grid only shows the first 20 — alphabetical
    // order otherwise.
    return [...byProduct.values()].sort((a, b) => {
      if (a.productIsPinned !== b.productIsPinned) return a.productIsPinned ? -1 : 1;
      return a.productName.localeCompare(b.productName);
    });
  }, [variants]);

  const [expandedProductId, setExpandedProductId] = useState<string | null>(
    null,
  );

  function onTileClick(tile: (typeof productTiles)[number]) {
    if (tile.variants.length === 1) {
      addToCart(tile.variants[0]);
      return;
    }
    setExpandedProductId((prev) =>
      prev === tile.productId ? null : tile.productId,
    );
  }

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

  function addToCart(v: VariantOption) {
    if (v.unitOfMeasure === "meter") {
      // Scanning a bolt doesn't add "1" of anything — the cashier has
      // to say how many meters this customer is actually buying.
      setMeterPromptVariant(v);
      setMeterPromptValue("");
      setQuery("");
      return;
    }
    setCart((prev) => {
      const existing = prev.find((l) => l.variantId === v.id);
      if (existing) {
        return prev.map((l) =>
          l.variantId === v.id ? { ...l, qty: l.qty + 1 } : l,
        );
      }
      return [
        ...prev,
        {
          variantId: v.id,
          productName: v.productName,
          color: v.color,
          size: v.size,
          sku: v.sku,
          qty: 1,
          unitPrice: v.price,
          onHandAtAdd: v.onHand,
          discountMode: "rs",
          discountValue: 0,
          unitOfMeasure: "piece",
        },
      ];
    });
    setQuery("");
  }

  function confirmMeterPrompt() {
    const v = meterPromptVariant;
    if (!v) return;
    const meters = Number(meterPromptValue);
    if (!meters || meters <= 0) return;
    const decimeters = Math.round(meters * 10);
    const pricePerDecimeter = Math.round(v.price / 10);

    setCart((prev) => {
      const existing = prev.find((l) => l.variantId === v.id);
      if (existing) {
        return prev.map((l) =>
          l.variantId === v.id ? { ...l, qty: l.qty + decimeters } : l,
        );
      }
      return [
        ...prev,
        {
          variantId: v.id,
          productName: v.productName,
          color: v.color,
          size: v.size,
          sku: v.sku,
          qty: decimeters,
          unitPrice: pricePerDecimeter,
          onHandAtAdd: v.onHand,
          discountMode: "rs",
          discountValue: 0,
          unitOfMeasure: "meter",
        },
      ];
    });
    setMeterPromptVariant(null);
    setMeterPromptValue("");
  }

  function handleScanKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const q = query.trim().toLowerCase();
    if (!q) return;

    const exact = variants.find(
      (v) =>
        v.sku.toLowerCase() === q ||
        v.barcodes.some((b) => b.toLowerCase() === q),
    );
    if (exact) {
      addToCart(exact);
      return;
    }
    if (matches.length > 0) {
      addToCart(matches[0]);
      return;
    }
    setNotFoundFlash(true);
    setTimeout(() => setNotFoundFlash(false), 1500);
  }

  function updateQty(variantId: string, qty: number) {
    if (qty <= 0) {
      setCart((prev) => prev.filter((l) => l.variantId !== variantId));
      return;
    }
    setCart((prev) =>
      prev.map((l) => (l.variantId === variantId ? { ...l, qty } : l)),
    );
  }

  function updateDiscount(variantId: string, patch: Partial<CartLine>) {
    setCart((prev) =>
      prev.map((l) => (l.variantId === variantId ? { ...l, ...patch } : l)),
    );
  }

  function removeLine(variantId: string) {
    setCart((prev) => prev.filter((l) => l.variantId !== variantId));
  }

  const subtotalBeforeBillDiscount = cart.reduce(
    (sum, l) => sum + lineTotal(l),
    0,
  );
  const billDiscountAmount =
    billDiscountMode === "pct"
      ? Math.round((subtotalBeforeBillDiscount * billDiscountValue) / 100)
      : billDiscountValue;
  const total = Math.max(subtotalBeforeBillDiscount - billDiscountAmount, 0);
  const paidTotal = payments.reduce((sum, p) => sum + p.amount, 0);
  const changeDue = Math.max(paidTotal - total, 0);
  const oversold = cart.some((l) => l.qty > l.onHandAtAdd);
  const creditUsed = payments
    .filter((p) => p.method === "store_credit")
    .reduce((sum, p) => sum + p.amount, 0);
  const exchangeCreditRemaining = Math.max(
    (exchangeCredit ?? 0) - creditUsed,
    0,
  );

  const grossBeforeDiscounts = cart.reduce(
    (sum, l) => sum + l.qty * l.unitPrice,
    0,
  );
  const totalDiscount =
    cart.reduce((sum, l) => sum + lineDiscountAmount(l), 0) +
    billDiscountAmount;
  const discountPct =
    grossBeforeDiscounts > 0 ? (totalDiscount / grossBeforeDiscounts) * 100 : 0;
  const needsPin =
    role === "cashier" && (discountPct > cashierMaxDiscountPct || oversold);

  function updateCounterStaffName(value: string) {
    setCounterStaffName(value);
    localStorage.setItem("tillorbit_counter_staff_name", value);
  }

  function openLockScreen() {
    setLockPin("");
    setLockError(null);
    setLocked(true);
  }

  async function submitLockPin(pin: string) {
    setLockPending(true);
    setLockError(null);
    const result = await identifyStaffByPin(pin);
    setLockPending(false);
    if (result.error) {
      setLockError(result.error);
      setLockPin("");
      return;
    }
    updateCounterStaffName(result.name!);
    setLocked(false);
  }

  function pressLockDigit(digit: string) {
    if (lockPending) return;
    setLockError(null);
    const next = (lockPin + digit).slice(0, 6);
    setLockPin(next);
    if (next.length === 6) {
      // PINs are 4–6 digits (SPEC §2.2) — at the max length there's
      // nothing more to type, so check it immediately instead of
      // waiting for an Enter tap.
      void submitLockPin(next);
    }
  }

  function addPayment() {
    if (payAmount <= 0) return;
    if (payMethod === "store_credit" && payAmount > exchangeCreditRemaining)
      return;
    setPayments((prev) => [
      ...prev,
      {
        method: payMethod,
        amount: payAmount,
        reference: payReference || undefined,
      },
    ]);
    setPayAmount(0);
    setPayReference("");
  }

  async function submitSale() {
    setError(null);
    setPending(true);
    const args = {
      sessionId,
      lines: cart.map((l) => ({
        variantId: l.variantId,
        qty: l.qty,
        unitPrice: l.unitPrice,
        lineDiscount: lineDiscountAmount(l),
        onHandAtAdd: l.onHandAtAdd,
      })),
      payments,
      billDiscount: billDiscountAmount,
      idempotencyKey: crypto.randomUUID(),
      pin: pin || undefined,
      counterStaffName: counterStaffName || undefined,
    };
    const result = exchangeReturnId
      ? await completeExchangeSalePos({ ...args, returnId: exchangeReturnId })
      : await completeSalePos({
          ...args,
          customerPhone: customerPhone || undefined,
        });
    setPending(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    setReceipt({ saleId: result.saleId!, receiptNo: result.receiptNo! });
    setCart([]);
    setPayments([]);
    setBillDiscountValue(0);
    setCustomerPhone("");
    setShowPay(false);
    setPin("");
  }

  async function onHold() {
    const label = window.prompt("Label for this held bill (optional):") ?? "";
    const result = await holdBill(label, {
      cart,
      billDiscountMode,
      billDiscountValue,
    });
    if (!result.error) {
      setCart([]);
      setBillDiscountValue(0);
      router.refresh();
    }
  }

  function resumeHeldBill(bill: HeldBill) {
    setCart(bill.cart_json.cart);
    setBillDiscountMode(bill.cart_json.billDiscountMode);
    setBillDiscountValue(bill.cart_json.billDiscountValue);
  }

  async function onDiscardHeld(id: string) {
    await discardHeldBill(id);
    router.refresh();
  }

  if (receipt) {
    return (
      <div className="mx-auto max-w-sm space-y-4 px-4 py-10 text-center">
        <p className="text-lg font-semibold">Sale complete</p>
        <p className="font-mono text-sm text-muted-foreground">
          {receipt.receiptNo}
        </p>
        <a
          href={`/pos/receipt/${receipt.saleId}`}
          target="_blank"
          className="inline-block w-full rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
        >
          View / print receipt
        </a>
        <Button
          type="button"
          variant="outline"
          className="w-full"
          onClick={() => setReceipt(null)}
        >
          New sale
        </Button>
      </div>
    );
  }

  if (locked) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-sidebar px-4 text-sidebar-foreground">
        <Lock className="size-10 text-sidebar-foreground/60" />
        <div className="text-center">
          <h1 className="text-lg font-semibold">Till locked</h1>
          <p className="mt-1 text-sm text-sidebar-foreground/60">
            Enter your PIN to continue
          </p>
        </div>
        <div className="flex gap-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <span
              key={i}
              className={cn(
                "size-3 rounded-full border border-sidebar-foreground/40",
                i < lockPin.length && "bg-sidebar-foreground",
              )}
            />
          ))}
        </div>
        {lockError && (
          <p className="animate-in fade-in text-sm text-destructive">{lockError}</p>
        )}
        <div className="grid grid-cols-3 gap-3">
          {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
            <button
              key={d}
              type="button"
              disabled={lockPending}
              onClick={() => pressLockDigit(d)}
              className="flex size-16 items-center justify-center rounded-full bg-sidebar-accent text-xl font-medium hover:bg-sidebar-accent/70 disabled:opacity-50"
            >
              {d}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              setLockPin("");
              setLockError(null);
            }}
            className="flex size-16 items-center justify-center rounded-full text-sm text-sidebar-foreground/60 hover:bg-sidebar-accent/40"
          >
            Clear
          </button>
          <button
            key="0"
            type="button"
            disabled={lockPending}
            onClick={() => pressLockDigit("0")}
            className="flex size-16 items-center justify-center rounded-full bg-sidebar-accent text-xl font-medium hover:bg-sidebar-accent/70 disabled:opacity-50"
          >
            0
          </button>
          <button
            type="button"
            disabled={lockPending || lockPin.length < 4}
            onClick={() => submitLockPin(lockPin)}
            className="flex size-16 items-center justify-center rounded-full text-sidebar-foreground/60 hover:bg-sidebar-accent/40 disabled:opacity-30"
          >
            {lockPending ? (
              <span className="size-4 animate-spin rounded-full border-2 border-sidebar-foreground/40 border-t-transparent" />
            ) : (
              <Check className="size-5" />
            )}
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      {meterPromptVariant && (
        <div className="fixed inset-0 z-100 flex items-center justify-center p-4">
          <button
            aria-label="Cancel"
            className="absolute inset-0 bg-black/40 backdrop-blur-xs animate-in fade-in duration-150"
            onClick={() => setMeterPromptVariant(null)}
          />
          <div className="relative z-10 w-full max-w-xs animate-in fade-in zoom-in-95 duration-150 rounded-xl border border-border bg-card p-5 shadow-2xl">
            <h2 className="font-medium">
              {meterPromptVariant.productName} — {meterPromptVariant.color}
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              {formatPKR(meterPromptVariant.price)}/m · {(meterPromptVariant.onHand / 10).toFixed(1)}m
              on hand
            </p>
            <label className="mt-3 block text-sm">
              How many meters?
              <input
                type="number"
                min={0}
                step={0.1}
                autoFocus
                value={meterPromptValue}
                onChange={(e) => setMeterPromptValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    confirmMeterPrompt();
                  }
                }}
                placeholder="e.g. 3.5"
                className="mt-1 w-full rounded-md border border-input px-3 py-2 text-lg outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
              />
            </label>
            <div className="mt-4 flex gap-2">
              <Button
                type="button"
                variant="outline"
                className="flex-1"
                onClick={() => setMeterPromptVariant(null)}
              >
                Cancel
              </Button>
              <Button type="button" className="flex-1" onClick={confirmMeterPrompt}>
                Add to cart
              </Button>
            </div>
          </div>
        </div>
      )}

      <div className="grid min-h-screen grid-cols-1 bg-background lg:h-screen lg:grid-cols-[1fr_380px] lg:grid-rows-1">
      {!isOnline && (
        <div className="col-span-full flex items-center justify-center gap-2 bg-destructive px-4 py-2 text-center text-sm font-medium text-white">
          <WifiOff className="size-4" />
          No internet — sales cannot be saved.
        </div>
      )}

      <div className="space-y-4 overflow-y-auto p-4 lg:h-full">
        <label className="flex items-center gap-2 text-sm">
          <span className="shrink-0 text-muted-foreground">
            Who&apos;s on the counter?
          </span>
          <input
            value={counterStaffName}
            onChange={(e) => updateCounterStaffName(e.target.value)}
            placeholder="Staff name (e.g. Ali)"
            className="w-full max-w-50 rounded-md border border-input px-2 py-1 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
          />
          <button
            type="button"
            onClick={openLockScreen}
            title="Lock the till — the next person types their PIN to be identified"
            className="flex shrink-0 items-center gap-1 rounded-md border border-input px-2 py-1 text-xs text-muted-foreground hover:bg-accent"
          >
            <Lock className="size-3.5" />
            Lock
          </button>
        </label>

        <div className="relative">
          <ScanBarcode className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted-foreground" />
          <input
            ref={scanRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleScanKeyDown}
            placeholder="Scan barcode or search product / SKU"
            className="w-full rounded-lg border border-input bg-card py-3 pr-3 pl-11 text-lg shadow-sm outline-none focus:border-primary focus:ring-3 focus:ring-primary/20"
          />
          {notFoundFlash && (
            <p className="mt-1 font-medium text-destructive">Item not found</p>
          )}
          {matches.length > 0 && (
            <ul className="absolute z-10 mt-1 w-full divide-y divide-border overflow-hidden rounded-lg border border-border bg-card text-sm shadow-lg">
              {matches.map((v) => (
                <li key={v.id}>
                  <button
                    type="button"
                    onClick={() => addToCart(v)}
                    className="flex w-full items-center justify-between px-3 py-2 text-left hover:bg-accent"
                  >
                    <span>
                      {v.productName} — {v.color} / {v.size} ({v.sku})
                    </span>
                    <span className="text-muted-foreground">
                      {formatPKR(v.price)}
                      {v.unitOfMeasure === "meter" ? "/m" : ""} · on hand{" "}
                      {v.unitOfMeasure === "meter" ? `${(v.onHand / 10).toFixed(1)}m` : v.onHand}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {!query && (
          <div>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-5">
              {productTiles.slice(0, 20).map((tile) => (
                <div key={tile.productId} className="relative">
                  <button
                    type="button"
                    onClick={() => onTileClick(tile)}
                    className={cn(
                      "flex w-full flex-col items-center gap-1.5 rounded-lg border border-border bg-card p-2 text-center transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md",
                      expandedProductId === tile.productId &&
                        "border-primary ring-2 ring-primary/20",
                    )}
                  >
                    {tile.productIsPinned && (
                      <Pin className="absolute top-1 right-1 size-3 fill-primary text-primary" />
                    )}
                    <span className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-md bg-muted text-sm font-semibold text-muted-foreground">
                      {tile.productImageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element -- product photo URL comes from Supabase Storage / Shopify, not a known-size static asset.
                        <img
                          src={tile.productImageUrl}
                          alt=""
                          className="size-full object-cover"
                        />
                      ) : (
                        tile.productName.charAt(0).toUpperCase()
                      )}
                    </span>
                    <span className="line-clamp-2 text-xs leading-tight font-medium">
                      {tile.productName}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {tile.variants.length === 1
                        ? `${formatPKR(tile.variants[0].price)}${tile.variants[0].unitOfMeasure === "meter" ? "/m" : ""}`
                        : `${tile.variants.length} options`}
                    </span>
                  </button>

                  {expandedProductId === tile.productId && (
                    <div className="absolute top-full left-0 z-10 mt-1 w-56 rounded-lg border border-border bg-card p-1.5 shadow-lg">
                      {tile.variants.map((v) => (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => {
                            addToCart(v);
                            setExpandedProductId(null);
                          }}
                          className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-xs hover:bg-accent"
                        >
                          <span>
                            {v.color} / {v.size}
                          </span>
                          <span className="text-muted-foreground">
                            {formatPKR(v.price)}
                            {v.unitOfMeasure === "meter" ? "/m" : ""}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
            {productTiles.length > 20 && (
              <p className="mt-1.5 text-xs text-muted-foreground">
                Showing 20 of {productTiles.length} products — search above to
                find the rest.
              </p>
            )}
          </div>
        )}

        <Card className="overflow-hidden p-0">
          <table className="w-full text-sm">
            <thead className="bg-muted/60 text-left text-muted-foreground">
              <tr>
                <th className="px-3 py-2 font-medium">Item</th>
                <th className="px-3 py-2 font-medium">Qty</th>
                <th className="px-3 py-2 font-medium">Price</th>
                <th className="px-3 py-2 font-medium">Discount</th>
                <th className="px-3 py-2 font-medium">Total</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody>
              {cart.map((l) => (
                <tr
                  key={l.variantId}
                  className="border-t border-border align-top"
                >
                  <td className="px-3 py-2">
                    {l.productName} — {l.color} / {l.size}
                    {l.qty > l.onHandAtAdd && (
                      <Badge variant="destructive" className="mt-1 block w-fit">
                        Only{" "}
                        {l.unitOfMeasure === "meter"
                          ? `${(l.onHandAtAdd / 10).toFixed(1)}m`
                          : l.onHandAtAdd}{" "}
                        in stock
                      </Badge>
                    )}
                  </td>
                  <td className="px-3 py-2">
                    {l.unitOfMeasure === "meter" ? (
                      <input
                        type="number"
                        min={0}
                        step={0.1}
                        value={l.qty / 10}
                        onChange={(e) =>
                          updateQty(l.variantId, Math.round(Number(e.target.value) * 10))
                        }
                        className="w-16 rounded-md border border-input px-2 py-1 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                      />
                    ) : (
                      <input
                        type="number"
                        min={0}
                        value={l.qty}
                        onChange={(e) =>
                          updateQty(l.variantId, Number(e.target.value))
                        }
                        className="w-16 rounded-md border border-input px-2 py-1 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                      />
                    )}
                  </td>
                  <td className="px-3 py-2">
                    {formatPKR(l.unitOfMeasure === "meter" ? l.unitPrice * 10 : l.unitPrice)}
                    {l.unitOfMeasure === "meter" ? "/m" : ""}
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        min={0}
                        value={l.discountValue}
                        onChange={(e) =>
                          updateDiscount(l.variantId, {
                            discountValue: Number(e.target.value),
                          })
                        }
                        className="w-16 rounded-md border border-input px-2 py-1 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                      />
                      <select
                        value={l.discountMode}
                        onChange={(e) =>
                          updateDiscount(l.variantId, {
                            discountMode: e.target.value as "rs" | "pct",
                          })
                        }
                        className="rounded-md border border-input px-1 py-1"
                      >
                        <option value="rs">Rs</option>
                        <option value="pct">%</option>
                      </select>
                    </div>
                  </td>
                  <td className="px-3 py-2 font-medium">
                    {formatPKR(lineTotal(l))}
                  </td>
                  <td className="px-3 py-2">
                    <button
                      type="button"
                      onClick={() => removeLine(l.variantId)}
                      aria-label="Remove"
                      className="text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </td>
                </tr>
              ))}
              {cart.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className="px-3 py-10 text-center text-muted-foreground"
                  >
                    Cart is empty — scan or search an item.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </Card>

        {heldBills.length > 0 && (
          <Card className="p-3 text-sm">
            <p className="mb-1 font-medium">Held bills</p>
            <ul className="space-y-1">
              {heldBills.map((b) => (
                <li key={b.id} className="flex items-center justify-between">
                  <span>{b.label || "Held bill"}</span>
                  <span className="flex gap-3">
                    <button
                      type="button"
                      onClick={() => resumeHeldBill(b)}
                      className="text-primary hover:underline"
                    >
                      Resume
                    </button>
                    <button
                      type="button"
                      onClick={() => onDiscardHeld(b.id)}
                      className="text-destructive hover:underline"
                    >
                      Discard
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>

      <aside className="space-y-4 overflow-y-auto border-t border-border bg-card p-4 lg:h-full lg:border-t-0 lg:border-l">
        {error && (
          <p className="animate-in fade-in slide-in-from-top-1 duration-200 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        )}

        <div>
          <label className="block text-sm font-medium">Bill discount</label>
          <div className="mt-1 flex items-center gap-1">
            <input
              type="number"
              min={0}
              value={billDiscountValue}
              onChange={(e) => setBillDiscountValue(Number(e.target.value))}
              className="w-24 rounded-md border border-input px-2 py-1 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
            <select
              value={billDiscountMode}
              onChange={(e) =>
                setBillDiscountMode(e.target.value as "rs" | "pct")
              }
              className="rounded-md border border-input px-1 py-1 text-sm"
            >
              <option value="rs">Rs</option>
              <option value="pct">%</option>
            </select>
          </div>
        </div>

        {!exchangeReturnId && (
          <div>
            <label className="block text-sm font-medium">
              Customer phone (optional)
            </label>
            <input
              type="tel"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              placeholder="03XX-XXXXXXX"
              className="mt-1 w-full rounded-md border border-input px-2 py-1 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
          </div>
        )}

        {exchangeReturnId && (
          <p className="rounded-md bg-accent px-3 py-2 text-sm text-accent-foreground">
            Exchange credit available: {formatPKR(exchangeCreditRemaining)}
          </p>
        )}

        <div className="space-y-1 text-sm">
          <div className="flex justify-between text-muted-foreground">
            <span>Subtotal</span>
            <span>{formatPKR(grossBeforeDiscounts)}</span>
          </div>
          <div className="flex justify-between text-muted-foreground">
            <span>Discount</span>
            <span>-{formatPKR(totalDiscount)}</span>
          </div>
          <div className="flex justify-between border-t border-border pt-1 text-lg font-semibold">
            <span>Total</span>
            <span>{formatPKR(total)}</span>
          </div>
        </div>

        {!showPay ? (
          <Button
            type="button"
            size="lg"
            className="w-full"
            onClick={() => setShowPay(true)}
            disabled={cart.length === 0}
          >
            Pay (F2)
          </Button>
        ) : (
          <div className="space-y-3 rounded-lg border border-border p-3">
            <div className="grid grid-cols-3 gap-1.5 text-xs">
              {(
                [
                  ...PAYMENT_METHODS,
                  ...(exchangeReturnId ? (["store_credit"] as const) : []),
                ] as const
              ).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setPayMethod(m)}
                  className={cn(
                    "rounded-md border border-input px-2 py-1.5 capitalize transition-colors",
                    payMethod === m
                      ? "border-primary bg-primary text-primary-foreground"
                      : "hover:bg-accent",
                  )}
                >
                  {m.replace("_", " ")}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={0}
                value={payAmount}
                onChange={(e) => setPayAmount(Number(e.target.value))}
                placeholder="Amount"
                className="w-full rounded-md border border-input px-2 py-1 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
              />
              {payMethod !== "cash" && (
                <input
                  value={payReference}
                  onChange={(e) => setPayReference(e.target.value)}
                  placeholder="Reference"
                  className="w-full rounded-md border border-input px-2 py-1 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
              )}
              <Button type="button" variant="outline" onClick={addPayment}>
                Add
              </Button>
            </div>

            <ul className="space-y-1 text-sm">
              {payments.map((p, i) => (
                <li key={i} className="flex justify-between">
                  <span className="capitalize">
                    {p.method.replace("_", " ")}
                  </span>
                  <span>{formatPKR(p.amount)}</span>
                </li>
              ))}
            </ul>

            <div className="flex justify-between text-sm">
              <span>Paid</span>
              <span>{formatPKR(paidTotal)}</span>
            </div>
            {payMethod === "cash" && (
              <div className="flex justify-between text-sm font-medium">
                <span>Change</span>
                <span>{formatPKR(changeDue)}</span>
              </div>
            )}

            {needsPin && (
              <div>
                <label className="block text-sm font-medium">
                  Manager PIN required (
                  {oversold ? "not enough stock" : "discount limit"})
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  className="mt-1 w-32 rounded-md border border-input px-2 py-1 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
              </div>
            )}

            <Button
              type="button"
              size="lg"
              className="w-full"
              onClick={submitSale}
              disabled={pending || paidTotal < total || !isOnline}
            >
              {pending ? "Completing…" : "Complete sale"}
            </Button>
          </div>
        )}

        <Button
          type="button"
          variant="outline"
          className="w-full"
          onClick={onHold}
          disabled={cart.length === 0}
        >
          Hold bill (F4)
        </Button>
      </aside>
      </div>
    </>
  );
}
